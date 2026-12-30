"use client";

import {
  ArrowUpDown, AudioLines, Bell, BellRing, BookA, Bookmark, BookmarkCheck, Clock, CloudLightning, CloudRain, DoorClosed, Download, FileOutput, Footprints, Gauge, GraduationCap,
  HeartPulse, LoaderCircle, type LucideIcon, Mic, Music as MusicNote, PartyPopper, Pause, Pencil, Phone, Play, Plus, Rabbit, RotateCcw, Sparkles, Timer, Turtle,
  Undo2, Upload, User, Users, Volume1, Volume2, VolumeX, WandSparkles, Waves, Wind,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SAMPLE_RATE, decodeMusic } from "@/lib/audio";
import { castDialogue } from "@/lib/casting";
import { saveClip } from "@/lib/clips";
import { UserError, t, uiLang } from "@/lib/i18n";
import { type Slot, KNOWN_ID, copyMedia, loadMedia, moveMedia, saveMedia } from "@/lib/media";
import { explain } from "@/lib/report";
import { isMic, requester } from "@/lib/requests";
import { samples } from "@/lib/samples";
import { REPEATS, type Role, type Work, castOf, loadKnown, loadWork, recognise, renameRole, saveKnown, saveWork, tagsOf, titleOf } from "@/lib/saved";
import {
  type Cue, MIC, NARRATOR, OFF, SOUNDS, STYLES, chapters, micKey, newLine, parseScript, rowsOf,
  splitTags,
} from "@/lib/script";
import { type Clips, LETTERS_PER_SECOND, type Music, buildSteps, subtitles } from "@/lib/timeline";
import { type Progress, useRecorder } from "@/lib/use-recorder";
import type { useSpeech } from "@/lib/use-speech";
import type { Look } from "@/lib/video";
import { ArrangeDialog } from "./arrange-dialog";
import { ExportDialog, type Take, saveMp3 } from "./export-dialog";
import { FileChip } from "./file-chip";
import { Player, type PlayerHandle } from "./player";
import { RecordDialog } from "./record-dialog";
import { Report } from "./report";
import { Rich } from "./rich";
import { type Trial, VoiceDialog, VoicePicker, voiceName } from "./voice-picker";

const MARKERS = ["#ffe14d", "#8debb0", "#ff9fc6", "#8fd0ff", "#ffb672", "#c7b2ff"];
const NO_MARKER = "#c3ccd4"; // a sound effect outside any role

/** People see the narrator in their own language. The Vietnamese name is what is saved. */
const nameOf = (speaker: string) => (speaker === NARRATOR ? t("Người kể") : speaker);

const STYLE_ICONS = [Turtle, Rabbit, Volume2, Volume1, RotateCcw]; // in the order of STYLES
const SOUND_ICONS: Record<keyof typeof SOUNDS, LucideIcon> = {
  rain: CloudRain,
  wind: Wind,
  waves: Waves,
  thunder: CloudLightning,
  knock: DoorClosed,
  doorbell: BellRing,
  bell: Bell,
  phone: Phone,
  clock: Clock,
  steps: Footprints,
  heart: HeartPulse,
  applause: PartyPopper,
};

type Media = {
  music: Music | null;
  image: ImageBitmap | null;
  faces: Record<string, ImageBitmap>;
  /** Tells the picture of a role from another one. */
  stamps: Record<string, string>;
  isLoaded: boolean;
};
/** Opens a file and returns how it changes what is shown. Fails if it is not a sound or a picture. */
async function placeFile(slot: Slot, file: File | null): Promise<(media: Media) => Media> {
  if (slot === "music") {
    const music = file && { name: file.name, audio: await decodeMusic(file) };
    return (media) => ({ ...media, music });
  }
  const image = file && (await createImageBitmap(file));
  if (slot === "image") return (media) => ({ ...media, image });
  const speaker = slot.slice("face/".length);
  return (media) => {
    const others = <V,>(all: Record<string, V>) => Object.fromEntries(Object.entries(all).filter(([name]) => name !== speaker));
    const [faces, stamps] = [others(media.faces), others(media.stamps)];
    if (!image) return { ...media, faces, stamps };
    return { ...media, faces: { ...faces, [speaker]: image }, stamps: { ...stamps, [speaker]: `${file.name} ${file.size}` } };
  };
}

const silences = new Map<number, Float32Array<ArrayBuffer>>();
/** Time to say a line that the user has not recorded yet. */
function silenceFor(text: string) {
  const seconds = Math.ceil(text.length / LETTERS_PER_SECOND);
  let silence = silences.get(seconds);
  if (!silence) silences.set(seconds, (silence = new Float32Array(seconds * SAMPLE_RATE)));
  return silence;
}

export function Studio(props: { id: string; speech: ReturnType<typeof useSpeech>; onTitle(title: string): void; autoPlay: boolean; onEnd(isSleeping: boolean): void; onSpare(): () => void }) {
  const { id, speech, onTitle, autoPlay, onEnd, onSpare } = props;
  const [work, setWork] = useState(() => loadWork(id));
  const { name, script, oneVoice, edits, readings, gap, study, volume, videoStyle } = work;
  const [known, setKnown] = useState(loadKnown);
  function change(part: Partial<Work>) {
    const found = "script" in part || "oneVoice" in part ? recognise(work, { ...work, ...part }, known) : {};
    setWork((w) => ({ ...w, ...part, edits: { ...(part.edits ?? w.edits), ...found } }));
    for (const name of Object.keys(found)) if (known[name].face) void takeKnownFace(name);
  }
  const [{ music, image, faces, stamps, isLoaded }, setMedia] = useState<Media>({ music: null, image: null, faces: {}, stamps: {}, isLoaded: false });
  const look: Look = { style: videoStyle, image, faces };
  const [castNote, setCastNote] = useState<{ text: string; before?: string; renamed?: { from: string; to: string } } | null>(null);
  const [touched, setTouched] = useState<{ speaker: string; left: number; top: number } | null>(null); // the name clicked in the script
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const [isInserting, setIsInserting] = useState(false);
  const [isArranging, setIsArranging] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [recordingFor, setRecordingFor] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [isSaved, setIsSaved] = useState(true);
  const title = titleOf(work);
  const tags = tagsOf(work);
  useEffect(() => {
    setIsSaved(saveWork(id, work)); // eslint-disable-line react-hooks/set-state-in-effect -- the answer comes from storage
  }, [id, work]);
  useEffect(() => {
    let isGone = false;
    void loadMedia(id).then(async (saved) => {
      await Promise.all(
        saved.map(({ slot, file }) => placeFile(slot, file).then((place) => isGone || setMedia(place), (e) => console.warn("Could not open a saved file", e))),
      );
      if (!isGone) setMedia((media) => ({ ...media, isLoaded: true }));
    });
    return () => {
      isGone = true;
    };
  }, [id]);
  useEffect(() => onTitle(title)); // cheap: the parent ignores a title it already has

  const cues = useMemo(() => parseScript(script, oneVoice), [script, oneVoice]);
  const cast = useMemo(() => castOf(cues, edits), [cues, edits]);
  const requestOf = useMemo(() => requester(readings, study.slow), [readings, study.slow]);
  const requests = useMemo(() => cues.map((cue) => requestOf(cue, cast[cue.speaker])), [cues, cast, requestOf]);
  const keys = useMemo(() => requests.map((r) => JSON.stringify(r)), [requests]);
  const { clips, busyKey, progress, error, setError, record, make, add, stop } = useRecorder(speech, keys, requests);
  // While listening, a line you still have to record is silent, so you can say it out loud.
  const heard = useMemo(() => {
    const mine: Clips = {};
    cues.forEach((cue, i) => {
      if (isMic(requests[i]) && !clips[keys[i]]) mine[keys[i]] = silenceFor(cue.text);
    });
    return { ...clips, ...mine };
  }, [cues, requests, keys, clips]);
  const steps = useMemo(() => buildSteps(cues, keys, heard, gap, study, cast), [cues, keys, heard, gap, study, cast]);

  const editRole = (speaker: string, role: Partial<Role>) => change({ edits: { ...edits, [speaker]: { ...edits[speaker], ...role } } });
  const speakers = Object.keys(cast);
  /** Who gets a button for a new line. A script without roles offers the kept characters. */
  const named = speakers.filter((s) => s !== NARRATOR);
  const names = named.length ? named : Object.keys(known).filter((s) => s !== NARRATOR);
  const markerOf = (speaker: string) => MARKERS[speakers.indexOf(speaker) % MARKERS.length] ?? NO_MARKER;
  const colors = useMemo(() => {
    const names = Object.keys(cast);
    return cues.map((c) => MARKERS[names.indexOf(c.speaker) % MARKERS.length] ?? NO_MARKER);
  }, [cues, cast]);
  const chapterCount = useMemo(() => chapters(script, cues).length, [script, cues]);

  function castScript() {
    const { script: next, found } = castDialogue(script);
    if (!found) return setCastNote({ text: t("Không thấy lời thoại nào. Cả đoạn sẽ do người kể đọc.") });
    if (next === script) return setCastNote({ text: t("Kịch bản đã được phân vai sẵn.") });
    setCastNote({ text: t("Đã phân vai {n} câu thoại. Hãy xem lại tên từng vai.", { n: found }), before: script });
    change({ script: next });
  }

  async function keepFile(slot: Slot, file: File | null) {
    setMedia(await placeFile(slot, file));
    if (file) void navigator.storage?.persist?.(); // ask the browser not to clear these on its own
    if (!(await saveMedia(id, slot, file))) throw new UserError(t("Trình duyệt không lưu được tệp này, nên lần sau bạn phải chọn lại."));
  }
  /** Takes the picture of a kept character, or takes the picture away if they have none. */
  async function takeKnownFace(speaker: string) {
    const slot: Slot = `face/${speaker}`;
    try {
      const saved = known[speaker].face ? (await loadMedia(KNOWN_ID)).find((m) => m.slot === slot) : undefined;
      await keepFile(slot, saved?.file ?? null);
    } catch (e) {
      setError(e instanceof UserError ? e.message : t("Không mở được ảnh đã lưu của {name}.", { name: speaker }));
    }
  }
  function takeKnown(speaker: string) {
    const { voice, speed, volume } = known[speaker];
    editRole(speaker, { voice, speed, volume });
    void takeKnownFace(speaker);
  }
  async function keepCharacter(speaker: string) {
    const isCopied = await copyMedia(id, KNOWN_ID, `face/${speaker}`);
    const all = saveKnown(speaker, { ...cast[speaker], face: isCopied ? (stamps[speaker] ?? "") : "" });
    if (all) setKnown(all);
    if (!all || (!isCopied && stamps[speaker])) setError(t("Trình duyệt không còn chỗ lưu. Hãy xóa bớt bài cũ rồi thử lại."));
  }
  function forgetCharacter(speaker: string) {
    const all = saveKnown(speaker, null);
    if (all) setKnown(all);
    void saveMedia(KNOWN_ID, `face/${speaker}`, null);
  }
  function kinship(speaker: string): Kinship {
    const saved = Object.hasOwn(known, speaker) && known[speaker];
    if (!saved) return "new";
    const { voice, speed, volume } = cast[speaker];
    const isSameFace = !isLoaded || saved.face === (stamps[speaker] ?? "");
    return saved.voice === voice && saved.speed === speed && saved.volume === volume && isSameFace ? "same" : "different";
  }

  async function pickMusic(file: File | null) {
    setError("");
    try {
      await keepFile("music", file);
    } catch (e) {
      setError(e instanceof UserError ? e.message : t("Không mở được tệp nhạc này. Hãy thử tệp MP3 hoặc WAV khác."));
    }
  }

  function addLine(speaker: string) {
    const field = sheet.current!;
    const { from, to, text } = newLine(script, document.activeElement === field ? field.selectionStart : script.trimEnd().length, speaker);
    field.focus();
    field.setSelectionRange(from, to);
    document.execCommand("insertText", false, text);
  }

  /** A line that says enough about a voice, and does not take long to make. */
  function trialOf(speaker: string): Trial | undefined {
    const own = cues.filter((c) => c.speaker === speaker && !c.sound);
    const cue = own.find((c) => c.text.length > 15 && c.text.length < 120) ?? own[0];
    return cue && { text: cue.text, make: (voice) => make(requestOf(cue, { ...cast[speaker], voice })) };
  }

  const linesOf = (speaker: string) => {
    const texts = new Map(cues.flatMap((c, i) => (c.speaker === speaker && isMic(requests[i]) ? [[keys[i], c.text]] : [])));
    return Array.from(texts, ([key, text]) => ({ key, text }));
  };
  async function keepVoice(key: string, audio: Float32Array<ArrayBuffer>) {
    add({ [key]: audio });
    void navigator.storage?.persist?.(); // ask the browser not to clear these on its own
    if (!(await saveClip(key, audio, true))) setError(t("Trình duyệt không lưu được câu vừa thu. Hãy xuất tệp trước khi đóng trang."));
  }

  function rename(from: string, to: string): boolean {
    const next = renameRole(work, from, to);
    if (!next) return false;
    // A recording is found by the name of its role.
    cues.forEach((cue, i) => {
      if (cue.speaker === from && isMic(requests[i]) && clips[keys[i]]) void keepVoice(micKey({ ...cue, speaker: to }), clips[keys[i]]);
    });
    void moveMedia(id, `face/${from}`, `face/${to}`);
    const moved = <V,>(all: Record<string, V>) => Object.fromEntries(Object.entries(all).map(([name, value]) => [name === from ? to : name, value]));
    setMedia((media) => ({ ...media, faces: moved(media.faces), stamps: moved(media.stamps) }));
    change(next);
    setTouched(null);
    setCastNote({ text: t("Đã đổi {from} thành {to}. Chỗ lời thoại nhắc tên vẫn như cũ.", { from, to }), renamed: { from, to } });
    return true;
  }

  /** The keyboard's undo also takes this back, unlike a change made through state. */
  function insert(tag: string) {
    sheet.current!.focus();
    document.execCommand("insertText", false, `${tag} `);
  }

  // The script can change while its last lines are recorded, so an export reads the newest one.
  const latest = useRef({ title, tags, script, cues, cast, keys, requests, gap, study, music, volume, look, colorOf: markerOf, nameOf });
  useEffect(() => {
    latest.current = { title, tags, script, cues, cast, keys, requests, gap, study, music, volume, look, colorOf: markerOf, nameOf };
  });
  async function getTake(): Promise<Take | null> {
    const ready = await record();
    if (!ready) return null;
    const { cues, cast, keys, requests, gap, study, ...rest } = latest.current;
    const missing = cues.filter((_, i) => isMic(requests[i]) && !ready[keys[i]]);
    if (missing.length) {
      throw new UserError(t("Còn {n} câu của {name} chưa thu.", { n: missing.length, name: nameOf(missing[0].speaker) }));
    }
    return { ...rest, cues, clips: ready, steps: buildSteps(cues, keys, ready, gap, study, cast) };
  }
  async function quickSave() {
    setIsSaving(true);
    try {
      const take = await getTake();
      if (take) await saveMp3(take);
    } catch (e) {
      setError(e instanceof UserError ? e.message : explain(t("Không xuất được tệp. Hãy thử lại hoặc chọn định dạng khác."), e));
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
      const isFirst = painted.current < 0; // also when a script opens at the place where listening stopped
      painted.current = cue;
      const box = strokes.current[cue]?.getBoundingClientRect();
      // Follow the reading, unless someone is typing.
      if (box && !isFirst && (box.top < 0 || box.bottom > innerHeight - 160) && document.activeElement !== sheet.current && ratio > 0)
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
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr]">
        <section aria-label={t("Kịch bản")} className="group/sheet min-w-0 rounded-md bg-paper py-4 pr-4 pl-10 shadow-sm has-[#script:focus-visible]:ring-2 has-[#script:focus-visible]:ring-ink sm:p-10 sm:pl-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="-ml-2 flex w-full min-w-0 cursor-text items-center gap-2 rounded-md border border-transparent px-2 py-1 hover:border-rule has-focus-visible:outline-3 has-focus-visible:outline-ink sm:w-auto sm:flex-1">
              <Pencil className="text-faded" />
              <input
                type="text"
                aria-label={t("Tên bài")}
                title={t("Tên bài, cũng là tên tệp khi tải về")}
                value={name}
                placeholder={title === t("Bài chưa đặt tên") ? t("Đặt tên bài…") : title}
                onChange={(e) => change({ name: e.target.value })}
                className="w-full min-w-0 bg-transparent font-display text-lg font-bold outline-none! placeholder:font-medium placeholder:text-faded focus:placeholder:text-faded/50"
              />
            </label>
            <fieldset className="flex rounded-md border border-rule p-1 text-sm">
              <legend className="sr-only">{t("Cách đọc")}</legend>
              {[false, true].map((one) => (
                <label
                  key={String(one)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1.5 font-medium has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
                >
                  <input type="radio" name="mode" checked={oneVoice === one} onChange={() => change({ oneVoice: one })} className="sr-only" />
                  {one ? <User /> : <Users />}
                  {one ? t("Một giọng") : t("Nhiều vai")}
                </label>
              ))}
            </fieldset>
          </div>
          {/* Hidden once the script shows that its writer knows. Screen readers can still ask for it. */}
          <p id="script-help" hidden={oneVoice ? !!script.trim() : speakers.some((s) => s !== NARRATOR)} className="mt-3 text-sm text-faded">
            <Rich>
              {oneVoice
                ? t("Dán bài viết, truyện hay ghi chú. Một giọng đọc hết từ đầu đến cuối.")
                : t("Viết **Tên: lời thoại** cho từng vai, hoặc dán đoạn hội thoại rồi bấm Tự phân vai. Dòng không có tên do người kể đọc.")}
            </Rich>
          </p>
          {!script.trim() && (
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {t("Thử bài mẫu:")}
              {Object.entries(samples()).map(([label, { work }]) => (
                <button key={label} type="button" onClick={() => change({ ...work, oneVoice: false })} className="font-medium underline underline-offset-4">
                  {label}
                </button>
              ))}
            </p>
          )}
          <div className="mt-3 mb-4 flex flex-wrap items-center gap-2 text-sm sm:mt-4 sm:mb-6">
            {!oneVoice && (
              <button type="button" onClick={castScript} className={sheetButton}>
                <WandSparkles />
                {t("Tự phân vai")}
              </button>
            )}
            <button type="button" aria-haspopup="dialog" disabled={rowsOf(script).length < 2} onClick={() => setIsArranging(true)} className={sheetButton}>
              <ArrowUpDown />
              {t("Sắp xếp câu")}
            </button>
            <button type="button" aria-expanded={isInserting} onClick={() => setIsInserting(!isInserting)} className={`${sheetButton} aria-expanded:bg-ink aria-expanded:text-paper`}>
              <Sparkles />
              {t("Chèn")}
            </button>
            <p role="status" className="empty:hidden sm:ml-2">
              {castNote?.text}
            </p>
            {(castNote?.before !== undefined || castNote?.renamed) && (
              <button
                type="button"
                onClick={() => {
                  if (castNote.renamed) rename(castNote.renamed.to, castNote.renamed.from);
                  else change({ script: castNote.before });
                  setCastNote(null);
                }}
                className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4"
              >
                <Undo2 />
                {t("Hoàn tác")}
              </button>
            )}
          </div>
          {isInserting && (
            <div role="group" aria-label={t("Chèn vào kịch bản")} className="mb-6 border-y border-rule py-4 text-sm">
              <p className="text-faded">{t("Đặt con trỏ vào chỗ cần chèn rồi bấm.")}</p>
              <Tags title={t("Cách đọc, tới hết dòng")} tags={[...STYLES.map((s, i) => [`[${s[uiLang()]}]`, STYLE_ICONS[i]] as const), [`[${t("nghỉ")} 1s]`, Pause]]} onPick={insert} />
              <Tags
                title={t("Âm thanh nền, tới khi tắt")}
                tags={[
                  ...(["rain", "wind", "waves", "clock", "heart"] as const).map((id) => [`[${t("nền")}: ${SOUNDS[id][uiLang()]}]`, SOUND_ICONS[id]] as const),
                  [`[${t("nền")}: ${OFF[uiLang()]}]`, VolumeX],
                ]}
                onPick={insert}
              />
              <Tags title={t("Hiệu ứng âm thanh")} tags={Object.entries(SOUND_ICONS).map(([id, Icon]) => [`[${t("tiếng")}: ${SOUNDS[id as keyof typeof SOUNDS][uiLang()]}]`, Icon])} onPick={insert} />
            </div>
          )}
          {/* The highlights sit behind a see-through textarea holding the same text. */}
          <div
            className="relative min-h-80 text-lg leading-9 wrap-break-word whitespace-pre-wrap"
            onBlur={(e) => e.currentTarget.contains(e.relatedTarget) || setTouched(null)}
            onKeyDown={(e) => e.key === "Escape" && setTouched(null)}
          >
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
              aria-label={t("Kịch bản")}
              aria-describedby="script-help"
              value={script}
              onChange={(e) => {
                change({ script: e.target.value });
                setCastNote(null);
                setTouched(null);
              }}
              onClick={(e) => {
                // The names lie behind this field.
                const mark = document.elementsFromPoint(e.clientX, e.clientY).find((el): el is HTMLElement => el.matches(".name-mark"));
                setTouched(mark ? { speaker: mark.textContent, left: mark.offsetLeft, top: mark.offsetTop } : null);
              }}
              spellCheck={false}
              placeholder={t("Dán đoạn văn, truyện hay kịch bản vào đây…")}
              className="absolute inset-0 size-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-faded"
            />
            {/* A button of its own, so a click on a name can still edit it. */}
            {touched && cast[touched.speaker] && (
              <button
                type="button"
                aria-haspopup="dialog"
                onMouseDown={(e) => e.preventDefault()} // keeps the cursor in the script
                onClick={() => setPickingFor(touched.speaker)}
                style={{ left: touched.left, top: touched.top - 38 }}
                className="absolute z-10 inline-flex items-center gap-2 rounded-md bg-ink px-3 py-1.5 text-sm leading-5 whitespace-nowrap text-paper shadow-lg"
              >
                <AudioLines />
                {voiceName(cast[touched.speaker].voice)}
                <span className="font-semibold underline underline-offset-4">{t("Đổi giọng")}</span>
              </button>
            )}
          </div>
          {/* Stays in reach above the player bar while someone writes. */}
          {!oneVoice && names.length > 0 && (
            <div role="group" aria-label={t("Thêm câu thoại")} className="bottom-24 z-10 -ml-1 flex items-center gap-2 overflow-x-auto bg-paper p-1 pt-3 text-sm group-has-[#script:focus]/sheet:sticky">
              <span aria-hidden className="shrink-0 text-faded">
                {t("Thêm câu:")}
              </span>
              {names.map((speaker) => (
                  <button
                    key={speaker}
                    type="button"
                    aria-label={t("Thêm câu cho {name}", { name: speaker })}
                    onMouseDown={(e) => e.preventDefault()} // keeps the cursor, and the keyboard of a phone
                    onClick={() => addLine(speaker)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-sm px-2.5 py-1.5 font-semibold text-[#16212c] hover:brightness-95"
                    style={{ background: markerOf(speaker) }}
                  >
                    <Plus className="size-3.5" />
                    {speaker}
                  </button>
              ))}
            </div>
          )}
        </section>

        {/* Stays in view next to a long script, and scrolls by itself when there are many roles. */}
        <section
          aria-labelledby="cast-title"
          className="lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:-m-1 lg:max-h-[calc(100dvh-8.5rem)] lg:overflow-y-auto lg:p-1"
        >
          <h2 id="cast-title" className="mb-3 flex items-center gap-2 font-display text-lg font-bold">
            <AudioLines className="size-5" />
            {oneVoice ? t("Giọng đọc") : t("Phân vai")}
          </h2>
          {speakers.length === 0 && <p className="text-sm text-faded">{t("Giọng đọc sẽ hiện ở đây khi có chữ để đọc.")}</p>}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {speakers.map((speaker) => (
              <CastMember
                key={speaker}
                name={nameOf(speaker)}
                role={cast[speaker]}
                lines={linesOf(speaker)}
                clips={clips}
                onRecord={() => setRecordingFor(speaker)}
                marker={markerOf(speaker)}
                onRename={speaker === NARRATOR ? undefined : (to) => rename(speaker, to)}
                trial={trialOf(speaker)}
                kinship={kinship(speaker)}
                onKeep={() => keepCharacter(speaker)}
                onForget={() => forgetCharacter(speaker)}
                onTake={() => takeKnown(speaker)}
                onChange={(role) => editRole(speaker, role)}
              />
            ))}
          </ul>
        </section>

        <section aria-label={t("Tùy chọn")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Option Icon={Timer} title={t("Khoảng nghỉ giữa các câu")}>
              <label className="flex items-center gap-3">
                <span className="sr-only">{t("Khoảng nghỉ")}</span>
                <input type="range" min={0} max={2} step={0.05} value={gap} onChange={(e) => change({ gap: Number(e.target.value) })} className="min-w-0 flex-1 accent-ink" />
                <span className="w-14 text-right tabular-nums">{gap.toFixed(2)} s</span>
              </label>
            </Option>
            <Option Icon={GraduationCap} title={t("Học ngoại ngữ")}>
              <label className="flex items-center justify-between gap-3">
                {t("Đọc mỗi câu")}
                <select
                  value={study.repeat}
                  onChange={(e) => change({ study: { ...study, repeat: Number(e.target.value) } })}
                  className="rounded-md border border-rule bg-paper px-3 py-2"
                >
                  {REPEATS.map((n) => (
                    <option key={n} value={n}>
                      {t("{n} lần", { n })}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-3 flex items-center gap-3">
                <input type="checkbox" checked={study.shadow} onChange={(e) => change({ study: { ...study, shadow: e.target.checked } })} className="size-4 accent-ink" />
                {t("Chừa thời gian để nói theo")}
              </label>
              <label className="mt-3 flex items-center gap-3">
                <input type="checkbox" checked={study.slow} onChange={(e) => change({ study: { ...study, slow: e.target.checked } })} className="size-4 accent-ink" />
                {t("Đọc chậm")}
              </label>
              <p className="mt-3 text-faded">
                <Rich>{t("Viết **câu gốc // bản dịch** để hiện bản dịch khi nghe, trong phụ đề và video. Bản dịch không được đọc.")}</Rich>
              </p>
            </Option>
            <Option Icon={BookA} title={t("Cách đọc riêng")}>
              <label>
                <span className="text-faded">{t("Mỗi dòng một từ, dùng cho tên riêng và từ viết tắt.")}</span>
                <textarea
                  value={readings}
                  onChange={(e) => change({ readings: e.target.value })}
                  rows={4}
                  spellCheck={false}
                  placeholder={t("OpenAI = âu pen ây ai\nKPI = ca pi ai")}
                  className="mt-2 w-full rounded-md border border-rule bg-paper p-3 placeholder:text-faded focus-visible:border-ink"
                />
              </label>
            </Option>
            <Option Icon={MusicNote} title={t("Nhạc nền")}>
              <FileChip
                picture={music ? <MusicNote className="text-faded" /> : <Upload className="text-faded" />}
                label={music?.name ?? t("Chọn nhạc")}
                hint={t("Chọn tệp nhạc nền")}
                accept="audio/*"
                onFile={pickMusic}
                removeLabel={music && t("Bỏ nhạc {name}", { name: music.name })}
              />
              {music ? (
                <label className="mt-3 flex items-center gap-3">
                  {t("Âm lượng")}
                  <input type="range" min={0.05} max={1} step={0.05} value={volume} onChange={(e) => change({ volume: Number(e.target.value) })} className="min-w-0 flex-1 accent-ink" />
                  <span className="w-10 text-right tabular-nums">{Math.round(volume * 100)}%</span>
                </label>
              ) : (
                <p className="mt-2 text-faded">{t("Nhạc tự lặp lại và nhỏ đi khi có người nói.")}</p>
              )}
            </Option>
          </div>
          <p className="mt-4 text-sm text-faded">
            {t("Lần đầu, trình duyệt tải bộ giọng về máy: tiếng Việt 325 MB, tiếng Anh 92 MB, các tiếng khác 110 MB. Những lần sau dùng lại bản đã lưu.")}
          </p>
          <p className="mt-3 hidden text-sm text-faded lg:block">
            {t("Phím tắt: phím cách để nghe hoặc dừng, ← → để chuyển câu, Ctrl+Enter để nghe từ chỗ con trỏ.")}
          </p>
          {/* The GPL asks that everyone who gets the app can also get its source. */}
          <p className="mt-3 text-sm text-faded">
            <a href="https://github.com/Lolisuki18/script-aloud" target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline underline-offset-4">
              {t("Mã nguồn mở, giấy phép GPL-3.0")}
            </a>
          </p>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 bg-bar text-white [&_:focus-visible]:outline-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-center gap-2 px-4 py-2.5 sm:min-h-24 sm:gap-3 sm:px-6 sm:py-4">
          {(error || !isSaved) && (
            <p role="alert" className="text-sm text-[#ff9fc6]">
              {error || t("Trình duyệt không còn chỗ lưu, nên bài này sẽ mất khi đóng trang. Hãy xóa bớt bài cũ.")}
              <Report error={error} />
            </p>
          )}
          {progress && <Status download={speech.download} progress={progress} onStop={stop} />}
          {cues.length ? (
            <Player
              ref={player}
              id={id}
              tags={tags}
              steps={steps}
              clips={heard}
              cues={cues}
              colors={colors}
              music={music}
              volume={volume}
              isRecording={!!progress}
              slowness={progress?.slowness}
              onNeed={record}
              onTime={paint}
              autoPlay={autoPlay}
              onSpare={onSpare}
              // The next chapter replaces this page, so not while someone is working on it.
              onEnd={(isSleeping) => !isSaving && !document.querySelector("dialog[open]") && document.activeElement !== sheet.current && onEnd(isSleeping)}
            >
              <button type="button" aria-label={t("Tải MP3")} disabled={isSaving} onClick={quickSave} className={saveButton}>
                {isSaving ? <LoaderCircle className="motion-safe:animate-spin" /> : <Download />}
                <span className="sm:hidden">MP3</span>
                <span className="max-sm:hidden">{isSaving ? t("Đang xuất…") : t("Tải MP3")}</span>
              </button>
              <button type="button" aria-haspopup="dialog" onClick={() => setIsExporting(true)} className={saveButton}>
                <FileOutput className="max-sm:my-0.5" />
                <span className="max-sm:sr-only">{t("Xuất khác")}</span>
              </button>
            </Player>
          ) : (
            <p className="text-sm text-white/75">{t("Chưa có chữ nào để đọc.")}</p>
          )}
        </div>
      </div>
      {pickingFor && cast[pickingFor] && (
        <VoiceDialog speaker={nameOf(pickingFor)} value={cast[pickingFor].voice} trial={trialOf(pickingFor)} onChange={(voice) => editRole(pickingFor, { voice })} onClose={() => setPickingFor(null)} />
      )}
      {isArranging && (
        <ArrangeDialog
          script={script}
          onClose={(next) => {
            setIsArranging(false);
            if (next === script) return;
            setCastNote({ text: t("Đã đổi thứ tự câu."), before: script });
            change({ script: next });
          }}
        />
      )}
      {isExporting && (
        <ExportDialog
          name={name}
          onName={(name) => change({ name })}
          roles={speakers.map((speaker) => ({ speaker, name: nameOf(speaker), color: markerOf(speaker) }))}
          chapterCount={chapterCount}
          scene={{ title, look, subs: subtitles(cues, steps), speakerOf: (cue) => ({ name: nameOf(cues[cue].speaker), color: markerOf(cues[cue].speaker), face: look.faces[cues[cue].speaker] }) }}
          onStyle={(videoStyle) => change({ videoStyle })}
          onFile={keepFile}
          getTake={getTake}
          onClose={() => setIsExporting(false)}
        />
      )}
      {recordingFor && (
        <RecordDialog speaker={nameOf(recordingFor)} lines={linesOf(recordingFor)} clips={clips} onRecorded={keepVoice} onClose={() => setRecordingFor(null)} />
      )}
    </main>
  );
}

const sheetButton = "inline-flex items-center gap-2 rounded-md border border-ink px-3 py-1.5 font-semibold hover:bg-desk sm:px-4 sm:py-2 disabled:opacity-40";
const saveButton = "inline-flex items-center gap-2 rounded-md border border-white/50 px-3 py-2.5 text-sm sm:px-4 font-semibold hover:bg-white/10 disabled:opacity-50";

function Option({ Icon, title, children }: { Icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <details className="group rounded-md bg-paper px-4 py-3 text-sm shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 py-1 font-semibold">
        <Icon className="text-faded" />
        <span className="flex-1">{title}</span>
        <Plus className="group-open:rotate-45" />
      </summary>
      <div className="pt-3 pb-1">{children}</div>
    </details>
  );
}

function Tags({ title, tags, onPick }: { title: string; tags: (readonly [string, LucideIcon])[]; onPick(tag: string): void }) {
  return (
    <div role="group" aria-label={title} className="mt-3">
      <p className="mb-1.5 font-medium">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {tags.map(([tag, Icon]) => (
          <button key={tag} type="button" onClick={() => onPick(tag)} className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-paper px-2 py-1.5 hover:border-ink">
            <Icon className="text-faded" />
            {tag.slice(1, -1).replace(/^.*: /, "")}
          </button>
        ))}
      </div>
    </div>
  );
}

function Status(props: { download: { loaded: number; total: number } | null; progress: Progress; onStop(): void }) {
  const { download, progress, onStop } = props;
  const { done, total, secondsLeft } = progress;
  const left =
    secondsLeft === undefined ? "" : secondsLeft < 60 ? t(", còn chưa đến 1 phút") : t(", còn khoảng {n} phút", { n: Math.round(secondsLeft / 60) });
  const ratio = download ? download.loaded / (download.total || 1) : done / total;
  const label = download
    ? t("Đang chuẩn bị môi trường: {percent}%", { percent: Math.min(100, Math.floor(ratio * 100)) })
    : t("Đang tạo câu {n} / {total}", { n: done + 1, total }) + left;
  return (
    <div className="flex items-center gap-4 text-sm">
      <p className="tabular-nums">{label}</p>
      <progress aria-label={label} value={ratio || 0} className="block h-1.5 min-w-0 flex-1 appearance-none overflow-hidden rounded-full bg-white/20 [&::-moz-progress-bar]:bg-[#ffe14d] [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-[#ffe14d]" />
      <button type="button" onClick={onStop} className="font-medium underline underline-offset-4">
        {t("Dừng tạo")}
      </button>
    </div>
  );
}

const Tagged = ({ children }: { children: string }) =>
  splitTags(children).map((part, i) =>
    part.isTag ? (
      <mark key={i} className="tag-mark">
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );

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
            <Tagged>{before.slice(0, rowAt)}</Tagged>
            {/* In the margin, for the mouse. The keyboard has Ctrl+Enter and the slider. */}
            {(i === 0 || rowAt > 0 || cues[i - 1].text.length > 90) && (
              <button
                type="button"
                tabIndex={-1}
                title={t("Nghe từ câu này")}
                onClick={() => onPlay(i)}
                className="absolute -left-9 mt-1 grid size-7 place-items-center rounded-sm text-faded hover:bg-desk hover:text-ink"
              >
                <Play className="size-3 fill-current" />
              </button>
            )}
            {nameAt < 0 ? (
              <Tagged>{before.slice(rowAt)}</Tagged>
            ) : (
              <>
                {before.slice(rowAt, nameAt)}
                <mark className="name-mark rounded-xs text-transparent">{cue.speaker}</mark>
                <Tagged>{before.slice(nameAt + cue.speaker.length)}</Tagged>
              </>
            )}
            <span
              ref={(el) => {
                strokes.current[i] = el;
              }}
              className="stroke"
              data-state={stateOf(i)}
            >
              <Tagged>{cue.text}</Tagged>
            </span>
          </span>
        );
      })}
      <Tagged>{script.slice(cues.at(-1)?.end ?? 0)}</Tagged>
    </>
  );
}

function RoleName({ name, marker, onRename }: { name: string; marker: string; onRename?(to: string): boolean }) {
  const [isEditing, setIsEditing] = useState(false);
  const [isRefused, setIsRefused] = useState(false);
  function finish(typed: string) {
    const to = typed.normalize("NFC").trim().replace(/\s+/g, " ");
    const isDone = !to || to === name || onRename!(to);
    setIsRefused(!isDone);
    if (isDone) setIsEditing(false);
  }
  if (isEditing) {
    return (
      <>
        <input
          type="text"
          autoFocus
          maxLength={30}
          defaultValue={name}
          aria-label={t("Tên mới của {name}", { name })}
          aria-invalid={isRefused}
          onFocus={(e) => e.target.select()}
          onBlur={(e) => finish(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return; // Enter that belongs to the input method
            if (e.key === "Escape") e.currentTarget.value = name;
            if (e.key === "Enter" || e.key === "Escape") finish(e.currentTarget.value);
          }}
          className="w-full rounded-xs px-1.5 font-semibold text-[#16212c]"
          style={{ background: marker }}
        />
        {isRefused && (
          <p role="alert" className="mt-1.5 text-sm font-medium text-alert">
            {t("Tên này đã có hoặc không dùng được. Tên chỉ gồm chữ, số và dấu cách.")}
          </p>
        )}
      </>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <h3 className="max-w-full truncate rounded-xs px-1.5 font-semibold text-[#16212c]" style={{ background: marker }}>
        {name}
      </h3>
      {onRename && (
        <button type="button" aria-label={t("Đổi tên {name}", { name })} title={t("Đổi tên {name}", { name })} onClick={() => setIsEditing(true)} className="-my-1.5 rounded-sm p-2 text-faded hover:text-ink">
          <Pencil className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/** Whether a role is kept for every script, and still the same there. */
type Kinship = "new" | "same" | "different";

export function RoleSlider(props: { Icon: LucideIcon; label: string; min: number; max: number; value: number; shown: string; onChange(value: number): void }) {
  const { Icon, label, min, max, value, shown, onChange } = props;
  return (
    <label className="mt-3 flex items-center gap-3 text-sm">
      <span className="flex w-24 items-center gap-1.5">
        <Icon className="text-faded" />
        {label}
      </span>
      <input type="range" min={min} max={max} step={0.1} value={value} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-ink" />
      <span className="w-10 text-right tabular-nums">{shown}</span>
    </label>
  );
}

function CastMember(props: {
  name: string;
  role: Role;
  marker: string;
  /** What the user has to record, if this role is theirs. */
  lines: { key: string; text: string }[];
  clips: Clips;
  onRecord(): void;
  /** False if the name cannot be used. Missing for the narrator, whose name is not in the script. */
  onRename?(to: string): boolean;
  trial?: Trial;
  kinship: Kinship;
  onKeep(): void;
  onForget(): void;
  /** Use the voice and picture that were kept. */
  onTake(): void;
  onChange(role: Partial<Role>): void;
}) {
  const { name, role, marker, lines, clips, onRecord, onRename, trial, kinship, onKeep, onForget, onTake, onChange } = props;
  const keepLabel = kinship === "same" ? t("Bỏ lưu {name}", { name }) : t("Lưu {name} để dùng cho bài khác", { name });
  return (
    <li className="rounded-md bg-paper p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <RoleName name={name} marker={marker} onRename={onRename} />
        </div>
        {kinship !== "different" && (
          <button type="button" aria-label={keepLabel} title={keepLabel} onClick={kinship === "same" ? onForget : onKeep} className="-m-1.5 rounded-sm p-2 text-faded hover:text-ink">
            {kinship === "same" ? <BookmarkCheck className="text-ink" /> : <Bookmark />}
          </button>
        )}
      </div>
      {kinship === "different" && (
        <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
          <span className="text-faded">{t("Khác bản đã lưu:")}</span>
          <button type="button" onClick={onTake} className="font-medium underline underline-offset-4">
            {t("Dùng bản đã lưu")}
          </button>
          <button type="button" onClick={onKeep} className="font-medium underline underline-offset-4">
            {t("Lưu bản này")}
          </button>
        </p>
      )}
      <VoicePicker speaker={name} value={role.voice} trial={trial} onChange={(voice) => onChange({ voice })} />
      {role.voice === MIC ? (
        <button type="button" aria-haspopup="dialog" onClick={onRecord} className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-ink px-3 py-2.5 text-sm font-semibold text-paper">
          <Mic />
          {t("Thu âm ({done} / {total} câu)", { done: lines.filter((l) => clips[l.key]).length, total: lines.length })}
        </button>
      ) : (
        <RoleSlider Icon={Gauge} label={t("Tốc độ")} min={0.7} max={1.4} value={role.speed} shown={`${role.speed.toFixed(1)}×`} onChange={(speed) => onChange({ speed })} />
      )}
      <RoleSlider Icon={Volume2} label={t("Âm lượng")} min={0.3} max={2} value={role.volume} shown={`${Math.round(role.volume * 100)}%`} onChange={(volume) => onChange({ volume })} />
    </li>
  );
}
