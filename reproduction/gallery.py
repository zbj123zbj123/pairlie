"""Generate aligned demonstration images from the six local originals."""
import argparse
from PIL import Image, ImageOps
import torch
from pairlie import CACHE, ROOT, Path, PairLIE, combine, uint8

SCENES = ['fuji', 'aurora', 'boat', 'canals', 'dusk', 'shinjuku']


def render(scene, model, out):
    path = ROOT / 'originals' / (scene + ('.png' if scene == 'fuji' else '.jpg'))
    with Image.open(path) as original:
        image = ImageOps.exif_transpose(original).convert('RGB')
    if image.width > 1280:
        image = image.resize((1280, round(1280 * image.height / image.width)), Image.Resampling.LANCZOS)
    clean, light, reflectance = model.decompose(image)
    enhanced = Image.fromarray(uint8(combine(light, reflectance, 0.2)))
    small = enhanced.resize((384, round(384 * image.height / image.width)), Image.Resampling.LANCZOS)
    for name, img, quality in [
        ('low', image, 94), ('pair', enhanced, 94), ('x', Image.fromarray(uint8(clean)), 90),
        ('L', Image.fromarray(uint8(light)), 100), ('R', Image.fromarray(uint8(reflectance)), 96),
        ('sm', small, 84)
    ]:
        img.save(out / f'{scene}-{name}.webp', quality=quality, method=5, lossless=name == 'L')
    print(scene, image.size, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=CACHE)
    parser.add_argument('--device', choices=['cpu', 'cuda'], default='cpu')
    parser.add_argument('--out', type=Path, default=ROOT.parent / 'dist' / 'assets')
    parser.add_argument('--scenes', nargs='+', choices=SCENES, default=SCENES)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    torch.set_num_threads(2)
    net = PairLIE(args.cache, args.device)
    for name in args.scenes:
        render(name, net, args.out)
