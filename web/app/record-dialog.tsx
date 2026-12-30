import { ChevronLeft, ChevronRight, Mic, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { decodeMusic, encodeWav, tidyVoice } from "@/lib/audio";
import { t } from "@/lib/i18n";
import { explain } from "@/lib/report";
import type { Clips } from "@/lib/timeline";
import { Dialog } from "./dialog";
import { Report } from "./report";

/** Read the lines of one role into the microphone, one at a time. */
export function RecordDialog(props: {
  speaker: string;
  lines: { key: string; text: string }[];
  clips: Clips;
  onRecorded(key: string, audio: Float32Array<ArrayBuffer>): Promise<void>;
  onClose(): void;
}) {
  const { speaker, lines, clips, onRecorded, onClose } = props;
  const [at, setAt] = useState(() => Math.max(0, lines.findIndex((l) => !clips[l.key])));
  const [phase, setPhase] = useState<"idle" | "recording" | "saving">("idle");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder>(null);
  const microphone = useRef<MediaStream>(null);
  const listening = useRef<HTMLAudioElement>(null);
  const isClosed = useRef(false);
  const { key, text } = lines[at];
  const clip = clips[key];

  useEffect(() => {
    isClosed.current = false;
    return () => {
      isClosed.current = true;
      listening.current?.pause();
      if (recorder.current) recorder.current.onstop = null;
      microphone.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function start() {
    setError("");
    listening.current?.pause();
    setPhase("saving"); // until the microphone is on
    try {
      microphone.current ??= await navigator.mediaDevices.getUserMedia({ audio: true });
      if (isClosed.current) return microphone.current.getTracks().forEach((track) => track.stop());
      const parts: Blob[] = [];
      const next = new MediaRecorder(microphone.current);
      next.ondataavailable = (e) => parts.push(e.data);
      next.onstop = () => void keep(new Blob(parts, { type: next.mimeType }));
      next.start();
      recorder.current = next;
      setPhase("recording");
    } catch (e) {
      setPhase("idle");
      setError(explain(t("Không dùng được micro. Hãy cho phép trang này dùng micro trong trình duyệt rồi thử lại."), e));
    }
  }

  async function keep(sound: Blob) {
    setPhase("saving");
    try {
      const voice = tidyVoice(await decodeMusic(sound));
      if (voice) await onRecorded(key, voice);
      else setError(t("Không nghe thấy gì. Hãy kiểm tra micro rồi thu lại."));
    } catch (e) {
      setError(explain(t("Không lưu được câu này. Hãy thu lại."), e));
    }
    setPhase("idle");
  }

  function listen() {
    listening.current?.pause();
    const url = URL.createObjectURL(encodeWav(clip));
    const audio = new Audio(url);
    audio.onended = audio.onpause = () => URL.revokeObjectURL(url);
    void audio.play();
    listening.current = audio;
  }

  function go(to: number) {
    listening.current?.pause();
    setError("");
    setAt(to);
  }

  const button = "inline-flex items-center gap-2 rounded-md border border-ink px-4 py-2.5 text-sm font-semibold hover:bg-desk disabled:opacity-40";
  const done = lines.filter((l) => clips[l.key]).length;
  return (
    <Dialog title={t("Thu giọng cho {name}", { name: speaker })} onClose={onClose}>
      <p className="text-sm text-faded tabular-nums">
        {t("Câu {at} / {total}, đã thu {done}", { at: at + 1, total: lines.length, done })}
      </p>
      <p className="my-6 min-h-24 text-2xl leading-snug font-semibold text-balance">{text}</p>
      {error && (
        <p role="alert" className="mb-4 text-sm font-medium text-alert">
          {error}
          <Report error={error} />
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={phase === "saving"}
          onClick={() => (phase === "recording" ? recorder.current!.stop() : start())}
          className={`inline-flex min-w-32 items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold text-[#16212c] disabled:opacity-60 ${phase === "recording" ? "bg-[#ff9fc6]" : "bg-[#ffe14d] hover:bg-[#ffeb85]"}`}
        >
          {phase === "recording" ? <Square className="fill-current" /> : <Mic />}
          {phase === "recording" ? t("Dừng và lưu") : clip ? t("Thu lại") : t("Thu câu này")}
        </button>
        <button type="button" disabled={!clip || phase !== "idle"} onClick={listen} className={button}>
          <Volume2 />
          {t("Nghe lại")}
        </button>
      </div>
      <p role="status" className="mt-3 h-5 text-sm font-medium">
        {phase === "recording" && t("Đang thu, hãy đọc câu ở trên.")}
      </p>
      <div className="mt-4 flex justify-between gap-2 border-t border-rule pt-4">
        <button type="button" disabled={at === 0 || phase !== "idle"} onClick={() => go(at - 1)} className={button}>
          <ChevronLeft />
          {t("Câu trước")}
        </button>
        <button type="button" disabled={at === lines.length - 1 || phase !== "idle"} onClick={() => go(at + 1)} className={button}>
          {t("Câu sau")}
          <ChevronRight />
        </button>
      </div>
    </Dialog>
  );
}
