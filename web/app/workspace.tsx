"use client";

import { useState } from "react";
import { readScriptFile } from "@/lib/import";
import { CAFE } from "@/lib/samples";
import { EMPTY, type Work, deleteWork, loadShelf, newId, rememberOpen, saveWork, titleOf } from "@/lib/saved";
import { useSpeech } from "@/lib/use-speech";
import { Studio } from "./studio";

export function Workspace() {
  const [shelf, setShelf] = useState(() => loadShelf(CAFE));
  const [error, setError] = useState("");
  const speech = useSpeech(); // kept here so changing scripts does not load the models again

  function open(id: string, titles = shelf.titles) {
    setShelf({ titles, open: id });
    rememberOpen(id);
    setError("");
  }

  function add(work: Work) {
    const id = newId();
    if (!saveWork(id, work)) return setError("Trình duyệt không còn chỗ lưu. Hãy xóa bớt bài cũ rồi thử lại.");
    open(id, { ...shelf.titles, [id]: titleOf(work) });
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    try {
      const script = (await readScriptFile(file)).trim();
      if (!script) return setError(`Tệp ${file.name} không có chữ nào.`);
      add({ ...EMPTY, name: file.name.replace(/\.\w+$/, ""), script });
    } catch {
      setError(`Không đọc được tệp ${file.name}. Hãy dùng tệp .txt, .docx hoặc .srt.`);
    }
  }

  function remove() {
    if (!confirm(`Xóa bài “${shelf.titles[shelf.open]}”? Không thể lấy lại.`)) return;
    deleteWork(shelf.open);
    const titles = { ...shelf.titles };
    delete titles[shelf.open];
    const last = Object.keys(titles).at(-1);
    if (last) return open(last, titles);
    const id = newId();
    saveWork(id, EMPTY);
    open(id, { [id]: titleOf(EMPTY) });
  }

  const button = "rounded-md border border-ink px-4 py-2 font-semibold hover:bg-paper";
  return (
    <>
      <div className="mx-auto mb-4 flex max-w-6xl flex-wrap items-center gap-2 px-4 text-sm sm:px-6">
        <select
          aria-label="Bài đang mở"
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
        <button type="button" onClick={() => add(EMPTY)} className={button}>
          Bài mới
        </button>
        <label className={`${button} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}>
          Mở tệp
          <input
            type="file"
            accept=".txt,.md,.srt,.docx"
            className="sr-only"
            onChange={(e) => {
              void openFile(e.target.files?.[0]);
              e.target.value = ""; // so the same file can be opened again
            }}
          />
        </label>
        <button type="button" onClick={remove} className="px-2 py-2 font-medium underline underline-offset-4">
          Xóa bài
        </button>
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
    </>
  );
}
