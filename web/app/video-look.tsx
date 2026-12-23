import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { type Look, type Scene, painter } from "@/lib/video";

const STYLES: Record<Look["style"], string> = {
  card: "Trang kịch bản",
  center: "Phụ đề ở giữa",
  bottom: "Phụ đề ở dưới",
};

/** How videos look, with a small picture of the result. */
export function VideoLook({ look, scene, onChange }: { look: Look; scene: Scene; onChange(change: Partial<Look>): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const first = scene.subs[0];
    painter(canvas.current!, { ...scene, look })(first ? (first.from + first.to) / 2 : 0);
  });

  async function pickImage(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      onChange({ image: await createImageBitmap(file) });
    } catch {
      setError(t("Không mở được ảnh này. Hãy thử ảnh JPG hoặc PNG khác."));
    }
  }

  return (
    <div className="mb-2 flex gap-5 border-b border-rule pb-4 text-sm">
      <canvas ref={canvas} width={216} height={384} role="img" aria-label={t("Hình xem trước của video")} className="h-48 w-27 shrink-0 rounded-sm border border-rule" />
      <div className="min-w-0 flex-1">
        <fieldset>
          <legend className="mb-1 font-semibold">{t("Kiểu chữ trong video")}</legend>
          {Object.entries(STYLES).map(([style, label]) => (
            <label key={style} className="flex items-center gap-3 py-1">
              <input type="radio" name="look" checked={look.style === style} onChange={() => onChange({ style: style as Look["style"] })} className="size-4 accent-ink" />
              {t(label)}
            </label>
          ))}
        </fieldset>
        <label className="mt-3 block">
          <span className="font-semibold">{t("Ảnh nền")}</span>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => pickImage(e.target.files?.[0])}
            className="mt-1 w-full file:mr-3 file:rounded-md file:border file:border-solid file:border-ink file:bg-transparent file:px-3 file:py-1.5 file:font-semibold"
          />
        </label>
        {look.image && (
          <button type="button" onClick={() => onChange({ image: null })} className="mt-2 font-medium underline underline-offset-4">
            {t("Bỏ ảnh nền")}
          </button>
        )}
        {error && (
          <p role="alert" className="mt-2 font-medium text-alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
