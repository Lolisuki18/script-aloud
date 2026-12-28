import { AudioLines, BookOpen, Captions, Download, type LucideIcon, Monitor, Smartphone, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Tags, encodeMp3, encodeWav } from "@/lib/audio";
import { download } from "@/lib/download";
import { UserError, t } from "@/lib/i18n";
import type { Slot } from "@/lib/media";
import { explain } from "@/lib/report";
import { type Cue, chapters } from "@/lib/script";
import { type Clips, type Music, type Step, cutSteps, render, subtitles, toSrt } from "@/lib/timeline";
import { type Look, type Scene, makeVideo } from "@/lib/video";
import { zip } from "@/lib/zip";
import { Dialog } from "./dialog";
import { Report } from "./report";
import { VideoLook, type VideoRole } from "./video-look";

/** Everything an export needs, taken once every line is recorded. */
export type Take = {
  title: string;
  tags: Tags;
  script: string;
  cues: Cue[];
  steps: Step[];
  clips: Clips;
  music: Music | null;
  volume: number;
  look: Look;
  colorOf(speaker: string): string;
  nameOf(speaker: string): string;
};

export const fileName = (name: string) => name.replace(/[\\/:*?"<>|\p{Cc}]/gu, " ").replace(/\s+/g, " ").trim().replace(/\.+$/, "") || "script-aloud";

const mixOf = (t: Take) => render(t.steps, t.clips, t.music, t.volume);

export async function saveMp3(take: Take) {
  download(await encodeMp3(mixOf(take), take.tags), `${fileName(take.title)}.mp3`);
}

const saveWav = (take: Take) => download(encodeWav(mixOf(take)), `${fileName(take.title)}.wav`);

const saveSrt = (take: Take) =>
  download(new Blob([toSrt(subtitles(take.cues, take.steps))], { type: "application/x-subrip" }), `${fileName(take.title)}.srt`);

async function saveRoles(take: Take) {
  const files = [];
  // Sound effects go to a file of their own, not to the role on whose line they are.
  const effects = t("Hiệu ứng âm thanh");
  const trackOf = (cue: Cue) => (cue.sound ? effects : take.nameOf(cue.speaker));
  const tracks = new Set(take.cues.map(trackOf));
  if (take.cues.some((c) => c.ambience)) tracks.add(effects);
  for (const [i, name] of [...tracks].entries()) {
    const audio = render(take.steps, take.clips, null, 0, (cue) => trackOf(take.cues[cue]) === name, name === effects);
    files.push({ name: `${fileName(name)}.mp3`, data: await encodeMp3(audio, { title: name, album: take.title, track: i + 1 }) });
  }
  download(await zip(files), `${fileName(take.title)} - ${t("từng vai")}.zip`);
}

async function saveChapters(take: Take) {
  const files = [];
  for (const [i, chapter] of chapters(take.script, take.cues).entries()) {
    const audio = mixOf({ ...take, steps: cutSteps(take.steps, chapter.from, chapter.to) });
    const number = String(i + 1).padStart(2, "0");
    const title = chapter.title || t("Mở đầu");
    files.push({ name: `${number} ${fileName(title)}.mp3`, data: await encodeMp3(audio, { title, album: take.title, track: i + 1 }) });
  }
  download(await zip(files), `${fileName(take.title)} - ${t("từng chương")}.zip`);
}

export function ExportDialog(props: {
  /** Empty until the user names the script. Then files are called after its first line. */
  name: string;
  onName(name: string): void;
  roles: VideoRole[];
  chapterCount: number;
  /** For the preview, so it works before anything is recorded. */
  scene: Scene;
  onStyle(style: Look["style"]): void;
  onFile(slot: Slot, file: File | null): Promise<void>;
  /** Records what is missing. Null if that was stopped. */
  getTake(): Promise<Take | null>;
  onClose(): void;
}) {
  const { name, onName, roles, chapterCount, scene, onStyle, onFile, getTake, onClose } = props;
  const [busy, setBusy] = useState<{ what: string; ratio?: number } | null>(null);
  const [error, setError] = useState("");
  const abort = useRef<AbortController>(null);
  useEffect(() => () => abort.current?.abort(), []);

  async function run(what: string, save: (take: Take) => Promise<void> | void) {
    setError("");
    setBusy({ what });
    try {
      const take = await getTake();
      if (take) await save(take);
      else setError(t("Chưa tạo xong giọng đọc nên chưa xuất được."));
    } catch (e) {
      if (!abort.current?.signal.aborted) {
        setError(e instanceof UserError ? e.message : explain(t("Không xuất được tệp. Hãy thử lại hoặc chọn định dạng khác."), e));
      }
    } finally {
      setBusy(null);
    }
  }

  const video = (what: string, width: number, height: number) =>
    run(what, async (take) => {
      abort.current = new AbortController();
      const blob = await makeVideo({
        audio: mixOf(take),
        subs: subtitles(take.cues, take.steps),
        speakerOf: (cue) => {
          const { speaker } = take.cues[cue];
          return { name: take.nameOf(speaker), color: take.colorOf(speaker), face: take.look.faces[speaker] };
        },
        title: take.title,
        look: take.look,
        width,
        height,
        signal: abort.current.signal,
        onProgress: (ratio) => setBusy({ what, ratio }),
      });
      download(blob, `${fileName(take.title)}.mp4`);
    });

  return (
    <Dialog title={t("Xuất tệp")} onClose={onClose}>
      {error && (
        <p role="alert" className="mb-2 text-sm font-medium text-alert">
          {error}
          <Report error={error} />
        </p>
      )}
      {busy?.ratio !== undefined && (
        <div className="mb-2 flex items-center gap-4 text-sm">
          <progress aria-label={t("Đang tạo video")} value={busy.ratio} className="h-1.5 flex-1 accent-ink" />
          <span className="tabular-nums">{Math.round(busy.ratio * 100)}%</span>
          <button type="button" onClick={() => abort.current?.abort()} className="font-medium underline underline-offset-4">
            {t("Hủy")}
          </button>
        </div>
      )}
      <label className="mb-4 block text-sm">
        <span className="font-semibold">{t("Tên tệp")}</span>
        <input
          type="text"
          value={name}
          placeholder={scene.title}
          disabled={!!busy}
          onChange={(e) => onName(e.target.value)}
          className="mt-1 w-full rounded-md border border-rule bg-paper px-3 py-2 text-base placeholder:text-faded focus-visible:border-ink disabled:opacity-60"
        />
      </label>
      <VideoLook look={scene.look} scene={scene} roles={roles} onStyle={onStyle} onFile={onFile} />
      <ul>
        <Row Icon={Smartphone} what={t("Video dọc")} note={t("MP4 1080 × 1920, chữ chạy theo tiếng. Cho TikTok, Reels, Shorts.")} busy={busy?.what} onClick={(what) => video(what, 1080, 1920)} />
        <Row Icon={Monitor} what={t("Video ngang")} note={t("MP4 1920 × 1080. Cho YouTube.")} busy={busy?.what} onClick={(what) => video(what, 1920, 1080)} />
        <Row Icon={AudioLines} what="WAV" note={t("Âm thanh gốc, chưa nén.")} busy={busy?.what} onClick={(what) => run(what, saveWav)} />
        <Row Icon={Captions} what={t("Phụ đề SRT")} note={t("Dùng cho phần mềm dựng video.")} busy={busy?.what} onClick={(what) => run(what, saveSrt)} />
        <Row
          Icon={Users}
          what={t("Từng vai")}
          note={roles.length > 1 ? t("Mỗi vai một tệp MP3, dài bằng nhau để đặt chồng lên nhau khi dựng. Không kèm nhạc.") : t("Cần có ít nhất hai vai.")}
          busy={busy?.what}
          disabled={roles.length < 2}
          onClick={(what) => run(what, saveRoles)}
        />
        <Row
          Icon={BookOpen}
          what={t("Từng chương")}
          note={chapterCount > 1 ? t("{n} tệp MP3.", { n: chapterCount }) : t("Chia bài bằng dòng “Chương 1” hoặc “# Tên chương”.")}
          busy={busy?.what}
          disabled={chapterCount < 2}
          onClick={(what) => run(what, saveChapters)}
        />
      </ul>
    </Dialog>
  );
}

function Row(props: { Icon: LucideIcon; what: string; note: string; busy: string | undefined; disabled?: boolean; onClick(what: string): void }) {
  const { Icon, what, note, busy, disabled, onClick } = props;
  return (
    <li className="flex items-center justify-between gap-4 border-b border-rule py-3 last:border-0">
      <Icon className="size-5 text-faded" />
      <div className="flex-1">
        <p className="font-semibold">{what}</p>
        <p className="text-sm text-faded">{note}</p>
      </div>
      <button
        type="button"
        aria-label={t("Tải {what}", { what })}
        disabled={disabled || !!busy}
        onClick={() => onClick(what)}
        className="inline-flex shrink-0 items-center gap-2 rounded-md border border-ink px-4 py-2 text-sm font-semibold hover:bg-desk disabled:opacity-40"
      >
        <Download />
        {busy === what ? t("Đang xuất…") : t("Tải")}
      </button>
    </li>
  );
}
