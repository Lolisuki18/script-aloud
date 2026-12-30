import type { LucideIcon } from "lucide-react";
import { Ellipsis } from "lucide-react";
import { useRef, useState } from "react";

export type MenuItem = { Icon: LucideIcon; label: string; isPhoneOnly?: boolean; onPick(): void };

/** A button that shows less used actions. */
export function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  function close() {
    setIsOpen(false);
    button.current!.focus();
  }
  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && close()}>
      <button
        ref={button}
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-2 rounded-md border border-ink px-3 py-2 font-semibold hover:bg-paper sm:px-4"
      >
        <Ellipsis />
        {label}
      </button>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={close} />
          <ul className="absolute right-0 z-20 mt-1.5 w-max min-w-52 rounded-md border border-rule bg-paper py-1.5 shadow-xl">
            {items.map(({ Icon, label, isPhoneOnly, onPick }) => (
              <li key={label} className={isPhoneOnly ? "sm:hidden" : ""}>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onPick();
                  }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left font-medium hover:bg-desk"
                >
                  <Icon className="text-faded" />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
