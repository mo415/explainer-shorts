---
name: explainer-shorts
description: Turns one sentence into a finished vertical 3D "how it works" Short (1080x1920, 30-45 s) with voiceover, captions, fire, smoke and sound effects, all made from code on an ordinary laptop. Use when someone asks for a Short, Reel or TikTok explaining how a machine or object works, such as "make a Short about what happens when a pilot ejects".
---

# Explainer Shorts

You get a sentence. You deliver an MP4 that looks like a small film: a real place, a machine with worn metal, a new shot every second or two, and the part being named lit up. It must make sense with the sound off.

Needs: Node, FFmpeg, Python with numpy. Free voice: `pip install kokoro-onnx soundfile whisperx` (run `npx hyperframes@0.10.15 tts "test"` once to download the voice). Voice and word timing can live in two separate Python environments.

`examples/ejection-seat/` is a finished Short in this style. Read its `scene.js` and `jet.js` before your first build. Learn how it is made; never reuse its shots for another topic.

## 1. Find the surprise
Read at least two reliable sources. Keep a fact only if a source backs it, and note the source in `SOURCES.md`. Then answer in one line each:
- What does this machine do that seems impossible?
- What are the steps, in order, and how long does each take?
- What would go wrong without each step?

Best topics: a machine most people have seen, with a violent, fast or hidden sequence inside. Weak topics: things that only sit there.

## 2. Write `script.txt` (120 to 150 words, one beat per line)
1. Put the viewer in it, with the result: "Pull this handle, and in half a second, you're out of the jet." No question, no greeting.
2. The steps in order. Each line says what happens **and why**: "so you don't smash into it".
3. At least one "but now" where something could go wrong.
4. The payoff.
5. One last fact that makes the first line even stranger, so people watch again.

Spoken sentences, everyday words. If a line can't be shown as something moving, cut it.

## 3. Voice and word times
- **Own recording or any voice tool:** `python scripts/voice_file.py <folder> <audio> [tempo]`, then `python scripts/word_times.py <folder>`. Sounds the most human.
- **ElevenLabs:** `python scripts/voice.py <folder>` does both. Needs `ELEVENLABS_API_KEY`.
- **Free, on this laptop:** `python scripts/voice_local.py <folder> am_fenrir 1.18`, then `word_times.py`. Sounds more like AI; tell the user so.

Aim for about 225 words a minute. You now have `assets/words.js`, the time of every word.

## 4. Plan the shots before any code
One row per shot: the words, what moves, what lights up, where the camera is. Rules:
- A new shot every 1 to 2 seconds. Nothing longer than 2.5.
- The first shot is hands or a close-up doing the thing, already moving. No title.
- Within the first 3 seconds, show a glimpse of the biggest moment.
- Change size every cut: close-up, wide, from above, from below, cut open.
- The thing happens **on the word that names it**.
- One lit part at a time.
- Every shot has a real place in it: sky, ground, a room. Never an empty coloured background.
- Wide shots must hold the whole action from start to end. Check the last moment of the shot, not only the first.

## 5. Build
`short.json`: `"captions": "plain"`, `"bg"`, `"accent"`, `"sounds"`. While testing, `"until": 10` builds only the first 10 seconds.

Put models in their own file (`machine.js`) and shots in `scene.js`:
```js
import { THREE, run, cue, ramp, pulse, clamp, lerp } from "./assets/kit.js";
import { outdoors, highlight, cutaway, field } from "./assets/set.js";
const S = outdoors(); // sky, sun, camera, fire, smoke
const c = { pull: cue("handle"), bang: cue("goes off") }, cuts = [0, c.bang - 0.1, 99];
run({ stage: S.st, duration: window.DURATION, keywords: [], draw(t) {
  S.begin(t); const i = cuts.findIndex((a) => t < a) - 1, u = t - cuts[i];
  // reset everything that moves, then pose it for shot i
  S.look(S.shake([2, 1.5, 3], t, 0.003), [0, 0.5, 0], 0.04, 38);
} });
```
- `draw(t)` sets everything from `t` alone. No clocks, no `Math.random`, nothing remembered between frames. Reset every position and `visible` at the top.
- Inside a car, cabin or machine, call `S.inside()` right after `S.begin(t)`, or it will look dark and blue. Keep the camera's view open: no wall or seat in front of the lens.
- `cutaway()` slices standard materials, and keeps your own `onBeforeCompile`. If a mesh has holes drawn by its material (such as car windows), set `mesh.userData.noAO = true`, or the holes cast dark smudges.
- Take times from `cue("goes off")`, never typed numbers. Use a phrase when a word is said more than once.

**Make it look real**
- Real sizes in metres. Look up the real proportions first.
- No bare boxes. Round every edge (`slab`), and add the small things: bolts, bands, brackets, stripes, hoses, seams. Two or three on every part that fills the screen.
- Use `worn()` for metal, `cloth()` and `bumps()` for fabric. Never one flat colour on a large surface.
- People: helmets, gloves and suits. A face made from code looks fake, so keep it covered or out of shot. Wrinkle the sleeves near the joints.
- Greys, greens and browns for the machine. Save bright colours for warning stripes, fire and the lit part.
- Parts must not poke through each other, unless the cutaway is showing them.
- Ready-made models (GLB) look better than code. Use one only if the licence allows commercial use and the maker hasn't tagged it NoAI, ask the user before downloading, and credit the maker.

**Sound:** every visible bang, click and rush gets one, on the same moment. No sound without something to see. Blasts and rockets up to 0.45, small sounds under 0.3.

Then run `python scripts/build.py <folder>`.

## 6. Look before you render
`python scripts/stills.py <folder> 0.5,1.2,...`: one still per shot, plus one near the **end** of every moving shot. Open the sheet and check each one:
- Does the picture show what the words are saying at that moment?
- Is anything cut off, empty, floating, jagged or poking through?
- Which shot looks most like a toy? Fix that one first.

The sheet is small: open the full-size picture when a detail matters. Expect four to eight rounds. Show the user stills before a full render.

## 7. Render
Run `npx hyperframes@0.10.15 render --output short.mp4` inside the folder. On an old laptop this takes about 25 to 30 minutes per minute of video. The file is large, so make a smaller copy:
`ffmpeg -i short.mp4 -c:v libx264 -crf 20 -pix_fmt yuv420p -c:a copy -movflags +faststart short-small.mp4`

Run `python scripts/flashes.py short-small.mp4` and look at each moment it prints. The renderer may print a `missing_timeline_registry` lint error: that one is harmless.

Look at one frame per second, check the sound is there and the length is right, then hand it over with the sources. Say what you could not check: you can't hear the voice.
