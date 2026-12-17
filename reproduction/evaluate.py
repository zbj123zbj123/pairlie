"""Evaluate two baselines and ten PairLIE exponents on LOL-v1 eval15."""
import argparse
import csv
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile

import cv2
import numpy as np
from PIL import Image
import torch

from pairlie import CACHE, ROOT, PairLIE, combine, uint8, verified_file

TEST_URL = 'https://huggingface.co/datasets/okita-souji/LOLv1/resolve/443818c380a4159db7f344cd9319b75e85ee5cbf/test.zip'
TEST_HASH = 'd425ccb38436d2fd4b26783b0ff97b6fc14a34524c1924a7dc62e9c0d9c9f080'
IDS = [1, 22, 23, 55, 79, 111, 146, 179, 493, 547, 665, 669, 748, 778, 780]
GAMMAS = [0, 0.05, 0.10, 0.14, 0.20, 0.30, 0.40, 0.50, 0.70, 1]
METRICS = ('psnr_db', 'ssim')


def read_rgb(source):
    with Image.open(source) as im:
        if im.size != (600, 400):
            raise ValueError(f'Expected original 600 x 400 files, got {im.size}')
        return im.convert('RGB')


def pairs(args):
    if args.data is not None:
        for i in IDS:
            yield i, read_rgb(args.data / 'low' / f'{i}.png'), read_rgb(args.data / 'high' / f'{i}.png')
        return
    path = verified_file(args.archive or args.cache / 'test.zip', TEST_URL, TEST_HASH)
    with ZipFile(path) as archive:
        for i in IDS:
            low = read_rgb(BytesIO(archive.read(f'test/low/{i}.png')))
            high = read_rgb(BytesIO(archive.read(f'test/high/{i}.png')))
            yield i, low, high


def smooth(data):
    # Separable implementation of the normalized 11x11 Gaussian in measure.py.
    return cv2.GaussianBlur(data, (11, 11), 1.5)[5:-5, 5:-5]


class Quality:
    """Reuse reference statistics across the 12 variants of the same image."""

    def __init__(self, reference):
        self.ref = np.asarray(reference, dtype=np.float64)
        self.mean = smooth(self.ref)
        self.var = smooth(self.ref ** 2) - self.mean ** 2

    def __call__(self, output):
        diff = np.asarray(output, dtype=np.float32) - self.ref.astype(np.float32)
        psnr = 10.0 * np.log10(255.0 ** 2 / np.mean(diff ** 2))
        image = np.asarray(output, dtype=np.float64)
        mu = smooth(image)
        var = smooth(image ** 2) - mu ** 2
        cov = smooth(image * self.ref) - mu * self.mean
        c1, c2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
        lum = (2 * mu * self.mean + c1) / (mu ** 2 + self.mean ** 2 + c1)
        structure = (2 * cov + c2) / (var + self.var + c2)
        return {'psnr_db': float(psnr), 'ssim': float((lum * structure).mean())}


def summarize(samples):
    result = {'count': len(samples), 'gammas': GAMMAS}
    for metric in METRICS:
        scores = np.array([s[metric] for s in samples])
        result[metric] = scores.mean(axis=0).round(8).tolist()
    for baseline in ('input', 'sqrt'):
        result[baseline] = {metric: round(float(np.mean([s[baseline][metric] for s in samples])), 8)
                            for metric in METRICS}
    result['samples'] = samples
    return result


def run(args):
    torch.set_num_threads(2)
    cv2.setNumThreads(1)
    net = PairLIE(args.cache, args.device)
    rows, samples = [], []
    sqrt_lut = np.floor(255 * np.sqrt(np.arange(256) / 255.0) + 0.5).astype(np.uint8)
    for i, low, high in pairs(args):
        score = Quality(high)
        original = np.asarray(low)
        sample = {'id': i, 'input': score(original), 'sqrt': score(sqrt_lut[original])}
        for key in ('input', 'sqrt'):
            rows.append({'image_id': i, 'method': key, 'gamma': '', **sample[key]})
        _, light, reflectance = net.decompose(low)
        tested = []
        for gamma in GAMMAS:
            pair = score(uint8(combine(light, reflectance, gamma)))
            tested.append(pair)
            rows.append({'image_id': i, 'method': 'PairLIE', 'gamma': gamma, **pair})
        for metric in METRICS:
            sample[metric] = [item[metric] for item in tested]
        samples.append(sample)
        print(f'Scored {i}.png', flush=True)

    summary = summarize(samples)
    assets = args.out / 'assets'
    assets.mkdir(parents=True, exist_ok=True)
    with (assets / 'pairlie-eval15.csv').open('w', encoding='utf-8', newline='') as out:
        writer = csv.DictWriter(out, fieldnames=['image_id', 'method', 'gamma', *METRICS], lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    data = json.dumps(summary, separators=(',', ':'), allow_nan=False)
    (args.out / 'results.js').write_text('window.PAIR_RESULTS = ' + data + ';\n', encoding='utf-8', newline='\n')
    print(json.dumps({k: v for k, v in summary.items() if k != 'samples'}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument('--data', type=Path, help='Local eval15 directory with low/ and high/ folders')
    source.add_argument('--archive', type=Path, help='Pinned test.zip from the LOL-v1 mirror')
    parser.add_argument('--cache', type=Path, default=CACHE)
    parser.add_argument('--device', choices=['cpu', 'cuda'], default='cpu')
    parser.add_argument('--out', type=Path, default=ROOT.parent / 'dist')
    run(parser.parse_args())
