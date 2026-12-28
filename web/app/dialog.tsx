import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { t } from "@/lib/i18n";

/** A modal sheet. It is mounted when open, and asks the parent to close it. */
export function Dialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current!.showModal(), []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={(e) => e.target === e.currentTarget && onClose()} // React also reports the closing of a dialog inside this one
      onClick={(e) => e.target === e.currentTarget && dialog.current!.close()}
      className="m-auto max-h-[85dvh] w-[min(30rem,calc(100vw-2rem))] overflow-hidden rounded-md bg-paper text-ink shadow-xl backdrop:bg-black/50"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-rule px-5 py-4">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <button type="button" onClick={() => dialog.current!.close()} className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium underline underline-offset-4">
            <X />
            {t("Đóng")}
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </dialog>
  );
}
