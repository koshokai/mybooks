"""标题字体子集：从 Noto Serif SC 600（SIL OFL 1.1，fontsource 分片 woff）里抽出用到的字，合成一个 woff。
用法: python3 serif.py <fontsource 包目录> <输出.woff>   字表取自 js/ 与 index.html 里会用标题字体显示的文字"""
import re, struct, sys, zlib, glob, os
pkg, out = sys.argv[1], sys.argv[2]; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
rd = lambda p: open(os.path.join(root, p), encoding='utf8').read()
chars = set('星海0123456789./:-*·「」“”，。、！？（） ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz')
for m in re.finditer(r"^(?:e|C)\('([^']*)', '([^']*)', '([^']*)'", rd('js/data.js'), re.M): chars |= set(m[2] + m[3])
import json
for _, zh, _ in json.load(open(os.path.join(root, 'assets/constellations.json'), encoding='utf8')): chars |= set(zh)
for f in ('js/quests.js', 'js/regions.js', 'js/ui.js', 'js/main.js', 'js/runs.js', 'js/scope.js', 'index.html'):
    s = rd(f)
    for m in re.finditer(r"zh: '([^']*)'|label: '([^']*)'|<h[123][^>]*>([^<]*)<|<b>([^<]*)<|class=\"(?:big|lg)\">([^<]*)<|sec\">([^<]*)<", s): chars |= set(''.join(x or '' for x in m.groups()))
    for m in re.finditer(r"const L = \[(.*?)\]", s): chars |= set(m[1])
    if f.endswith(('main.js', 'ui.js', 'quests.js')):
        for m in re.finditer(r"\[\d+, '([^']*)'\]|'(下次一定|有收获|很不错|全部答对|跃迁门[^']*|金牌|银牌|铜牌|安全返航|附近|回家)'", s): chars |= set((m[1] or '') + (m[2] or ''))
q = rd('js/quests.js'); chars |= set(''.join(re.findall(r"\['([^']*？)'", q[q.index('QUIZ'):])))  # 问答题目
chars |= set('金牌银牌铜牌安全返航附近回家本星系群太阳今晚的星空月出发第题共下次一定有收获很不错全部答对北东南西')
need = {ord(c) for c in chars if ord(c) > 31}

def woff(path):
    d = open(path, 'rb').read(); n = struct.unpack('>H', d[12:14])[0]; T = {}
    for i in range(n):
        tag, off, cl, ol, _ = struct.unpack('>4sIIII', d[44 + i * 20:64 + i * 20]); b = d[off:off + cl]; T[tag.decode()] = zlib.decompress(b) if cl < ol else b
    return T
def cmap(b):
    r = {}; n = struct.unpack('>H', b[2:4])[0]
    for i in range(n):
        off = struct.unpack('>HHI', b[4 + i * 8:12 + i * 8])[2]; f = struct.unpack('>H', b[off:off + 2])[0]
        if f == 12:
            for k in range(struct.unpack('>I', b[off + 12:off + 16])[0]):
                a, z, g = struct.unpack('>III', b[off + 16 + k * 12:off + 28 + k * 12])
                for c in range(a, z + 1): r[c] = g + c - a
        elif f == 4:
            sc = struct.unpack('>H', b[off + 6:off + 8])[0] // 2; u = lambda o, s='H': struct.unpack('>' + s, b[o:o + 2])[0]; E = off + 14; St = E + sc * 2 + 2; Dl = St + sc * 2; Ro = Dl + sc * 2
            for k in range(sc):
                e, s, dl, ro = u(E + k * 2), u(St + k * 2), u(Dl + k * 2), u(Ro + k * 2)
                for c in range(s, e + 1):
                    if c == 0xffff: continue
                    g = (c + dl) & 0xffff if not ro else (lambda q: (q + dl) & 0xffff if q else 0)(u(Ro + k * 2 + ro + (c - s) * 2))
                    if g: r.setdefault(c, g)
    return r
glyphs, adv, cps, base = [b''], [(1000, 0)], {}, None
for p in sorted(glob.glob(pkg + '/files/noto-serif-sc-*-600-normal.woff')):
    T = woff(p)
    if 'glyf' not in T: sys.exit('not truetype')
    hit = {c: g for c, g in cmap(T['cmap']).items() if c in need and c not in cps}
    if not hit: continue
    if base is None: base = T
    lf = struct.unpack('>h', T['head'][50:52])[0]; ng = struct.unpack('>H', T['maxp'][4:6])[0]; loca = struct.unpack('>%dI' % (ng + 1), T['loca'][:4 * ng + 4]) if lf else [2 * x for x in struct.unpack('>%dH' % (ng + 1), T['loca'][:2 * ng + 2])]
    nh = struct.unpack('>H', T['hhea'][34:36])[0]; mp = {}
    def metric(g): return struct.unpack('>Hh', T['hmtx'][g * 4:g * 4 + 4]) if g < nh else (struct.unpack('>H', T['hmtx'][nh * 4 - 4:nh * 4 - 2])[0], struct.unpack('>h', T['hmtx'][nh * 4 + (g - nh) * 2:nh * 4 + (g - nh) * 2 + 2])[0])
    def take(g):
        if g in mp: return mp[g]
        b = bytearray(T['glyf'][loca[g]:loca[g + 1]]); i = len(glyphs); mp[g] = i; glyphs.append(b); adv.append(metric(g))
        if len(b) > 10 and struct.unpack('>h', b[:2])[0] < 0:
            o = 10
            while True:
                fl, gi = struct.unpack('>HH', b[o:o + 4]); struct.pack_into('>H', b, o + 2, take(gi)); o += 4 + (4 if fl & 1 else 2) + (2 if fl & 8 else 4 if fl & 0x40 else 8 if fl & 0x80 else 0)
                if not fl & 0x20: break
        glyphs[i] = b; return i
    for c, g in hit.items(): cps[c] = take(g)
miss = ''.join(chr(c) for c in sorted(need - set(cps))); n = len(glyphs)
glyf, loca = b'', [0]
for b in glyphs:
    glyf += bytes(b) + b'\0' * (-len(b) % 4); loca.append(len(glyf))
grp = []; 
for c in sorted(cps):
    if grp and grp[-1][1] == c - 1 and grp[-1][2] + c - grp[-1][0] == cps[c]: grp[-1][1] = c
    else: grp.append([c, c, cps[c]])
seg = [g for g in grp if g[1] < 0xffff] + [[0xffff, 0xffff, 0]]; sc = len(seg); import math
es = int(math.log2(sc)); f4 = struct.pack('>HHHHHHH', 4, 16 + sc * 8, 0, sc * 2, 2 ** (es + 1), es, sc * 2 - 2 ** (es + 1)) + b''.join(struct.pack('>H', g[1]) for g in seg) + b'\0\0' + b''.join(struct.pack('>H', g[0]) for g in seg) + b''.join(struct.pack('>H', (g[2] - g[0]) & 0xffff if g[0] != 0xffff else 1) for g in seg) + b'\0\0' * sc
f12 = struct.pack('>HHIII', 12, 0, 16 + 12 * len(grp), 0, len(grp)) + b''.join(struct.pack('>III', *g) for g in grp)
cm = struct.pack('>HH', 0, 2) + struct.pack('>HHI', 3, 1, 20) + struct.pack('>HHI', 3, 10, 20 + len(f4)) + f4 + f12
head = bytearray(base['head']); struct.pack_into('>h', head, 50, 1); struct.pack_into('>I', head, 8, 0); hhea = bytearray(base['hhea']); struct.pack_into('>H', hhea, 34, n); mx = bytearray(base['maxp']); struct.pack_into('>H', mx, 4, n)
for o in range(6, 32, 2): struct.pack_into('>H', mx, o, max(struct.unpack('>H', mx[o:o + 2])[0], {6: 900, 8: 60, 10: 900, 12: 60}.get(o, 0)))
def name(): 
    rec = [(1, 'XH Serif'), (2, 'Regular'), (4, 'XH Serif'), (6, 'XHSerif'), (13, 'SIL Open Font License 1.1')]; s = b''; r = b''
    for i, t in rec: e = t.encode('utf-16-be'); r += struct.pack('>HHHHHH', 3, 1, 0x409, i, len(e), len(s)); s += e
    return struct.pack('>HHH', 0, len(rec), 6 + len(r)) + r + s
T = {'OS/2': base['OS/2'], 'cmap': cm, 'glyf': glyf, 'head': bytes(head), 'hhea': bytes(hhea), 'hmtx': b''.join(struct.pack('>Hh', *a) for a in adv), 'loca': struct.pack('>%dI' % len(loca), *loca), 'maxp': bytes(mx), 'name': name(), 'post': struct.pack('>IIhhIIIII', 0x30000, 0, 0, 0, 0, 0, 0, 0, 0)}
csum = lambda b: sum(struct.unpack('>%dI' % ((len(b) + 3) // 4), b + b'\0' * (-len(b) % 4))) & 0xffffffff
k = len(T); es = int(math.log2(k)); off = 12 + 16 * k; d = b''; body = b''; offs = {}
for t in sorted(T): b = T[t]; offs[t] = off; d += struct.pack('>4sIII', t.encode(), csum(b), off, len(b)); body += b + b'\0' * (-len(b) % 4); off += len(b) + (-len(b) % 4)
sf = struct.pack('>IHHHH', 0x10000, k, 16 * 2 ** es, es, k * 16 - 16 * 2 ** es) + d + body; adj = (0xB1B0AFBA - csum(sf)) & 0xffffffff; struct.pack_into('>I', head, 8, adj)
ck = {t: csum(T[t]) for t in T}; T['head'] = bytes(head); off = 44 + 20 * k; dr = b''; body = b''
for t in sorted(T): b = T[t]; c = zlib.compress(b, 9); c = c if len(c) < len(b) else b; dr += struct.pack('>4sIIII', t.encode(), off, len(c), len(b), ck[t]); body += c + b'\0' * (-len(c) % 4); off += len(c) + (-len(c) % 4)
open(out, 'wb').write(struct.pack('>4sIIHHIHHIIIII', b'wOFF', 0x10000, off, k, 0, len(sf), 1, 0, 0, 0, 0, 0, 0) + dr + body)
print(len(cps), 'chars', off // 1024, 'KB', 'missing:', miss)
