import { t } from "@/lib/i18n";
import { type Shelved, chapterTitle } from "@/lib/saved";

/** A list to choose from. `titles` is by id, and so is what is chosen. Each of the `books` can be chosen as a whole. */
export function Checklist(props: { titles: Record<string, string>; books?: Shelved[]; chosen: string[]; disabled?: boolean; onChange(chosen: string[]): void }) {
  const { titles, books, chosen, disabled, onChange } = props;
  const all = Object.keys(titles);
  const box = (ids: string[], label: string, style = "") => {
    const count = ids.filter((id) => chosen.includes(id)).length;
    return (
      <label className={`flex cursor-pointer items-center gap-3 py-2.5 has-disabled:cursor-default has-disabled:opacity-60 ${style}`}>
        <input
          type="checkbox"
          disabled={disabled}
          checked={count === ids.length}
          ref={(input) => {
            if (input) input.indeterminate = count > 0 && count < ids.length;
          }}
          onChange={(e) => onChange([...chosen.filter((id) => !ids.includes(id)), ...(e.target.checked ? ids : [])])}
          className="size-4 shrink-0 accent-ink"
        />
        <span className="min-w-0 truncate">{label}</span>
      </label>
    );
  };
  const row = "border-b border-rule last:border-0";
  return (
    <>
      {box(all, t("Chọn tất cả"), "mt-2 border-b border-rule font-semibold")}
      <ul>
        {(books ?? all.map((id) => ({ name: titles[id], ids: [id] }))).map(({ name, ids }) =>
          ids.length === 1 ? (
            <li key={ids[0]} className={row}>
              {box(ids, name)}
            </li>
          ) : (
            <li key={ids[0]} className={row}>
              {box(ids, t("{book} ({n} chương)", { book: name, n: ids.length }))}
              <details className="pb-2.5 pl-7">
                <summary className="w-fit cursor-pointer text-sm text-faded hover:text-ink">{t("Chọn từng chương")}</summary>
                <ul className="mt-1">
                  {ids.map((id) => (
                    <li key={id} className={row}>
                      {box([id], chapterTitle(id, titles[id]))}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ),
        )}
      </ul>
    </>
  );
}
