# Вырезает ровный зелёный фон (#00FF00) у сгенерированной картинки и убирает зелёный отсвет с белых краёв.
# Запуск: python3 tools/green_cutout.py src.png dst.png
import sys
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# «зелёность»: насколько зелёный канал выше остальных (фон ~255, белый дом ~0)
spill = g - np.maximum(r, b)
# альфа: чистый фон (spill > 150) — прозрачный, белое (spill < 40) — непрозрачное, между — плавно
a = np.clip((150 - spill) / (150 - 40), 0, 1)
# снять отсвет: зелёный не выше остальных каналов
g2 = np.minimum(g, np.maximum(r, b) + 4)
out = np.dstack([r, g2, b, a * 255]).clip(0, 255).astype(np.uint8)
img = Image.fromarray(out)
# край на полпикселя мягче, чтобы не было «лесенки»
al = img.getchannel('A').filter(ImageFilter.GaussianBlur(0.6))
img.putalpha(al)
img = img.crop(img.getbbox())
img.save(dst, optimize=True)
print(dst, img.size)
