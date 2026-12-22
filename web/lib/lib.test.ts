import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SAMPLE_RATE, addMusic, arrange } from "./audio.ts";
import { castDialogue, defaultCast, detectLang, guessGender } from "./casting.ts";
import { NARRATOR, VOICES, applyReadings, parseReadings, parseScript, chapters, splitSentences } from "./script.ts";
import { decodeText, srtToText } from "./import.ts";
import { type Study, buildSteps, cutSteps, render, stepAt, subtitles, toSrt } from "./timeline.ts";
import { crc32, unzip, zip } from "./zip.ts";
import { encodeVi, normalizeVi, readInteger } from "./vi.ts";

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const syllables = json("../public/vi-syllables.json");
const vocab = json("../public/vocab.json");
const noForeign = async (word: string) => assert.fail(`${word} is not in the table`);

// Expected values come from Bambu's own Python text code.
for (const { text, words, ids } of json("./vi.fixtures.json")) {
  test(`reads: ${text}`, async () => {
    assert.equal(normalizeVi(text, syllables).replace(/([,.!?])/g, " $1"), words);
    assert.deepEqual(await encodeVi(text, syllables, vocab, noForeign), ids);
  });
}

test("reads large numbers", () => {
  assert.equal(readInteger("1000000000"), "một tỷ");
  assert.equal(readInteger("0"), "không");
  assert.equal(readInteger("111"), "một trăm mười một");
});

test("sends foreign words to the English reader", async () => {
  const seen: string[] = [];
  await encodeVi("Mình dùng Facebook ở Đắk Lắk.", syllables, vocab, async (w) => (seen.push(w), "a"));
  assert.deepEqual(seen, ["facebook"]);
});

test("parses speakers, narration and positions", () => {
  const script = "Trời mưa.\n\nLan: Chào anh!\nHẹn lúc 10:30 nhé.\nLan:\n...";
  const cues = parseScript(script);
  assert.deepEqual(cues.map((c) => [c.speaker, c.text]), [
    [NARRATOR, "Trời mưa."],
    ["Lan", "Chào anh!"],
    [NARRATOR, "Hẹn lúc 10:30 nhé."],
  ]);
  for (const c of cues) assert.equal(script.slice(c.start, c.end), c.text);
});

test("cuts long lines without losing text", () => {
  for (const line of ["Một câu khá dài đây. ".repeat(60).trim(), "a".repeat(1000)]) {
    const cues = parseScript(line);
    assert.ok(cues.length > 1 && cues.every((c) => c.text.length <= 400));
    assert.equal(cues.map((c) => c.text).join("").replaceAll(" ", ""), line.replaceAll(" ", ""));
  }
});

test("keeps very short sentences with the next one", () => {
  const text = "Chào em! Hôm nay em có khỏe không?";
  assert.deepEqual(splitSentences(text, 300, 5), [[0, text.length]]);
});

test("casts by language and name", () => {
  const cues = parseScript("Trời mưa.\nLan: Chào anh!\nJohn: Hi there.\nNam: Chào em!\nSophie: Bonjour, je suis là.");
  assert.deepEqual(defaultCast(cues, VOICES), {
    [NARRATOR]: "vi_nu2_bac",
    Lan: "vi_nu6_nam",
    John: "am_michael",
    Nam: "vi_nam1_bac",
    Sophie: "ff_siwis",
  });
});

test("detects languages", () => {
  const samples = {
    vi: "Em chào anh nhé", en: "Is this seat taken?", es: "Hola, ¿cómo está la familia?", fr: "Où est la gare, je vous prie ?",
    it: "Ciao, come stai? Molto bene", pt: "Olá, você está bem?", hi: "नमस्ते",
  };
  for (const [lang, text] of Object.entries(samples)) assert.equal(detectLang(text), lang, text);
});

test("guesses gender", () => {
  assert.deepEqual(["Lan", "Nguyễn Văn Hùng", "Bà Tư", "John Smith", "Người 1"].map(guessGender), ["Nữ", "Nam", "Nữ", "Nam", null]);
});

const cast = (text: string) => castDialogue(text).script.split("\n");

test("casts chat logs", () => {
  assert.deepEqual(cast("[10:30] Lan: Anh ơi\n22/12/2026, 10:31 - Nam: Ơi\n**Lan:** Đi ăn không?\nNam (cười): Đi!"), [
    "Lan: Anh ơi", "Nam: Ơi", "Lan: Đi ăn không?", "Nam: Đi!",
  ]);
});

test("casts dashed dialogue, taking turns when nobody is named", () => {
  assert.deepEqual(cast("- Chào em!\n- Chào anh.\n- Em khỏe không?"), ["Người 1: Chào em!", "Người 2: Chào anh.", "Người 1: Em khỏe không?"]);
  assert.deepEqual(cast("- Chào anh! - Lan nói. - Anh khỏe không?\n– Anh khỏe. – Nam đáp.\n- Tốt quá!"), [
    "Lan: Chào anh!", "Lan nói.", "Lan: Anh khỏe không?", "Nam: Anh khỏe.", "Nam đáp.", "Lan: Tốt quá!",
  ]);
});

test("casts quotes in prose", () => {
  assert.deepEqual(cast('Trời mưa. Lan khẽ hỏi: "Anh đến rồi à?"\n“Ừ, anh đây,” Nam trả lời.\n“Vào đi anh.”'), [
    "Trời mưa. Lan khẽ hỏi.", "Lan: Anh đến rồi à?", "Nam: Ừ, anh đây.", "Nam trả lời.", "Lan: Vào đi anh.",
  ]);
  assert.deepEqual(cast('"Where are you?" asked Mary.\n"Right here," John said. "Look up!"'), [
    "Mary: Where are you?", "Asked Mary.", "John: Right here.", "John said.", "John: Look up!",
  ]);
});

test("casts screenplays", () => {
  assert.deepEqual(cast("LAN\nAnh đi đâu?\n\nNAM (vội)\nAnh ra chợ."), ["Lan: Anh đi đâu?", "", "Nam: Anh ra chợ."]);
});

test("leaves plain prose alone", () => {
  const prose = "CHƯƠNG MỘT\nCái gọi là “tự do” ấy không dễ có.\n\nHôm nay trời đẹp.";
  assert.deepEqual(castDialogue(prose), { script: prose, found: 0 });
});

test("casting twice changes nothing", () => {
  const once = castDialogue('- Chào anh! - Lan nói.\n"Chào em," Nam đáp.').script;
  assert.equal(castDialogue(once).script, once);
});

test("one voice reads names too", () => {
  assert.deepEqual(parseScript("Lưu ý: mang áo mưa.", true).map((c) => [c.speaker, c.text]), [[NARRATOR, "Lưu ý: mang áo mưa."]]);
});

test("reads pauses", () => {
  const cues = parseScript("Lan: Đợi đã. [nghỉ 1,5s] Ai đó?\n[nghỉ 2s]\nNam: Anh đây.");
  assert.deepEqual(cues.map((c) => [c.speaker, c.text, c.pause]), [["Lan", "Đợi đã.", 0], ["Lan", "Ai đó?", 1.5], ["Nam", "Anh đây.", 2]]);
});

test("applies custom readings to whole words", () => {
  const readings = parseReadings("OpenAI = âu pen ây ai\nC++ = xê cộng cộng\nhỏng");
  assert.equal(applyReadings("openai và C++, OpenAIs", readings), "âu pen ây ai và xê cộng cộng, OpenAIs");
});

test("writes subtitles", () => {
  const cues = parseScript("Lan: Một hai. Ba, bốn!\nNam: Ừ.");
  assert.equal(
    toSrt(
      subtitles(cues, [
        { cue: 0, key: "", gap: 0, start: 0, length: 2 },
        { cue: 1, key: "", gap: 60.5, start: 62.5, length: 1 },
      ]),
    ),
    "1\n00:00:00,000 --> 00:00:01,000\nMột hai.\n\n2\n00:00:01,000 --> 00:00:02,000\nBa, bốn!\n\n3\n00:01:02,500 --> 00:01:03,500\nỪ.\n",
  );
});

test("lays out lines with pauses", () => {
  const line = new Float32Array(SAMPLE_RATE).fill(1);
  const { audio, starts } = arrange([line, line], [0.5, 2]);
  assert.deepEqual(starts, [0.5, 3.5]);
  assert.equal(audio.length, 4.5 * SAMPLE_RATE);
  assert.deepEqual([audio[0], audio[SAMPLE_RATE], audio[2 * SAMPLE_RATE], audio[4 * SAMPLE_RATE]], [0, 1, 0, 1]);
});

test("music loops, and gets quieter under speech", () => {
  const music = new Float32Array(1000).fill(1);
  const mixed = addMusic(new Float32Array(10 * SAMPLE_RATE), music, [4], [2], 0.5);
  const at = (s: number) => mixed[s * SAMPLE_RATE];
  assert.ok(at(3) > 0.45 && at(5) < 0.25 && at(5) > 0.1 && at(8) > 0.45);
  assert.ok(mixed[mixed.length - 1] < 0.01);
});

test("translations are shown, not read", () => {
  const cues = parseScript("Mary: Hello. How are you? // Xin chào. Bạn khỏe không?\nXem https://a.vn//b nhé");
  assert.deepEqual(cues.map((c) => [c.text, c.translation]), [["Hello. How are you?", "Xin chào. Bạn khỏe không?"], ["Xem https://a.vn//b nhé", undefined]]);
  const subs = subtitles(cues.slice(0, 1), [{ cue: 0, key: "", gap: 0, start: 0, length: 2 }]);
  assert.deepEqual(subs.map((s) => [s.text, s.translation]), [["Hello.", "Xin chào."], ["How are you?", "Bạn khỏe không?"]]);
});

test("finds chapters", () => {
  const script = "Lời tựa.\n# Mở đầu\nLan: Chào!\nChương 2: Mưa\nTrời mưa.\nPhần một của câu chuyện rất dài.";
  const cues = parseScript(script);
  assert.deepEqual(cues.map((c) => c.speaker), [NARRATOR, NARRATOR, "Lan", NARRATOR, NARRATOR, NARRATOR]);
  assert.equal(cues[1].text, "Mở đầu");
  assert.deepEqual(chapters(script, cues), [
    { title: "", from: 0, to: 1 }, { title: "Mở đầu", from: 1, to: 3 }, { title: "Chương 2: Mưa", from: 3, to: 6 },
  ]);
});

const plain: Study = { repeat: 1, shadow: false, slow: false };
const second = (value: number) => new Float32Array(SAMPLE_RATE).fill(value);

test("plans repeats and time to speak, and renders what it planned", () => {
  const cues = parseScript("Lan: Một.\nNam: Hai.");
  const clips = { a: second(1), b: second(0.5) };
  const steps = buildSteps(cues, ["a", "b"], clips, 0.5, { ...plain, repeat: 2, shadow: true });
  assert.deepEqual(steps.map((s) => [s.cue, s.gap, s.start]), [[0, 0, 0], [0, 1.5, 2.5], [1, 1.5, 5], [1, 1.5, 7.5]]);
  assert.deepEqual([0, 1.2, 5.5, 99].map((t) => stepAt(steps, t)), [0, 1, 2, 3]);
  const at = (audio: Float32Array, s: number) => audio[s * SAMPLE_RATE];
  const all = render(steps, clips, null, 0);
  assert.equal(all.length, 8.5 * SAMPLE_RATE);
  assert.deepEqual([0.5, 1.5, 3, 5.5].map((s) => at(all, s)), [1, 0, 1, 0.5]);
  const nam = render(steps, clips, null, 0, (cue) => cue === 1);
  assert.deepEqual([nam.length, at(nam, 0.5), at(nam, 5.5)], [all.length, 0, 0.5]);
  assert.deepEqual(cutSteps(steps, 1, 2).map((s) => [s.gap, s.start]), [[0, 0], [1.5, 2.5]]);
});

test("zips and unzips", async () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const archive = await zip([{ name: "a.txt", data: new Blob(["một"]) }, { name: "Chương 2.txt", data: new Blob(["hai"]) }]);
  const bytes = new Uint8Array(await archive.arrayBuffer());
  assert.equal(new TextDecoder().decode(await unzip(bytes, "Chương 2.txt")), "hai");
  assert.equal(await unzip(bytes, "b.txt"), undefined);
});

test("reads subtitle and old text files", () => {
  assert.equal(srtToText("1\r\n00:00:01,000 --> 00:00:02,000\r\n<i>Chào</i>\r\nanh.\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nVâng."), "Chào anh.\nVâng.");
  assert.equal(decodeText(new Uint8Array([0xff, 0xfe, 0x41, 0x00])), "A");
  assert.equal(decodeText(new Uint8Array([0x61, 0xec])), "á");
});
