"use client";

import { Archive, Download, FolderOpen, Link, Plus, Trash2 } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { makeBackup, readBackup } from "@/lib/backup";
import { loadClip, saveClip } from "@/lib/clips";
import { download } from "@/lib/download";
import { t } from "@/lib/i18n";
import { readScriptFile } from "@/lib/import";
import { firstScript } from "@/lib/samples";
import { EMPTY, type Work, deleteWork, loadShelf, loadWork, newId, rememberOpen, saveWork, titleOf } from "@/lib/saved";
import { fromHash, isShared, toHash } from "@/lib/share";
import { useSpeech } from "@/lib/use-speech";
import { Dialog } from "./dialog";
import { Rich } from "./rich";
import { Studio } from "./studio";

const LONG_LINK = 4000; // chat apps start to cut links around here

export function Workspace() {
  const [shelf, setShelf] = useState(() => loadShelf(firstScript()));
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const speech = useSpeech(); // kept here so changing scripts does not load the models again

  function say(note: string, error = "") {
    setNote(note);
    setError(error);
  }

  function open(id: string, titles = shelf.titles) {
    setShelf({ titles, open: id });
    rememberOpen(id);
    say("");
  }

  /** Adds scripts and opens the last one. A script that is already here is not added twice. */
  function add(works: Work[], allowCopy = false): boolean {
    const titles = { ...shelf.titles };
    const known = new Map(Object.keys(titles).map((id) => [JSON.stringify(loadWork(id)), id]));
    let last = shelf.open;
    for (const work of works) {
      const same = allowCopy ? undefined : known.get(JSON.stringify(work));
      last = same ?? newId();
      if (same) continue;
      if (!saveWork(last, work)) {
        setShelf((s) => ({ ...s, titles }));
        say("", t("Trình duyệt không còn chỗ lưu. Hãy xóa bớt bài cũ rồi thử lại."));
        return false;
      }
      titles[last] = titleOf(work);
    }
    open(last, titles);
    return true;
  }

  async function openBackup(file: File) {
    const { works, clips } = await readBackup(new Uint8Array(await file.arrayBuffer()));
    let isComplete = true;
    // A line recorded again after the backup was made stays as it is.
    for (const [key, clip] of clips) if (!(await loadClip(key))) isComplete = (await saveClip(key, clip, true)) && isComplete;
    if (!add(works)) return;
    say(t("Đã mở lại {n} bài từ bản sao lưu.", { n: works.length }), isComplete ? "" : t("Trình duyệt không còn chỗ, nên thiếu một số câu bạn tự thu."));
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    try {
      if (/\.zip$/i.test(file.name)) return await openBackup(file);
      const script = (await readScriptFile(file)).trim();
      if (!script) return say("", t("Tệp {name} không có chữ nào.", { name: file.name }));
      add([{ ...EMPTY, name: file.name.replace(/\.\w+$/, ""), script }], true);
    } catch {
      say("", t("Không đọc được tệp {name}. Hãy dùng tệp .txt, .docx, .srt hoặc bản sao lưu .zip.", { name: file.name }));
    }
  }

  async function backup() {
    try {
      const works = Object.keys(shelf.titles).map(loadWork);
      const today = new Date().toLocaleDateString("sv"); // 2026-12-31
      download(await makeBackup(works, loadClip), `script-aloud-${today}.zip`);
      say(t("Đã tải bản sao lưu của {n} bài. Bấm Mở tệp để mở lại, kể cả trên máy khác.", { n: works.length }));
    } catch (e) {
      console.error(e);
      say("", t("Không tạo được bản sao lưu. Hãy thử lại."));
    }
  }

  async function share() {
    const work = loadWork(shelf.open);
    if (!work.script.trim()) return say("", t("Bài này chưa có chữ để chia sẻ."));
    const link = location.origin + location.pathname + (await toHash(work));
    try {
      await navigator.clipboard.writeText(link);
      say(link.length > LONG_LINK ? t("Đã sao chép link. Link rất dài nên ứng dụng chat có thể cắt mất, gửi bản sao lưu sẽ chắc hơn.") : t("Đã sao chép link. Ai mở link cũng có bản riêng của bài này."));
    } catch {
      prompt(t("Sao chép link này:"), link);
    }
  }

  const openLink = useEffectEvent(async () => {
    const { hash } = location;
    if (!isShared(hash)) return;
    history.replaceState(null, "", location.pathname); // so a reload does not open it again
    try {
      const work = await fromHash(hash);
      if (add([work])) say(t("Đã mở bài được chia sẻ."));
    } catch {
      say("", t("Link chia sẻ này bị hỏng hoặc bị cắt mất một phần."));
    }
  });
  useEffect(() => {
    const onHash = () => void openLink();
    onHash();
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  function remove() {
    if (!confirm(t("Xóa bài “{title}”? Không thể lấy lại.", { title: shelf.titles[shelf.open] }))) return;
    deleteWork(shelf.open);
    const titles = { ...shelf.titles };
    delete titles[shelf.open];
    const last = Object.keys(titles).at(-1);
    if (last) return open(last, titles);
    const id = newId();
    saveWork(id, EMPTY);
    open(id, { [id]: titleOf(EMPTY) });
  }

  const button = "inline-flex items-center gap-2 rounded-md border border-ink px-4 py-2 font-semibold hover:bg-paper";
  const link = "inline-flex items-center gap-1.5 px-2 py-2 font-medium underline underline-offset-4";
  return (
    <>
      <div className="mx-auto mb-4 flex max-w-6xl flex-wrap items-center gap-2 px-4 text-sm sm:px-6">
        <select
          aria-label={t("Bài đang mở")}
          value={shelf.open}
          onChange={(e) => open(e.target.value)}
          className="w-full min-w-0 rounded-md border border-rule bg-paper px-3 py-2 sm:w-72"
        >
          {Object.entries(shelf.titles)
            .reverse()
            .map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
        </select>
        <button type="button" onClick={() => add([EMPTY], true)} className={button}>
          <Plus />
          {t("Bài mới")}
        </button>
        <label className={`${button} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}>
          <FolderOpen />
          {t("Mở tệp")}
          <input
            type="file"
            accept=".txt,.md,.srt,.docx,.zip"
            className="sr-only"
            onChange={(e) => {
              void openFile(e.target.files?.[0]);
              e.target.value = ""; // so the same file can be opened again
            }}
          />
        </label>
        <button type="button" onClick={share} className={link}>
          <Link />
          {t("Chép link chia sẻ")}
        </button>
        <button type="button" onClick={backup} className={link}>
          <Archive />
          {t("Sao lưu tất cả")}
        </button>
        <button type="button" onClick={remove} className={link}>
          <Trash2 />
          {t("Xóa bài")}
        </button>
        <p role="status" className="w-full empty:hidden">
          {note}
        </p>
        {error && (
          <p role="alert" className="w-full font-medium text-alert">
            {error}
          </p>
        )}
      </div>
      <Studio
        key={shelf.open}
        id={shelf.open}
        speech={speech}
        onTitle={(title) => setShelf((s) => (s.titles[s.open] === title ? s : { ...s, titles: { ...s.titles, [s.open]: title } }))}
      />
      {speech.question && (
        <Dialog title={t("Chuẩn bị môi trường")} onClose={() => speech.question?.answer(false)}>
          <p>
            <Rich>{t("Lần đầu cần tải **{n} MB** để tạo giọng ngay trên máy bạn. Nên dùng Wi-Fi. Những lần sau không phải tải lại.", { n: speech.question.megabytes })}</Rich>
          </p>
          <button type="button" onClick={() => speech.question?.answer(true)} className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#ffe14d] px-5 py-2.5 font-semibold text-[#16212c] hover:bg-[#ffeb85]">
            <Download />
            {t("Tiếp tục")}
          </button>
        </Dialog>
      )}
    </>
  );
}
