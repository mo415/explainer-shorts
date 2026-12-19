"""Use a voiceover you already have: your own recording, or one made in any voice tool.
Usage: python voice_file.py <short folder> <audio file> [tempo]      (needs ffmpeg; run word_times.py next)
The recording must say script.txt word for word. tempo 1.07 = 7% faster, same pitch.
Writes assets/vo.wav and assets/sentences.json."""
import json, pathlib, subprocess, sys
d = pathlib.Path(sys.argv[1]); a = d / "assets"; a.mkdir(parents=True, exist_ok=True)
tempo = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
chain = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08," + (f"atempo={tempo}," if tempo != 1 else "") +
         "highpass=f=70,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=4500:t=q:w=1.4:g=1.5,deesser=i=0.4,loudnorm=I=-15:TP=-1.5:LRA=9")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", sys.argv[2], "-af", chain, "-ar", "48000", "-ac", "1", str(a / "vo.wav")], check=True)
s = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(a / "vo.wav")]))
text = " ".join(l.strip() for l in (d / "script.txt").read_text(encoding="utf-8").splitlines() if l.strip())
(a / "sentences.json").write_text(json.dumps([{"text": text, "start": 0.0, "end": round(s, 3)}]), encoding="utf-8")
print(round(s, 1), "s,", len(text.split()), "words,", round(len(text.split()) / s * 60), "words a minute")
