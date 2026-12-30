import { LoaderCircle, Mic, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { encodeWav } from "@/lib/audio";
import { t } from "@/lib/i18n";
import { explain } from "@/lib/report";
import { LANGS, type Lang, MIC, VOICES, type Voice } from "@/lib/script";
import { Dialog } from "./dialog";
import { Report } from "./report";

/** A line of the role, to hear a voice say it. `make` gives null if the user would rather not download the voice. */
export type Trial = { text: string; make(voice: string): Promise<Float32Array | null> };

const about = (v: Voice) => (v.accent ? `${t(v.gender)}, ${t(v.accent)}` : t(v.gender));

export const voiceName = (id: string) => VOICES.find((v) => v.id === id)?.name ?? t("Giọng của bạn");

export function VoicePicker({ speaker, value, trial, onChange }: { speaker: string; value: string; trial?: Trial; onChange(voice: string): void }) {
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
        <VoiceDialog speaker={speaker} value={value} trial={trial} onChange={onChange} onClose={() => setIsOpen(false)} />
      )}
    </>
  );
}

export function VoiceDialog({ speaker, value, trial, onChange, onClose }: { speaker: string; value: string; trial?: Trial; onChange(voice: string): void; onClose(): void }) {
  return (
    <Dialog title={t("Giọng của {name}", { name: speaker })} onClose={onClose}>
      <VoiceList speaker={speaker} current={value} trial={trial} onChange={onChange} />
    </Dialog>
  );
}

function VoiceList({ speaker, current, trial, onChange }: { speaker: string; current: string; trial?: Trial; onChange(voice: string): void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [isOwnLine, setIsOwnLine] = useState(false);
  const [isMaking, setIsMaking] = useState(false);
  const [error, setError] = useState("");
  const wanted = useRef<string>(null); // the voice asked for last, because making a line takes a while
  const [first] = useState(() => VOICES.find((v) => v.id === current)?.lang ?? "vi"); // so the list does not jump while choosing
  const langs = [first, ...(Object.keys(LANGS) as Lang[]).filter((l) => l !== first)];

  function silence() {
    wanted.current = null;
    audio.current?.pause();
    setPlaying(null);
    setIsMaking(false);
  }
  useEffect(
    () => () => {
      wanted.current = null;
      audio.current?.pause();
    },
    [],
  );

  async function listen(id: string) {
    const isStop = playing === id;
    silence();
    setError("");
    if (isStop) return;
    wanted.current = id;
    setPlaying(id);
    let url = `/samples/${id}.mp3`;
    if (isOwnLine && trial) {
      setIsMaking(true);
      try {
        const line = await trial.make(id);
        if (wanted.current !== id) return;
        if (!line) return silence();
        url = URL.createObjectURL(encodeWav(line));
      } catch (e) {
        if (wanted.current !== id) return;
        silence();
        return setError(explain(t("Không tạo được câu nghe thử. Hãy thử lại."), e));
      }
      setIsMaking(false);
    }
    const sample = new Audio(url);
    const stop = () => {
      if (audio.current === sample) silence();
    };
    sample.onended = stop;
    audio.current = sample;
    sample.play().catch(stop);
  }

  const chooser = trial && (
    <fieldset key="line" className="mb-4 text-sm">
      <legend className="mb-1.5 font-semibold">{t("Nghe thử bằng")}</legend>
      <div className="flex w-fit rounded-md border border-rule p-1">
        {[false, true].map((own) => (
          <label key={String(own)} className="cursor-pointer rounded-sm px-3 py-1.5 font-medium has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
            <input
              type="radio"
              name="trial"
              checked={isOwnLine === own}
              onChange={() => {
                silence();
                setIsOwnLine(own);
              }}
              className="sr-only"
            />
            {own ? t("Câu của {name}", { name: speaker }) : t("Câu mẫu")}
          </label>
        ))}
      </div>
      {isOwnLine && (
        <p className="mt-2 text-faded">
          “{trial.text}” {t("Lần đầu nghe mỗi giọng phải chờ vài giây.")}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 font-medium text-alert">
          {error}
          <Report error={error} />
        </p>
      )}
    </fieldset>
  );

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
            {playing === v.id && isMaking ? <LoaderCircle className="motion-safe:animate-spin" /> : playing === v.id ? <Square className="size-3 fill-current" /> : <Play className="size-3 fill-current" />}
          </button>
        </div>
      ))}
    </fieldset>
  ));
  return [chooser, mine, ...others];
}
