import { useEffect, useRef, useState } from "react";
import { LANGS, type Lang, VOICES, type Voice } from "@/lib/script";
import { Dialog } from "./dialog";
import { PlayIcon, StopIcon } from "./icons";

const about = (v: Voice) => (v.accent ? `${v.gender}, ${v.accent}` : v.gender);

export function VoicePicker({ speaker, value, onChange }: { speaker: string; value: string; onChange(voice: string): void }) {
  const [isOpen, setIsOpen] = useState(false);
  const voice = VOICES.find((v) => v.id === value)!;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Đổi giọng của ${speaker}, đang là ${voice.name}`}
        onClick={() => setIsOpen(true)}
        className="mt-3 flex w-full items-baseline justify-between gap-3 rounded-md border border-rule px-3 py-2.5 text-left text-sm hover:border-ink"
      >
        <span>
          <b className="font-semibold">{voice.name}</b> <span className="text-faded">{about(voice)}</span>
        </span>
        <span className="shrink-0 font-medium underline underline-offset-4">Đổi giọng</span>
      </button>
      {isOpen && (
        <Dialog title={`Giọng của ${speaker}`} onClose={() => setIsOpen(false)}>
          <VoiceList speaker={speaker} current={voice} onChange={onChange} />
        </Dialog>
      )}
    </>
  );
}

function VoiceList({ speaker, current, onChange }: { speaker: string; current: Voice; onChange(voice: string): void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [first] = useState(current.lang); // so the list does not jump while choosing
  const langs = [first, ...(Object.keys(LANGS) as Lang[]).filter((l) => l !== first)];

  useEffect(() => () => audio.current?.pause(), []);

  function listen(id: string) {
    audio.current?.pause();
    if (playing === id) return setPlaying(null);
    const sample = new Audio(`/samples/${id}.mp3`);
    const stop = () => setPlaying((p) => (p === id ? null : p));
    sample.onended = stop;
    sample.play().catch(stop);
    audio.current = sample;
    setPlaying(id);
  }

  return langs.map((lang) => (
    <fieldset key={lang} className="mb-5 last:mb-0">
      <legend className="mb-1 text-sm font-semibold text-faded">{LANGS[lang]}</legend>
      {VOICES.filter((v) => v.lang === lang).map((v) => (
        <div key={v.id} className="flex items-center gap-2 border-b border-rule last:border-0">
          <label className="flex flex-1 cursor-pointer items-center gap-3 py-2.5">
            <input type="radio" name={`voice-${speaker}`} checked={v.id === current.id} onChange={() => onChange(v.id)} className="size-4 accent-ink" />
            <span>
              <b className="font-semibold">{v.name}</b> <span className="text-sm text-faded">{about(v)}</span>
            </span>
          </label>
          <button
            type="button"
            aria-label={playing === v.id ? "Dừng nghe thử" : `Nghe thử giọng ${v.name}`}
            onClick={() => listen(v.id)}
            className="grid size-10 place-items-center rounded-md border border-rule hover:border-ink"
          >
            {playing === v.id ? <StopIcon /> : <PlayIcon />}
          </button>
        </div>
      ))}
    </fieldset>
  ));
}
