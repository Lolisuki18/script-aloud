import type { LucideIcon } from "lucide-react";
import { AudioLines, Cpu, Mic, Music, Trash2 } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { type ClipInfo, deleteClips, listClips } from "@/lib/clips";
import { t, uiLang } from "@/lib/i18n";
import { mediaBytes } from "@/lib/media";
import { deleteModels, modelBytes } from "@/lib/model-files";
import { type Work, loadWork, savedIds } from "@/lib/saved";
import { lineOf, unusedRecordings } from "@/lib/storage";
import { Dialog } from "./dialog";

type Trashed = { work: Work }[] | undefined;
type Usage = { models: number; made: ClipInfo[]; mine: ClipInfo[]; unused: ClipInfo[]; media: number };

const sizeOf = (bytes: number) => `${(bytes && Math.max(0.1, bytes / 1e6)).toLocaleString(uiLang(), { maximumFractionDigits: bytes < 10e6 ? 1 : 0 })} MB`;
const sum = (clips: ClipInfo[]) => clips.reduce((n, c) => n + c.bytes, 0);

/** Read again before anything is deleted, because another tab may have added a script. */
async function measure(trashed: Trashed): Promise<Usage> {
  const [models, clips, media] = await Promise.all([modelBytes(), listClips(), mediaBytes()]);
  const works = [...savedIds().map(loadWork), ...(trashed ?? []).map((g) => g.work)];
  const mine = clips.filter((c) => c.isPrecious);
  const unused = unusedRecordings(mine.map((c) => c.key), works);
  return { models, media, made: clips.filter((c) => !c.isPrecious), mine, unused: mine.filter((c) => unused.has(c.key)) };
}

/** Shows what the app keeps in this browser. `trashed` are deleted scripts that can still be brought back. */
export function StorageDialog({ trashed, onClose }: { trashed: Trashed; onClose(): void }) {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState("");
  const refresh = useCallback(
    () => measure(trashed).then(setUsage, () => setError(t("Trình duyệt đang chặn bộ nhớ nên không xem được dung lượng."))),
    [trashed],
  );
  useEffect(() => void refresh(), [refresh]);

  async function clear(remove: () => Promise<void>) {
    setError("");
    try {
      await remove();
    } catch (e) {
      console.warn("Could not free storage", e);
      setError(t("Chưa xóa được. Hãy đóng các tab ScriptAloud khác rồi thử lại."));
    }
    await refresh();
  }

  return (
    <Dialog title={t("Dung lượng")} onClose={onClose}>
      {usage && (
        <>
          <p>
            {t("ScriptAloud đang dùng {size} trong trình duyệt này.", { size: sizeOf(usage.models + usage.media + sum(usage.made) + sum(usage.mine)) })}
          </p>
          <ul className="mt-2">
            <Row
              Icon={Cpu}
              what={t("Bộ giọng")}
              size={usage.models}
              note={t("Để tạo giọng ngay trên máy bạn.")}
              removable={usage.models}
              warning={t("Lần sau tạo giọng sẽ phải tải lại.")}
              onRemove={() => clear(deleteModels)}
            />
            <Row
              Icon={AudioLines}
              what={t("Câu đã tạo")}
              size={sum(usage.made)}
              note={t("{n} câu do máy đọc.", { n: usage.made.length })}
              removable={sum(usage.made)}
              warning={t("Máy sẽ phải tạo lại các câu này khi bạn mở bài.")}
              onRemove={() => clear(async () => deleteClips((await measure(trashed)).made.map((c) => c.key)))}
            />
            <Row
              Icon={Mic}
              what={t("Bản bạn tự thu")}
              size={sum(usage.mine)}
              note={usage.unused.length ? t("{n} câu, trong đó {unused} câu không còn trong bài nào.", { n: usage.mine.length, unused: usage.unused.length }) : t("{n} câu, đều đang có trong bài.", { n: usage.mine.length })}
              removable={sum(usage.unused)}
              warning={t("Chỉ xóa {n} câu dưới đây. Đã xóa thì không lấy lại được.", { n: usage.unused.length })}
              // Only what was shown, and only if no script uses it by now.
              onRemove={() =>
                clear(async () => {
                  const shown = new Set(usage.unused.map((c) => c.key));
                  await deleteClips((await measure(trashed)).unused.map((c) => c.key).filter((key) => shown.has(key)));
                })
              }
            >
              <ul className="mt-2 max-h-40 overflow-y-auto rounded-md border border-rule px-3 py-2" tabIndex={0} aria-label={t("Các câu sẽ xóa")}>
                {usage.unused.map(({ key }) => {
                  const { speaker, text } = lineOf(key);
                  return (
                    <li key={key} className="py-0.5">
                      <b className="font-semibold">{speaker}:</b> {text}
                    </li>
                  );
                })}
              </ul>
            </Row>
            <Row Icon={Music} what={t("Nhạc, ảnh, MP3 chưa tải")} size={usage.media} note={t("Nhạc và ảnh tự xóa cùng với bài. MP3 chưa tải nằm ở mục Tải nhiều bài.")} />
          </ul>
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}

function Row(props: {
  Icon: LucideIcon;
  what: string;
  size: number;
  note: string;
  /** Bytes that the button frees. */
  removable?: number;
  warning?: string;
  onRemove?(): Promise<void>;
  /** Shown before it is deleted. */
  children?: ReactNode;
}) {
  const { Icon, what, size, note, removable, warning, onRemove, children } = props;
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  return (
    <li className="border-b border-rule py-3 last:border-0">
      <div className="flex items-center gap-4">
        <Icon className="size-5 shrink-0 text-faded" />
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-3 font-semibold">
            {what}
            <span className="tabular-nums">{sizeOf(size)}</span>
          </p>
          <p className="text-sm text-faded">{note}</p>
        </div>
        {!!removable && !isAsking && (
          <button
            type="button"
            aria-label={t("Dọn {what}", { what })}
            onClick={() => setIsAsking(true)}
            className="shrink-0 rounded-md border border-ink px-4 py-2 text-sm font-semibold hover:bg-desk"
          >
            {t("Dọn")}
          </button>
        )}
      </div>
      {!!removable && isAsking && (
        <div className="mt-3 text-sm sm:pl-9">
          <p>{warning}</p>
          {children}
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                setIsBusy(true);
                await onRemove?.();
                setIsBusy(false);
                setIsAsking(false);
              }}
              className="inline-flex items-center gap-2 rounded-md border border-alert px-4 py-2 font-semibold text-alert hover:bg-desk disabled:opacity-40"
            >
              <Trash2 />
              {t("Xóa {size}", { size: sizeOf(removable) })}
            </button>
            <button type="button" autoFocus disabled={isBusy} onClick={() => setIsAsking(false)} className="font-medium underline underline-offset-4">
              {t("Giữ lại")}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
