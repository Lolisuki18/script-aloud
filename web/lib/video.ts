import { SAMPLE_RATE, breathe } from "./audio";
import { UserError, t } from "./i18n";
import type { Subtitle } from "./timeline";

const FPS = 30;
const VIDEO_RATE = 48000; // browsers only encode AAC at 44.1 or 48 kHz

export type Look = {
  /** A sheet of paper, or bare words in the middle or near the bottom. */
  style: "card" | "center" | "bottom";
  image: ImageBitmap | null;
  /** Pictures of the speakers. */
  faces: Record<string, ImageBitmap>;
};
export type Scene = {
  subs: Subtitle[];
  speakerOf(cue: number): { name: string; color: string; face?: ImageBitmap };
  title: string;
  look: Look;
};
type Options = Scene & {
  audio: Float32Array<ArrayBuffer>;
  width: number;
  height: number;
  signal: AbortSignal;
  onProgress(ratio: number): void;
};

/** An MP4 of the script, with each line highlighted as it is read. */
export async function makeVideo({ audio, width, height, signal, onProgress, ...scene }: Options): Promise<Blob> {
  const media = await import("mediabunny");
  const videoCodec = await media.getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width, height });
  const audioCodec = await media.getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 1, sampleRate: VIDEO_RATE });
  if (!videoCodec || !audioCodec) throw new UserError(t("Trình duyệt này không tạo được video. Hãy dùng Chrome hoặc Edge bản mới."));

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
    const draw = painter(canvas, scene, audio.length / SAMPLE_RATE);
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
// Sizes on a picture 1080 pixels wide.
const LABEL = 76;
const FACE = 168;

/** The middle of a picture, in a circle. */
export function drawFace(c: CanvasRenderingContext2D, face: ImageBitmap, x: number, y: number, size: number) {
  const side = Math.min(face.width, face.height);
  c.save();
  c.beginPath();
  c.arc(x + size / 2, y + size / 2, size / 2, 0, 2 * Math.PI);
  c.clip();
  c.drawImage(face, (face.width - side) / 2, (face.height - side) / 2, side, side, x, y, size, size);
  c.restore();
}

/** The still part of every frame. */
function backdrop({ width, height }: HTMLCanvasElement, { style, image }: Look, margin: number, radius: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d", { alpha: false })!;
  const isCard = style === "card";
  c.fillStyle = isCard ? "#e6ebef" : INK;
  c.fillRect(0, 0, width, height);
  if (image) {
    const scale = Math.max(width / image.width, height / image.height);
    const [w, h] = [image.width * scale, image.height * scale];
    c.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  }
  if (isCard) {
    c.fillStyle = image ? "rgb(255 255 255 / 0.92)" : "#ffffff";
    c.beginPath();
    c.roundRect(margin, margin, width - 2 * margin, height - 2 * margin, radius);
    c.fill();
  } else if (image) {
    c.fillStyle = "rgb(0 0 0 / 0.35)"; // so the words stand out from a bright picture
    c.fillRect(0, 0, width, height);
  }
  return canvas;
}

/** Returns a function that draws the frame of one moment. */
export function painter(canvas: HTMLCanvasElement, { subs, speakerOf, title, look }: Scene, duration = 0) {
  const { width, height } = canvas;
  const c = canvas.getContext("2d", { alpha: false })!;
  const unit = Math.min(width, height) / 1080;
  const margin = 72 * unit;
  const isCard = look.style === "card";
  const pad = isCard ? 84 * unit : 0;
  const room = width - 2 * (margin + pad);
  const left = margin + pad;
  const family = getComputedStyle(document.body).fontFamily;
  const still = backdrop(canvas, look, margin, 18 * unit);
  const words = isCard ? { ink: INK, below: FADED } : { ink: "#ffffff", below: "#ffffff" };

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
    const head = (speakerOf(sub.cue).face ? 200 + FACE - LABEL : 200) * unit;
    for (let size = 84 * unit; ; size *= 0.9) {
      const rows = wrap(sub.text, size, 600);
      const small = size * 0.62;
      const below = sub.translation ? wrap(sub.translation, small, 400) : [];
      const tall = rows.length * size * 1.45 + below.length * small * 1.5 + head;
      const fits = tall < (look.style === "bottom" ? height * 0.6 : height - 2 * margin - 260 * unit);
      if (fits || size < 24 * unit) return { rows, size, below, small, tall };
    }
  };
  let shown = -1;
  let page = subs.length ? layout(subs[0]) : null;

  /** Bare words get a dark edge, because the picture behind them can have any colour. */
  const write = (text: string, x: number, y: number, size: number, color: string) => {
    if (!isCard) {
      c.lineJoin = "round";
      c.lineWidth = size * 0.16;
      c.strokeStyle = "rgb(0 0 0 / 0.8)";
      c.strokeText(text, x, y);
    }
    c.fillStyle = color;
    c.fillText(text, x, y);
  };

  return (time: number) => {
    // Between two lines the last one stays.
    let i = Math.max(shown, 0);
    while (i + 1 < subs.length && subs[i + 1].from <= time) i++;
    const sub = subs[i];
    if (i !== shown && sub) {
      page = layout(sub);
      shown = i;
    }

    c.drawImage(still, 0, 0);
    c.textBaseline = "middle";
    if (isCard) {
      c.fillStyle = FADED;
      c.font = `500 ${34 * unit}px ${family}`;
      c.fillText(title, left, margin + 80 * unit, room);
    }

    if (sub && page) {
      const { size, small } = page;
      const { name, color, face } = speakerOf(sub.cue);
      const startOf = (wide: number) => (isCard ? left : (width - wide) / 2);
      // Phone apps cover the lowest part of a video with their own buttons.
      let y = (look.style === "bottom" ? height * (height > width ? 0.82 : 0.9) - page.tall : (height - page.tall) / 2) + 40 * unit;
      c.font = `600 ${46 * unit}px ${family}`;
      const nameWidth = c.measureText(name).width;
      const beside = face ? (FACE + 38) * unit : 0; // the picture, a gap and the edge of the label
      const nameAt = startOf(beside + nameWidth) + beside;
      const taller = face ? ((FACE - LABEL) / 2) * unit : 0;
      y += taller;
      if (face) drawFace(c, face, nameAt - beside, y - (FACE / 2) * unit, FACE * unit);
      c.fillStyle = color;
      c.fillRect(nameAt - 14 * unit, y - (LABEL / 2) * unit, nameWidth + 28 * unit, LABEL * unit);
      c.fillStyle = INK;
      c.fillText(name, nameAt, y);
      y += 130 * unit + taller;

      c.font = `600 ${size}px ${family}`;
      const widths = page.rows.map((row) => c.measureText(row).width);
      let read = Math.min(1, Math.max(0, (time - sub.from) / (sub.to - sub.from))) * widths.reduce((a, b) => a + b, 0);
      page.rows.forEach((row, n) => {
        const x = startOf(widths[n]);
        const top = y - size * 0.66;
        const wide = Math.min(widths[n], Math.max(0, read));
        if (isCard) {
          c.fillStyle = color;
          c.globalAlpha = 0.32;
          c.fillRect(x, top, widths[n], size * 1.32);
          c.globalAlpha = 1;
          c.fillRect(x, top, wide, size * 1.32);
        }
        write(row, x, y, size, words.ink);
        if (!isCard && wide) {
          c.save();
          c.beginPath();
          c.rect(x, top, wide, size * 1.32);
          c.clip();
          c.fillStyle = color;
          c.fillText(row, x, y);
          c.restore();
        }
        read -= widths[n];
        y += size * 1.45;
      });
      c.font = `400 ${small}px ${family}`;
      y += 16 * unit;
      page.below.forEach((row) => {
        write(row, startOf(c.measureText(row).width), y, small, words.below);
        y += small * 1.5;
      });
    }

    if (isCard) {
      const bottom = height - margin - 80 * unit;
      c.fillStyle = "#cfd7de";
      c.fillRect(left, bottom, room, 8 * unit);
      c.fillStyle = INK;
      c.fillRect(left, bottom, duration ? room * Math.min(1, time / duration) : 0, 8 * unit);
    }
  };
}
