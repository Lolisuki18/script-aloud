import { useCallback, useEffect, useRef, useState } from "react";
import { loadClip, saveClip } from "./clips";
import type { Clips } from "./timeline";
import type { SpeechRequest } from "./tts.worker";

export type Progress = { done: number; total: number; secondsLeft?: number };

/** Records lines one by one and remembers them. `keys` names the recording that each line needs. */
export function useRecorder(say: (r: SpeechRequest) => Promise<Float32Array<ArrayBuffer>>, keys: string[], requests: SpeechRequest[]) {
  const [clips, setClips] = useState<Clips>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  const ready = useRef<Clips>({});
  const wanted = useRef({ keys, requests });
  const looked = useRef(new Set<string>());
  const focus = useRef(0);
  const stopped = useRef(false);
  const running = useRef<Promise<Clips | null>>(null);

  const add = useCallback((more: Clips) => {
    ready.current = { ...ready.current, ...more };
    setClips(ready.current);
  }, []);

  // Bring back what was recorded on an earlier visit.
  const allKeys = keys.join("\n");
  useEffect(() => {
    wanted.current = { keys, requests };
    const unknown = [...new Set(keys)].filter((k) => !ready.current[k] && !looked.current.has(k));
    if (!unknown.length) return;
    unknown.forEach((k) => looked.current.add(k));
    void Promise.all(unknown.map(async (k) => [k, await loadClip(k)] as const)).then((found) => {
      const saved = found.filter((f): f is [string, Float32Array<ArrayBuffer>] => !!f[1]);
      if (saved.length) add(Object.fromEntries(saved));
    });
    // The keys describe the requests completely.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allKeys, add]);

  useEffect(
    () => () => {
      stopped.current = true;
    },
    [],
  );

  async function run(): Promise<Clips | null> {
    let letters = 0;
    let seconds = 0;
    let isWarm = false; // the first line also loads the model, so it says nothing about speed
    setError("");
    try {
      while (!stopped.current) {
        // Look again before every line: the script may have changed, or the listener jumped ahead.
        const { keys, requests } = wanted.current;
        const todo = new Map<string, SpeechRequest>();
        keys.forEach((_, n) => {
          const i = (focus.current + n) % keys.length;
          if (!ready.current[keys[i]]) todo.set(keys[i], requests[i]);
        });
        const [next] = todo;
        if (!next) return ready.current;
        const [key, request] = next;
        const total = new Set(keys).size;
        const lettersLeft = [...todo.values()].reduce((n, r) => n + r.text.length, 0);
        setProgress({ done: total - todo.size, total, secondsLeft: letters ? (lettersLeft * seconds) / letters : undefined });
        setBusyKey(key);
        const saved = await loadClip(key);
        const began = performance.now();
        const audio = saved ?? (await say(request));
        if (!saved) {
          if (isWarm) {
            letters += request.text.length;
            seconds += (performance.now() - began) / 1000;
          }
          isWarm = true;
          void saveClip(key, audio);
        }
        add({ [key]: audio });
      }
    } catch (e) {
      setError(`${e instanceof Error ? e.message : e} Hãy bấm tạo lại, các câu đã xong vẫn được giữ.`);
    } finally {
      setBusyKey(null);
      setProgress(null);
      running.current = null;
    }
    return null;
  }

  /** Record every missing line, starting at `from`. Resolves to all recordings, or null if it stopped early. */
  function record(from = 0): Promise<Clips | null> {
    focus.current = from;
    stopped.current = false;
    return (running.current ??= run());
  }

  return { clips, busyKey, progress, error, setError, record, stop: () => void (stopped.current = true) };
}
