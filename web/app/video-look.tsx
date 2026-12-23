import { UserRound, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { type Look, type Scene, drawFace, painter } from "@/lib/video";

export type VideoRole = { speaker: string; name: string; color: string };

const STYLES: Record<Look["style"], string> = {
  card: "Trang kịch bản",
  center: "Phụ đề ở giữa",
  bottom: "Phụ đề ở dưới",
};

/** How videos look, with a small picture of the result. */
export function VideoLook({ look, scene, roles, onChange }: { look: Look; scene: Scene; roles: VideoRole[]; onChange(change: Partial<Look>): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(""); // the role whose picture was chosen last
  useEffect(() => {
    const sub = scene.subs.find((s) => scene.speakerOf(s.cue).name === shown) ?? scene.subs[0];
    painter(canvas.current!, { ...scene, look })(sub ? (sub.from + sub.to) / 2 : 0);
  });

  async function pickImage(file: File | undefined, keep: (image: ImageBitmap) => void) {
    if (!file) return;
    setError("");
    try {
      keep(await createImageBitmap(file));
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
            onChange={(e) => pickImage(e.target.files?.[0], (image) => onChange({ image }))}
            className="mt-1 w-full file:mr-3 file:rounded-md file:border file:border-solid file:border-ink file:bg-transparent file:px-3 file:py-1.5 file:font-semibold"
          />
        </label>
        {look.image && (
          <button type="button" onClick={() => onChange({ image: null })} className="mt-2 font-medium underline underline-offset-4">
            {t("Bỏ ảnh nền")}
          </button>
        )}
        <fieldset className="mt-3">
          <legend className="mb-1.5 font-semibold">{t("Ảnh từng vai")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {roles.map(({ speaker, name, color }) => {
              const face = look.faces[speaker];
              return (
                <span key={speaker} className="inline-flex max-w-full items-center rounded-md border border-rule has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-ink">
                  <label className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 px-2 py-1.5">
                    {face ? <Face image={face} /> : <UserRound className="rounded-full text-[#16212c]" style={{ background: color }} />}
                    <span className="truncate">{name}</span>
                    <input
                      type="file"
                      accept="image/*"
                      aria-label={t("Chọn ảnh cho {name}", { name })}
                      className="sr-only"
                      onChange={(e) => {
                        void pickImage(e.target.files?.[0], (image) => {
                          setShown(name);
                          onChange({ faces: { ...look.faces, [speaker]: image } });
                        });
                        e.target.value = ""; // so the same picture can be chosen again
                      }}
                    />
                  </label>
                  {face && (
                    <button
                      type="button"
                      aria-label={t("Bỏ ảnh của {name}", { name })}
                      onClick={() => onChange({ faces: Object.fromEntries(Object.entries(look.faces).filter(([other]) => other !== speaker)) })}
                      className="p-1.5"
                    >
                      <X />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="mt-2 font-medium text-alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

function Face({ image }: { image: ImageBitmap }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!.getContext("2d")!;
    c.clearRect(0, 0, 48, 48);
    drawFace(c, image, 0, 0, 48);
  }, [image]);
  return <canvas ref={canvas} aria-hidden width={48} height={48} className="size-6 shrink-0" />;
}
