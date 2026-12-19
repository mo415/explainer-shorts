"""Turn script.txt into a voiceover plus the exact time of every word.
Usage: python voice.py <short folder>
Needs ffmpeg, and an ElevenLabs key in ELEVENLABS_API_KEY (or a file path in ELEVENLABS_KEY_FILE).
Voice and model: ELEVENLABS_VOICE_ID, ELEVENLABS_MODEL. The key is never printed.
Writes assets/vo.wav and assets/words.js."""
import base64, json, os, pathlib, subprocess, sys, urllib.error, urllib.request

d = pathlib.Path(sys.argv[1]); a = d / "assets"; a.mkdir(parents=True, exist_ok=True)
key = os.environ.get("ELEVENLABS_API_KEY") or pathlib.Path(os.environ["ELEVENLABS_KEY_FILE"]).read_text().strip()
voice = os.environ.get("ELEVENLABS_VOICE_ID", "JBFqnCBsd6RMkjVDRZzb")
model = os.environ.get("ELEVENLABS_MODEL", "eleven_multilingual_v2")
text = " ".join(l.strip() for l in (d / "script.txt").read_text(encoding="utf-8").splitlines() if l.strip())
body = {"text": text, "model_id": model, "voice_settings": {"stability": 0.5, "similarity_boost": 0.5, "use_speaker_boost": True}}
req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128",
                             data=json.dumps(body).encode(), headers={"xi-api-key": key, "Content-Type": "application/json"})
try:
    r = json.load(urllib.request.urlopen(req, timeout=240))
except urllib.error.HTTPError as e:
    sys.exit(f"ElevenLabs {e.code}: {e.read().decode()[:400]}")
(a / "vo.mp3").write_bytes(base64.b64decode(r["audio_base64"]))
al = r["alignment"]; words, cur = [], None
for c, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
    if c.isspace():
        cur = None; continue
    if cur is None:
        cur = {"w": "", "s": round(s, 3), "e": 0}; words.append(cur)
    cur["w"] += c; cur["e"] = round(e, 3)
# gentle clean-up and level only: nothing here may shift time, or the visuals drift off the words
chain = "highpass=f=70,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=4500:t=q:w=1.4:g=2,deesser=i=0.4,loudnorm=I=-15:TP=-1.5:LRA=9"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(a / "vo.mp3"), "-af", chain, "-ar", "48000", "-ac", "1", str(a / "vo.wav")], check=True)
(a / "words.js").write_text("window.WORDS=" + json.dumps(words) + ";\n", encoding="utf-8")
print(len(words), "words,", words[-1]["e"], "s,", round(len(words) / words[-1]["e"] * 60), "wpm,", len(text), "characters")
