import { useEffect, useRef, useState } from "react";
import { encodeMp3, encodeWav } from "@/lib/audio";
import { type Cue, chapters } from "@/lib/script";
import { type Clips, type Music, type Step, cutSteps, render, subtitles, toSrt } from "@/lib/timeline";
import { makeVideo } from "@/lib/video";
import { zip } from "@/lib/zip";
import { Dialog } from "./dialog";

/** Everything an export needs, taken once every line is recorded. */
export type Take = {
  title: string;
  script: string;
  cues: Cue[];
  steps: Step[];
  clips: Clips;
  music: Music | null;
  volume: number;
  colorOf(speaker: string): string;
};

const fileName = (name: string) => name.replace(/[\\/:*?"<>|\p{Cc}]/gu, " ").replace(/\s+/g, " ").trim().replace(/\.+$/, "") || "script-aloud";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const mixOf = (t: Take) => render(t.steps, t.clips, t.music, t.volume);

export async function saveMp3(take: Take) {
  download(await encodeMp3(mixOf(take)), `${fileName(take.title)}.mp3`);
}

const saveWav = (take: Take) => download(encodeWav(mixOf(take)), `${fileName(take.title)}.wav`);

const saveSrt = (take: Take) =>
  download(new Blob([toSrt(subtitles(take.cues, take.steps))], { type: "application/x-subrip" }), `${fileName(take.title)}.srt`);

async function saveRoles(take: Take) {
  const files = [];
  for (const name of new Set(take.cues.map((c) => c.speaker))) {
    const audio = render(take.steps, take.clips, null, 0, (cue) => take.cues[cue].speaker === name);
    files.push({ name: `${fileName(name)}.mp3`, data: await encodeMp3(audio) });
  }
  download(await zip(files), `${fileName(take.title)} - từng vai.zip`);
}

async function saveChapters(take: Take) {
  const files = [];
  for (const [i, chapter] of chapters(take.script, take.cues).entries()) {
    const audio = mixOf({ ...take, steps: cutSteps(take.steps, chapter.from, chapter.to) });
    const number = String(i + 1).padStart(2, "0");
    files.push({ name: `${number} ${fileName(chapter.title || "Mở đầu")}.mp3`, data: await encodeMp3(audio) });
  }
  download(await zip(files), `${fileName(take.title)} - từng chương.zip`);
}

export function ExportDialog(props: {
  roles: number;
  chapterCount: number;
  /** Records what is missing. Null if that was stopped. */
  getTake(): Promise<Take | null>;
  onClose(): void;
}) {
  const { roles, chapterCount, getTake, onClose } = props;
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
      else setError("Chưa tạo xong giọng đọc nên chưa xuất được.");
    } catch (e) {
      if (!abort.current?.signal.aborted) {
        console.error(e);
        setError(e instanceof Error && e.message.startsWith("Trình duyệt") ? e.message : "Không xuất được tệp. Hãy thử lại hoặc chọn định dạng khác.");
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
        speakerOf: (cue) => ({ name: take.cues[cue].speaker, color: take.colorOf(take.cues[cue].speaker) }),
        title: take.title,
        width,
        height,
        signal: abort.current.signal,
        onProgress: (ratio) => setBusy({ what, ratio }),
      });
      download(blob, `${fileName(take.title)}.mp4`);
    });

  return (
    <Dialog title="Xuất tệp" onClose={onClose}>
      {error && (
        <p role="alert" className="mb-2 text-sm font-medium text-alert">
          {error}
        </p>
      )}
      {busy?.ratio !== undefined && (
        <div className="mb-2 flex items-center gap-4 text-sm">
          <progress aria-label="Đang tạo video" value={busy.ratio} className="h-1.5 flex-1 accent-ink" />
          <span className="tabular-nums">{Math.round(busy.ratio * 100)}%</span>
          <button type="button" onClick={() => abort.current?.abort()} className="font-medium underline underline-offset-4">
            Hủy
          </button>
        </div>
      )}
      <ul>
        <Row what="Video dọc" note="MP4 1080 × 1920, chữ chạy theo tiếng. Cho TikTok, Reels, Shorts." busy={busy?.what} onClick={(what) => video(what, 1080, 1920)} />
        <Row what="Video ngang" note="MP4 1920 × 1080. Cho YouTube." busy={busy?.what} onClick={(what) => video(what, 1920, 1080)} />
        <Row what="WAV" note="Âm thanh gốc, chưa nén." busy={busy?.what} onClick={(what) => run(what, saveWav)} />
        <Row what="Phụ đề SRT" note="Dùng cho phần mềm dựng video." busy={busy?.what} onClick={(what) => run(what, saveSrt)} />
        <Row
          what="Từng vai"
          note={roles > 1 ? "Mỗi vai một tệp MP3, dài bằng nhau để đặt chồng lên nhau khi dựng. Không kèm nhạc." : "Cần có ít nhất hai vai."}
          busy={busy?.what}
          disabled={roles < 2}
          onClick={(what) => run(what, saveRoles)}
        />
        <Row
          what="Từng chương"
          note={chapterCount > 1 ? `${chapterCount} tệp MP3.` : "Chia bài bằng dòng “Chương 1” hoặc “# Tên chương”."}
          busy={busy?.what}
          disabled={chapterCount < 2}
          onClick={(what) => run(what, saveChapters)}
        />
      </ul>
    </Dialog>
  );
}

function Row(props: { what: string; note: string; busy: string | undefined; disabled?: boolean; onClick(what: string): void }) {
  const { what, note, busy, disabled, onClick } = props;
  return (
    <li className="flex items-center justify-between gap-4 border-b border-rule py-3 last:border-0">
      <div>
        <p className="font-semibold">{what}</p>
        <p className="text-sm text-faded">{note}</p>
      </div>
      <button
        type="button"
        aria-label={`Tải ${what}`}
        disabled={disabled || !!busy}
        onClick={() => onClick(what)}
        className="shrink-0 rounded-md border border-ink px-4 py-2 text-sm font-semibold hover:bg-desk disabled:opacity-40"
      >
        {busy === what ? "Đang xuất…" : "Tải"}
      </button>
    </li>
  );
}
