import { BookOpen, Gauge } from "lucide-react";
import { useState } from "react";
import { detectLang } from "@/lib/casting";
import type { Book } from "@/lib/epub";
import { t } from "@/lib/i18n";
import type { Role } from "@/lib/saved";
import { VOICES } from "@/lib/script";
import { Checklist } from "./checklist";
import { Dialog } from "./dialog";
import { RoleSlider } from "./studio";
import { VoicePicker } from "./voice-picker";

/** Chooses which chapters of a book to open, and who reads them. */
export function BookDialog({ book, onOpen, onClose }: { book: Book; onOpen(chapters: number[], reader: Partial<Role>): void; onClose(): void }) {
  const titles = Object.fromEntries(book.chapters.map((c, i) => [i, c.title]));
  const [chosen, setChosen] = useState(Object.keys(titles));
  const [reader, setReader] = useState(() => {
    const lang = detectLang(book.chapters.map((c) => c.text.slice(0, 500)).join(" "));
    return { voice: VOICES.find((v) => v.lang === lang)!.id, speed: 1 };
  });
  return (
    <Dialog title={book.title || t("Mở sách")} onClose={onClose}>
      <p className="text-sm text-faded">{t("Mỗi chương mở thành một bài riêng, do một giọng đọc.")}</p>
      <VoicePicker speaker={t("Người kể")} value={reader.voice} onChange={(voice) => setReader({ ...reader, voice })} />
      <RoleSlider Icon={Gauge} label={t("Tốc độ")} min={0.7} max={1.4} value={reader.speed} shown={`${reader.speed.toFixed(1)}×`} onChange={(speed) => setReader({ ...reader, speed })} />
      <Checklist titles={titles} chosen={chosen} onChange={setChosen} />
      <div className="sticky -bottom-4 -mx-5 -mb-4 border-t border-rule bg-paper px-5 py-4 text-sm">
        <button
          type="button"
          disabled={!chosen.length}
          onClick={() => onOpen(chosen.map(Number).sort((a, b) => a - b), reader)}
          className="inline-flex items-center gap-2 rounded-md bg-[#ffe14d] px-5 py-2.5 font-semibold text-[#16212c] hover:bg-[#ffeb85] disabled:opacity-40"
        >
          <BookOpen />
          {t("Mở {n} chương", { n: chosen.length })}
        </button>
      </div>
    </Dialog>
  );
}
