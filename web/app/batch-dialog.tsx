import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Made, makeAll } from "@/lib/batch";
import { download } from "@/lib/download";
import { t } from "@/lib/i18n";
import { BATCH_ID, type Media, type Slot, loadMedia, saveMedia } from "@/lib/media";
import { explain } from "@/lib/report";
import type { Shelved } from "@/lib/saved";
import type { useSpeech } from "@/lib/use-speech";
import { numberTwins, zip } from "@/lib/zip";
import { Checklist } from "./checklist";
import { Dialog } from "./dialog";
import { fileName } from "./export-dialog";
import { Report } from "./report";

/** Makes the MP3 files of several scripts in one go. Stopping or closing it saves what is finished. */
export function BatchDialog({ titles, books, speech, onClose }: { titles: Record<string, string>; books: Shelved[]; speech: ReturnType<typeof useSpeech>; onClose(): void }) {
  const ids = Object.keys(titles); // oldest first, like episodes
  const [chosen, setChosen] = useState<string[]>([]);
  const [now, setNow] = useState<{ title: string; ratio: number; finished: number } | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [leftovers, setLeftovers] = useState<Media[]>([]); // made, but the page closed before they were downloaded
  const [error, setError] = useState("");
  const isStopped = useRef(false);
  useEffect(
    () => () => {
      isStopped.current = true;
    },
    [],
  );

  const findLeftovers = () => loadMedia(BATCH_ID).then(setLeftovers);
  useEffect(() => void findLeftovers(), []);
  const drop = (slots: Slot[]) => Promise.all(slots.map((slot) => saveMedia(BATCH_ID, slot, null)));

  async function save(made: { title: string; data: Blob }[]) {
    const names = numberTwins(made.map((f) => fileName(f.title)));
    const files = made.map(({ data }, i) => ({ name: `${names[i]}.mp3`, data }));
    download(await zip(files), `ScriptAloud - ${t("{n} bài", { n: files.length })}.zip`);
  }
  async function saveLeftovers() {
    setError("");
    try {
      await save(leftovers.map(({ file }) => ({ title: file.name, data: file })));
      await drop(leftovers.map((m) => m.slot));
    } catch (e) {
      setError(explain(t("Không xuất được tệp. Hãy thử lại hoặc chọn định dạng khác."), e));
    }
    await findLeftovers();
  }

  const isBusy = !!now;
  useEffect(() => {
    if (!isBusy) return;
    // A sleeping computer makes nothing. The browser lets go of the lock when the page is hidden.
    let lock: WakeLockSentinel | undefined;
    let isOver = false;
    const stayAwake = async () => {
      if (document.visibilityState !== "visible") return;
      lock = await navigator.wakeLock?.request("screen").catch(() => undefined);
      if (isOver) void lock?.release();
    };
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    void stayAwake();
    document.addEventListener("visibilitychange", stayAwake);
    addEventListener("beforeunload", warn);
    return () => {
      isOver = true;
      void lock?.release();
      document.removeEventListener("visibilitychange", stayAwake);
      removeEventListener("beforeunload", warn);
    };
  }, [isBusy]);

  async function run() {
    isStopped.current = false;
    setMade(null);
    setError("");
    setNow({ title: "", ratio: 0, finished: 0 });
    try {
      const result = await makeAll(ids.filter((id) => chosen.includes(id)), speech, setNow, () => isStopped.current);
      if (!result) return;
      if (result.files.length) {
        await save(result.files);
        await drop(result.files.map((f): Slot => `mp3/${f.id}`));
      }
      setMade(result);
      setChosen(chosen.filter((id) => !result.files.some((f) => f.id === id))); // the rest can go on from here
    } catch (e) {
      setError(explain(t("Không xuất được tệp. Hãy thử lại hoặc chọn định dạng khác."), e));
    } finally {
      setNow(null);
      void findLeftovers();
    }
  }

  return (
    <Dialog title={t("Tải nhiều bài")} onClose={onClose}>
      <p className="text-sm text-faded">{t("Mỗi bài thành một tệp MP3, tất cả nằm trong một tệp zip.")}</p>
      {!now && leftovers.length > 0 && (
        <div className="mt-3 rounded-md border border-rule px-4 py-3 text-sm">
          <p>{t("Lần trước còn {n} bài đã làm xong mà chưa tải.", { n: leftovers.length })}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <button type="button" onClick={saveLeftovers} className="font-semibold underline underline-offset-4">
              {t("Tải {n} bài này", { n: leftovers.length })}
            </button>
            <button type="button" onClick={() => drop(leftovers.map((m) => m.slot)).then(findLeftovers)} className="font-medium underline underline-offset-4">
              {t("Bỏ, không cần nữa")}
            </button>
          </div>
        </div>
      )}
      <Checklist titles={titles} books={books} chosen={chosen} disabled={!!now} onChange={setChosen} />
      <div className="sticky -bottom-4 -mx-5 -mb-4 border-t border-rule bg-paper px-5 py-4 text-sm">
        {now ? (
          <>
            <div className="flex items-center gap-4">
              <progress aria-label={t("Đang tạo")} value={now.ratio} className="h-1.5 min-w-0 flex-1 accent-ink" />
              <span className="tabular-nums">{Math.round(now.ratio * 100)}%</span>
              <button
                type="button"
                onClick={() => {
                  isStopped.current = true;
                }}
                className="font-medium underline underline-offset-4"
              >
                {now.finished ? t("Dừng và tải {n} bài đã xong", { n: now.finished }) : t("Hủy")}
              </button>
            </div>
            {/* The page shows this behind the dialog. */}
            <p className="mt-2 truncate">
              {speech.download ? t("Đang chuẩn bị môi trường: {percent}%", { percent: Math.floor((speech.download.loaded / speech.download.total) * 100) || 0 }) : now.title && t("Đang tạo “{title}”", { title: now.title })}
            </p>
            <p className="mt-1 text-faded">{t("Giữ trang này mở. Nếu trang bị tắt, các bài đã xong vẫn còn ở đây.")}</p>
          </>
        ) : (
          <button
            type="button"
            disabled={!chosen.length}
            onClick={run}
            className="inline-flex items-center gap-2 rounded-md bg-[#ffe14d] px-5 py-2.5 font-semibold text-[#16212c] hover:bg-[#ffeb85] disabled:opacity-40"
          >
            <Download />
            {t("Tải {n} bài", { n: chosen.length })}
          </button>
        )}
        <div role="status">
          {made && made.files.length > 0 && <p className="mt-3 font-medium">{t("Đã tải {n} bài.", { n: made.files.length })}</p>}
          {made && made.files.length > 0 && chosen.length > made.failed.length && <p className="mt-1">{t("Các bài còn lại vẫn được chọn, bấm tải để làm tiếp.")}</p>}
          {made?.failed.map(({ title, reason }, i) => (
            <p key={i} className="mt-2 text-alert">
              {t("Chưa tải được “{title}”.", { title })} {reason}
              <Report error={reason} />
            </p>
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-3 font-medium text-alert">
            {error}
            <Report error={error} />
          </p>
        )}
      </div>
    </Dialog>
  );
}
