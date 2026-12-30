import { Send } from "lucide-react";
import { useState } from "react";
import { t } from "@/lib/i18n";
import { TELEGRAM, isUnexpected, reportOf } from "@/lib/report";

/** Follows an error message. Copies the details and opens the author's Telegram. Not shown for errors the user can fix. */
export function Report({ error }: { error: string }) {
  const [copied, setCopied] = useState("");
  if (!isUnexpected(error)) return null;
  function copy() {
    const report = reportOf(error);
    navigator.clipboard.writeText(report).then(
      () => setCopied(error),
      () => prompt(t("Sao chép thông tin này:"), report),
    );
  }
  return (
    <>
      {" "}
      <a href={TELEGRAM} target="_blank" rel="noopener noreferrer" onClick={copy} className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4">
        <Send />
        {t("Báo lỗi qua Telegram")}
      </a>
      {copied === error && <span className="block">{t("Đã chép thông tin lỗi, không kèm kịch bản. Hãy dán vào Telegram rồi gửi.")}</span>}
    </>
  );
}
