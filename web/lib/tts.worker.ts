import * as ort from "onnxruntime-web/wasm";
import { phonemize } from "phonemizer";
import { cleanEdges, join, trimSilence } from "./audio";
import { fetchModel } from "./model-files";
import { splitSentences } from "./script";
import { encodeVi, normalizeVi, type Syllables, type Vocab } from "./vi";

export type SpeechRequest = { text: string; voice: string; speed: number };
export type WorkerMessage =
  | { type: "download"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "audio"; audio: Float32Array<ArrayBuffer> }
  | { type: "error"; message: string };

const scope = self as unknown as { postMessage(m: WorkerMessage, transfer?: Transferable[]): void };

/** Run `load` once, but try again next time if it failed. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let result: Promise<T> | undefined;
  return () => (result ??= load().catch((e) => ((result = undefined), Promise.reject(e))));
}

// Pinned revisions: saved files are keyed by URL, and new weights could need new code.
const KOKORO =
  "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231";
const BAMBU = "https://huggingface.co/Achilles822/bambu-breeze/resolve/53ef1c1b81d01ba277741dbb8bfc3ab4ab722548";

/** Fetch several files and report their progress as one download. */
async function download(urls: string[]): Promise<Uint8Array[]> {
  const progress = urls.map(() => ({ loaded: 0, total: 0 }));
  const files = await Promise.all(
    urls.map((url, i) =>
      fetchModel(url, (loaded, total) => {
        progress[i] = { loaded, total };
        const sum = (key: "loaded" | "total") => progress.reduce((n, p) => n + p[key], 0);
        scope.postMessage({ type: "download", loaded: sum("loaded"), total: sum("total") });
      }),
    ),
  );
  scope.postMessage({ type: "ready" });
  return files;
}

const asset = async (path: string) => {
  const res = await fetch(new URL(path, self.location.origin));
  if (!res.ok) throw new Error(`Không tải được ${path} (lỗi ${res.status}).`);
  return res;
};

const getVocab = once(async (): Promise<Vocab> => (await asset("/vocab.json")).json());
const getSyllables = once(async (): Promise<Syllables> => (await asset("/vi-syllables.json")).json());

const getKokoro = once(async () => {
  const [model] = await download([`${KOKORO}/onnx/model_quantized.onnx`]);
  return ort.InferenceSession.create(model);
});

const getBambu = once(async () => {
  const [bert, synth] = await download([`${BAMBU}/onnx/bambu_bert.onnx`, `${BAMBU}/onnx/bambu_synth.onnx`]);
  return { bert: await ort.InferenceSession.create(bert), synth: await ort.InferenceSession.create(synth) };
});

const styles: Record<string, Float32Array> = {};
async function getStyle(voice: string): Promise<Float32Array> {
  if (!styles[voice]) {
    const isVietnamese = voice.startsWith("vi_");
    const bytes = isVietnamese
      ? new Uint8Array(await (await asset(`/voices/${voice}.bin`)).arrayBuffer())
      : (await download([`${KOKORO}/voices/${voice}.bin`]))[0];
    styles[voice] = new Float32Array(bytes.buffer as ArrayBuffer);
  }
  return styles[voice];
}

// espeak-ng spells some sounds with two letters where Kokoro has one symbol.
const KOKORO_SYMBOLS: [RegExp, string][] = [
  [/eɪ/g, "A"], [/aɪ/g, "I"], [/oʊ/g, "O"], [/əʊ/g, "Q"], [/aʊ/g, "W"], [/ɔɪ/g, "Y"], [/tʃ/g, "ʧ"], [/dʒ/g, "ʤ"],
  [/ɚ/g, "əɹ"], [/r/g, "ɹ"], [/x/g, "k"], [/ɬ/g, "l"], [/ʲ/g, "j"], [/ɐ/g, "ə"],
];

async function toIpa(text: string, lang: "en-us" | "en"): Promise<string> {
  const ipa = (await phonemize(text, lang)).join(" ");
  return KOKORO_SYMBOLS.reduce((s, [from, to]) => s.replace(from, to), ipa).trim();
}

async function encodeEn(text: string, lang: "en-us" | "en", vocab: Vocab): Promise<number[]> {
  // espeak-ng drops punctuation, and Kokoro needs it for pauses and intonation.
  const parts = text
    .replace(/[“”"()\[\]]/g, " ")
    .replace(/’/g, "'")
    .split(/([,.!?;:…—]+(?=\s|$))/);
  const ipa = await Promise.all(parts.map((p, i) => (i % 2 ? `${p} ` : p.trim() && toIpa(p, lang))));
  return [...ipa.join("").trim()].map((c) => vocab[c]).filter((id) => id !== undefined);
}

const ids64 = (tokens: number[]) => new ort.Tensor("int64", BigInt64Array.from(tokens, BigInt), [1, tokens.length]);
const floats = (values: Float32Array | number[], dims: number[]) => new ort.Tensor("float32", Float32Array.from(values), dims);
const MAX_TOKENS = 510;

async function speak({ text, voice, speed }: SpeechRequest): Promise<Float32Array<ArrayBuffer>> {
  const isVietnamese = voice.startsWith("vi_");
  const [vocab, style] = await Promise.all([getVocab(), getStyle(voice)]);
  const parts: Float32Array[] = [];

  if (isVietnamese) {
    const [{ bert, synth }, syllables] = await Promise.all([getBambu(), getSyllables()]);
    // Numbers are written out first, because that is what makes a sentence long.
    const spoken = normalizeVi(text, syllables);
    // Bambu distorts sentences of one to three words, so short ones are read with the next one.
    for (const [start, end] of splitSentences(spoken, 250, 5)) {
      const ids = await encodeVi(spoken.slice(start, end), syllables, vocab, (word) => toIpa(word, "en-us"));
      if (!ids.length) continue;
      const tokens = [0, ...ids.slice(0, MAX_TOKENS), 0];
      const input_ids = ids64(tokens);
      const { bd } = await bert.run({ input_ids });
      const out = await synth.run({ input_ids, bd, style: floats(style, [1, 256]), speed: floats([speed], [1]) });
      parts.push(trimSilence(cleanEdges(out.wav.data as Float32Array, Array.from(out.frames.data as BigInt64Array, Number), tokens)));
    }
  } else {
    const session = await getKokoro();
    for (const [start, end] of splitSentences(text, 300)) {
      const ids = (await encodeEn(text.slice(start, end), voice.startsWith("b") ? "en" : "en-us", vocab)).slice(0, MAX_TOKENS);
      if (!ids.length) continue;
      const row = (ids.length - 1) * 256; // Kokoro has one style per sentence length
      const out = await session.run({
        input_ids: ids64([0, ...ids, 0]),
        style: floats(style.subarray(row, row + 256), [1, 256]),
        speed: floats([speed], [1]),
      });
      parts.push(trimSilence(out[session.outputNames[0]].data as Float32Array));
    }
  }
  if (!parts.length) throw new Error("Câu này không có chữ nào đọc được.");
  return join(parts, 0.25 / speed);
}

// One request at a time: the page waits for each answer before it sends the next line.
self.onmessage = async (event: MessageEvent<SpeechRequest>) => {
  try {
    const audio = await speak(event.data);
    scope.postMessage({ type: "audio", audio }, [audio.buffer]);
  } catch (e) {
    console.error(e);
    scope.postMessage({ type: "error", message: e instanceof Error ? e.message : String(e) });
  }
};
