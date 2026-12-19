"""Take stills at the given seconds and lay them out on one sheet, so you can look before rendering.
Usage: python stills.py <short folder> 1,5,6.8,...      Writes stills.jpg in that folder and keeps the older sheets as stills-1.jpg, stills-2.jpg, ...
The full-size pictures are in .hyperframes/artifacts/snapshots: open one when a detail matters."""
import pathlib, subprocess, sys, tempfile, shutil
d = pathlib.Path(sys.argv[1]).resolve(); times = [float(x) for x in sys.argv[2].split(",")]
npx = shutil.which("npx")
r = subprocess.run([npx, "--yes", "hyperframes@0.10.15", "snapshot", "--at", ",".join(map(str, times))], cwd=d, capture_output=True, text=True, encoding="utf-8", errors="replace")
shots = sorted((d / ".hyperframes/artifacts/snapshots").iterdir(), key=lambda p: p.stat().st_mtime)
if r.returncode or not shots: sys.exit((r.stdout + r.stderr)[-1500:])
pngs = sorted(shots[-1].glob("frame-*.png"))[:len(times)]
tmp = pathlib.Path(tempfile.mkdtemp())
for i, p in enumerate(pngs): shutil.copy(p, tmp / f"{i:03}.png")
old = d / "stills.jpg"
if old.exists(): old.replace(d / f"stills-{1 + max([int(p.stem[7:]) for p in d.glob('stills-*.jpg') if p.stem[7:].isdigit()], default=0)}.jpg")
cols = min(5, len(pngs)); rows = -(-len(pngs) // cols)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp / "%03d.png"), "-vf", f"scale=380:-1,tile={cols}x{rows}:padding=8:color=black", "-frames:v", "1", str(d / "stills.jpg")], check=True)
shutil.rmtree(tmp); print("wrote", d / "stills.jpg", len(pngs), "full size:", shots[-1])
for line in (r.stdout + r.stderr).splitlines():
    if "rror" in line and "missing_timeline_registry" not in line: print(line[:300])
