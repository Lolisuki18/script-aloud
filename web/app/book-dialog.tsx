import { BookOpen } from "lucide-react";
import { useState } from "react";
import type { Book } from "@/lib/epub";
import { t } from "@/lib/i18n";
import { Checklist } from "./checklist";
import { Dialog } from "./dialog";

/** Chooses which chapters of a book to open. */
export function BookDialog({ book, onOpen, onClose }: { book: Book; onOpen(chapters: number[]): void; onClose(): void }) {
  const titles = Object.fromEntries(book.chapters.map((c, i) => [i, c.title]));
  const [chosen, setChosen] = useState(Object.keys(titles));
  return (
    <Dialog title={book.title || t("Mở sách")} onClose={onClose}>
      <p className="text-sm text-faded">{t("Mỗi chương mở thành một bài riêng, do một giọng đọc.")}</p>
      <Checklist titles={titles} chosen={chosen} onChange={setChosen} />
      <div className="sticky -bottom-4 -mx-5 -mb-4 border-t border-rule bg-paper px-5 py-4 text-sm">
        <button
          type="button"
          disabled={!chosen.length}
          onClick={() => onOpen(chosen.map(Number).sort((a, b) => a - b))}
          className="inline-flex items-center gap-2 rounded-md bg-[#ffe14d] px-5 py-2.5 font-semibold text-[#16212c] hover:bg-[#ffeb85] disabled:opacity-40"
        >
          <BookOpen />
          {t("Mở {n} chương", { n: chosen.length })}
        </button>
      </div>
    </Dialog>
  );
}
