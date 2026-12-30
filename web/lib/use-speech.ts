import { useCallback, useEffect, useRef, useState } from "react";
import { t, uiLang } from "./i18n";
import { missingModels } from "./model-files";
import type { SpeechRequest, WorkerMessage } from "./tts.worker";

type Pending = { resolve(audio: Float32Array<ArrayBuffer>): void; reject(error: Error): void };

/** Runs the models in a worker, one line at a time. */
export function useSpeech() {
  const worker = useRef<Worker>(null);
  const pending = useRef<Pending>(null);
  const making = useRef(new Map<string, Promise<Float32Array<ArrayBuffer>>>());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [download, setDownload] = useState<{ loaded: number; total: number } | null>(null);
  const agreed = useRef(new Set<string>());
  const [question, setQuestion] = useState<{ megabytes: number; answer(isAllowed: boolean): void } | null>(null);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  const ask = useCallback((request: SpeechRequest) => {
    if (!worker.current) {
      const w = new Worker(new URL("./tts.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
        if (data.type === "download") setDownload(data);
        else setDownload(null);
        if (data.type === "audio") pending.current?.resolve(data.audio);
        if (data.type === "error") pending.current?.reject(new Error(data.message));
      };
      // The worker itself crashed, for example out of memory. Start a new one next time.
      w.onerror = () => {
        w.terminate();
        worker.current = null;
        setDownload(null);
        pending.current?.reject(new Error(t("Bộ đọc bị dừng đột ngột. Máy có thể thiếu bộ nhớ, hãy đóng bớt tab rồi thử lại.")));
      };
      worker.current = w;
    }
    return new Promise<Float32Array<ArrayBuffer>>((resolve, reject) => {
      pending.current = { resolve, reject };
      worker.current!.postMessage({ ...request, lang: uiLang() });
    });
  }, []);

  // Another script may still be waiting for its last line.
  const say = useCallback(
    (request: SpeechRequest) => {
      // A chapter can open while its first lines are still being prepared.
      const key = JSON.stringify(request);
      const same = making.current.get(key);
      if (same) return same;
      const answer = queue.current.then(() => ask(request));
      making.current.set(key, answer);
      queue.current = answer.catch(() => {}).then(() => making.current.delete(key));
      return answer;
    },
    [ask],
  );

  /** Asks before a large download, because phones may be on mobile data. False if the user would rather not. */
  const allow = useCallback(async (requests: SpeechRequest[]) => {
    const missing = (await missingModels(requests.map((r) => r.voice))).filter((m) => !agreed.current.has(m.id));
    if (!missing.length) return true;
    const isAllowed = await new Promise<boolean>((answer) => setQuestion({ megabytes: missing.reduce((n, m) => n + m.size, 0), answer }));
    setQuestion(null);
    if (isAllowed) missing.forEach((m) => agreed.current.add(m.id));
    return isAllowed;
  }, []);

  return { say, download, allow, question };
}
