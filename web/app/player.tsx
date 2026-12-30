import { Gauge, LoaderCircle, type LucideIcon, Moon, Pause, Play } from "lucide-react";
import { type ReactNode, type Ref, useEffect, useEffectEvent, useImperativeHandle, useMemo, useState } from "react";
import { SAMPLE_RATE, type Tags } from "@/lib/audio";
import { Engine, type Mode } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { RATES, loadPlace, loadRate, savePlace, saveRate } from "@/lib/saved";
import type { Cue } from "@/lib/script";
import { type Clips, type Music, type Step, durationOf, stepAt } from "@/lib/timeline";

const BARS = 140;
const PEAKS_PER_SECOND = 50;

export type PlayerHandle = { playCue(cue: number): void; toggle(): void; skip(by: number): void };

/** When to stop by itself: a time, or the end of the script. */
type Sleep = number | "end" | null;

/** These go on in the next chapter. Someone who would rather not wait is not asked again. */
const visit: { isEager: boolean; sleep: Sleep } = { isEager: false, sleep: null };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const peakCache = new WeakMap<Float32Array, Float32Array>();
function peaksOf(clip: Float32Array): Float32Array {
  let peaks = peakCache.get(clip);
  if (!peaks) {
    const size = SAMPLE_RATE / PEAKS_PER_SECOND;
    peaks = new Float32Array(Math.ceil(clip.length / size));
    for (let i = 0; i < clip.length; i++) peaks[Math.floor(i / size)] = Math.max(peaks[Math.floor(i / size)], Math.abs(clip[i]));
    peakCache.set(clip, peaks);
  }
  return peaks;
}

export function Player(props: {
  ref: Ref<PlayerHandle>;
  /** Of the script, to go on where listening stopped. */
  id: string;
  /** Shown on the lock screen. */
  tags: Tags;
  steps: Step[];
  clips: Clips;
  cues: Cue[];
  colors: string[];
  music: Music | null;
  volume: number;
  isRecording: boolean;
  /** Seconds it takes to make one second of speech, once that is known. */
  slowness: number | undefined;
  /** Playback is starting at this line, so its recording is needed first. */
  onNeed(cue: number): void;
  /** Called on every frame. `cue` is -1 when nothing is playing. */
  onTime(cue: number, ratio: number): void;
  /** Start from the beginning, because the chapter before this one ended. */
  autoPlay: boolean;
  /** `isSleeping` when nothing should play after it. */
  onEnd(isSleeping: boolean): void;
  /** Every line is ready and someone is listening, so there is time for the next chapter. Returns how to stop. */
  onSpare(): () => void;
  children: ReactNode;
}) {
  const { ref, id, tags, steps, clips, cues, colors, music, volume, isRecording, slowness, onNeed, onTime, autoPlay, onEnd, onSpare, children } = props;
  const [engine] = useState(() => new Engine(...loadPlace(id)));
  const [mode, setMode] = useState<Mode>("idle");
  const [time, setTime] = useState(0);
  const [wait, setWait] = useState(0);
  const [isEager, setIsEager] = useState(visit.isEager);
  const [rate, setRate] = useState(loadRate);
  const [sleep, setSleep] = useState(visit.sleep);
  const duration = durationOf(steps);

  useEffect(() => {
    engine.onMode = setMode;
    engine.onPlace = (step, offset) => savePlace(id, step, offset);
    return () => engine.close();
  }, [engine, id]);
  function changeSleep(next: Sleep) {
    visit.sleep = next;
    setSleep(next);
  }
  const onFinish = useEffectEvent(() => {
    const isSleeping = sleep === "end";
    if (isSleeping) changeSleep(null);
    onEnd(isSleeping);
  });
  useEffect(() => {
    engine.onEnd = () => onFinish();
  }, [engine]);
  const onSleep = useEffectEvent(() => {
    engine.pause();
    changeSleep(null);
  });
  useEffect(() => {
    if (typeof sleep !== "number") return;
    const timer = setTimeout(() => onSleep(), sleep - Date.now());
    return () => clearTimeout(timer);
  }, [sleep]);
  useEffect(() => engine.update({ steps, clips, music, volume, slowness, isEager, rate }), [engine, steps, clips, music, volume, slowness, isEager, rate]);
  // Recording was stopped or failed, so the line we wait for is not coming.
  useEffect(() => {
    // Ask the engine, not `mode`: the last line may have arrived and started in this same update.
    if (engine.mode === "waiting" && !isRecording) engine.pause();
  }, [engine, mode, isRecording]);

  useEffect(() => {
    let frame = 0;
    const show = () => {
      const now = engine.time;
      const step = steps[engine.step];
      setWait(engine.mode === "waiting" ? engine.wait : 0);
      setTime((t) => (Math.abs(t - now) < 0.1 && engine.mode === "playing" ? t : now));
      if (step) onTime(step.cue, Math.min(1, Math.max(0, (now - step.start) / step.length)));
      if (engine.mode === "playing") frame = requestAnimationFrame(show);
      else if (engine.mode === "idle" && now === 0) onTime(-1, 0);
    };
    show();
    return () => cancelAnimationFrame(frame);
  }, [engine, mode, steps, slowness, isEager, rate, onTime]);

  const isSpare = mode === "playing" && steps.every((s) => clips[s.key]);
  const startSpare = useEffectEvent(onSpare);
  useEffect(() => {
    if (isSpare) return startSpare();
  }, [isSpare]);

  function play(step: number, offset?: number) {
    engine.play(step, offset);
    if (steps.some((s) => !clips[s.key])) onNeed(steps[step]?.cue ?? 0);
  }
  const onStart = useEffectEvent(() => play(0, 0));
  useEffect(() => {
    if (autoPlay) onStart();
  }, [autoPlay]);
  const toggle = () => (mode === "idle" ? play(engine.step) : engine.pause());
  function seek(to: number) {
    engine.seek(to);
    if (engine.mode === "waiting") onNeed(steps[engine.step].cue);
    setTime(engine.time);
    showPosition();
  }
  function skip(by: number) {
    const step = steps[Math.min(steps.length - 1, Math.max(0, engine.step + by))];
    if (step) seek(step.start - step.gap);
  }

  useImperativeHandle(ref, () => ({
    toggle,
    playCue: (cue) => play(Math.max(0, steps.findIndex((s) => s.cue === cue)), 0),
    skip,
  }));

  // The buttons on the lock screen, the keyboard and headphones.
  function showPosition() {
    navigator.mediaSession?.setPositionState({ duration, playbackRate: rate, position: Math.min(engine.time, duration) });
  }
  const onButton = useEffectEvent(({ action, seekTime }: MediaSessionActionDetails) => {
    if (action === "previoustrack") skip(-1);
    else if (action === "nexttrack") skip(1);
    else if (action === "seekto") seek(seekTime ?? 0);
    else if ((action === "play") === (mode === "idle")) toggle();
  });
  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session) return;
    const actions = ["play", "pause", "previoustrack", "nexttrack", "seekto"] as const;
    for (const action of actions) session.setActionHandler(action, (details) => onButton(details));
    return () => {
      for (const action of actions) session.setActionHandler(action, null);
      session.metadata = null;
    };
  }, []);
  useEffect(() => {
    if (!navigator.mediaSession) return;
    const artwork = [{ src: "/icon-512.png", sizes: "512x512", type: "image/png" }];
    navigator.mediaSession.metadata = new MediaMetadata({ title: tags.title, album: tags.album, artist: "ScriptAloud", artwork });
  }, [tags.title, tags.album]);
  const onPlayback = useEffectEvent(showPosition);
  useEffect(() => {
    if (navigator.mediaSession) navigator.mediaSession.playbackState = mode === "idle" ? "paused" : "playing";
    onPlayback();
  }, [mode, duration, rate]);

  const bars = useMemo(() => {
    const size = duration / BARS;
    const raw = Array.from({ length: BARS }, (_, i) => {
      const from = i * size;
      const step = steps[stepAt(steps, from + size / 2)];
      const clip = step && clips[step.key];
      if (!clip) return { peak: 0, color: "#ffffff" };
      const peaks = peaksOf(clip);
      let peak = 0;
      const first = Math.max(0, Math.floor((from - step.start) * PEAKS_PER_SECOND));
      const last = Math.min(peaks.length, (from + size - step.start) * PEAKS_PER_SECOND);
      for (let k = first; k < last; k++) peak = Math.max(peak, peaks[k]);
      return { peak: peak * (step.volume ?? 1), color: colors[step.cue] };
    });
    const loudest = Math.max(...raw.map((b) => b.peak), 0.01);
    return raw.map((b) => ({ color: b.color, height: Math.max(4, (b.peak / loudest) * 40) }));
  }, [steps, clips, colors, duration]);

  const current = mode === "idle" ? undefined : cues[steps[stepAt(steps, time)]?.cue];
  return (
    <>
      {current?.translation && (
        <p className="text-center text-balance">
          <span className="font-semibold">{current.text}</span>
          <br />
          <span className="text-white/75">{current.translation}</span>
        </p>
      )}
      {wait > 5 && Number.isFinite(wait) && (
        <p className="flex flex-wrap items-center gap-x-4 text-sm">
          {wait < 60 ? t("Chờ chưa đến 1 phút để nghe liền mạch.") : t("Chờ khoảng {n} phút để nghe liền mạch.", { n: Math.round(wait / 60) })}
          <button
            type="button"
            onClick={() => {
              visit.isEager = true;
              setIsEager(true);
            }}
            className="font-medium underline underline-offset-4"
          >
            {t("Nghe luôn")}
          </button>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-5 sm:gap-y-3">
        <button type="button" onClick={toggle} className="flex w-28 items-center justify-center gap-2 rounded-md bg-[#ffe14d] py-2.5 text-sm sm:w-36 sm:py-3 sm:text-base font-semibold text-[#16212c] hover:bg-[#ffeb85]">
          {mode === "idle" ? <Play className="fill-current" /> : mode === "waiting" ? <LoaderCircle className="motion-safe:animate-spin" /> : <Pause className="fill-current" />}
          {mode === "idle" ? t("Nghe") : mode === "waiting" ? t("Đang chờ…") : t("Tạm dừng")}
        </button>
        <div className="relative order-first h-7 w-full rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-white sm:order-0 sm:h-11 sm:w-auto sm:flex-1">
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
            aria-label={t("Vị trí phát")}
            aria-valuetext={t("{time} trên {total}", { time: clock(time), total: clock(duration) })}
            min={0}
            max={duration}
            step={0.1}
            value={time}
            onChange={(e) => seek(Number(e.target.value))}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </div>
        <p className="text-xs tabular-nums sm:text-sm">
          {clock(time)} / {clock(duration)}
        </p>
        <div className="flex gap-3">
          <Setting
            Icon={Gauge}
            label={t("Tốc độ nghe")}
            hint={t("Chỉ đổi khi nghe, tệp tải về giữ tốc độ cũ")}
            value={String(rate)}
            options={RATES.map((r) => [String(r), `${r}×`])}
            onChange={(value) => {
              setRate(Number(value));
              saveRate(Number(value));
            }}
          />
          <Setting
            Icon={Moon}
            label={t("Hẹn giờ tắt")}
            value={String(sleep ?? "")}
            options={[
              ["", t("Không hẹn")],
              ...(typeof sleep === "number" ? [[String(sleep), t("Tắt lúc {time}", { time: new Date(sleep).toLocaleTimeString("sv", { hour: "2-digit", minute: "2-digit" }) })]] : []),
              ...[15, 30, 60].map((n) => [String(n), t("{n} phút", { n })]),
              ["end", t("Khi hết bài")],
            ]}
            onChange={(value) => changeSleep(value === "end" ? value : value ? Date.now() + Number(value) * 60_000 : null)}
          />
        </div>
        <div className="ml-auto flex gap-2">{children}</div>
      </div>
    </>
  );
}

function Setting(props: { Icon: LucideIcon; label: string; hint?: string; value: string; options: string[][]; onChange(value: string): void }) {
  const { Icon, label, hint, value, options, onChange } = props;
  return (
    <label title={hint ?? label} className="flex items-center gap-1.5 text-xs sm:text-sm">
      <Icon />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="field-sizing-content cursor-pointer rounded-sm bg-transparent py-2 text-white [&>option]:bg-[#16212c]">
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
