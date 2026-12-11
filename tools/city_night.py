# Вечерний кадр города для наведения: дома темнеют, часть окон загорается тёплым светом.
# Окна — тёмные пятнышки на светлом фасаде, стоящие ровными столбиками (на земле пятна разбросаны — их не берём).
# Запуск: python3 tools/city_night.py day.png night.png
import sys
import numpy as np
from PIL import Image, ImageFilter

day = Image.open(sys.argv[1]).convert('RGBA')
A = day.getchannel('A')
rgb = np.asarray(day.convert('RGB')).astype(np.float32)
a = np.asarray(A).astype(np.float32) / 255
L8 = day.convert('L')
L = np.asarray(L8).astype(np.float32)
Lc = np.asarray(L8.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))).astype(np.float32)
win = ((Lc - L) > 30) & (Lc > 165) & (a > .95)

def box(m, w, h):   # доля пятен в прямоугольнике w×h вокруг точки
    im = Image.fromarray((m * 255).astype(np.uint8)).resize((m.shape[1], m.shape[0]))
    return np.asarray(im.filter(ImageFilter.BoxBlur(0)).resize((m.shape[1] // 1, m.shape[0]))).astype(np.float32) / 255

def density(m, w, h):
    # сумма по прямоугольнику через накопленные суммы
    c = np.pad(m.astype(np.float32), ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    H, W = m.shape
    y0 = np.clip(np.arange(H) - h // 2, 0, H); y1 = np.clip(np.arange(H) + h // 2 + 1, 0, H)
    x0 = np.clip(np.arange(W) - w // 2, 0, W); x1 = np.clip(np.arange(W) + w // 2 + 1, 0, W)
    s = c[y1][:, x1] - c[y0][:, x1] - c[y1][:, x0] + c[y0][:, x0]
    return s / ((y1 - y0)[:, None] * (x1 - x0)[None, :])

vert = density(win, 3, 45)     # столбик окон по вертикали
facade = vert > float(sys.argv[3]) if len(sys.argv) > 3 else vert > .30
cand = win & facade
rng = np.random.default_rng(7)
cells = rng.random((L.shape[0] // 7 + 1, L.shape[1] // 7 + 1)) < .5   # горит примерно половина окон
yy, xx = np.indices(L.shape)
lit = cand & cells[yy // 7, xx // 7]

dusk = rgb * np.array([.48, .53, .68])
glow = np.asarray(Image.fromarray((lit * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255
glow = np.clip(glow * 1.7, 0, 1)[..., None]
night = dusk * (1 - glow) + np.array([255, 190, 105]) * glow
night[lit] = [255, 216, 150]
out = Image.fromarray(night.clip(0, 255).astype(np.uint8))
out.putalpha(A)
out.save(sys.argv[2], optimize=True)
print(sys.argv[2], 'окон-пятен', int(win.sum()), 'на фасадах', int(cand.sum()), 'горит', int(lit.sum()))
