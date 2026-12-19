"""Free local voiceover: Kokoro speaks, one sentence at a time. No account, no key.
Usage: python voice_local.py <short folder> [voice] [speed]      (needs: pip install kokoro-onnx soundfile)
Model files: KOKORO_MODEL and KOKORO_VOICES, or the copies HyperFrames keeps after `npx hyperframes tts`.
Writes assets/vo.wav and assets/sentences.json. Run word_times.py next."""
import json, os, pathlib, re, subprocess, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

d = pathlib.Path(sys.argv[1]); a = d / "assets"; a.mkdir(parents=True, exist_ok=True)
voice = sys.argv[2] if len(sys.argv) > 2 else "am_michael"
speed = float(sys.argv[3]) if len(sys.argv) > 3 else 1.08
c = pathlib.Path.home() / ".cache/hyperframes/tts"
k = Kokoro(os.environ.get("KOKORO_MODEL", str(c / "models/kokoro-v1.0.onnx")), os.environ.get("KOKORO_VOICES", str(c / "voices/voices-v1.0.bin")))
paras = [l.strip() for l in (d / "script.txt").read_text(encoding="utf-8").splitlines() if l.strip()]
out, sents, t = [np.zeros(int(.12 * 24000), np.float32)], [], .12
for p in paras:
    parts = re.split(r"(?<=[.?!])\s+", p)
    for i, s in enumerate(parts):
        x, sr = k.create(s, voice=voice, speed=speed, lang="en-us")
        x = np.asarray(x, np.float32).squeeze()
        loud = np.flatnonzero(np.abs(x) > .006); x = x[max(0, loud[0] - 480): loud[-1] + 1200]
        gap = .34 if i == len(parts) - 1 else .2
        sents.append({"text": s, "start": round(t, 3), "end": round(t + len(x) / sr, 3)})
        out += [x, np.zeros(int(gap * sr), np.float32)]; t += len(x) / sr + int(gap * sr) / sr
sf.write(a / "vo_raw.wav", np.concatenate(out), 24000)
chain = "highpass=f=70,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=4500:t=q:w=1.4:g=2,deesser=i=0.4,loudnorm=I=-15:TP=-1.5:LRA=9"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(a / "vo_raw.wav"), "-af", chain, "-ar", "48000", "-ac", "1", str(a / "vo.wav")], check=True)
(a / "sentences.json").write_text(json.dumps(sents, indent=1), encoding="utf-8")
print(len(sents), "sentences,", round(t, 1), "s")
