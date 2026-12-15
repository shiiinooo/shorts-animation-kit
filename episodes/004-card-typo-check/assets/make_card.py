"""Build the episode card (look of the reference reel's card, our own drawing).
Writes card_blank.svg (no number / date / name: the engine overlays live text so digits can roll),
card.svg (complete, font embedded) and card.png (2400 px wide preview with soft shadow).
Visa wordmark: visa_white.svg (Visa's official white colourway of the Commons PD file), placed unaltered.
Usage: .venv/bin/python -I episodes/004-card-typo-check/assets/make_card.py episodes/004-card-typo-check/assets"""
import base64, re, sys, pathlib

out = pathlib.Path(sys.argv[1])
W, H, R = 1200, 757, 52
NUMBER, DATE, NAME = '4539 1488 0343 6467', '11/27', 'MY CHANNEL'

visa_path = re.search(r'd="([^"]+)"', (out / 'visa_white.svg').read_text()).group(1)
font64 = base64.b64encode((out / 'fonts/ShareTechMono-Regular.ttf').read_bytes()).decode()

DEFS = f'''<defs>
  <clipPath id="cc"><rect width="{W}" height="{H}" rx="{R}"/></clipPath>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#1c2a44"/><stop offset=".33" stop-color="#0c1628"/>
    <stop offset=".7" stop-color="#040b17"/><stop offset="1" stop-color="#01050c"/></linearGradient>
  <radialGradient id="glowTL" cx=".08" cy=".02" r=".75"><stop offset="0" stop-color="#4a5a80" stop-opacity=".42"/>
    <stop offset="1" stop-color="#4a5a80" stop-opacity="0"/></radialGradient>
  <linearGradient id="waveA" x1=".2" y1="1" x2="1" y2=".2">
    <stop offset="0" stop-color="#0a1f6e"/><stop offset=".55" stop-color="#1640c8"/><stop offset="1" stop-color="#2b63ff"/></linearGradient>
  <linearGradient id="waveC" x1=".3" y1="1" x2="1" y2=".4">
    <stop offset="0" stop-color="#0b2a9e"/><stop offset=".6" stop-color="#1f55f0"/><stop offset="1" stop-color="#3a74ff"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f7dc8f"/><stop offset=".35" stop-color="#d7a94f"/>
    <stop offset=".6" stop-color="#f0cb76"/><stop offset="1" stop-color="#a87a30"/></linearGradient>
  <linearGradient id="sheen" x1="0" y1="0" x2="1" y2=".62">
    <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".47" stop-color="#fff" stop-opacity=".07"/><stop offset=".56" stop-color="#fff" stop-opacity="0"/>
    <stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="silver" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f4f6fa"/><stop offset=".55" stop-color="#c3cad6"/><stop offset="1" stop-color="#8d96a6"/></linearGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/>
    <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .05 0"/></filter>
</defs>'''

def chip(x, y, w=168, h=130):
    s = f'<g transform="translate({x} {y})">'
    s += f'<rect width="{w}" height="{h}" rx="22" fill="url(#gold)"/>'
    s += f'<rect x="1.5" y="1.5" width="{w-3}" height="{h-3}" rx="21" fill="none" stroke="#fff3c8" stroke-opacity=".55" stroke-width="2"/>'
    c = 'fill="none" stroke="#7a5420" stroke-opacity=".55" stroke-width="3.2" stroke-linecap="round"'
    cx0, cx1 = w * .36, w * .64
    s += f'<rect x="{cx0}" y="{h*.27}" width="{cx1-cx0}" height="{h*.46}" rx="14" {c}/>'
    for f in (.27, .5, .73):
        s += f'<path d="M0 {h*f} H{cx0}" {c}/><path d="M{cx1} {h*f} H{w}" {c}/>'
    s += f'<path d="M{w/2} 0 V{h*.27}" {c}/><path d="M{w/2} {h*.73} V{h}" {c}/>'
    return s + '</g>'

def base(blank_labels=True):
    s = f'<g clip-path="url(#cc)">'
    s += f'<rect width="{W}" height="{H}" fill="url(#bg)"/><rect width="{W}" height="{H}" fill="url(#glowTL)"/>'
    # blue curved waves, bottom right (outer sweep, dark band, bright inner wave, crest highlights)
    s += f'<path d="M520 {H} C720 650 960 470 {W} 255 V{H} Z" fill="url(#waveA)" opacity=".92"/>'
    s += f'<path d="M700 {H} C860 655 1040 560 {W} 505 V{H} Z" fill="#061340" opacity=".9"/>'
    s += f'<path d="M860 {H} C980 690 1090 640 {W} 625 V{H} Z" fill="url(#waveC)"/>'
    s += f'<path d="M520 {H} C720 650 960 470 {W} 255" fill="none" stroke="#5b92ff" stroke-width="10" opacity=".55" filter="url(#soft)"/>'
    s += f'<path d="M560 {H} C750 652 970 482 {W} 272" fill="none" stroke="#7aa8ff" stroke-width="2.5" opacity=".45"/>'
    s += f'<path d="M860 {H} C980 690 1090 640 {W} 625" fill="none" stroke="#8ab4ff" stroke-width="6" opacity=".5" filter="url(#soft)"/>'
    s += f'<rect width="{W}" height="{H}" fill="url(#sheen)"/>'
    s += f'<rect width="{W}" height="{H}" filter="url(#grain)"/>'
    s += '</g>'
    s += chip(122, 238)
    # VISA wordmark, white, unaltered proportions (viewBox 1000 x 324.68)
    vw = 300; sc = vw / 1000
    s += f'<g transform="translate({W - 64 - vw} 70) scale({sc})"><path fill="#FFFFFF" d="{visa_path}"/></g>'
    # VALID THRU label (printed, flat)
    s += ('<g font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="21" fill="#dfe4ee" letter-spacing="1">'
          '<text x="116" y="578">VALID</text><text x="116" y="602">THRU</text></g>')
    # card edge: thin light rim on top-left, darker bottom-right
    s += f'<rect x="1.5" y="1.5" width="{W-3}" height="{H-3}" rx="{R-1}" fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-width="3"/>'
    return s

def emboss(x, y, text, size, ls):
    t = lambda dx, dy, fill, op: (f'<text x="{x+dx}" y="{y+dy}" font-family="CardMono" font-size="{size}" '
                                   f'letter-spacing="{ls}" fill="{fill}" fill-opacity="{op}" xml:space="preserve">{text}</text>')
    return t(3, 3.5, '#000814', .85) + t(-1.6, -1.6, '#ffffff', .55) + t(0, 0, 'url(#silver)', 1)

def svg(body, font=False):
    style = (f'<style>@font-face{{font-family:CardMono;src:url(data:font/ttf;base64,{font64}) format("truetype")}}</style>'
             if font else '')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
            f'{style}{DEFS}{body}</svg>')

blank = svg(base())
full = svg(base() + emboss(112, 476, NUMBER, 92, 3) + emboss(222, 604, DATE, 58, 3) + emboss(116, 690, NAME, 52, 7), font=True)
(out / 'card_blank.svg').write_text(blank)
(out / 'card.svg').write_text(full)

# PNG preview: render the complete SVG in Chromium with a soft drop shadow, 2x
from playwright.sync_api import sync_playwright
html = (f'<html><body style="margin:0;background:transparent"><div style="padding:60px 80px 110px">'
        f'<div style="width:{W}px;height:{H}px;border-radius:{R}px;box-shadow:0 40px 60px -20px rgba(10,20,50,.45),0 12px 24px rgba(10,20,50,.18)">'
        f'{full}</div></div></body></html>')
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': W + 160, 'height': H + 170}, device_scale_factor=2)
    pg.set_content(html); pg.wait_for_timeout(300)
    pg.screenshot(path=str(out / 'card.png'), omit_background=True)
    b.close()
print('ok')
