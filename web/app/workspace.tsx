"use client";

import { Archive, BookOpen, CopyPlus, Download, FolderOpen, HardDrive, Link, ListChecks, ListX, Plus, Trash2, Undo2, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { makeBackup, readBackup } from "@/lib/backup";
import { prepare } from "@/lib/batch";
import { loadClip, saveClip } from "@/lib/clips";
import { download } from "@/lib/download";
import { type Book, readBook } from "@/lib/epub";
import { UserError, t } from "@/lib/i18n";
import { readScriptFile } from "@/lib/import";
import { BATCH_ID, KNOWN_ID, type Media, deleteMedia, loadMedia, saveMedia } from "@/lib/media";
import { explain } from "@/lib/report";
import { firstScript, samples } from "@/lib/samples";
import { EMPTY, type Role, type Work, chapterTitle, deleteWork, loadKnown, loadShelf, loadWork, newId, nextEpisode, recognise, rememberOpen, resume, saveKnown, saveWork, shelve, titleOf } from "@/lib/saved";
import { NARRATOR } from "@/lib/script";
import { fromHash, isShared, toHash } from "@/lib/share";
import { useSpeech } from "@/lib/use-speech";
import { BatchDialog } from "./batch-dialog";
import { BookDialog } from "./book-dialog";
import { DeleteDialog } from "./delete-dialog";
import { Dialog } from "./dialog";
import { Menu } from "./menu";
import { Report } from "./report";
import { Rich } from "./rich";
import { StorageDialog } from "./storage-dialog";
import { Studio } from "./studio";

/** The scripts that were deleted last. `blank` is the empty one that took their place, if no other was left. */
type Trash = { gone: { id: string; work: Work; media: Media[] }[]; blank?: string };

const LONG_LINK = 4000; // chat apps start to cut links around here

export function Workspace() {
  const [shelf, setShelf] = useState(() => loadShelf(firstScript()));
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const [trash, setTrash] = useState<Trash | null>(null); // until something else is deleted or the page closes
  const [isBatch, setIsBatch] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false); // choosing which scripts
  const [isMeasuring, setIsMeasuring] = useState(false); // the storage in use
  const [book, setBook] = useState<Book | null>(null); // whose chapters are being chosen
  const [isChoosing, setIsChoosing] = useState(false); // a sample
  const [autoPlay, setAutoPlay] = useState(""); // the chapter that starts by itself
  const [round, setRound] = useState(0); // opens the script again when its files came from a backup
  const speech = useSpeech(); // kept here so changing scripts does not load the models again

  function say(note: string, error = "") {
    setNote(note);
    setError(error);
  }

  function open(id: string, titles = shelf.titles) {
    setShelf({ titles, open: id });
    rememberOpen(id);
    setAutoPlay("");
    say("");
  }

  const books = shelve(shelf.titles);
  const openBook = books.find((b) => b.ids.includes(shelf.open))!;
  const findNext = (): string | undefined => openBook.ids[openBook.ids.indexOf(shelf.open) + 1];
  function prepareNext() {
    let isStopped = false;
    const next = findNext();
    if (next) void prepare(loadWork(next), speech.say, () => isStopped);
    return () => {
      isStopped = true;
    };
  }
  function playNext(isSleeping: boolean) {
    const next = findNext();
    if (!next) return;
    open(next);
    if (!isSleeping) setAutoPlay(next);
  }

  /** Adds scripts with their music and pictures, and opens the last one. A script that is already here is not added twice.
   *  The chapters of a book open at the first one, and none are kept if they do not all fit. */
  async function add(works: Work[], { allowCopy = false, media = [], isBook = false }: { allowCopy?: boolean; media?: Media[][]; isBook?: boolean } = {}): Promise<boolean> {
    const titles = { ...shelf.titles };
    const known = new Map(Object.keys(titles).map((id) => [JSON.stringify(loadWork(id)), id]));
    const added: string[] = [];
    let last = shelf.open;
    let isComplete = true;
    for (const [i, work] of works.entries()) {
      const same = allowCopy ? undefined : known.get(JSON.stringify(work));
      last = same ?? newId();
      // Files chosen after a backup was made stay as they are.
      if (media[i]?.length && !(same && (await loadMedia(same)).length))
        for (const { slot, file } of media[i]) isComplete = (await saveMedia(last, slot, file)) && isComplete;
      if (same) continue;
      if (!saveWork(last, work)) {
        if (isBook) added.forEach(deleteWork);
        else setShelf((s) => ({ ...s, titles }));
        say("", isBook ? t("Trình duyệt không đủ chỗ cho sách này. Hãy chọn ít chương hơn hoặc xóa bớt bài cũ.") : t("Trình duyệt không còn chỗ lưu. Hãy xóa bớt bài cũ rồi thử lại."));
        return false;
      }
      titles[last] = titleOf(work);
      added.push(last);
    }
    open(isBook ? added[0] : last, titles);
    if (media.length) setRound((n) => n + 1);
    if (!isComplete) say("", t("Trình duyệt không còn chỗ, nên thiếu một số nhạc và ảnh."));
    return isComplete;
  }

  async function startNextEpisode() {
    const isAdded = await add([nextEpisode(loadWork(shelf.open))], { allowCopy: true, media: [await loadMedia(shelf.open)] });
    if (isAdded) say(t("Đã mở tập mới với cùng giọng, nhạc và ảnh."));
  }

  async function openBackup(file: File) {
    const { works, clips, media, known, knownMedia } = await readBackup(new Uint8Array(await file.arrayBuffer()));
    let isComplete = true;
    // A line recorded again after the backup was made stays as it is.
    for (const [key, clip] of clips) if (!(await loadClip(key))) isComplete = (await saveClip(key, clip, true)) && isComplete;
    const mine = loadKnown();
    for (const [name, role] of Object.entries(known)) {
      if (Object.hasOwn(mine, name)) continue;
      const face = knownMedia.find((m) => m.slot === `face/${name}`);
      if (face) isComplete = (await saveMedia(KNOWN_ID, face.slot, face.file)) && isComplete;
      isComplete = !!saveKnown(name, role) && isComplete;
    }
    if (!(await add(works, { media }))) return;
    say(t("Đã mở lại {n} bài từ bản sao lưu.", { n: works.length }), isComplete ? "" : t("Trình duyệt không còn chỗ, nên thiếu một số câu bạn tự thu hoặc nhân vật đã lưu."));
  }

  async function openChapters({ title, chapters }: Book, chosen: number[], reader: Partial<Role>) {
    setBook(null);
    const digits = String(chapters.length).length;
    // The number comes first, so the MP3 files sort like the book.
    const nameOf = (i: number) => [`${String(i + 1).padStart(digits, "0")} ${chapters[i].title}`, title].filter(Boolean).join(" - ");
    const works = chosen.map((i) => ({ ...EMPTY, name: nameOf(i), script: chapters[i].text, oneVoice: true, edits: { [NARRATOR]: reader }, album: title, track: i + 1 }));
    if (await add(works, { allowCopy: true, isBook: true })) say(t("Đã mở {n} chương. Nghe hết một chương sẽ tự sang chương sau. Để tải hết một lượt, bấm Thêm rồi Tải nhiều bài.", { n: works.length }));
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    try {
      if (/\.zip$/i.test(file.name)) return await openBackup(file);
      if (/\.epub$/i.test(file.name)) {
        const found = await readBook(new Uint8Array(await file.arrayBuffer()));
        if (!found.chapters.length) return say("", t("Tệp {name} không có chữ nào.", { name: file.name }));
        say("");
        return setBook(found);
      }
      const script = (await readScriptFile(file)).trim();
      if (!script) return say("", t("Tệp {name} không có chữ nào.", { name: file.name }));
      const work = { ...EMPTY, name: file.name.replace(/\.\w+$/, ""), script };
      const edits = recognise(EMPTY, work, loadKnown());
      const faces = (await loadMedia(KNOWN_ID)).filter(({ slot }) => Object.hasOwn(edits, slot.slice("face/".length)));
      await add([{ ...work, edits }], { allowCopy: true, media: [faces] });
    } catch (e) {
      if (e instanceof UserError) return say("", e.message);
      const type = file.name.match(/\.\w+$/)?.[0] ?? "";
      say("", explain(t("Không đọc được tệp {name}. Hãy dùng tệp .txt, .docx, .srt, .epub hoặc bản sao lưu .zip.", { name: file.name }), e, t("Không đọc được tệp {name}.", { name: type })));
    }
  }

  async function backup() {
    try {
      const ids = Object.keys(shelf.titles);
      const works = ids.map(loadWork);
      const today = new Date().toLocaleDateString("sv"); // 2026-12-31
      download(await makeBackup(works, loadClip, await Promise.all(ids.map(loadMedia)), loadKnown(), await loadMedia(KNOWN_ID)), `script-aloud-${today}.zip`);
      say(t("Đã tải bản sao lưu của {n} bài. Bấm Mở tệp để mở lại, kể cả trên máy khác.", { n: works.length }));
    } catch (e) {
      say("", explain(t("Không tạo được bản sao lưu. Hãy thử lại."), e));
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
      if (await add([work])) say(t("Đã mở bài được chia sẻ."));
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

  useEffect(() => {
    void loadMedia(BATCH_ID).then(({ length: n }) => {
      if (n) setNote((note) => note || t("Lần trước còn {n} bài đã làm xong mà chưa tải. Bấm Thêm rồi Tải nhiều bài để lấy.", { n }));
    });
  }, []);

  async function remove(ids: string[]) {
    // Copies in memory, because a file from storage can stop working once it is deleted there.
    const copy = async ({ slot, file }: Media) => ({ slot, file: new File([await file.arrayBuffer()], file.name, { type: file.type }) });
    const gone = await Promise.all(
      ids.map(async (id) => ({ id, work: loadWork(id), media: await Promise.all((await loadMedia(id)).map(copy)).catch(() => []) })),
    );
    const titles = { ...shelf.titles };
    for (const id of ids) {
      deleteWork(id);
      void deleteMedia(id);
      delete titles[id];
    }
    const last = shelf.open in titles ? shelf.open : Object.keys(titles).at(-1);
    const blank = last ? undefined : newId();
    if (blank) {
      saveWork(blank, EMPTY);
      titles[blank] = titleOf(EMPTY);
    }
    open(last ?? blank!, titles);
    setTrash({ gone, blank });
  }

  async function restore({ gone, blank }: Trash) {
    const titles = { ...shelf.titles };
    for (const { id, work } of gone) {
      if (!saveWork(id, work)) {
        gone.forEach((g) => deleteWork(g.id)); // all or nothing, so they can still be brought back
        return say("", t("Trình duyệt không còn chỗ lưu. Hãy xóa bớt bài cũ rồi thử lại."));
      }
      titles[id] = titleOf(work);
    }
    const saved = await Promise.all(gone.flatMap(({ id, media }) => media.map(({ slot, file }) => saveMedia(id, slot, file))));
    if (blank && JSON.stringify(loadWork(blank)) === JSON.stringify(EMPTY)) {
      deleteWork(blank);
      delete titles[blank];
    }
    setTrash(null);
    open(gone[0].id, Object.fromEntries(Object.entries(titles).sort(([a], [b]) => Number(a) - Number(b)))); // back in their old places
    if (saved.includes(false)) say("", t("Trình duyệt không còn chỗ, nên thiếu một số nhạc và ảnh."));
  }

  const button = "inline-flex items-center gap-2 rounded-md border border-ink px-3 py-2 font-semibold hover:bg-paper sm:px-4";
  return (
    <>
      <div className="mx-auto mb-4 flex max-w-6xl flex-wrap items-center gap-2 px-4 text-sm sm:px-6">
        <select
          aria-label={t("Bài đang mở")}
          value={openBook.ids[0]}
          onChange={(e) => open(resume(books.find((b) => b.ids[0] === e.target.value)!))}
          className="min-w-0 flex-1 rounded-md border border-rule bg-paper px-3 py-2 sm:w-60 sm:flex-none"
        >
          {books.toReversed().map(({ name, ids }) => (
            <option key={ids[0]} value={ids[0]}>
              {ids.length > 1 ? t("{book} ({n} chương)", { book: name, n: ids.length }) : name}
            </option>
          ))}
        </select>
        {openBook.ids.length > 1 && (
          <select
            aria-label={t("Chương đang mở")}
            value={shelf.open}
            onChange={(e) => open(e.target.value)}
            className="min-w-0 rounded-md border border-rule bg-paper px-3 py-2 max-sm:order-last max-sm:w-full sm:w-52"
          >
            {openBook.ids.map((id) => (
              <option key={id} value={id}>
                {chapterTitle(id, shelf.titles[id])}
              </option>
            ))}
          </select>
        )}
        <button type="button" onClick={() => add([EMPTY], { allowCopy: true })} className={button}>
          <Plus className="max-sm:my-0.5" />
          <span className="max-sm:sr-only">{t("Bài mới")}</span>
        </button>
        <button type="button" title={t("Bài mới với cùng giọng, nhạc và ảnh")} onClick={startNextEpisode} className={`${button} max-sm:hidden`}>
          <CopyPlus />
          {t("Tập tiếp theo")}
        </button>
        <button type="button" aria-haspopup="dialog" onClick={() => setIsChoosing(true)} className={`${button} max-sm:hidden`}>
          <BookOpen />
          {t("Bài mẫu")}
        </button>
        <button type="button" onClick={() => picker.current!.click()} className={`${button} max-sm:hidden`}>
          <FolderOpen />
          {t("Mở tệp")}
        </button>
        <Menu
          label={t("Thêm")}
          items={[
            { Icon: BookOpen, label: t("Bài mẫu"), isPhoneOnly: true, onPick: () => setIsChoosing(true) },
            { Icon: CopyPlus, label: t("Tập tiếp theo"), isPhoneOnly: true, onPick: startNextEpisode },
            { Icon: FolderOpen, label: t("Mở tệp"), isPhoneOnly: true, onPick: () => picker.current!.click() },
            { Icon: Link, label: t("Chép link chia sẻ"), onPick: share },
            { Icon: ListChecks, label: t("Tải nhiều bài"), onPick: () => setIsBatch(true) },
            { Icon: Archive, label: t("Sao lưu tất cả"), onPick: backup },
            { Icon: HardDrive, label: t("Dung lượng"), onPick: () => setIsMeasuring(true) },
            { Icon: Trash2, label: t("Xóa bài"), onPick: () => remove([shelf.open]) },
            { Icon: ListX, label: t("Xóa nhiều bài"), onPick: () => setIsDeleting(true) },
          ]}
        />
        <input
          ref={picker}
          type="file"
          aria-label={t("Mở tệp")}
          accept=".txt,.md,.srt,.docx,.epub,.zip"
          className="hidden"
          onChange={(e) => {
            void openFile(e.target.files?.[0]);
            e.target.value = ""; // so the same file can be opened again
          }}
        />
        <p role="status" className="w-full empty:hidden">
          {note}
        </p>
        {trash && (
          <div role="status" className="flex w-full flex-wrap items-center gap-x-4">
            {trash.gone.length > 1 ? t("Đã xóa {n} bài.", { n: trash.gone.length }) : t("Đã xóa “{title}”.", { title: titleOf(trash.gone[0].work) })}
            <button type="button" onClick={() => restore(trash)} className="inline-flex items-center gap-1.5 py-1.5 font-medium underline underline-offset-4">
              <Undo2 />
              {t("Hoàn tác")}
            </button>
            <button type="button" aria-label={t("Đóng")} title={t("Đóng")} onClick={() => setTrash(null)} className="p-1.5 text-faded hover:text-ink">
              <X />
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="w-full font-medium text-alert">
            {error}
            <Report error={error} />
          </p>
        )}
      </div>
      <Studio
        key={`${shelf.open} ${round}`}
        id={shelf.open}
        speech={speech}
        autoPlay={autoPlay === shelf.open}
        onEnd={playNext}
        onSpare={prepareNext}
        onTitle={(title) => setShelf((s) => (s.titles[s.open] === title ? s : { ...s, titles: { ...s.titles, [s.open]: title } }))}
      />
      {isBatch && <BatchDialog titles={shelf.titles} books={books} speech={speech} onClose={() => setIsBatch(false)} />}
      {isDeleting && (
        <DeleteDialog
          titles={shelf.titles}
          books={books}
          onDelete={(ids) => {
            setIsDeleting(false);
            void remove(ids);
          }}
          onClose={() => setIsDeleting(false)}
        />
      )}
      {book && <BookDialog book={book} onOpen={(chosen, reader) => void openChapters(book, chosen, reader)} onClose={() => setBook(null)} />}
      {isMeasuring && <StorageDialog trashed={trash?.gone} onClose={() => setIsMeasuring(false)} />}
      {isChoosing && (
        <Dialog title={t("Bài mẫu")} onClose={() => setIsChoosing(false)}>
          <p className="text-sm text-faded">{t("Mở thành bài riêng, bài bạn đang viết vẫn còn nguyên.")}</p>
          <ul className="mt-3 grid gap-2">
            {Object.entries(samples()).map(([label, { about, work }]) => (
              <li key={label}>
                <button
                  type="button"
                  onClick={() => {
                    setIsChoosing(false);
                    void add([{ ...EMPTY, name: label, ...work }]);
                  }}
                  className="w-full rounded-md border border-rule px-4 py-3 text-left hover:border-ink"
                >
                  <b className="font-semibold">{label}</b>
                  <span className="block text-sm text-faded">{about}</span>
                </button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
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
