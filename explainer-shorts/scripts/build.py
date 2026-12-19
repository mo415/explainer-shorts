"""Assemble a Short's folder: page, kit files and the sound mix. Run it again after any change.
Usage: python build.py <short folder>       (needs ffmpeg and numpy)
Reads short.json: {"title", "bg": [top, middle, bottom], "accent", "sounds": [[time, name, volume], ["ticks", t0, t1, count, volume], ...]}
The sounds are made here from scratch, so there's nothing to license."""
import json, pathlib, shutil, sys, wave
import numpy as np

d = pathlib.Path(sys.argv[1]); a = d / "assets"; kit = pathlib.Path(__file__).resolve().parents[1] / "assets"
cfg = json.loads((d / "short.json").read_text(encoding="utf-8")); SR = 48000
for f in ["kit.js", "three.module.min.js", "three.core.min.js", "RoomEnvironment.js", "film.js", "set.js", "Inter.ttf", "gsap.min.js"]:
    shutil.copy(kit / f, a / f)
shutil.copytree(kit / "addons", a / "addons", dirs_exist_ok=True)
rng = np.random.default_rng(7)
T = lambda s: np.arange(int(s * SR)) / SR
def band(x, lo, hi):
    f = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); f *= 1 / (1 + (q / hi) ** 6) * (1 - 1 / (1 + (q / lo) ** 4)); return np.fft.irfft(f, len(x))
def ring(freqs, s, decay): t = T(s); return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * decay * (1 + i * .5)) / (i + 1) for i, f in enumerate(freqs))
def hiss(s, lo, hi, env): t = T(s); return band(rng.standard_normal(len(t)), lo, hi) * env(t / s)
def make(n):
    if n == "tick":  x = ring([2900, 5300, 7900], .05, 120) + .6 * hiss(.05, 2500, 9000, lambda u: np.exp(-u * 14))
    elif n == "click": x = ring([1500, 2700, 4300], .12, 55) + .8 * hiss(.12, 1200, 7000, lambda u: np.exp(-u * 22))
    elif n == "clunk": x = ring([150, 310, 720, 1480], .4, 16) + .7 * hiss(.4, 200, 3000, lambda u: np.exp(-u * 26))
    elif n == "thud": x = ring([85, 140, 230], .35, 15) + .4 * hiss(.35, 80, 900, lambda u: np.exp(-u * 18))
    elif n == "whoosh": x = hiss(.5, 350, 3800, lambda u: np.sin(np.pi * u ** .7) ** 2)
    elif n == "pop": t = T(.13); x = np.sin(2 * np.pi * (420 * t + 1900 * t ** 2)) * np.exp(-t * 32)
    elif n == "chime": x = ring([1046, 1568, 2093], .9, 5)
    elif n == "spring": t = T(.4); x = np.sin(2 * np.pi * 310 * t + 9 * np.sin(2 * np.pi * 27 * t)) * np.exp(-t * 10)
    elif n == "blast": x = 1.3 * hiss(1.6, 30, 1500, lambda u: np.exp(-u * 7)) + ring([48, 71, 96], 1.6, 4) + .5 * hiss(1.6, 900, 6000, lambda u: np.exp(-u * 22)); x = np.tanh(x * 2)
    elif n == "rocket": x = np.tanh(2.2 * hiss(2.2, 45, 2400, lambda u: np.minimum(u * 14, 1) * np.exp(-u * 2.4)))
    elif n == "jet": x = hiss(9, 60, 900, lambda u: np.minimum(1, np.minimum(u, 1 - u) * 12)) + .25 * hiss(9, 2200, 3600, lambda u: np.minimum(1, np.minimum(u, 1 - u) * 12))
    elif n == "alarm": t = T(.5); x = np.sign(np.sin(2 * np.pi * 880 * t)) * (t % .25 < .13) * .6; x = band(x, 300, 3000)
    elif n == "creak": x = ring([420, 633, 911], .3, 14) * (1 + .6 * np.sin(2 * np.pi * 38 * T(.3)))
    else: sys.exit(f"unknown sound: {n}")
    k = min(len(x), 96); x[:k] *= np.linspace(0, 1, k); x[-480:] *= np.linspace(1, 0, 480); return x / np.abs(x).max()
with wave.open(str(a / "vo.wav")) as w:
    vo = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
if cfg.get("until"): vo = vo[:int(cfg["until"] * SR)]  # build only the first part
dur = round(len(vo) / SR + (.1 if cfg.get("until") else .55), 2); mix = np.zeros(int(dur * SR) + SR); mix[:len(vo)] += vo
ev = []
for s in cfg["sounds"]:
    if s[0] == "ticks": ev += [(float(t), "tick", s[4] * (.8 + .4 * rng.random())) for t in np.linspace(s[1], s[2], s[3])]
    else: ev.append(tuple(s))
for t, n, v in ev:
    x = make(n) * v; i = int(t * SR)
    if i >= len(mix): continue
    mix[i:i + len(x)] += x[:len(mix) - i]
mix = np.tanh(mix[:int(dur * SR)] * 1.02) * .92
with wave.open(str(a / "mix.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
b = cfg["bg"]; plain = cfg.get("captions") == "plain"  # plain = small film-style captions
(d / "index.html").write_text(f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=1080, height=1920"><title>{cfg['title']}</title>
<script type="importmap">{{"imports":{{"three":"./assets/three.module.min.js","three/addons/":"./assets/addons/"}}}}</script>
<script src="assets/gsap.min.js"></script><script src="assets/words.js"></script>
<style>
@font-face{{font-family:"Inter";src:url("assets/Inter.ttf");font-weight:100 900}}
*{{margin:0;padding:0;box-sizing:border-box}}html,body{{width:1080px;height:1920px;overflow:hidden;background:{b[2]}}}
#main{{position:relative;width:1080px;height:1920px;overflow:hidden}}
#bg{{position:absolute;inset:0;background:radial-gradient(900px 1000px at 50% 40%,{b[0]},{b[1]} 60%,{b[2]})}}
#stage{{position:absolute;inset:0;width:1080px;height:1920px;display:block}}
#caption{{position:absolute;left:90px;top:1330px;width:900px;height:120px;display:flex;justify-content:center;align-items:center;gap:20px;white-space:nowrap;
font:800 84px/1 "Inter",sans-serif;letter-spacing:-.03em;color:#fff;-webkit-text-stroke:16px {cfg.get('ink','#0b1640')};paint-order:stroke fill;text-shadow:0 8px 26px rgba(0,0,0,.35)}}
#caption .key{{color:{cfg['accent']}}}
{'#caption{top:1420px;height:90px;gap:14px;font-size:62px;font-weight:700;-webkit-text-stroke:0;text-shadow:0 3px 10px rgba(0,0,0,.75),0 0 3px rgba(0,0,0,.6)}' if plain else ''}
</style></head><body>
<div id="main" data-composition-id="main" data-start="0" data-duration="{dur}" data-width="1080" data-height="1920">
<div id="bg"></div><canvas id="stage" width="1080" height="1920"></canvas><div id="caption"></div>
<audio id="sound" src="assets/mix.wav" data-start="0" data-duration="{dur}" data-track-index="5" data-volume="1"></audio>
</div>
<script>window.DURATION={dur};window.CAPTION_CHARS={15 if plain else 17}</script><script type="module" src="scene.js"></script>
</body></html>
""", encoding="utf-8")
(d / "hyperframes.json").write_text('{"$schema":"https://hyperframes.heygen.com/schema/hyperframes.json"}\n')
print("built", d, dur, "s,", len(ev), "sounds")
