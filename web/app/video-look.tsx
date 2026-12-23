import { ImagePlus, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { UserError, t } from "@/lib/i18n";
import type { Slot } from "@/lib/media";
import { type Look, type Scene, painter } from "@/lib/video";
import { FileChip, Thumb } from "./file-chip";

export type VideoRole = { speaker: string; name: string; color: string };

const STYLES: Record<Look["style"], string> = {
  card: "Trang kịch bản",
  center: "Phụ đề ở giữa",
  bottom: "Phụ đề ở dưới",
};

/** How videos look, with a small picture of the result. */
export function VideoLook(props: {
  look: Look;
  scene: Scene;
  roles: VideoRole[];
  onStyle(style: Look["style"]): void;
  onFile(slot: Slot, file: File | null): Promise<void>;
}) {
  const { look, scene, roles, onStyle, onFile } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(""); // the role whose picture was chosen last
  useEffect(() => {
    const sub = scene.subs.find((s) => scene.speakerOf(s.cue).name === shown) ?? scene.subs[0];
    painter(canvas.current!, { ...scene, look })(sub ? (sub.from + sub.to) / 2 : 0);
  });

  /** Null takes the picture away. */
  async function pick(slot: Slot, file: File | null) {
    setError("");
    try {
      await onFile(slot, file);
    } catch (e) {
      setError(e instanceof UserError ? e.message : t("Không mở được ảnh này. Hãy thử ảnh JPG hoặc PNG khác."));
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
              <input type="radio" name="look" checked={look.style === style} onChange={() => onStyle(style as Look["style"])} className="size-4 accent-ink" />
              {t(label)}
            </label>
          ))}
        </fieldset>
        <p className="mt-3 mb-1.5 font-semibold">{t("Ảnh nền")}</p>
        <FileChip
          picture={look.image ? <Thumb image={look.image} className="rounded-xs" /> : <ImagePlus className="text-faded" />}
          label={look.image ? t("Đổi ảnh") : t("Chọn ảnh")}
          hint={t("Chọn ảnh nền")}
          accept="image/*"
          onFile={(file) => pick("image", file)}
          removeLabel={look.image && t("Bỏ ảnh nền")}
        />
        <fieldset className="mt-3">
          <legend className="mb-1.5 font-semibold">{t("Ảnh từng vai")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {roles.map(({ speaker, name, color }) => {
              const face = look.faces[speaker];
              return (
                <FileChip
                  key={speaker}
                  picture={face ? <Thumb image={face} className="rounded-full" /> : <UserRound className="rounded-full text-[#16212c]" style={{ background: color }} />}
                  label={name}
                  hint={t("Chọn ảnh cho {name}", { name })}
                  accept="image/*"
                  onFile={(file) => {
                    setShown(name);
                    void pick(`face/${speaker}`, file);
                  }}
                  removeLabel={face && t("Bỏ ảnh của {name}", { name })}
                />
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
