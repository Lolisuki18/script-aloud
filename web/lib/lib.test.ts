import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { SAMPLE_RATE, id3, addMusic, amplify, arrange, stretch, tidyVoice } from "./audio.ts";
import { castDialogue, defaultCast, detectLang, guessGender } from "./casting.ts";
import { LANGS, NARRATOR, SOUNDS, VOICES, applyReadings, chapters, micKey, parseReadings, newLine, parseScript, rowsOf, splitSentences, splitTags, withRows } from "./script.ts";
import { makeBackup, readBackup } from "./backup.ts";
import { FILES, demoName } from "./demo.ts";
import { EN } from "./en.ts";
import { setLang } from "./i18n.ts";
import { firstScript, samples } from "./samples.ts";
import { decodeText, srtToText } from "./import.ts";
import { splitBook } from "./epub.ts";
import { explain, isUnexpected, reportOf } from "./report.ts";
import { EMPTY, type Work, castOf, cleanKnown, cleanWork, groupBooks, nextEpisode, recognise, renameRole, tagsOf, titleOf } from "./saved.ts";
import { fromHash, toHash } from "./share.ts";
import { loopOf, makeSound } from "./sounds.ts";
import { type Study, waitFor, buildSteps, cutSteps, render, stepAt, subtitles, toSrt } from "./timeline.ts";
import { planOf } from "./requests.ts";
import { lineOf, unusedRecordings } from "./storage.ts";
import { crc32, numberTwins, unzip, zip } from "./zip.ts";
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

test("reads tags for delivery and sounds", () => {
  const script = "Lan: Khẽ thôi. [nhỏ][chậm] Có người. [thường] Đi![tiếng: gõ cửa]\nNam: [LOUD] Ai đó?\n[sound: rain]\nHết [lạ] rồi.";
  const cues = parseScript(script);
  assert.deepEqual(cues.map((c) => [c.speaker, c.text, c.pace, c.volume, c.sound]), [
    ["Lan", "Khẽ thôi.", undefined, undefined, undefined],
    ["Lan", "Có người.", 0.8, 0.45, undefined],
    ["Lan", "Đi!", undefined, undefined, undefined],
    ["Lan", "[tiếng: gõ cửa]", undefined, undefined, "knock"],
    ["Nam", "Ai đó?", undefined, 1.7, undefined],
    [NARRATOR, "[sound: rain]", undefined, undefined, "rain"],
    [NARRATOR, "Hết [lạ] rồi.", undefined, undefined, undefined],
  ]);
  for (const c of cues) assert.equal(script.slice(c.start, c.end), c.text);
  assert.equal(castDialogue(script).script, script);
  const steps = buildSteps(cues, cues.map((_, i) => String(i)), {}, 0, plain);
  assert.ok(subtitles(cues, steps).every((s) => !s.text.includes("tiếng")));
});

test("plays a sound under the lines until it is turned off", () => {
  const cues = parseScript("Một.\n[nền: mưa]\nLan: Hai. [tiếng: chuông] Ba.\n[Background: off]\nBốn.");
  assert.deepEqual(cues.map((c) => c.ambience), [undefined, "rain", "rain", "rain", undefined]);
  const second = new Float32Array(SAMPLE_RATE);
  const keys = cues.map(() => "a");
  const steps = buildSteps(cues, keys, { a: second }, 0, plain);
  const loudness = (audio: Float32Array, from: number) => audio.subarray(from * SAMPLE_RATE, (from + 0.5) * SAMPLE_RATE).reduce((a, x) => Math.max(a, Math.abs(x)), 0);
  const mix = render(steps, { a: second }, null, 0);
  assert.equal(loudness(mix, 0.4), 0);
  assert.ok(loudness(mix, 2) > 0.02 && loudness(mix, 3) > 0.02);
  assert.ok(loudness(mix, 4.5) < loudness(mix, 3) / 2);
  assert.equal(loudness(render(steps, { a: second }, null, 0, () => true), 2), 0);
});

test("background sounds repeat without a seam or a dip", () => {
  for (const name of ["rain", "wind", "waves"]) {
    const loop = loopOf(name);
    const steps = loop.map((x, i) => Math.abs(x - loop.at(i - 1)!));
    const seam = steps[0];
    assert.ok(seam <= steps.subarray(1).reduce((a, x) => Math.max(a, x), 0), name);
    assert.ok(loop.reduce((a, x) => Math.max(a, Math.abs(x)), 0) < 0.3, name);
  }
});

test("moves rows and leaves empty rows in place", () => {
  const script = "Lan: Một.\n\nNam: Hai.\n[nghỉ 1s]\n";
  const [a, b, c] = rowsOf(script);
  assert.equal(withRows(script, [a, b, c]), script);
  assert.equal(withRows(script, [c, a, b]), "[nghỉ 1s]\n\nLan: Một.\nNam: Hai.\n");
});

test("the first script plays without a download", () => {
  for (const lang of ["vi", "en"] as const) {
    setLang(lang);
    const cues = parseScript(firstScript().script);
    const cast = defaultCast(cues, VOICES);
    for (const { text, speaker } of cues) {
      const key = JSON.stringify({ text, voice: cast[speaker], speed: 1 });
      const name = demoName(key);
      assert.ok(FILES.has(name) && existsSync(new URL(`../public/demo/${name}.mp3`, import.meta.url)), `${name} ${key}`);
    }
  }
  setLang("vi");
});

test("samples use tags, names and voices that exist", () => {
  const count = { vi: 0, en: 0 };
  for (const lang of ["vi", "en"] as const) {
    setLang(lang);
    for (const [label, { about, work }] of Object.entries(samples())) {
      count[lang]++;
      assert.ok(about, label);
      const cues = parseScript(work.script);
      const lines = cues.filter((c) => !c.sound);
      assert.ok(lines.length > 3, label);
      assert.deepEqual(lines.filter((c) => /[[\]]/.test(c.text)), [], label); // a tag that was not understood
      for (const speaker of Object.keys(work.edits ?? {})) assert.ok(lines.some((c) => c.speaker === speaker), speaker);
      const whole = { ...EMPTY, name: label, ...work };
      assert.deepEqual(cleanWork(whole), whole, label);
    }
  }
  setLang("vi");
  assert.equal(count.vi, count.en);
});

test("loud lines keep their shape", () => {
  const loud = amplify(Float32Array.from([0.1, 0.9, -0.9]), 2);
  assert.ok(Math.abs(loud[0] - 0.2) < 1e-6 && loud[1] > 0.9 && loud[1] < 1 && loud[2] === -loud[1]);
});

test("evens out microphone recordings", () => {
  const tone = (size: number) => Float32Array.from({ length: 3 * SAMPLE_RATE }, (_, i) => (i > SAMPLE_RATE && i < 2 * SAMPLE_RATE ? size * Math.sin(i / 9) : 0));
  const [soft, loud] = [tidyVoice(tone(0.03))!, tidyVoice(tone(0.8))!];
  assert.ok(Math.abs(soft.length / SAMPLE_RATE - 1.08) < 0.05);
  assert.ok(Math.abs(Math.max(...soft.slice(0, 9000)) - Math.max(...loud.slice(0, 9000))) < 0.01);
  assert.equal(tidyVoice(new Float32Array(1000)), null);
});

test("makes every sound effect", () => {
  for (const name of Object.keys(SOUNDS)) {
    const sound = makeSound(name);
    const peak = sound.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
    assert.ok(sound.length > SAMPLE_RATE / 2 && peak > 0.24 && peak < 0.46, name);
    assert.ok(Math.abs(sound.at(-1)!) < 0.05, `${name} ends quietly`);
  }
});

const mine: Work = { ...EMPTY, name: "Thử", script: "Lan: Một.\nNam: Hai.", edits: { Lan: { voice: "mic" }, Nam: { voice: "am_adam_old", speed: 1.2 } } };

test("does not trust saved work", () => {
  assert.deepEqual(cleanWork(null), EMPTY);
  assert.deepEqual(cleanWork({ script: 5, gap: 1e9, study: { repeat: 1e9 }, edits: { Lan: { voice: "x", speed: 99 } } }), { ...EMPTY, edits: { Lan: {} } });
  assert.deepEqual(cleanWork(mine).edits, { Lan: { voice: "mic" }, Nam: { speed: 1.2 } });
});

test("shares a script in a link", async () => {
  const hash = await toHash(mine);
  assert.match(hash, /^#bai=[\w-]+$/);
  assert.deepEqual(await fromHash(hash), { ...mine, edits: { Lan: {}, Nam: { speed: 1.2 } } });
  await assert.rejects(fromHash(hash.slice(0, -20)));
});

test("backs up scripts with the user's recordings", async () => {
  const clip = Float32Array.from([0, 0.5, -0.5]);
  const asked: string[] = [];
  const hero = { voice: "vi_nu1_bac", speed: 1.1, volume: 0.8, face: "lan.png 5" };
  const face = { slot: "face/Lan" as const, file: new File(["ảnh"], "lan.png", { type: "image/png" }) };
  const file = await makeBackup([mine, EMPTY], async (key) => (asked.push(key), clip), [[], [face]], { Lan: hero }, [face]);
  assert.deepEqual(asked, [micKey({ speaker: "Lan", text: "Một." })]);
  const { works, clips, media, known, knownMedia } = await readBackup(new Uint8Array(await file.arrayBuffer()));
  assert.deepEqual(works, [cleanWork(mine), EMPTY]);
  assert.deepEqual([media[0], media[1][0].slot, media[1][0].file.name, media[1][0].file.type], [[], "face/Lan", "lan.png", "image/png"]);
  assert.equal(await media[1][0].file.text(), "ảnh");
  assert.deepEqual([known, media.length, knownMedia.length, knownMedia[0].slot], [{ Lan: hero }, 2, 1, "face/Lan"]);
  assert.equal(clips[0][0], asked[0]);
  assert.ok(clips[0][1].every((x, i) => Math.abs(x - clip[i]) < 1e-4));
});

test("the next episode keeps every voice, whoever speaks first", () => {
  const work = { ...EMPTY, name: "Tập 1", script: "Lan: Chào anh.\nMai: Chào chị.", volume: 0.5, edits: { Mai: { speed: 1.2 } } };
  const before = castOf(parseScript(work.script), work.edits);
  const next = nextEpisode(work);
  assert.deepEqual([next.name, next.script, next.volume], ["", "", 0.5]);
  assert.deepEqual(castOf(parseScript("Mai: Ai đó?\nLan: Em đây."), next.edits), before);
  assert.notEqual(before.Lan.voice, before.Mai.voice);
});

test("renames a role on its own lines, and nobody changes voice", () => {
  const script = "Lan: Chào anh.\nNam: Lan: đó à?\n  Lan : [to] Vâng.\nHoa: Lan ơi!\nLan:\nLan đi về.";
  const work = { ...EMPTY, script, edits: { Lan: { speed: 1.2 } } };
  const before = castOf(parseScript(script), work.edits);
  const next = renameRole(work, "Lan", "Bé Tí")!;
  assert.equal(next.script, "Bé Tí: Chào anh.\nNam: Lan: đó à?\n  Bé Tí : [to] Vâng.\nHoa: Lan ơi!\nBé Tí:\nLan đi về.");
  const { Lan, ...others } = before;
  assert.deepEqual(castOf(parseScript(next.script), next.edits), { ...others, "Bé Tí": Lan });
  assert.equal(renameRole(next, "Bé Tí", "Lan")!.script, script);
  for (const bad of ["Nam", "Người kể", "a:b", "[to]", "Tập 1", "-"]) assert.equal(renameRole(work, "Lan", bad), null, bad);
});

test("a new line goes after the row with the cursor, or fills an empty row", () => {
  const add = (script: string, caret: number) => {
    const { from, to, text } = newLine(script, caret, "Nam");
    return script.slice(0, from) + text + script.slice(to);
  };
  assert.equal(add("Lan: Chào.\nHết.", 3), "Lan: Chào.\nNam: \nHết.");
  assert.equal(add("Lan: Chào.", 10), "Lan: Chào.\nNam: ");
  assert.equal(add("Lan: Chào.\nLan: ", 16), "Lan: Chào.\nNam: ");
  assert.equal(add("Lan: Chào.\n\nHết.", 11), "Lan: Chào.\nNam: \nHết.");
  assert.equal(add("\nHết.", 0), "Nam: \nHết.");
  assert.equal(add("", 0), "Nam: ");
});

test("only tags that work stand out", () => {
  const text = "Lan: [to] Ôi [tiếng: mưa] [tiếng: mèo] [nghỉ 1s]";
  assert.deepEqual(splitTags(text).filter((p) => p.isTag).map((p) => p.text), ["[to]", "[tiếng: mưa]", "[nghỉ 1s]"]);
  assert.equal(splitTags(text).map((p) => p.text).join(""), text);
});

test("a role has its own volume, and its sound effects do not", () => {
  const work = { ...EMPTY, script: "Lan: Chào. [tiếng: mưa]\nLan: [to] Này!\nNam: Ừ.", edits: { Lan: { volume: 0.5 } } };
  const { cues, cast, keys } = planOf(work);
  assert.deepEqual(buildSteps(cues, keys, {}, 0, work.study, cast).map((s) => s.volume), [0.5, undefined, 0.85, 1]);
  assert.deepEqual(cleanWork({ edits: { Lan: { volume: 0.5 }, Nam: { volume: 9 } } }).edits, { Lan: { volume: 0.5 }, Nam: {} });
});

test("kept characters join a script when their name is new there", () => {
  const known = cleanKnown({ Lan: { voice: "vi_nu1_bac", speed: 1.2, face: "a.png 5" }, Nam: { voice: "gone" }, Mai: { voice: "vi_nu6_nam" } });
  assert.deepEqual(Object.keys(known), ["Lan", "Mai"]);
  const lan = { voice: "vi_nu1_bac", speed: 1.2, volume: 1 };
  const write = (script: string, edits = {}) => ({ ...EMPTY, script, edits });
  assert.deepEqual(recognise(EMPTY, write("Lan: Chào.\nHoa: Ừ."), known), { Lan: lan });
  assert.deepEqual(recognise(write("Lan: Chào."), write("Lan: Chào em."), known), {}); // was there before
  assert.deepEqual(recognise(EMPTY, write("Lan: Chào.", { Lan: { speed: 1 } }), known), {}); // has settings
  assert.deepEqual(recognise(EMPTY, { ...write("Lan: Chào."), oneVoice: true }, known), {});
});

test("only recordings of lines that are in no script can be cleared", () => {
  const key = (speaker: string, text: string) => micKey({ speaker, text });
  const kept = [key("Lan", "Chào."), key("Nam", "Ừ."), key(NARRATOR, "Nam: Ừ.")];
  const gone = [key("Lan", "Câu đã sửa."), key("Hoa", "Chào.")];
  // Lan has a voice from the app here, and Nam is in a script read by one voice.
  const works = [{ ...EMPTY, script: "Lan: [to] Chào." }, { ...EMPTY, script: "Nam: Ừ.", oneVoice: true }];
  assert.deepEqual([...unusedRecordings([...kept, ...gone], works)], gone);
  assert.deepEqual(lineOf(gone[0]), { speaker: "Lan", text: "Câu đã sửa." });
});

test("books are cut into chapters by their contents", () => {
  const page = (path: string, text: string, anchors: [string, number][] = []) => ({ path, text, anchors: new Map(anchors) });
  const entry = (title: string, path?: string, id = "", children: object[] = []) => ({ title, path, id, children }) as Parameters<typeof splitBook>[1][number];
  const pages = [page("bia", "Tác giả A"), page("p1", "PHẦN 1"), page("a", "Chương 1\nMột. \n\n Hai."), page("a2", "Ba."), page("b", "Chương 2\nBốn.\nChương 3\nNăm.", [["c3", 14]])];
  const contents = [entry("Phần 1", "p1", "", [entry("Chương 1", "a", "", [entry("Mục nhỏ", "a2")]), entry("Chương 2", "b"), entry("Chương 3", "b", "c3")]), entry("Mất", "x")];
  assert.deepEqual(splitBook(pages, contents), [
    { title: "Mở đầu", text: "Tác giả A" },
    { title: "Chương 1", text: "Chương 1\nMột.\nHai.\nBa." }, // goes on in the next file, and its section does not start another
    { title: "Chương 2", text: "Chương 2\nBốn." },
    { title: "Chương 3", text: "Chương 3\nNăm." },
  ]);
  assert.deepEqual(splitBook(pages.slice(2), []).map((c) => c.title), ["Chương 1", "Chương 2"]);
});

test("MP3 files say which chapter and book they are", () => {
  const chapter = { ...EMPTY, name: "02 Chương 2: Nắng - Sách", album: "Sách", track: 2 };
  assert.deepEqual(tagsOf(chapter), { title: "Chương 2: Nắng", album: "Sách", track: 2 });
  assert.equal(tagsOf({ ...chapter, name: "1984" }).title, "1984");
  assert.deepEqual(cleanWork(chapter), chapter);
  assert.equal(nextEpisode(chapter).album, "");

  const bytes = id3({ title: "Nắng 🌞".repeat(40), track: 2 });
  assert.equal(new TextDecoder().decode(bytes.subarray(0, 3)), "ID3");
  assert.equal(bytes.subarray(6, 10).reduce((n, b) => n * 128 + b, 0), bytes.length - 10);
  const size = new DataView(bytes.buffer).getUint32(14);
  assert.equal(new TextDecoder("utf-16le").decode(bytes.subarray(21, 20 + size)), "Nắng 🌞".repeat(40));
  assert.equal(new TextDecoder().decode(bytes.subarray(20 + size, 24 + size)), "TRCK"); // no album, so it comes next
});

test("waits until the lines can be read without stops", () => {
  const steps = [0, 10, 20, 30].map((start, i) => ({ cue: i, key: `k${i % 3}`, gap: 0, start, length: 10 })); // the last one repeats the first
  const made = (...keys: string[]) => Object.fromEntries(keys.map((k) => [k, new Float32Array(1)]));
  const wait = (clips: Record<string, Float32Array<ArrayBuffer>>, slowness?: number, from = 0, time = 0, rate = 1) => Math.round(waitFor(steps, clips, slowness, from, time, rate) * 10) / 10;
  assert.equal(wait({}), Infinity); // the speed is not known yet
  assert.equal(wait(made("k0", "k1", "k2")), 0);
  assert.equal(wait({}, 2), 49); // three lines take 69 s, and the third starts at 20 s
  assert.equal(wait(made("k0"), 2), 26);
  assert.equal(wait(made("k0"), 0.5), 0); // made faster than it is read
  assert.equal(wait(made("k0"), 0.5, 0, 0, 2), 1.5); // but not when listening at twice the speed
  assert.equal(wait(made("k1", "k2"), 2, 1, 10), 3); // a line before this one counts only where it comes back
});

test("changes the speed but not the pitch", () => {
  const tone = Float32Array.from({ length: SAMPLE_RATE }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 150 * i) / SAMPLE_RATE));
  for (const rate of [0.75, 1.5, 2]) {
    const out = stretch(tone, rate);
    assert.equal(out.length, Math.round(SAMPLE_RATE / rate));
    const middle = out.subarray(1000, -1000);
    const waves = middle.filter((x, i) => i && x >= 0 && middle[i - 1] < 0).length;
    assert.ok(Math.abs(waves / (middle.length / SAMPLE_RATE) - 150) < 4, `${waves} waves`);
    const loudness = Math.sqrt(middle.reduce((sum, x) => sum + x * x, 0) / middle.length);
    assert.ok(Math.abs(loudness - 0.5 * Math.SQRT1_2) < 0.02, `loudness ${loudness}`);
  }
  assert.equal(stretch(tone, 1), tone);
});

test("keeps the chapters of a book together", () => {
  const chapter = (track: number, album = "Sách") => ({ ...EMPTY, album, track });
  const works: [string, Work][] = [["1", chapter(4)], ["2", chapter(1)], ["3", chapter(2)], ["4", chapter(9, "Khác")], ["5", chapter(1)], ["6", chapter(2)], ["7", EMPTY], ["8", EMPTY]];
  assert.deepEqual(groupBooks(works), [["2", "3", "1"], ["4"], ["5", "6"], ["7"], ["8"]]); // opened twice, and the last two are not chapters
});

test("files with the same name get a number", () => {
  assert.deepEqual(numberTwins(["Tập", "tập", "Tập (2)", "Khác"]), ["Tập", "tập (2)", "Tập (2) (2)", "Khác"]);
});

test("reports say what failed, never what the script says", () => {
  assert.equal(isUnexpected("Hỏng"), false);
  assert.equal(explain("Không đọc được bi-mat.zip", new SyntaxError('"Lan: Bí mật" is not valid JSON'), "Không đọc được tệp .zip"), "Không đọc được bi-mat.zip");
  Object.assign(globalThis, { screen: { width: 1, height: 1 } });
  const report = reportOf("Không đọc được bi-mat.zip");
  assert.match(report, /Lỗi: Không đọc được tệp \.zip\nChi tiết: SyntaxError\n/);
  assert.doesNotMatch(report, /bi-mat|Bí mật/);
});

test("every text in the interface has an English version", () => {
  const root = new URL("../", import.meta.url);
  const files = ["app", "lib"].flatMap((dir) => readdirSync(new URL(dir, root)).filter((f) => /\.tsx?$/.test(f)).map((f) => `${dir}/${f}`));
  const used = files.flatMap((f) => [...readFileSync(new URL(f, root), "utf8").matchAll(/\bt\(("(?:[^"\\]|\\.)*")/g)].map((m) => JSON.parse(m[1])));
  assert.ok(used.length > 80);
  assert.deepEqual(used.filter((text) => !EN[text]), []);
  const shown = [...Object.values(LANGS), ...VOICES.flatMap((v) => [v.gender, ...(v.accent ? [v.accent] : [])])];
  assert.deepEqual(shown.filter((text) => !EN[text]), []);
  const slots = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
  for (const [vi, en] of Object.entries(EN)) assert.deepEqual(slots(en), slots(vi), vi);
});

test("names a script after its first words, without tags", () => {
  assert.equal(titleOf({ name: "", script: "[tiếng: mưa]\n# [to] Đêm mưa [nghỉ 1s] lạnh" }), "Đêm mưa lạnh");
});
