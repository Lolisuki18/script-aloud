import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Made, makeAll } from "@/lib/batch";
import { download } from "@/lib/download";
import { t } from "@/lib/i18n";
import { explain } from "@/lib/report";
import type { useSpeech } from "@/lib/use-speech";
import { numberTwins, zip } from "@/lib/zip";
import { Dialog } from "./dialog";
import { fileName } from "./export-dialog";
import { Report } from "./report";

/** Makes the MP3 files of several scripts in one go. Closing it stops the work. */
export function BatchDialog({ titles, speech, onClose }: { titles: Record<string, string>; speech: ReturnType<typeof useSpeech>; onClose(): void }) {
  const ids = Object.keys(titles); // oldest first, like episodes
  const [chosen, setChosen] = useState<string[]>([]);
  const [now, setNow] = useState<{ title: string; ratio: number } | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState("");
  const isStopped = useRef(false);
  useEffect(
    () => () => {
      isStopped.current = true;
    },
    [],
  );

  async function run() {
    isStopped.current = false;
    setMade(null);
    setError("");
    setNow({ title: "", ratio: 0 });
    try {
      const result = await makeAll(ids.filter((id) => chosen.includes(id)), speech, setNow, () => isStopped.current);
      if (!result) return;
      if (result.files.length) {
        const names = numberTwins(result.files.map((f) => fileName(f.title)));
        const files = result.files.map(({ data }, i) => ({ name: `${names[i]}.mp3`, data }));
        download(await zip(files), `ScriptAloud - ${t("{n} bài", { n: files.length })}.zip`);
      }
      setMade(result);
    } catch (e) {
      setError(explain(t("Không xuất được tệp. Hãy thử lại hoặc chọn định dạng khác."), e));
    } finally {
      setNow(null);
    }
  }

  const check = "flex cursor-pointer items-center gap-3 py-2.5 has-disabled:cursor-default has-disabled:opacity-60";
  return (
    <Dialog title={t("Tải nhiều bài")} onClose={onClose}>
      <p className="text-sm text-faded">{t("Mỗi bài thành một tệp MP3, tất cả nằm trong một tệp zip.")}</p>
      <label className={`${check} mt-2 border-b border-rule font-semibold`}>
        <input type="checkbox" disabled={!!now} checked={chosen.length === ids.length} onChange={(e) => setChosen(e.target.checked ? ids : [])} className="size-4 accent-ink" />
        {t("Chọn tất cả")}
      </label>
      <ul>
        {ids.map((id) => (
          <li key={id} className="border-b border-rule last:border-0">
            <label className={check}>
              <input
                type="checkbox"
                disabled={!!now}
                checked={chosen.includes(id)}
                onChange={(e) => setChosen(e.target.checked ? [...chosen, id] : chosen.filter((c) => c !== id))}
                className="size-4 shrink-0 accent-ink"
              />
              <span className="min-w-0 truncate">{titles[id]}</span>
            </label>
          </li>
        ))}
      </ul>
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
                {t("Hủy")}
              </button>
            </div>
            {/* The page shows this behind the dialog. */}
            <p className="mt-2 truncate">
              {speech.download ? t("Đang chuẩn bị môi trường: {percent}%", { percent: Math.floor((speech.download.loaded / speech.download.total) * 100) || 0 }) : now.title && t("Đang tạo “{title}”", { title: now.title })}
            </p>
            <p className="mt-1 text-faded">{t("Giữ trang này mở. Nếu dừng giữa chừng, các câu đã xong vẫn được giữ.")}</p>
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
