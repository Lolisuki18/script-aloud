import { t } from "@/lib/i18n";

/** A list to choose from. `titles` is by id, and so is what is chosen. */
export function Checklist({ titles, chosen, disabled, onChange }: { titles: Record<string, string>; chosen: string[]; disabled?: boolean; onChange(chosen: string[]): void }) {
  const ids = Object.keys(titles);
  const check = "flex cursor-pointer items-center gap-3 py-2.5 has-disabled:cursor-default has-disabled:opacity-60";
  return (
    <>
      <label className={`${check} mt-2 border-b border-rule font-semibold`}>
        <input type="checkbox" disabled={disabled} checked={chosen.length === ids.length} onChange={(e) => onChange(e.target.checked ? ids : [])} className="size-4 accent-ink" />
        {t("Chọn tất cả")}
      </label>
      <ul>
        {ids.map((id) => (
          <li key={id} className="border-b border-rule last:border-0">
            <label className={check}>
              <input
                type="checkbox"
                disabled={disabled}
                checked={chosen.includes(id)}
                onChange={(e) => onChange(e.target.checked ? [...chosen, id] : chosen.filter((c) => c !== id))}
                className="size-4 shrink-0 accent-ink"
              />
              <span className="min-w-0 truncate">{titles[id]}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}
