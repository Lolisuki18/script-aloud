import type { Cue, Lang, Voice } from "./script.ts";

const words = (list: string) => new Set(list.split(" "));

const COMMON: Record<Exclude<Lang, "hi">, Set<string>> = {
  vi: words("anh em tôi là không và của có nhé một chào cho người chị mình bạn rồi đi với này cô ơi à ạ"),
  en: words("the a is are you i to and of it that what my this do in we hello thank good not have for"),
  es: words("el la los las que de y es en un una por con no está hola gracias cómo muy pero mi"),
  fr: words("le la les de et est je vous tu un une que pas bonjour merci très ce nous mais dans il"),
  it: words("il la di che è e un una per non sono ciao grazie molto come ma mi questo bene"),
  pt: words("o a os as de que e é um uma não você olá obrigado obrigada muito com eu está bem"),
};

export function detectLang(text: string): Lang {
  const s = text.normalize("NFC").toLowerCase();
  if (/\p{Script=Devanagari}/u.test(s)) return "hi";
  if (/[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/.test(s)) return "vi";
  const tokens = s.match(/\p{L}+/gu) ?? [];
  let best: Lang = "en";
  let bestScore = tokens.filter((t) => COMMON.en.has(t)).length;
  for (const [lang, common] of Object.entries(COMMON) as [Lang, Set<string>][]) {
    const score = tokens.filter((t) => common.has(t)).length;
    if (score > bestScore) [best, bestScore] = [lang, score];
  }
  return best;
}

const FEMALE_TITLES = words("cô chị bà mẹ má dì mợ thím nàng nữ mrs ms miss madam lady");
const MALE_TITLES = words("anh ông chú bố ba cha cậu dượng chàng mr sir");
const FEMALE_NAMES = words(
  "lan hoa mai linh hương trang thảo ngọc thu hà hằng nga nhung oanh yến vy my ly trinh quỳnh thủy thuỷ thúy thuý phượng " +
    "diễm hạnh loan tuyết ngân uyên nhi như thư trâm châu chi dung huyền kiều liên liễu na nguyệt phương hiền thơm vân bích cúc đào lệ gái " +
    "emma mary anna anne alice sarah lisa jane kate emily sophia olivia julia laura linda susan maria lucy rose amy marie sofia giulia maría priya ana",
);
const MALE_NAMES = words(
  "nam hùng dũng tuấn minh hải sơn long quân đức huy khoa kiên cường thắng thành trung tùng việt vinh phong phúc quang bình hoàng hưng " +
    "khang khôi lâm lộc nghĩa nhân phát tài tân thiện thịnh tiến toàn trí trường văn vũ đạt đăng bảo duy hiếu hậu tèo trai " +
    "john peter tom david james michael mike jack paul mark george harry henry robert bob william daniel alex ben sam steve chris nick leo max " +
    "pierre carlos juan marco luca pedro joão josé miguel antonio jean paolo giovanni raj arjun",
);

/** Guess from a title ("Cô Tư") or a common given name. Vietnamese given names come last, English ones first. */
export function guessGender(name: string): Voice["gender"] | null {
  const parts = name.normalize("NFC").toLowerCase().split(/\s+/);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (parts.length > 1 && FEMALE_TITLES.has(first)) return "Nữ";
  if (parts.length > 1 && MALE_TITLES.has(first)) return "Nam";
  for (const part of [last, first]) {
    if (FEMALE_NAMES.has(part)) return "Nữ";
    if (MALE_NAMES.has(part)) return "Nam";
  }
  if (FEMALE_TITLES.has(first)) return "Nữ";
  if (MALE_TITLES.has(first)) return "Nam";
  return null;
}

/** Give each speaker a voice that fits their language and name, using every voice once before repeating. */
export function defaultCast(cues: Cue[], voices: Voice[]): Record<string, string> {
  const lines: Record<string, string> = {};
  for (const cue of cues) lines[cue.speaker] = `${lines[cue.speaker] ?? ""} ${cue.text}`;
  const uses: Record<string, number> = {};
  return Object.fromEntries(
    Object.entries(lines).map(([speaker, text]) => {
      const lang = detectLang(text);
      const gender = guessGender(speaker);
      const speaks = voices.filter((v) => v.lang === lang);
      const fits = speaks.filter((v) => !gender || v.gender === gender);
      const pool = fits.length ? fits : speaks;
      const pick = pool.reduce((a, b) => ((uses[b.id] ?? 0) < (uses[a.id] ?? 0) ? b : a));
      uses[pick.id] = (uses[pick.id] ?? 0) + 1;
      return [speaker, pick.id];
    }),
  );
}

const VERBS =
  "nói|hỏi|đáp|trả lời|bảo|kêu|la|hét|quát|gắt|thì thầm|thầm thì|reo|thốt|than|gọi|cười|mỉm cười|thở dài|giải thích|nhắc|giục|" +
  "gật đầu|lắc đầu|cắt lời|tiếp lời|lên tiếng|" +
  "said|says|asked|asks|replied|answered|whispered|shouted|yelled|cried|added|exclaimed|murmured|muttered|laughed|sighed|continued";
const PROPER = String.raw`\p{Lu}[\p{L}\p{M}]*(?:\s\p{Lu}[\p{L}\p{M}]*){0,3}`;
const NAME_THEN_VERB = new RegExp(String.raw`(?<![\p{L}\p{M}])(${PROPER})(?:\s+\p{Ll}[\p{L}\p{M}]*){0,4}?\s+(?:${VERBS})(?![\p{L}\p{M}])`, "gu");
const VERB_THEN_NAME = new RegExp(String.raw`(?<![\p{L}\p{M}])(?:said|asked|replied|answered|whispered|shouted|cried)\s+(${PROPER})`, "gu");
const HAS_VERB = new RegExp(String.raw`(?<![\p{L}\p{M}])(?:${VERBS})(?![\p{L}\p{M}])`, "iu");
/** Words that are capitalised only because they start a sentence. */
const NOT_NAMES = words(
  "rồi sau khi và nhưng thế bỗng lúc bấy đột nghe thấy nó họ tôi mình cô anh chị ông bà em bác chú cậu người một có vừa thì " +
    "he she they it i we you then and but the a when after his her",
);

function namesIn(narration: string): string[] {
  const found = [...narration.matchAll(NAME_THEN_VERB), ...narration.matchAll(VERB_THEN_NAME)].sort((a, b) => a.index - b.index);
  return found.flatMap((m) => {
    const parts = m[1].split(/\s/);
    const isTitle = (w: string) => FEMALE_TITLES.has(w) || MALE_TITLES.has(w);
    while (parts.length && NOT_NAMES.has(parts[0].toLowerCase()) && !(parts.length > 1 && isTitle(parts[0].toLowerCase()))) parts.shift();
    return parts.length ? [parts.join(" ")] : [];
  });
}

const TIMESTAMP =
  /^\s*\[?(?:\d{1,4}[/.-]\d{1,2}(?:[/.-]\d{1,4})?,?\s+)?\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AaPp][Mm])?\]?\s*(?:[-–—,]\s*)?/;
// Lan: ... | **Lan:** ... | Lan (cười): ... | Lan [10:30]: ...
const NAMED = /^\s*(?:\*\*|__)?\s*([\p{L}\p{N}][\p{L}\p{M}\p{N} ]{0,29}?)\s*(?:[([][^)\]]*[)\]])?\s*(?:\*\*|__)?\s*:\s*(?:\*\*|__)?(?<=[\s*_])\s*(\S.*)$/u;
const QUOTE = /[“"«]([^”"»]+)[”"»]/g;

/** Rewrite a conversation as "Name: line" rows. Reads chat logs, screenplays, dashed dialogue and quotes in prose.
 *  Nothing is dropped except timestamps and stage directions next to a name. `found` counts the lines given to a role. */
export function castDialogue(text: string): { script: string; found: number } {
  const input = text.normalize("NFC").replace(/\r/g, "").split("\n");
  const unknown = detectLang(text) === "vi" ? "Người" : "Speaker";
  const out: string[] = [];
  const recent: string[] = []; // distinct speakers, latest last
  let found = 0;

  const heard = (name: string) => {
    // "Lan" and "Cô Lan" are the same person.
    const known = recent.find((r) => r === name || r.endsWith(` ${name}`) || name.endsWith(` ${r}`)) ?? name;
    if (recent.includes(known)) recent.splice(recent.indexOf(known), 1);
    recent.push(known);
    return known;
  };
  const other = () => recent.at(-2) ?? `${unknown} ${recent.length + 1}`;
  const speech = (name: string, line: string) => {
    out.push(`${heard(name)}: ${line.trim()}`);
    found++;
  };
  const narrate = (line: string) => {
    const s = line.replace(/^[\s,;:–—-]+/, "").trim().replace(/[:,]$/, ".").replace(/:\s+/g, ", ");
    if (/[\p{L}\p{N}]/u.test(s)) out.push(s[0].toUpperCase() + s.slice(1));
  };

  const isHeading = (line = "") =>
    /^\s*[\p{Lu}][\p{Lu}\p{M}\p{N} ]{0,29}(?:\s*\([^)]*\))?\s*$/u.test(line) && line.trim().split(/\s+/).length <= 4;
  // One capitalised row is a title. Two or more, each followed by text, are screenplay names.
  const isScreenplay = input.filter((l, i) => isHeading(l) && input[i + 1]?.trim() && !isHeading(input[i + 1])).length > 1;

  for (let i = 0; i < input.length; i++) {
    const line = input[i];
    if (!line.trim()) {
      out.push("");
      continue;
    }
    if (isScreenplay && isHeading(line) && input[i + 1]?.trim()) {
      const name = line.replace(/\(.*\)/, "").trim().toLowerCase().replace(/(?<![\p{L}\p{M}])\p{L}/gu, (c) => c.toUpperCase());
      speech(name, input[++i]);
      continue;
    }

    const dash = line.match(/^\s*[-–—•]\s*(\S.*)$/);
    const bare = (dash?.[1] ?? line).replace(TIMESTAMP, "");
    const named = bare.match(NAMED);
    if (named && !HAS_VERB.test(named[1])) {
      speech(named[1], named[2]);
      continue;
    }

    if (dash) {
      // - Chào anh! - Lan nói. - Anh khỏe không?
      const parts = dash[1].split(/\s+[-–—]\s+/);
      const speaker = namesIn(parts[1] ?? "")[0] ?? other();
      parts.forEach((part, k) => (k % 2 ? narrate(part) : speech(speaker, part)));
      continue;
    }

    // Quoted words without an ending mark ("cái gọi là “tự do” ấy") are not speech.
    const quotes = [...line.matchAll(QUOTE)].filter(
      (m) => /[.!?…,]$/.test(m[1].trim()) || /:\s*$/.test(line.slice(0, m.index)) || m[0].length === line.trim().length,
    );
    if (!quotes.length) {
      out.push(line);
      continue;
    }
    let at = 0;
    let speaker: string | undefined;
    quotes.forEach((quote, k) => {
      const before = line.slice(at, quote.index);
      const end = quote.index + quote[0].length;
      const after = line.slice(end, quotes[k + 1]?.index).split(/(?<=[.!?…])\s/)[0];
      const introduced = /[:,]\s*$/.test(before) ? namesIn(before).at(-1) : undefined;
      speaker = introduced ?? namesIn(after)[0] ?? namesIn(before).at(-1) ?? speaker ?? other();
      narrate(before);
      speech(speaker, quote[1].trim().replace(/,$/, "."));
      at = end;
    });
    narrate(line.slice(at));
  }
  return { script: out.join("\n"), found };
}
