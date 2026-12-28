# Recorta y guarda las fotos en dos tamaños. Uso: python3 herramientas/fotos.py carpeta-con-originales
import sys, pathlib
from PIL import Image, ImageOps
salida = pathlib.Path(__file__).parent.parent / 'img/platos'
salida.mkdir(parents=True, exist_ok=True)
for f in sorted(pathlib.Path(sys.argv[1]).glob('*.jpg')):
    foto = ImageOps.exif_transpose(Image.open(f)).convert('RGB')
    for sufijo, medida, calidad in (('', (900, 600), 74), ('-m', (420, 315), 70)):
        ImageOps.fit(foto, medida, Image.LANCZOS, centering=(.5, .5)).save(salida / f'{f.stem}{sufijo}.webp', quality=calidad, method=6)
