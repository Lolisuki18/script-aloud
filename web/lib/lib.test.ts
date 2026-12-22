import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { NARRATOR, defaultCast, parseScript, splitSentences } from "./script.ts";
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

test("casts by language", () => {
  assert.deepEqual(defaultCast(parseScript("Lan: Chào anh!\nJohn: Hi there.\nNam: Chào em!")), {
    Lan: "vi_nu2_bac",
    John: "af_heart",
    Nam: "vi_nam1_bac",
  });
});
