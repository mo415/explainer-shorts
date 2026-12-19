"""Find one-frame flashes and jumps that stills miss. Run it on the finished video.
Usage: python flashes.py <video.mp4>      Look at every moment it prints (needs ffmpeg and numpy)."""
import subprocess, sys
import numpy as np
fps = eval(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", sys.argv[1]], capture_output=True, text=True, check=True).stdout.strip().strip(","), {"__builtins__": {}})
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-vf", "scale=54:96,format=rgb24", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
f = np.frombuffer(raw, np.uint8).reshape(-1, 96, 54, 3).astype(np.float32)
step = np.abs(np.diff(f, axis=0)).mean((1, 2, 3)); big = [i + 1 for i, x in enumerate(step) if x > 22]
pairs = [(a, b) for a, b in zip(big, big[1:]) if b - a < 5]
print(len(f), "frames,", len(big), "big changes (cuts included)")
for a, b in pairs: print(f"check {a / fps:.2f} s: two big changes {b - a} frame(s) apart")
if not pairs: print("no flashes found")
