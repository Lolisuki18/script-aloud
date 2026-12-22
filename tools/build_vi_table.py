"""Export Bambu's reading of every Vietnamese syllable, so the browser needs a lookup instead of Bambu's Python code.

Usage: python build_vi_table.py <bambu-breeze folder> <web/public folder>
Needs: sea-g2p jieba num2words numpy
"""
import json
import shutil
import sys
import unicodedata
from pathlib import Path

src, out = Path(sys.argv[1]), Path(sys.argv[2])
sys.path[:0] = [str(src / "code"), str(src / "code" / "src")]
from may_kokoro.tokens import KOKORO_CONFIG, default_map  # noqa: E402
from mirent_voice.text import language, vi_syllable  # noqa: E402
from mirent_voice.text.encode import encode_text, make_tokenizer  # noqa: E402

ONSETS = ["", *"ngh ng nh ch tr th ph kh gh gi qu b c d đ g h k l m n p q r s t v x".split()]
TONES = ["", *vi_syllable.TONES]
# Old and new style put the tone on different letters (hòa / hoà); every spelling is listed.
syllables = set()
for onset in ONSETS:
    for rime in vi_syllable._RIMES:
        for tone in TONES:
            for i, ch in enumerate(rime):
                if unicodedata.normalize("NFD", ch)[0] in "aeiouy":
                    s = unicodedata.normalize("NFC", onset + rime[: i + 1] + tone + rime[i + 1 :])
                    if vi_syllable.valid_syllable(s):
                        syllables.add(s)

language.normalize = lambda text, lang: text  # single syllables need no normalizing
tok, kmap, unk = make_tokenizer("v3"), default_map(), make_tokenizer("v3").table.id("<unk>")
table, skipped = {}, []
for s in sorted(syllables):
    enc = encode_text(s, "vi", tok, "v3")
    if unk in enc.phone_ids or set(enc.lang_ids) != {1}:
        skipped.append(s)
    else:
        table[s] = kmap.convert(enc)
print(len(table), "syllables;", len(skipped), "skipped, e.g.", skipped[:20])

(out / "vi-syllables.json").write_text(json.dumps(table, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
vocab = json.loads(Path(KOKORO_CONFIG).read_text(encoding="utf8"))["vocab"]
(out / "vocab.json").write_text(json.dumps(vocab, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
(out / "voices").mkdir(exist_ok=True)
import numpy as np  # noqa: E402

for f in (src / "voices").glob("*.npy"):
    (out / "voices" / f"{f.stem}.bin").write_bytes(np.load(f).astype("<f4").tobytes())
