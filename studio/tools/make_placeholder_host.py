"""Draw a simple placeholder host (a flat robot with a blank dark-teal screen) in 10 poses, so the engine and the
example episode work before you've made your own character. Run from the project root:
  .venv/bin/python studio/tools/make_placeholder_host.py /tmp/placeholder      # -> /tmp/placeholder/<pose>.png
  .venv/bin/python studio/tools/prep_host.py /tmp/placeholder studio/host
Replace it with your own character (docs/2-CHARACTER.md) before you post anything.
"""
import pathlib, sys
from PIL import Image, ImageDraw

OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'placeholder_host'); OUT.mkdir(parents=True, exist_ok=True)
W, H = 1000, 1500
INK, HEAD, SCREEN, BODY, LIMB, HAND, LIME = '#232A33', '#8FB0CF', '#0F3B3A', '#E8A33D', '#E8A33D', '#3A4656', '#C9F04E'
SL, SR = (385, 880), (615, 880)   # shoulders

# pose: arms (shoulder -> elbow -> hand) for left/right, body shift dy, right-foot lift, leg spread
POSES = {
    'idle':      dict(l=[(330, 1000), (320, 1110)], r=[(670, 1000), (690, 1100)]),
    'point':     dict(l=[(335, 1000), (345, 1100)], r=[(760, 790), (880, 670)]),
    'present':   dict(l=[(290, 950), (210, 880)], r=[(740, 950), (860, 880)]),
    'explain':   dict(l=[(330, 990), (390, 1060)], r=[(730, 990), (790, 860)]),
    'think':     dict(l=[(420, 1010), (560, 1010)], r=[(720, 960), (610, 835)]),
    'shrug':     dict(l=[(260, 940), (215, 830)], r=[(740, 940), (785, 830)]),
    'oops':      dict(l=[(240, 820), (205, 660)], r=[(760, 820), (795, 660)], lift=45),
    'celebrate': dict(l=[(290, 720), (230, 540)], r=[(710, 720), (770, 540)]),
    'guide':     dict(l=[(320, 990), (265, 1070)], r=[(760, 860), (895, 835)], spread=60),
    'peek':      dict(l=[(360, 1030), (430, 1140)], r=[(740, 800), (805, 640)], dy=70),
}


def limb(d, pts, w):
    d.line(pts, fill=INK, width=w + 20, joint='curve')
    for x, y in pts: d.ellipse([x - (w + 20)/2, y - (w + 20)/2, x + (w + 20)/2, y + (w + 20)/2], fill=INK)
    d.line(pts, fill=LIMB, width=w, joint='curve')
    for x, y in pts: d.ellipse([x - w/2, y - w/2, x + w/2, y + w/2], fill=LIMB)


def blob(d, box, fill, r=40):
    x0, y0, x1, y1 = box
    d.rounded_rectangle([x0 - 10, y0 - 10, x1 + 10, y1 + 10], r + 10, fill=INK)
    d.rounded_rectangle(box, r, fill=fill)


for name, p in POSES.items():
    im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
    dy, lift, sp = p.get('dy', 0), p.get('lift', 0), p.get('spread', 0)
    sh = lambda pt: (pt[0], pt[1] + dy)
    # legs + feet (stay on the floor; a crouch shortens them)
    for i, (x, fl) in enumerate([(440 - sp, 0), (560 + sp, lift)]):
        top = 1140 + dy; bot = 1330 - fl
        blob(d, [x - 38, top, x + 38, bot], LIMB, 34)
        blob(d, [x - 70 + (i*2 - 1)*14, bot - 20, x + 70 + (i*2 - 1)*14, bot + 50 - fl*0], HAND, 34)
    blob(d, [355, 820 + dy, 645, 1170 + dy], BODY, 90)                         # body
    d.ellipse([465, 930 + dy, 535, 1000 + dy], fill='#F6C46E')                 # belly light
    blob(d, [255, 400 + dy, 745, 800 + dy], HEAD, 70)                           # head (TV)
    d.rounded_rectangle([305, 450 + dy, 695, 740 + dy], 46, fill=SCREEN)      # blank screen: the face goes here
    d.ellipse([700, 752 + dy, 722, 774 + dy], fill='#4ADE80')                  # power LED
    d.line([(500, 400 + dy), (500, 300 + dy)], fill=INK, width=14)            # antenna
    d.ellipse([468, 258 + dy, 532, 322 + dy], fill=INK); d.ellipse([474, 264 + dy, 526, 316 + dy], fill=LIME)
    for s, arm in ((SL, p['l']), (SR, p['r'])):                                 # arms + hands in front
        pts = [sh(s)] + [sh(a) for a in arm]; limb(d, pts, 40)
        hx, hy = pts[-1]; d.ellipse([hx - 42, hy - 42, hx + 42, hy + 42], fill=INK); d.ellipse([hx - 33, hy - 33, hx + 33, hy + 33], fill=HAND)
    im.save(OUT/f'{name}.png'); print(OUT/f'{name}.png')
