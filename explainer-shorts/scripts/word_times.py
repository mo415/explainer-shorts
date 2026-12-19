"""Find when each word of the local voiceover is spoken.
Usage: python word_times.py <short folder>      (needs: pip install whisperx)
Lines the known script up with the audio, so the words are always spelled right. Writes assets/words.js."""
import json, pathlib, sys, warnings
warnings.filterwarnings("ignore")
import whisperx
a = pathlib.Path(sys.argv[1]) / "assets"
sents = json.loads((a / "sentences.json").read_text(encoding="utf-8"))
audio = whisperx.load_audio(str(a / "vo.wav"))
m, meta = whisperx.load_align_model(language_code="en", device="cpu")
res = whisperx.align([dict(s) for s in sents], m, meta, audio, "cpu")
got = [w for s in res["segments"] for w in s["words"]]
want = [w for s in sents for w in s["text"].split()]
assert len(got) == len(want), f"{len(got)} aligned words, script has {len(want)}"
words, last = [], 0.0
for w, g in zip(want, got):
    s = max(last, g.get("start", last)); e = max(s + .05, g.get("end", s + .2)); last = s
    words.append({"w": w, "s": round(s, 3), "e": round(e, 3)})
(a / "words.js").write_text("window.WORDS=" + json.dumps(words) + ";\n", encoding="utf-8")
print(len(words), "words,", words[-1]["e"], "s,", round(len(words) / words[-1]["e"] * 60), "wpm")
print(" ".join(f"{x['w']}@{x['s']:.2f}" for x in words))
