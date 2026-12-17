"""Independent PyTorch implementation of the published PairLIE inference path."""
import argparse
import hashlib
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from PIL import Image
import torch
from torch.nn import functional as F

ROOT = Path(__file__).resolve().parent
CACHE = ROOT.parent / '.cache'
COMMIT = '3fd5c1586aa5f8f0736382de36d5bf46a4e208c2'
WEIGHT_URL = f'https://raw.githubusercontent.com/zhenqifu/PairLIE/{COMMIT}/weights/PairLIE.pth'
WEIGHT_SHA256 = 'e223ec9e66504550e69f65b631ce520be9b5c4e8e0aba882768d06af355b0631'


def verified_file(path, url, digest):
    """Download only missing files. Verify the content before saving or loading."""
    path = Path(path)
    if path.is_file():
        actual = hashlib.sha256(path.read_bytes()).hexdigest()
    else:
        with urlopen(url, timeout=90) as stream:
            data = stream.read()
        actual = hashlib.sha256(data).hexdigest()
        if actual == digest:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    if actual != digest:
        raise ValueError(f'SHA-256 mismatch for {path.name}. Expected {digest}, got {actual}.')
    return path


class PairLIE:
    """The three branches use separate parameters and identical padding conventions."""

    def __init__(self, cache=CACHE, device='cpu'):
        self.device = device
        path = verified_file(cache / 'PairLIE.pth', WEIGHT_URL, WEIGHT_SHA256)
        weights = torch.load(path, map_location=device, weights_only=True)
        self.branches = {}
        for branch in ('N', 'L', 'R'):
            layers = []
            channels = [3, 64, 64, 64, 64, 1 if branch == 'L' else 3]
            for k, (src, dst) in enumerate(zip(channels, channels[1:])):
                prefix = f'{branch}_net.{branch}_net.{3*k+1}.'
                w = weights.pop(prefix + 'weight')
                b = weights.pop(prefix + 'bias')
                if w.shape != (dst, src, 3, 3) or b.shape != (dst,):
                    raise ValueError(f'Unexpected tensor shape in {prefix}')
                layers.append((w, b))
            self.branches[branch] = layers
        if weights:
            raise ValueError('Unexpected checkpoint keys')

    def _run(self, x, branch):
        for idx, (w, b) in enumerate(self.branches[branch]):
            x = F.conv2d(F.pad(x, (1, 1, 1, 1), mode='reflect'), w, b)
            x = x.sigmoid() if idx == 4 else x.relu()
        return x

    @torch.inference_mode()
    def decompose(self, image):
        """Return (cleaned RGB X, single-channel illumination L, RGB reflectance R)."""
        data = np.array(image.convert('RGB'), dtype=np.uint8)
        x = torch.from_numpy(data).permute(2, 0, 1).contiguous()[None]
        x = x.to(self.device, dtype=torch.float32) / 255.0
        clean = self._run(x, 'N')
        return clean, self._run(clean, 'L'), self._run(clean, 'R')


@torch.inference_mode()
def combine(light, reflectance, gamma):
    return light.pow(gamma) * reflectance


def uint8(x):
    """Match torchvision ToPILImage truncation on model outputs in [0, 1]."""
    a = x[0].permute(1, 2, 0).cpu().numpy()
    pixels = (a * 255).astype(np.uint8)
    return pixels[:, :, 0] if pixels.shape[2] == 1 else pixels


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source', type=Path)
    cli.add_argument('target', type=Path, help='Path for the enhanced PNG')
    cli.add_argument('--gamma', type=float, default=0.2)
    cli.add_argument('--cache', type=Path, default=CACHE)
    cli.add_argument('--device', choices=['cpu', 'cuda'], default='cpu')
    args = cli.parse_args()
    if not 0 <= args.gamma <= 1:
        cli.error('Choose gamma in [0, 1].')
    torch.set_num_threads(2)
    with Image.open(args.source) as source:
        _, light, reflectance = PairLIE(args.cache, args.device).decompose(source)
    args.target.parent.mkdir(exist_ok=True, parents=True)
    Image.fromarray(uint8(combine(light, reflectance, args.gamma))).save(args.target, 'PNG')
