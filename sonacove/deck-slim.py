"""Downscale every raster image in a PPTX to the largest size it is ever shown at, times SCALE (slide width 1280 px at SCALE 1).
Crops (srcRect) and stretch fills are relative, so uniform resizing keeps them valid; tiled fills are left alone.
usage: python3 -I slim.py <in.pptx> <out.pptx> <scale>"""
import zipfile, io, re, sys, collections
from PIL import Image
src, dst, SCALE = sys.argv[1], sys.argv[2], float(sys.argv[3])
z = zipfile.ZipFile(src); EMU = 9525
need = collections.defaultdict(lambda: (0, 0)); keep = set()
for n in z.namelist():
    m = re.match(r'ppt/(slides|slideLayouts|slideMasters|notesSlides|notesMasters)/(\w+\.xml)$', n)
    if not m: continue
    try: rels = z.read(f'ppt/{m.group(1)}/_rels/{m.group(2)}.rels').decode()
    except KeyError: continue
    rmap = {}
    for rel in re.findall(r'<Relationship [^>]*/>', rels):
        i = re.search(r'Id="([^"]+)"', rel); t = re.search(r'Target="\.\./media/([^"]+)"', rel)
        if i and t: rmap[i.group(1)] = t.group(1)
    x = z.read(n).decode()
    # innermost elements carrying a picture fill: pictures, shapes, and the slide background
    for el in re.findall(r'<p:pic>.*?</p:pic>|<p:sp>.*?</p:sp>|<p:bg>.*?</p:bg>', x, re.S):
        for e in re.findall(r'r:embed="([^"]+)"', el):
            if e not in rmap: continue
            k = rmap[e]
            if '<a:tile' in el: keep.add(k); continue
            if el.startswith('<p:bg>'): w, h = 1280, 720
            else:
                ext = re.search(r'<a:ext cx="(\d+)" cy="(\d+)"', el)
                if not ext: keep.add(k); continue
                w, h = int(ext.group(1)) / EMU, int(ext.group(2)) / EMU
            sr = re.search(r'<a:srcRect([^/>]*)/?>', el); fl = fr = ft = fb = 0
            if sr:
                g = lambda a: int((re.search(a + r'="(-?\d+)"', sr.group(1)) or [0, 0])[1]) / 100000
                fl, fr, ft, fb = g('l'), g('r'), g('t'), g('b')
            w /= max(0.05, 1 - fl - fr); h /= max(0.05, 1 - ft - fb)
            ow, oh = need[k]; need[k] = (max(ow, w), max(oh, h))
zo = zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED); px0 = px1 = 0
for it in z.infolist():
    d = z.read(it.filename); k = it.filename.split('/')[-1]
    if it.filename.startswith('ppt/media/') and k.lower().endswith(('.png', '.jpg', '.jpeg')) and k in need and k not in keep:
        im = Image.open(io.BytesIO(d)); px0 += im.width * im.height
        f = min(1, max(need[k][0] * SCALE / im.width, need[k][1] * SCALE / im.height))
        if f < 0.9:
            im = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS); b = io.BytesIO()
            if k.lower().endswith('.png'): im.save(b, 'PNG', optimize=True)
            else: im.convert('RGB').save(b, 'JPEG', quality=88, optimize=True)
            d = b.getvalue()
        px1 += im.width * im.height
    zo.writestr(it, d)
zo.close()
import os
print(f'scale {SCALE}: decoded raster {px0*4/1048576:.0f} -> {px1*4/1048576:.0f} MB; kept {sorted(keep)}; file {os.path.getsize(src)/1048576:.1f} -> {os.path.getsize(dst)/1048576:.1f} MB')
