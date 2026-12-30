#!/usr/bin/env python3
"""Erzeugt die nachgestellten Beispielbilder für die Erklärungen unter „Bild verbessern“ (web/img/ex-*.jpg).

Alles wird aus einem selbst gemalten Motiv (Abendhimmel, Sonne, Berge) mit denselben ffmpeg-Filtern gerechnet, die das Programm später
benutzt. Es sind also keine Fotos und keine Messungen an echtem Material, sondern Anschauungsbilder. Nur für die Entwicklung nötig
(Python mit numpy und Pillow, ffmpeg); die fertigen Bilder liegen im Repository. Aufruf: python3 tools/make-examples.py
"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image

W, H = 640, 360
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'img')
os.makedirs(OUT, exist_ok=True)
TMP = tempfile.mkdtemp()


def ff(*args):
    cmd = ['ffmpeg', '-v', 'error', '-y'] + list(args)
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit('ffmpeg: ' + ' '.join(cmd) + '\n' + r.stderr)


def scene():
    """Abendhimmel mit Sonne und zwei Bergketten, als float RGB (0..255)."""
    y, x = np.mgrid[0:H, 0:W].astype(np.float64)
    s = np.clip(y / 235.0, 0, 1)
    d = np.hypot(x - 430, y - 160)
    glow = np.exp(-d / 75.0)
    r = 38 + 175 * s ** 2.2 + 150 * glow
    g = 62 + 95 * s ** 1.8 + 105 * glow
    b = 128 + 22 * s + 55 * glow
    sun = d < 20
    r, g, b = np.where(sun, 255, r), np.where(sun, 244, g), np.where(sun, 214, b)
    far = y > 218 + 20 * np.sin(x / 61) + 8 * np.sin(x / 17 + 2)
    r, g, b = np.where(far, 58 + 40 * (1 - s), r), np.where(far, 56 + 22 * (1 - s), g), np.where(far, 92, b)
    near = y > 262 + 16 * np.sin(x / 43 + 1) + 6 * np.sin(x / 11)
    r, g, b = np.where(near, 18, r), np.where(near, 24, g), np.where(near, 34, b)
    return np.clip(np.dstack([r, g, b]), 0, 255)


def save(arr, name):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(os.path.join(TMP, name))


def jpg(src, name, vf=None):
    args = ['-i', os.path.join(TMP, src)]
    if vf:
        args += ['-vf', vf]
    ff(*args, '-q:v', '5', '-frames:v', '1', '-update', '1', os.path.join(OUT, name))


base = scene()
save(base, 'scene.png')
rng = np.random.default_rng(7)
ZOOM = 'crop=240:135:{x}:{y},scale=480:270:flags=neighbor'  # Ausschnitt, 2× vergrößert

# 1) Verläufe: harte Stufen (wenige Farbwerte, wie eine stark komprimierte Quelle) und danach geglättet
q = np.floor(base / 12) * 12
save(q, 'band.png')
jpg('band.png', 'ex-band-vorher.jpg', ZOOM.format(x=60, y=20))
ff('-i', os.path.join(TMP, 'band.png'), '-vf', 'format=gbrp10le,deband=1thr=0.06:2thr=0.06:3thr=0.06:range=24:blur=1,format=rgb24', os.path.join(TMP, 'band2.png'))
jpg('band2.png', 'ex-band-nachher.jpg', ZOOM.format(x=60, y=20))

# 2) Rauschen: 30 Bilder mit Filmkorn (zeitlich wechselnd), danach entrauscht
for i in range(30):
    save(base + rng.normal(0, 7, base.shape), 'n%02d.png' % i)
ff('-framerate', '25', '-i', os.path.join(TMP, 'n%02d.png'), '-vf', 'hqdn3d=3:2.5:6:4.5', '-start_number', '0', os.path.join(TMP, 'dn%02d.png'))
os.replace(os.path.join(TMP, 'n25.png'), os.path.join(TMP, 'noise.png'))
jpg('noise.png', 'ex-noise-vorher.jpg', ZOOM.format(x=330, y=60))
jpg('dn25.png', 'ex-noise-nachher.jpg', ZOOM.format(x=330, y=60))

# 3) Schwarze Ränder: Kinoformat 2,39:1 in einem 16:9-Bild, danach zugeschnitten und auf die Bildhöhe gezogen
bars = np.zeros_like(base)
bh = 46
# das Motiv wird nicht verzerrt: der mittlere Teil der Szene (Höhe 268) steht zwischen den schwarzen Rändern
bars[bh:H - bh] = base[(H - (H - 2 * bh)) // 2:(H - (H - 2 * bh)) // 2 + (H - 2 * bh)]
save(bars, 'bars.png')
jpg('bars.png', 'ex-crop-vorher.jpg', 'scale=480:270')
ff('-i', os.path.join(TMP, 'bars.png'), '-vf', 'crop=%d:%d:0:%d,scale=480:-2' % (W, H - 2 * bh, bh), os.path.join(TMP, 'crop.png'))
jpg('crop.png', 'ex-crop-nachher.jpg', 'scale=480:-2')

# 4) Zeilensprung: ein schnell bewegter Balken, zwei Halbbilder zu verschiedenen Zeitpunkten (Kämme an den Kanten), danach bwdif
def frame_with_box(x0):
    a = base.copy()
    a[150:230, int(x0):int(x0) + 90] = (230, 60, 50)
    a[150:156, int(x0):int(x0) + 90] = (255, 200, 90)
    return a
for i in range(6):
    save(frame_with_box(60 + i * 26), 'm%d.png' % i)
ff('-framerate', '50', '-i', os.path.join(TMP, 'm%d.png'), '-vf', 'tinterlace=mode=interleave_top,fieldorder=tff,format=yuv420p', '-frames:v', '2', '-start_number', '0', '-c:v', 'libx264', '-flags', '+ildct+ilme', '-crf', '8', os.path.join(TMP, 'i.mp4'))
ff('-i', os.path.join(TMP, 'i.mp4'), '-vf', 'select=eq(n\\,0)', '-frames:v', '1', os.path.join(TMP, 'comb.png'))
ff('-i', os.path.join(TMP, 'i.mp4'), '-vf', 'bwdif=mode=send_frame:parity=auto:deint=all,select=eq(n\\,0)', '-frames:v', '1', os.path.join(TMP, 'deint.png'))
jpg('comb.png', 'ex-deint-vorher.jpg', ZOOM.format(x=110, y=100))
jpg('deint.png', 'ex-deint-nachher.jpg', ZOOM.format(x=110, y=100))

# 5) HDR: ein PQ-Signal (BT.2020) wird selbst gerechnet, auf einem normalen Bildschirm sieht es blass und grau aus; danach der echte tonemap-Pfad des Programms
def pq(nits):
    m1, m2, c1, c2, c3 = 0.1593017578125, 78.84375, 0.8359375, 18.8515625, 18.6875
    y = np.power(np.clip(nits / 10000.0, 0, 1), m1)
    return np.power((c1 + c2 * y) / (1 + c3 * y), m2)
lin = np.power(base / 255.0, 2.4)  # Bildschirmlicht, 1.0 = Papierweiß (100 Nits); die Sonne wird heller
lin = lin * (1 + 6 * np.clip((base[..., 0] - 235) / 20.0, 0, 1))[..., None]
M = np.array([[0.6274, 0.3293, 0.0433], [0.0691, 0.9195, 0.0114], [0.0164, 0.0880, 0.8956]])  # BT.709 -> BT.2020
rgb2020 = np.einsum('ij,hwj->hwi', M, lin)
e = pq(rgb2020 * 100)
kr, kb = 0.2627, 0.0593
yy = kr * e[..., 0] + (1 - kr - kb) * e[..., 1] + kb * e[..., 2]
cb, cr = (e[..., 2] - yy) / (2 * (1 - kb)), (e[..., 0] - yy) / (2 * (1 - kr))
yuv = np.dstack([16 + 219 * yy, 128 + 224 * cb, 128 + 224 * cr]) * 4  # 10 Bit
raw = os.path.join(TMP, 'hdr.yuv')
np.clip(np.rint(yuv), 0, 1023).astype('<u2').transpose(2, 0, 1).tofile(raw)
ff('-f', 'rawvideo', '-pix_fmt', 'yuv444p10le', '-s', '%dx%d' % (W, H), '-i', raw, '-vf', 'format=yuv420p10le', '-c:v', 'libx265', '-x265-params',
   'log-level=error:crf=4:colorprim=bt2020:transfer=smpte2084:colormatrix=bt2020nc', '-frames:v', '1', os.path.join(TMP, 'hdr.mkv'))
ff('-i', os.path.join(TMP, 'hdr.mkv'), '-vf', 'scale=in_color_matrix=bt709:in_range=tv,format=rgb24', '-frames:v', '1', os.path.join(TMP, 'hdr-flat.png'))
ff('-i', os.path.join(TMP, 'hdr.mkv'), '-vf', 'zscale=tin=smpte2084:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,scale=in_color_matrix=bt709,format=rgb24', '-frames:v', '1', os.path.join(TMP, 'hdr-ok.png'))
jpg('hdr-flat.png', 'ex-hdr-vorher.jpg', 'scale=480:270')
jpg('hdr-ok.png', 'ex-hdr-nachher.jpg', 'scale=480:270')

for f in sorted(os.listdir(OUT)):
    if f.startswith('ex-'):
        print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
