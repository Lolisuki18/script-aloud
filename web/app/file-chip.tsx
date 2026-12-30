import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

/** Chooses a file, shows what was chosen, and can take it away. Replaces the file field that browsers draw in their own language. */
export function FileChip(props: {
  /** An icon, or a small version of the chosen picture. */
  picture: ReactNode;
  label: string;
  hint: string;
  accept: string;
  /** Null takes the file away. */
  onFile(file: File | null): void;
  /** Only when there is a file. */
  removeLabel?: string | false | null;
}) {
  const { picture, label, hint, accept, onFile, removeLabel } = props;
  return (
    <span className="inline-flex max-w-full items-center rounded-md border border-rule hover:border-ink has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-ink">
      <label className="inline-flex min-w-0 cursor-pointer items-center gap-2 px-2.5 py-1.5 font-medium">
        {picture}
        <span className="truncate">{label}</span>
        <input
          type="file"
          accept={accept}
          aria-label={hint}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = ""; // so the same file can be chosen again
          }}
        />
      </label>
      {removeLabel && (
        <button type="button" aria-label={removeLabel} title={removeLabel} onClick={() => onFile(null)} className="p-2">
          <X />
        </button>
      )}
    </span>
  );
}

/** The middle of a picture, as a small square. */
export function Thumb({ image, className }: { image: ImageBitmap; className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const side = Math.min(image.width, image.height);
    const c = canvas.current!.getContext("2d")!;
    c.clearRect(0, 0, 64, 64);
    c.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 64, 64);
  }, [image]);
  return <canvas ref={canvas} aria-hidden width={64} height={64} className={`size-6 shrink-0 ${className}`} />;
}
