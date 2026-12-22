"use client";

import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { SAMPLE_RATE, encodeMp3, encodeWav, join } from "@/lib/audio";
import { type Cue, NARRATOR, VOICES, defaultCast, parseScript } from "@/lib/script";
import { useSpeech } from "@/lib/use-speech";

const MARKERS = ["#ffe14d", "#8debb0", "#ff9fc6", "#8fd0ff", "#ffb672", "#c7b2ff"];
const GAP = 0.35;
const BARS = 140;

const SAMPLE = `Quán cà phê nhỏ, 7 giờ tối. Mưa vừa tạnh.

Lan: Anh đến muộn 15 phút rồi đấy nhé!
Nam: Anh xin lỗi, đường hôm nay đông quá. Em gọi gì chưa?
John: Excuse me, is this seat taken?
Lan: Dạ không, mời anh ngồi ạ.
John: Thank you! This place smells wonderful.`;

type Role = { voice: string; speed: number };
type Clips = Record<string, Float32Array<ArrayBuffer>>;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const megabytes = (bytes: number) => Math.round(bytes / 1e6);

export function Studio() {
  const [script, setScript] = useState(SAMPLE);
  const [edits, setEdits] = useState<Record<string, Partial<Role>>>({
    Lan: { voice: "vi_nu6_nam" },
    Nam: { voice: "vi_nam1_bac" },
    John: { voice: "am_michael" },
  });
  const [clips, setClips] = useState<Clips>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const stopped = useRef(false);
  const { say, download } = useSpeech();

  const cues = useMemo(() => parseScript(script), [script]);
  const cast = useMemo(() => {
    const defaults = defaultCast(cues);
    return Object.fromEntries(
      Object.entries(defaults).map(([name, voice]) => [name, { voice, speed: 1, ...edits[name] }]),
    ) as Record<string, Role>;
  }, [cues, edits]);
  const speakers = Object.keys(cast);
  const markerOf = (speaker: string) => MARKERS[speakers.indexOf(speaker) % MARKERS.length];

  const keyOf = (cue: Cue) => JSON.stringify([cue.text, cast[cue.speaker].voice, cast[cue.speaker].speed]);
  const keys = cues.map(keyOf);
  const missing = cues.filter((_, i) => !clips[keys[i]]);

  /** Read the given lines that have no recording yet. Returns false if it stopped early. */
  async function record(wanted: Cue[]) {
    const todo = [...new Map(wanted.filter((c) => !clips[keyOf(c)]).map((c) => [keyOf(c), c]))];
    setError("");
    stopped.current = false;
    try {
      for (const [i, [key, cue]] of todo.entries()) {
        if (stopped.current) return;
        setProgress({ done: i, total: todo.length });
        setBusyKey(key);
        const audio = await say({ text: cue.text, ...cast[cue.speaker] });
        setClips((c) => ({ ...c, [key]: audio }));
      }
    } catch (e) {
      setError(`${e instanceof Error ? e.message : e} Hãy bấm tạo lại, các câu đã xong vẫn được giữ.`);
    } finally {
      setBusyKey(null);
      setProgress(null);
    }
  }

  const mixKey = missing.length || !cues.length ? "" : keys.join("\n");
  const mix = useMemo(() => {
    if (!mixKey) return null;
    const parts = mixKey.split("\n").map((k) => clips[k]);
    const starts: number[] = [];
    let at = 0;
    for (const part of parts) {
      starts.push(at);
      at += part.length / SAMPLE_RATE + GAP;
    }
    return { audio: join(parts, GAP), starts, lengths: parts.map((p) => p.length / SAMPLE_RATE) };
    // Clips never change once recorded, so the keys say everything.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mixKey]);

  const strokes = useRef<(HTMLElement | null)[]>([]);
  function paint(time: number) {
    mix?.starts.forEach((start, i) => {
      const read = Math.min(1, Math.max(0, (time - start) / mix.lengths[i]));
      const isCurrent = time < start + mix.lengths[i] + GAP;
      strokes.current[i]?.style.setProperty("--read", isCurrent ? `${read * 100}%` : "0%");
    });
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-48 sm:px-6">
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="script-title" className="rounded-md bg-paper p-5 shadow-sm has-[textarea:focus-visible]:ring-2 has-[textarea:focus-visible]:ring-ink sm:p-10">
          <h2 id="script-title" className="font-display text-lg font-bold">
            Kịch bản
          </h2>
          <p id="script-help" className="mt-1 mb-6 text-sm text-faded">
            Viết <b className="font-semibold text-ink">Tên: lời thoại</b> cho từng vai. Dòng không có tên do người kể đọc.
          </p>
          {/* The highlights sit behind a see-through textarea holding the same text. */}
          <div className="relative min-h-80 text-lg leading-9 wrap-break-word whitespace-pre-wrap">
            <div aria-hidden className="text-transparent">
              <Highlights
                script={script}
                cues={cues}
                markerOf={markerOf}
                stateOf={(i) => (keys[i] === busyKey ? "busy" : clips[keys[i]] ? "ready" : undefined)}
                strokes={strokes}
              />
              {"\n"}
            </div>
            <textarea
              aria-labelledby="script-title"
              aria-describedby="script-help"
              value={script}
              onChange={(e) => setScript(e.target.value)}
              spellCheck={false}
              placeholder="Dán kịch bản vào đây…"
              className="absolute inset-0 size-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-faded"
            />
          </div>
        </section>

        <section aria-labelledby="cast-title">
          <h2 id="cast-title" className="mb-3 font-display text-lg font-bold">
            Phân vai
          </h2>
          {speakers.length === 0 && <p className="text-sm text-faded">Các vai sẽ hiện ở đây khi bạn viết kịch bản.</p>}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {speakers.map((name) => (
              <CastMember
                key={name}
                name={name}
                role={cast[name]}
                marker={markerOf(name)}
                firstLine={clips[keyOf(cues.find((c) => c.speaker === name)!)]}
                isBusy={busyKey !== null}
                onChange={(role) => setEdits((e) => ({ ...e, [name]: { ...e[name], ...role } }))}
                onRecord={() => record([cues.find((c) => c.speaker === name)!])}
              />
            ))}
          </ul>
          <p className="mt-4 text-sm text-faded">
            Lần đầu, trình duyệt tải bộ giọng về máy: tiếng Việt 325 MB, tiếng Anh 92 MB. Những lần sau dùng lại bản đã lưu.
          </p>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 bg-ink text-white [&_:focus-visible]:outline-white">
        <div className="mx-auto flex min-h-24 max-w-6xl flex-col justify-center gap-3 px-4 py-4 sm:px-6">
          {error && (
            <p role="alert" className="text-sm text-[#ff9fc6]">
              {error}
            </p>
          )}
          {mix ? (
            <Player key={mixKey} mix={mix} colors={cues.map((c) => markerOf(c.speaker))} onTime={paint} onError={setError} />
          ) : (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {progress ? (
                <button type="button" onClick={() => (stopped.current = true)} className="rounded-md border border-white/50 px-5 py-3 font-semibold hover:bg-white/10">
                  Dừng
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!missing.length}
                  onClick={() => record(cues)}
                  className="rounded-md bg-[#ffe14d] px-5 py-3 font-semibold text-ink hover:bg-[#ffeb85] disabled:opacity-40"
                >
                  {missing.length === cues.length ? "Tạo giọng đọc" : `Tạo tiếp ${missing.length} câu`}
                </button>
              )}
              <Status download={download} progress={progress} lines={cues.length} roles={speakers.length} />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function Status(props: {
  download: { loaded: number; total: number } | null;
  progress: { done: number; total: number } | null;
  lines: number;
  roles: number;
}) {
  const { download, progress, lines, roles } = props;
  if (!progress) return <p className="text-sm text-white/75">{lines ? `${lines} câu, ${roles} vai` : "Chưa có lời thoại nào."}</p>;
  const label = download
    ? `Đang tải giọng: ${megabytes(download.loaded)} / ${megabytes(download.total)} MB`
    : `Đang đọc câu ${progress.done + 1} / ${progress.total}`;
  const ratio = download ? download.loaded / download.total : progress.done / progress.total;
  return (
    <div className="min-w-48 flex-1">
      <p className="mb-2 text-sm tabular-nums">{label}</p>
      <progress aria-label={label} value={ratio || 0} className="block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-white/20 [&::-moz-progress-bar]:bg-[#ffe14d] [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-[#ffe14d]" />
    </div>
  );
}

function Highlights(props: {
  script: string;
  cues: Cue[];
  markerOf(speaker: string): string;
  stateOf(index: number): string | undefined;
  strokes: React.RefObject<(HTMLElement | null)[]>;
}) {
  const { script, cues, markerOf, stateOf, strokes } = props;
  return (
    <>
      {cues.map((cue, i) => {
        const before = script.slice(cues[i - 1]?.end ?? 0, cue.start);
        const nameAt = cue.speaker === NARRATOR ? -1 : before.lastIndexOf(cue.speaker);
        const marker = { "--marker": markerOf(cue.speaker) } as CSSProperties;
        return (
          <span key={i} style={marker}>
            {nameAt < 0 ? (
              before
            ) : (
              <>
                {before.slice(0, nameAt)}
                <mark className="rounded-xs bg-(--marker) text-transparent">{cue.speaker}</mark>
                {before.slice(nameAt + cue.speaker.length)}
              </>
            )}
            <span
              ref={(el) => {
                strokes.current[i] = el;
              }}
              className="stroke"
              data-state={stateOf(i)}
            >
              {cue.text}
            </span>
          </span>
        );
      })}
      {script.slice(cues.at(-1)?.end ?? 0)}
    </>
  );
}

function CastMember(props: {
  name: string;
  role: Role;
  marker: string;
  firstLine: Float32Array | undefined;
  isBusy: boolean;
  onChange(role: Partial<Role>): void;
  onRecord(): void;
}) {
  const { name, role, marker, firstLine, isBusy, onChange, onRecord } = props;
  const label = (v: (typeof VOICES)[number]) => `${v.name} (${v.gender}, ${v.accent})`;

  function play() {
    if (!firstLine) return onRecord();
    const url = URL.createObjectURL(encodeWav(firstLine));
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    void audio.play();
  }

  return (
    <li className="rounded-md bg-paper p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h3 className="min-w-0 truncate rounded-xs px-1.5 font-semibold" style={{ background: marker }}>
          {name}
        </h3>
        <button
          type="button"
          onClick={play}
          disabled={!firstLine && isBusy}
          className="shrink-0 rounded-sm py-1 text-sm font-medium underline decoration-rule underline-offset-4 hover:decoration-ink disabled:opacity-50"
        >
          {firstLine ? "Nghe câu đầu" : "Đọc thử câu đầu"}
        </button>
      </div>
      <select
        aria-label={`Giọng của ${name}`}
        value={role.voice}
        onChange={(e) => onChange({ voice: e.target.value })}
        className="mt-3 w-full rounded-md border border-rule bg-paper px-3 py-2.5 text-sm"
      >
        <optgroup label="Tiếng Việt">
          {VOICES.filter((v) => v.lang === "vi").map((v) => (
            <option key={v.id} value={v.id}>
              {label(v)}
            </option>
          ))}
        </optgroup>
        <optgroup label="Tiếng Anh">
          {VOICES.filter((v) => v.lang === "en").map((v) => (
            <option key={v.id} value={v.id}>
              {label(v)}
            </option>
          ))}
        </optgroup>
      </select>
      <label className="mt-3 flex items-center gap-3 text-sm">
        Tốc độ
        <input
          type="range"
          min={0.7}
          max={1.4}
          step={0.1}
          value={role.speed}
          onChange={(e) => onChange({ speed: Number(e.target.value) })}
          className="min-w-0 flex-1 accent-ink"
        />
        <span className="w-8 text-right tabular-nums">{role.speed.toFixed(1)}×</span>
      </label>
    </li>
  );
}

type Mix = { audio: Float32Array<ArrayBuffer>; starts: number[]; lengths: number[] };

function Player(props: { mix: Mix; colors: string[]; onTime(time: number): void; onError(message: string): void }) {
  const { mix, colors, onTime, onError } = props;
  const audio = useRef<HTMLAudioElement>(null);
  const [time, setTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const duration = mix.audio.length / SAMPLE_RATE;

  useEffect(() => {
    const url = URL.createObjectURL(encodeWav(mix.audio));
    audio.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [mix]);

  const latestOnTime = useRef(onTime);
  useEffect(() => {
    latestOnTime.current = onTime;
  });
  useEffect(() => {
    if (!isPlaying) return;
    let frame = requestAnimationFrame(function tick() {
      latestOnTime.current(audio.current!.currentTime);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);
  useEffect(() => () => latestOnTime.current(-1), []);

  const bars = useMemo(() => {
    const size = mix.audio.length / BARS;
    const peaks = Array.from({ length: BARS }, (_, i) => {
      let peak = 0;
      for (let j = Math.floor(i * size); j < (i + 1) * size; j++) peak = Math.max(peak, Math.abs(mix.audio[j]));
      const cue = mix.starts.findLastIndex((s) => s <= ((i + 0.5) * size) / SAMPLE_RATE);
      return { peak, color: colors[cue] };
    });
    const loudest = Math.max(...peaks.map((p) => p.peak), 0.01);
    return peaks.map((p) => ({ ...p, height: Math.max(4, (p.peak / loudest) * 40) }));
  }, [mix, colors]);

  function seek(to: number) {
    audio.current!.currentTime = to;
    setTime(to);
    onTime(to);
  }

  async function save(format: "mp3" | "wav") {
    setIsSaving(true);
    onError("");
    try {
      const url = URL.createObjectURL(format === "mp3" ? await encodeMp3(mix.audio) : encodeWav(mix.audio));
      const link = document.createElement("a");
      link.href = url;
      link.download = `script-aloud.${format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      onError("Không xuất được tệp. Hãy thử lại hoặc chọn định dạng khác.");
    } finally {
      setIsSaving(false);
    }
  }

  const saveButton = "rounded-md border border-white/50 px-4 py-2.5 text-sm font-semibold hover:bg-white/10 disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <audio
        ref={audio}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => seek(0)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
      />
      <button
        type="button"
        onClick={() => (isPlaying ? audio.current!.pause() : void audio.current!.play())}
        className="w-28 rounded-md bg-[#ffe14d] py-3 font-semibold text-ink hover:bg-[#ffeb85]"
      >
        {isPlaying ? "Tạm dừng" : "Nghe"}
      </button>
      <div className="relative order-last h-11 w-full rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-white sm:order-0 sm:w-auto sm:flex-1">
        <svg aria-hidden viewBox={`0 0 ${BARS} 44`} preserveAspectRatio="none" className="size-full">
          {bars.map((bar, i) => (
            <rect
              key={i}
              x={i + 0.15}
              y={22 - bar.height / 2}
              width={0.7}
              height={bar.height}
              fill={bar.color}
              opacity={(i + 0.5) / BARS <= time / duration ? 1 : 0.4}
            />
          ))}
        </svg>
        <input
          type="range"
          aria-label="Vị trí phát"
          aria-valuetext={`${clock(time)} trên ${clock(duration)}`}
          min={0}
          max={duration}
          step={0.1}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>
      <p className="text-sm tabular-nums">
        {clock(time)} / {clock(duration)}
      </p>
      <div className="ml-auto flex gap-2">
        <button type="button" disabled={isSaving} onClick={() => save("mp3")} className={saveButton}>
          {isSaving ? "Đang xuất…" : "Tải MP3"}
        </button>
        <button type="button" disabled={isSaving} onClick={() => save("wav")} className={saveButton}>
          WAV
        </button>
      </div>
    </div>
  );
}
