import { Trash2 } from "lucide-react";
import { useState } from "react";
import { t } from "@/lib/i18n";
import type { Shelved } from "@/lib/saved";
import { Checklist } from "./checklist";
import { Dialog } from "./dialog";

/** Chooses which scripts to delete. */
export function DeleteDialog({ titles, books, onDelete, onClose }: { titles: Record<string, string>; books: Shelved[]; onDelete(ids: string[]): void; onClose(): void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  return (
    <Dialog title={t("Xóa nhiều bài")} onClose={onClose}>
      <p className="text-sm text-faded">{t("Xóa nhầm thì bấm Hoàn tác, trước khi đóng trang hoặc xóa tiếp bài khác.")}</p>
      <Checklist titles={titles} books={books} chosen={chosen} onChange={setChosen} />
      <div className="sticky -bottom-4 -mx-5 -mb-4 border-t border-rule bg-paper px-5 py-4 text-sm">
        <button
          type="button"
          disabled={!chosen.length}
          onClick={() => onDelete(chosen)}
          className="inline-flex items-center gap-2 rounded-md bg-ink px-5 py-2.5 font-semibold text-paper disabled:opacity-40"
        >
          <Trash2 />
          {t("Xóa {n} bài", { n: chosen.length })}
        </button>
      </div>
    </Dialog>
  );
}
