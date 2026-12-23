import { Mic, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { LANGS, type Lang, MIC, VOICES, type Voice } from "@/lib/script";
import { Dialog } from "./dialog";

const about = (v: Voice) => (v.accent ? `${t(v.gender)}, ${t(v.accent)}` : t(v.gender));

export const voiceName = (id: string) => VOICES.find((v) => v.id === id)?.name ?? t("Giọng của bạn");

export function VoicePicker({ speaker, value, onChange }: { speaker: string; value: string; onChange(voice: string): void }) {
  const [isOpen, setIsOpen] = useState(false);
  const voice = VOICES.find((v) => v.id === value); // none for the user's own voice
  const label = voiceName(value);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t("Đổi giọng của {name}, đang là {voice}", { name: speaker, voice: label })}
        onClick={() => setIsOpen(true)}
        className="mt-3 flex w-full items-baseline justify-between gap-3 rounded-md border border-rule px-3 py-2.5 text-left text-sm hover:border-ink"
      >
        <span>
          <b className="font-semibold">{label}</b> <span className="text-faded">{voice && about(voice)}</span>
        </span>
        <span className="shrink-0 font-medium underline underline-offset-4">{t("Đổi giọng")}</span>
      </button>
      {isOpen && (
        <VoiceDialog speaker={speaker} value={value} onChange={onChange} onClose={() => setIsOpen(false)} />
      )}
    </>
  );
}

export function VoiceDialog({ speaker, value, onChange, onClose }: { speaker: string; value: string; onChange(voice: string): void; onClose(): void }) {
  return (
    <Dialog title={t("Giọng của {name}", { name: speaker })} onClose={onClose}>
      <VoiceList speaker={speaker} current={value} onChange={onChange} />
    </Dialog>
  );
}

function VoiceList({ speaker, current, onChange }: { speaker: string; current: string; onChange(voice: string): void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [first] = useState(() => VOICES.find((v) => v.id === current)?.lang ?? "vi"); // so the list does not jump while choosing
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

  const mine = (
    <label key={MIC} className="mb-5 flex cursor-pointer items-center gap-3 rounded-md border border-rule px-3 py-2.5">
      <input type="radio" name={`voice-${speaker}`} checked={current === MIC} onChange={() => onChange(MIC)} className="size-4 accent-ink" />
      <Mic />
      <span>
        <b className="font-semibold">{t("Giọng của bạn")}</b> <span className="text-sm text-faded">{t("Tự đọc và thu bằng micro. Bản thu ở lại trên máy bạn.")}</span>
      </span>
    </label>
  );
  const others = langs.map((lang) => (
    <fieldset key={lang} className="mb-5 last:mb-0">
      <legend className="mb-1 text-sm font-semibold text-faded">{t(LANGS[lang])}</legend>
      {VOICES.filter((v) => v.lang === lang).map((v) => (
        <div key={v.id} className="flex items-center gap-2 border-b border-rule last:border-0">
          <label className="flex flex-1 cursor-pointer items-center gap-3 py-2.5">
            <input type="radio" name={`voice-${speaker}`} checked={v.id === current} onChange={() => onChange(v.id)} className="size-4 accent-ink" />
            <span>
              <b className="font-semibold">{v.name}</b> <span className="text-sm text-faded">{about(v)}</span>
            </span>
          </label>
          <button
            type="button"
            aria-label={playing === v.id ? t("Dừng nghe thử") : t("Nghe thử giọng {name}", { name: v.name })}
            onClick={() => listen(v.id)}
            className="grid size-10 place-items-center rounded-md border border-rule hover:border-ink"
          >
            {playing === v.id ? <Square className="size-3 fill-current" /> : <Play className="size-3 fill-current" />}
          </button>
        </div>
      ))}
    </fieldset>
  ));
  return [mine, ...others];
}
