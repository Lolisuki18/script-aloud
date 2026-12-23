import { GripVertical } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { t } from "@/lib/i18n";
import { rowsOf, withRows } from "@/lib/script";
import { Dialog } from "./dialog";

/** Move the rows of a script by dragging, or with the arrow keys. */
export function ArrangeDialog({ script, onClose }: { script: string; onClose(script: string): void }) {
  const [rows, setRows] = useState(() => rowsOf(script).map((text, id) => ({ id, text })));
  const [held, setHeld] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);

  function move(id: number, to: number) {
    const from = rows.findIndex((r) => r.id === id);
    if (to === from || to < 0 || to >= rows.length) return;
    flushSync(() => setRows(rows.toSpliced(from, 1).toSpliced(to, 0, rows[from])));
    list.current!.children[to].scrollIntoView({ block: "nearest" });
  }

  function drag(e: PointerEvent) {
    if (held === null) return;
    const { left, width } = list.current!.getBoundingClientRect();
    const over = document.elementFromPoint(left + width / 2, e.clientY)?.closest("li");
    if (over && list.current!.contains(over)) move(held, [...list.current!.children].indexOf(over));
  }

  function onKey(e: KeyboardEvent<HTMLButtonElement>, id: number, at: number) {
    const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const handle = e.currentTarget;
    move(id, at + by);
    handle.focus(); // moving it in the page takes the focus away
  }

  return (
    <Dialog title={t("Sắp xếp câu")} onClose={() => onClose(withRows(script, rows.map((r) => r.text)))}>
      <p className="mb-3 text-sm text-faded">{t("Kéo để đổi chỗ, hoặc chọn một câu rồi bấm ↑ ↓. Đóng lại là xong.")}</p>
      {/* The list holds the pointer, because a row leaves the page for a moment each time it moves. */}
      <ol ref={list} onPointerMove={drag} onLostPointerCapture={() => setHeld(null)} className="select-none">
        {rows.map(({ id, text }, at) => (
          <li key={id} className={`rounded-sm border-b border-rule ${held === id ? "bg-[#ffe14d] text-[#16212c]" : ""}`}>
            <button
              type="button"
              aria-label={t("Câu {n}: {text}", { n: at + 1, text })}
              onPointerDown={(e) => {
                list.current!.setPointerCapture(e.pointerId);
                setHeld(id);
              }}
              onKeyDown={(e) => onKey(e, id, at)}
              className="flex w-full cursor-grab touch-none items-center gap-2 px-1 py-2.5 text-left"
            >
              <GripVertical className="opacity-60" />
              <span className="truncate">{text}</span>
            </button>
          </li>
        ))}
      </ol>
    </Dialog>
  );
}
