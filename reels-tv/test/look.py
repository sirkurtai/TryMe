"""look.py picture colour turn WxH - is the video there, whole, the right size and the right way up?"""
import sys
from PIL import Image
RGB = dict(green=(0, 128, 0), purple=(128, 0, 128), orange=(255, 165, 0), red=(255, 0, 0), blue=(0, 0, 255))
f, colour, turn, size = sys.argv[1:5]
im = Image.open(f).convert("RGB").rotate(int(turn), expand=True)  # undo the turning: what someone beside the turned monitor sees
near = lambda p, c: sum(abs(a - b) for a, b in zip(p, RGB[c])) < 130
W, H = im.size; px = im.load()
def span(c):
    pts = [(x, y) for x in range(0, W, 3) for y in range(0, H, 3) if near(px[x, y], c)]
    return (min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)) if len(pts) > 200 else None
g, r, b = span(colour), span("red"), span("blue"); w, h = map(int, size.split("x"))
bad = []
if not (g and r and b): bad.append("colours missing")
else:
    gw, gh = r[2] - r[0], b[3] - r[1]
    if abs(gw - w) > 24 or abs(gh - h) > 24: bad.append(f"size {gw}x{gh}")
    if not (r[3] <= b[1] + 12 and b[2] < (g[0] + g[2]) / 2): bad.append(f"wrong way up red{r} blue{b}")
    if abs((r[0] + r[2]) / 2 - W / 2) > 15 or abs((r[1] + b[3]) / 2 - H / 2) > 15: bad.append("not centred")
print("FAIL" if bad else "OK  ", f, *sys.argv[2:], "; ".join(bad)); sys.exit(bool(bad))
