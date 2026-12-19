"""Build smaller web assets from the published originals, without touching study videos."""
import gzip
from pathlib import Path
import subprocess

import numpy as np

DOCS = Path(__file__).resolve().parents[1] / "docs"
ASSETS = DOCS / "assets"


def webp(source, target, width, quality=82):
    subprocess.run([
        "cwebp", "-quiet", "-m", "6", "-q", str(quality), "-alpha_q", "75",
        "-resize", str(width), "0", ASSETS / source, "-o", ASSETS / target,
    ], check=True)


def sheet(target, *tiles):
    # Figure 5 is laid out in 206 x 293 cells. Each tile is (source, column, row).
    args = []
    filters = []
    for i, (source, x, y) in enumerate(tiles):
        args.extend(["-i", DOCS / source])
        filters.append(f"[{i}:v]format=rgb24,crop=206:293:{206*x}:{293*y}[tile{i}]")
    filters.append("".join(f"[tile{i}]" for i in range(len(tiles))) + f"hstack={len(tiles)}")
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", *args, "-filter_complex", ";".join(filters),
        "-frames:v", "1", "-c:v", "libwebp", "-quality", "92", DOCS / target,
    ], check=True)


def animation(name, width, interval):
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-i", ASSETS / f"{name}.mp4",
        "-vf", f"scale={width}:-2:flags=lanczos", "-c:v", "libx264", "-crf", "21",
        "-preset", "slow", "-threads", "4", "-pix_fmt", "yuv420p", "-colorspace", "bt709",
        "-g", str(interval), "-sc_threshold", "0", "-movflags", "+faststart", "-an",
        ASSETS / f"{name}-small.mp4",
    ], check=True)


def runner():
    # Transpose the motion into individual tracks. The high bytes of consecutive
    # changes tend to repeat, so gzip the two byte planes together in one stream.
    frames = np.fromfile(ASSETS / "stride.bin", dtype="<i2").reshape(19, 7400, 3)
    tracks = frames.transpose(1, 2, 0).copy()
    tracks[:, :, 1:] -= tracks[:, :, :-1]
    planes = tracks.view("u1").reshape(-1, 2).T.tobytes()
    packed = gzip.compress(planes, compresslevel=9, mtime=0)
    decoded = np.frombuffer(gzip.decompress(packed), dtype="u1").reshape(2, -1).T.copy()
    restored = decoded.view("<i2").reshape(tracks.shape).cumsum(axis=2, dtype="<i2")
    np.testing.assert_array_equal(restored.transpose(2, 0, 1), frames)
    (ASSETS / "stride-delta.bin").write_bytes(packed)


if __name__ == "__main__":
    runner()
    webp("stride.webp", "stride-small.webp", 640, 85)
    webp("covers/pines.webp", "covers/pines-small.webp", 720)
    webp("bpc/real.webp", "bpc/real-small.webp", 840)
    for i in range(1, 6):
        for width in (210, 432):
            webp(f"vision/natural-t{i}.webp", f"vision/t{i}-{width}.webp", width)
    scenes = "hashtag2action/scenes.webp"
    actions = "assets/actions.webp"
    sheet("assets/covers/reels.webp", (actions, 0, 1), (scenes, 2, 0), (actions, 1, 1))
    sheet("hashtag2action/stills.webp", (scenes, 2, 0), (scenes, 3, 1),
          (scenes, 1, 2), (scenes, 1, 3))
    animation("bpc/rotation", 720, 10)
    animation("k1", 864, 30)
