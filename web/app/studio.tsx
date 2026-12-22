"use client";

import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { decodeMusic } from "@/lib/audio";
import { castDialogue, defaultCast } from "@/lib/casting";
import { SAMPLES } from "@/lib/samples";
import { type Role, type Work, loadWork, saveWork, titleOf } from "@/lib/saved";
import { type Cue, NARRATOR, VOICES, applyReadings, chapters, parseReadings, parseScript } from "@/lib/script";
import { type Music, buildSteps } from "@/lib/timeline";
import { type Progress, useRecorder } from "@/lib/use-recorder";
import type { useSpeech } from "@/lib/use-speech";
import { ExportDialog, type Take, saveMp3 } from "./export-dialog";
import { PlayIcon } from "./icons";
import { Player, type PlayerHandle } from "./player";
import { VoicePicker } from "./voice-picker";

const MARKERS = ["#ffe14d", "#8debb0", "#ff9fc6", "#8fd0ff", "#ffb672", "#c7b2ff"];
const SLOW = 0.75;

const megabytes = (bytes: number) => Math.round(bytes / 1e6);

export function Studio(props: { id: string; speech: ReturnType<typeof useSpeech>; onTitle(title: string): void }) {
  const { id, speech, onTitle } = props;
  const [work, setWork] = useState(() => loadWork(id));
  const { name, script, oneVoice, edits, readings, gap, study } = work;
  const change = (part: Partial<Work>) => setWork((w) => ({ ...w, ...part }));
  const [music, setMusic] = useState<Music | null>(null);
  const [volume, setVolume] = useState(0.3);
  const [castNote, setCastNote] = useState<{ text: string; before?: string } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [isSaved, setIsSaved] = useState(true);
  const title = titleOf(work);
  useEffect(() => {
    setIsSaved(saveWork(id, work)); // eslint-disable-line react-hooks/set-state-in-effect -- the answer comes from storage
  }, [id, work]);
  useEffect(() => onTitle(title)); // cheap: the parent ignores a title it already has

  const cues = useMemo(() => parseScript(script, oneVoice), [script, oneVoice]);
  const cast = useMemo(() => {
    const defaults = defaultCast(cues, VOICES);
    return Object.fromEntries(
      Object.entries(defaults).map(([speaker, voice]) => [speaker, { voice, speed: 1, ...edits[speaker] }]),
    ) as Record<string, Role>;
  }, [cues, edits]);
  const requests = useMemo(() => {
    const map = parseReadings(readings);
    return cues.map((cue) => {
      const { voice, speed } = cast[cue.speaker];
      return { text: applyReadings(cue.text, map), voice, speed: study.slow ? speed * SLOW : speed };
    });
  }, [cues, cast, readings, study.slow]);
  const keys = useMemo(() => requests.map((r) => JSON.stringify(r)), [requests]);
  const { clips, busyKey, progress, error, setError, record, stop } = useRecorder(speech.say, keys, requests);
  const steps = useMemo(() => buildSteps(cues, keys, clips, gap, study), [cues, keys, clips, gap, study]);

  const speakers = Object.keys(cast);
  const markerOf = (speaker: string) => MARKERS[speakers.indexOf(speaker) % MARKERS.length];
  const colors = useMemo(() => {
    const names = Object.keys(cast);
    return cues.map((c) => MARKERS[names.indexOf(c.speaker) % MARKERS.length]);
  }, [cues, cast]);
  const chapterCount = useMemo(() => chapters(script, cues).length, [script, cues]);

  function castScript() {
    const { script: next, found } = castDialogue(script);
    if (!found) return setCastNote({ text: "Không thấy lời thoại nào. Cả đoạn sẽ do người kể đọc." });
    if (next === script) return setCastNote({ text: "Kịch bản đã được phân vai sẵn." });
    setCastNote({ text: `Đã phân vai ${found} câu thoại. Hãy xem lại tên từng vai.`, before: script });
    change({ script: next });
  }

  async function pickMusic(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      setMusic({ name: file.name, audio: await decodeMusic(file) });
    } catch {
      setError("Không mở được tệp nhạc này. Hãy thử tệp MP3 hoặc WAV khác.");
    }
  }

  // The script can change while its last lines are recorded, so an export reads the newest one.
  const latest = useRef({ title, script, cues, keys, gap, study, music, volume, colorOf: markerOf });
  useEffect(() => {
    latest.current = { title, script, cues, keys, gap, study, music, volume, colorOf: markerOf };
  });
  async function getTake(): Promise<Take | null> {
    const ready = await record();
    if (!ready) return null;
    const { cues, keys, gap, study, ...rest } = latest.current;
    return { ...rest, cues, clips: ready, steps: buildSteps(cues, keys, ready, gap, study) };
  }
  async function quickSave() {
    setIsSaving(true);
    try {
      const take = await getTake();
      if (take) await saveMp3(take);
    } catch {
      setError("Không xuất được tệp. Hãy thử lại hoặc chọn định dạng khác.");
    } finally {
      setIsSaving(false);
    }
  }

  const player = useRef<PlayerHandle>(null);
  const sheet = useRef<HTMLTextAreaElement>(null);
  const strokes = useRef<(HTMLElement | null)[]>([]);
  const painted = useRef(-1);
  const paint = useCallback((cue: number, ratio: number) => {
    if (cue !== painted.current) {
      strokes.current[painted.current]?.style.setProperty("--read", "0%");
      painted.current = cue;
      const box = strokes.current[cue]?.getBoundingClientRect();
      // Follow the reading, unless someone is typing.
      if (box && (box.top < 0 || box.bottom > innerHeight - 160) && document.activeElement !== sheet.current && ratio > 0)
        strokes.current[cue]!.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    strokes.current[cue]?.style.setProperty("--read", `${ratio * 100}%`);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        const caret = sheet.current!.selectionStart;
        const cue = cues.findIndex((c) => c.end >= caret);
        if (cues.length) player.current?.playCue(cue < 0 ? cues.length - 1 : cue);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement;
      const isSlider = target.matches("input[type=range]");
      if (target.closest("input, textarea, select, button, summary, a") && !(isSlider && e.key === " ")) return;
      if (e.key === " ") player.current?.toggle();
      else if (e.key === "ArrowLeft") player.current?.skip(-1);
      else if (e.key === "ArrowRight") player.current?.skip(1);
      else return;
      e.preventDefault();
    }
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [cues]);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-48 sm:px-6">
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-label="Kịch bản" className="rounded-md bg-paper py-5 pr-5 pl-10 shadow-sm has-[#script:focus-visible]:ring-2 has-[#script:focus-visible]:ring-ink sm:p-10 sm:pl-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              aria-label="Tên bài"
              value={name}
              placeholder={title}
              onChange={(e) => change({ name: e.target.value })}
              className="w-full min-w-0 rounded-sm bg-transparent sm:w-auto sm:flex-1 font-display text-lg font-bold placeholder:text-ink"
            />
            <fieldset className="flex rounded-md border border-rule p-1 text-sm">
              <legend className="sr-only">Cách đọc</legend>
              {[false, true].map((one) => (
                <label
                  key={String(one)}
                  className="cursor-pointer rounded-sm px-3 py-1.5 font-medium has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
                >
                  <input type="radio" name="mode" checked={oneVoice === one} onChange={() => change({ oneVoice: one })} className="sr-only" />
                  {one ? "Một giọng" : "Nhiều vai"}
                </label>
              ))}
            </fieldset>
          </div>
          <p id="script-help" className="mt-3 text-sm text-faded">
            {oneVoice ? (
              "Dán bài viết, truyện hay ghi chú. Một giọng đọc hết từ đầu đến cuối."
            ) : (
              <>
                Viết <b className="font-semibold text-ink">Tên: lời thoại</b> cho từng vai, hoặc dán đoạn hội thoại rồi bấm Tự phân vai.
                Dòng không có tên do người kể đọc.
              </>
            )}{" "}
            Thêm <b className="font-semibold text-ink">[nghỉ 2s]</b> để dừng lâu hơn.
          </p>
          {!script.trim() && (
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              Thử bài mẫu:
              {Object.entries(SAMPLES).map(([label, sample]) => (
                <button key={label} type="button" onClick={() => change({ ...sample, oneVoice: false })} className="font-medium underline underline-offset-4">
                  {label}
                </button>
              ))}
            </p>
          )}
          <div className={`mt-3 mb-6 flex-wrap items-center gap-x-4 gap-y-2 text-sm ${oneVoice ? "hidden" : "flex"}`}>
            <button type="button" onClick={castScript} className="rounded-md border border-ink px-4 py-2 font-semibold hover:bg-desk">
              Tự phân vai
            </button>
            <p role="status">{castNote?.text}</p>
            {castNote?.before !== undefined && (
              <button
                type="button"
                onClick={() => {
                  change({ script: castNote.before });
                  setCastNote(null);
                }}
                className="font-medium underline underline-offset-4"
              >
                Hoàn tác
              </button>
            )}
          </div>
          {/* The highlights sit behind a see-through textarea holding the same text. */}
          <div className="relative min-h-80 text-lg leading-9 wrap-break-word whitespace-pre-wrap">
            <div aria-hidden className="text-transparent">
              <Highlights
                script={script}
                cues={cues}
                markerOf={markerOf}
                stateOf={(i) => (keys[i] === busyKey ? "busy" : clips[keys[i]] ? "ready" : undefined)}
                strokes={strokes}
                onPlay={(cue) => player.current?.playCue(cue)}
              />
              {"\n"}
            </div>
            <textarea
              id="script"
              ref={sheet}
              aria-label="Kịch bản"
              aria-describedby="script-help"
              value={script}
              onChange={(e) => {
                change({ script: e.target.value });
                setCastNote(null);
              }}
              spellCheck={false}
              placeholder="Dán đoạn văn, truyện hay kịch bản vào đây…"
              className="absolute inset-0 size-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-faded"
            />
          </div>
        </section>

        <section aria-labelledby="cast-title">
          <h2 id="cast-title" className="mb-3 font-display text-lg font-bold">
            {oneVoice ? "Giọng đọc" : "Phân vai"}
          </h2>
          {speakers.length === 0 && <p className="text-sm text-faded">Giọng đọc sẽ hiện ở đây khi có chữ để đọc.</p>}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {speakers.map((speaker) => (
              <CastMember
                key={speaker}
                name={speaker}
                role={cast[speaker]}
                marker={markerOf(speaker)}
                onChange={(role) => change({ edits: { ...edits, [speaker]: { ...edits[speaker], ...role } } })}
              />
            ))}
          </ul>
          <div className="mt-6 divide-y divide-rule border-y border-rule">
            <Option title="Khoảng nghỉ giữa các câu">
              <label className="flex items-center gap-3">
                <span className="sr-only">Khoảng nghỉ</span>
                <input type="range" min={0} max={2} step={0.05} value={gap} onChange={(e) => change({ gap: Number(e.target.value) })} className="min-w-0 flex-1 accent-ink" />
                <span className="w-14 text-right tabular-nums">{gap.toFixed(2)} s</span>
              </label>
            </Option>
            <Option title="Học ngoại ngữ">
              <label className="flex items-center justify-between gap-3">
                Đọc mỗi câu
                <select
                  value={study.repeat}
                  onChange={(e) => change({ study: { ...study, repeat: Number(e.target.value) } })}
                  className="rounded-md border border-rule bg-paper px-3 py-2"
                >
                  {[1, 2, 3, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} lần
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-3 flex items-center gap-3">
                <input type="checkbox" checked={study.shadow} onChange={(e) => change({ study: { ...study, shadow: e.target.checked } })} className="size-4 accent-ink" />
                Chừa thời gian để nói theo
              </label>
              <label className="mt-3 flex items-center gap-3">
                <input type="checkbox" checked={study.slow} onChange={(e) => change({ study: { ...study, slow: e.target.checked } })} className="size-4 accent-ink" />
                Đọc chậm
              </label>
              <p className="mt-3 text-faded">
                Viết <b className="font-semibold text-ink">câu gốc // bản dịch</b> để hiện bản dịch khi nghe, trong phụ đề và video. Bản dịch không được đọc.
              </p>
            </Option>
            <Option title="Cách đọc riêng">
              <label>
                <span className="text-faded">Mỗi dòng một từ, dùng cho tên riêng và từ viết tắt.</span>
                <textarea
                  value={readings}
                  onChange={(e) => change({ readings: e.target.value })}
                  rows={4}
                  spellCheck={false}
                  placeholder={"OpenAI = âu pen ây ai\nKPI = ca pi ai"}
                  className="mt-2 w-full rounded-md border border-rule bg-paper p-3 placeholder:text-faded focus-visible:border-ink"
                />
              </label>
            </Option>
            <Option title="Nhạc nền">
              <input
                type="file"
                accept="audio/*"
                aria-label="Chọn tệp nhạc nền"
                onChange={(e) => pickMusic(e.target.files?.[0])}
                className="w-full file:mr-3 file:rounded-md file:border file:border-solid file:border-ink file:bg-transparent file:px-3 file:py-2 file:font-semibold"
              />
              {music ? (
                <>
                  <label className="mt-3 flex items-center gap-3">
                    Âm lượng
                    <input type="range" min={0.05} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="min-w-0 flex-1 accent-ink" />
                    <span className="w-10 text-right tabular-nums">{Math.round(volume * 100)}%</span>
                  </label>
                  <button type="button" onClick={() => setMusic(null)} className="mt-2 font-medium underline underline-offset-4">
                    Bỏ nhạc {music.name}
                  </button>
                </>
              ) : (
                <p className="mt-2 text-faded">Nhạc tự lặp lại và nhỏ đi khi có người nói.</p>
              )}
            </Option>
          </div>
          <p className="mt-4 text-sm text-faded">
            Lần đầu, trình duyệt tải bộ giọng về máy: tiếng Việt 325 MB, tiếng Anh 92 MB, các tiếng khác 110 MB. Những lần sau dùng lại bản đã lưu.
          </p>
          <p className="mt-3 hidden text-sm text-faded lg:block">
            Phím tắt: phím cách để nghe hoặc dừng, ← → để chuyển câu, Ctrl+Enter để nghe từ chỗ con trỏ.
          </p>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 bg-bar text-white [&_:focus-visible]:outline-white">
        <div className="mx-auto flex min-h-24 max-w-6xl flex-col justify-center gap-3 px-4 py-4 sm:px-6">
          {(error || !isSaved) && (
            <p role="alert" className="text-sm text-[#ff9fc6]">
              {error || "Trình duyệt không còn chỗ lưu, nên bài này sẽ mất khi đóng trang. Hãy xóa bớt bài cũ."}
            </p>
          )}
          {progress && <Status download={speech.download} progress={progress} onStop={stop} />}
          {cues.length ? (
            <Player
              ref={player}
              steps={steps}
              clips={clips}
              cues={cues}
              colors={colors}
              music={music}
              volume={volume}
              isRecording={!!progress}
              onNeed={record}
              onTime={paint}
            >
              <button type="button" disabled={isSaving} onClick={quickSave} className={saveButton}>
                {isSaving ? "Đang xuất…" : "Tải MP3"}
              </button>
              <button type="button" aria-haspopup="dialog" onClick={() => setIsExporting(true)} className={saveButton}>
                Xuất khác
              </button>
            </Player>
          ) : (
            <p className="text-sm text-white/75">Chưa có chữ nào để đọc.</p>
          )}
        </div>
      </div>
      {isExporting && (
        <ExportDialog roles={speakers.length} chapterCount={chapterCount} getTake={getTake} onClose={() => setIsExporting(false)} />
      )}
    </main>
  );
}

const saveButton = "rounded-md border border-white/50 px-4 py-2.5 text-sm font-semibold hover:bg-white/10 disabled:opacity-50";

function Option({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between py-1 font-semibold">
        {title}
        <span aria-hidden className="text-lg leading-none group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="pt-3 pb-1">{children}</div>
    </details>
  );
}

function Status(props: { download: { loaded: number; total: number } | null; progress: Progress; onStop(): void }) {
  const { download, progress, onStop } = props;
  const { done, total, secondsLeft } = progress;
  const left =
    secondsLeft === undefined ? "" : secondsLeft < 60 ? ", còn chưa đến 1 phút" : `, còn khoảng ${Math.round(secondsLeft / 60)} phút`;
  const label = download
    ? `Đang tải giọng: ${megabytes(download.loaded)} / ${megabytes(download.total)} MB`
    : `Đang tạo câu ${done + 1} / ${total}${left}`;
  const ratio = download ? download.loaded / download.total : done / total;
  return (
    <div className="flex items-center gap-4 text-sm">
      <p className="tabular-nums">{label}</p>
      <progress aria-label={label} value={ratio || 0} className="block h-1.5 min-w-0 flex-1 appearance-none overflow-hidden rounded-full bg-white/20 [&::-moz-progress-bar]:bg-[#ffe14d] [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-[#ffe14d]" />
      <button type="button" onClick={onStop} className="font-medium underline underline-offset-4">
        Dừng tạo
      </button>
    </div>
  );
}

function Highlights(props: {
  script: string;
  cues: Cue[];
  markerOf(speaker: string): string;
  stateOf(index: number): string | undefined;
  strokes: React.RefObject<(HTMLElement | null)[]>;
  onPlay(index: number): void;
}) {
  const { script, cues, markerOf, stateOf, strokes, onPlay } = props;
  return (
    <>
      {cues.map((cue, i) => {
        const before = script.slice(cues[i - 1]?.end ?? 0, cue.start);
        const nameAt = cue.speaker === NARRATOR ? -1 : before.lastIndexOf(cue.speaker);
        const marker = { "--marker": markerOf(cue.speaker) } as CSSProperties;
        const rowAt = before.lastIndexOf("\n") + 1;
        return (
          <span key={i} style={marker}>
            {before.slice(0, rowAt)}
            {/* In the margin, for the mouse. The keyboard has Ctrl+Enter and the slider. */}
            {(i === 0 || rowAt > 0 || cues[i - 1].text.length > 90) && (
              <button
                type="button"
                tabIndex={-1}
                title="Nghe từ câu này"
                onClick={() => onPlay(i)}
                className="absolute -left-9 mt-1 grid size-7 place-items-center rounded-sm text-faded hover:bg-desk hover:text-ink"
              >
                <PlayIcon />
              </button>
            )}
            {nameAt < 0 ? (
              before.slice(rowAt)
            ) : (
              <>
                {before.slice(rowAt, nameAt)}
                <mark className="name-mark rounded-xs text-transparent">{cue.speaker}</mark>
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

function CastMember(props: { name: string; role: Role; marker: string; onChange(role: Partial<Role>): void }) {
  const { name, role, marker, onChange } = props;
  return (
    <li className="rounded-md bg-paper p-4 shadow-sm">
      <h3 className="w-fit max-w-full truncate rounded-xs px-1.5 font-semibold text-[#16212c]" style={{ background: marker }}>
        {name}
      </h3>
      <VoicePicker speaker={name} value={role.voice} onChange={(voice) => onChange({ voice })} />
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
