import { SAMPLE_RATE, breathe } from "./audio";
import type { Subtitle } from "./timeline";

const FPS = 30;
const VIDEO_RATE = 48000; // browsers only encode AAC at 44.1 or 48 kHz

type Options = {
  audio: Float32Array<ArrayBuffer>;
  subs: Subtitle[];
  speakerOf(cue: number): { name: string; color: string };
  title: string;
  width: number;
  height: number;
  signal: AbortSignal;
  onProgress(ratio: number): void;
};

/** An MP4 of the script, with each line highlighted as it is read. */
export async function makeVideo({ audio, subs, speakerOf, title, width, height, signal, onProgress }: Options): Promise<Blob> {
  const media = await import("mediabunny");
  const videoCodec = await media.getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width, height });
  const audioCodec = await media.getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 1, sampleRate: VIDEO_RATE });
  if (!videoCodec || !audioCodec) throw new Error("Trình duyệt này không tạo được video. Hãy dùng Chrome hoặc Edge bản mới.");

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const target = new media.BufferTarget();
  const output = new media.Output({ format: new media.Mp4OutputFormat(), target });
  const pictures = new media.CanvasSource(canvas, { codec: videoCodec, bitrate: media.QUALITY_HIGH });
  const sound = new media.AudioBufferSource({ codec: audioCodec, bitrate: 128_000 });
  output.addVideoTrack(pictures, { frameRate: FPS });
  output.addAudioTrack(sound);
  await output.start();

  try {
    await document.fonts.ready;
    const speech = await resample(audio);
    const draw = painter(canvas, subs, speakerOf, title, audio.length / SAMPLE_RATE);
    const frames = Math.ceil((audio.length / SAMPLE_RATE) * FPS);
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      if (i % FPS === 0) {
        const from = (i / FPS) * VIDEO_RATE;
        const second = speech.getChannelData(0).slice(from, from + VIDEO_RATE);
        if (second.length) {
          const buffer = new AudioBuffer({ length: second.length, sampleRate: VIDEO_RATE });
          buffer.copyToChannel(second, 0);
          await sound.add(buffer);
        }
        onProgress(i / frames);
        await breathe();
      }
      draw(i / FPS);
      await pictures.add(i / FPS, 1 / FPS);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel();
    throw e;
  }
  return new Blob([target.buffer!], { type: "video/mp4" });
}

function resample(audio: Float32Array<ArrayBuffer>): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(1, Math.ceil((audio.length * VIDEO_RATE) / SAMPLE_RATE), VIDEO_RATE);
  const buffer = context.createBuffer(1, audio.length, SAMPLE_RATE);
  buffer.copyToChannel(audio, 0);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
  return context.startRendering();
}

const INK = "#16212c";
const FADED = "#566370";

function painter(canvas: HTMLCanvasElement, subs: Subtitle[], speakerOf: Options["speakerOf"], title: string, duration: number) {
  const { width, height } = canvas;
  const c = canvas.getContext("2d", { alpha: false })!;
  const unit = Math.min(width, height) / 1080;
  const margin = 72 * unit;
  const pad = 84 * unit;
  const room = width - 2 * (margin + pad);
  const family = getComputedStyle(document.body).fontFamily;

  const wrap = (text: string, size: number, weight: number) => {
    c.font = `${weight} ${size}px ${family}`;
    const rows: string[] = [];
    for (const word of text.split(/\s+/)) {
      const longer = rows.length ? `${rows[rows.length - 1]} ${word}` : word;
      if (rows.length && c.measureText(longer).width <= room) rows[rows.length - 1] = longer;
      else rows.push(word);
    }
    return rows;
  };
  const layout = (sub: Subtitle) => {
    for (let size = 84 * unit; ; size *= 0.9) {
      const rows = wrap(sub.text, size, 600);
      const small = size * 0.62;
      const below = sub.translation ? wrap(sub.translation, small, 400) : [];
      const tall = rows.length * size * 1.45 + below.length * small * 1.5 + 200 * unit;
      if (tall < height - 2 * margin - 260 * unit || size < 24 * unit) return { rows, size, below, small, tall };
    }
  };
  let shown = -1;
  let page = subs.length ? layout(subs[0]) : null;

  return (time: number) => {
    // Between two lines the last one stays.
    let i = Math.max(shown, 0);
    while (i + 1 < subs.length && subs[i + 1].from <= time) i++;
    const sub = subs[i];
    if (i !== shown && sub) {
      page = layout(sub);
      shown = i;
    }

    c.fillStyle = "#e6ebef";
    c.fillRect(0, 0, width, height);
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.roundRect(margin, margin, width - 2 * margin, height - 2 * margin, 18 * unit);
    c.fill();
    c.textBaseline = "middle";
    const left = margin + pad;
    c.fillStyle = FADED;
    c.font = `500 ${34 * unit}px ${family}`;
    c.fillText(title, left, margin + 80 * unit, room);

    if (sub && page) {
      const { name, color } = speakerOf(sub.cue);
      let y = (height - page.tall) / 2 + 40 * unit;
      c.font = `600 ${46 * unit}px ${family}`;
      c.fillStyle = color;
      c.fillRect(left - 14 * unit, y - 38 * unit, c.measureText(name).width + 28 * unit, 76 * unit);
      c.fillStyle = INK;
      c.fillText(name, left, y);
      y += 130 * unit;

      c.font = `600 ${page.size}px ${family}`;
      const widths = page.rows.map((row) => c.measureText(row).width);
      let read = Math.min(1, Math.max(0, (time - sub.from) / (sub.to - sub.from))) * widths.reduce((a, b) => a + b, 0);
      page.rows.forEach((row, n) => {
        const top = y - page!.size * 0.66;
        c.fillStyle = color;
        c.globalAlpha = 0.32;
        c.fillRect(left, top, widths[n], page!.size * 1.32);
        c.globalAlpha = 1;
        c.fillRect(left, top, Math.min(widths[n], Math.max(0, read)), page!.size * 1.32);
        read -= widths[n];
        c.fillStyle = INK;
        c.fillText(row, left, y);
        y += page!.size * 1.45;
      });
      c.font = `400 ${page.small}px ${family}`;
      c.fillStyle = FADED;
      y += 16 * unit;
      page.below.forEach((row) => {
        c.fillText(row, left, y);
        y += page!.small * 1.5;
      });
    }

    const bottom = height - margin - 80 * unit;
    c.fillStyle = "#cfd7de";
    c.fillRect(left, bottom, room, 8 * unit);
    c.fillStyle = INK;
    c.fillRect(left, bottom, room * Math.min(1, time / duration), 8 * unit);
  };
}
