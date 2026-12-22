"""Compare WebAssembly results to the PyTorch implementation on a local RGB input."""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
import argparse
import torch
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pairlie import CACHE, PairLIE, combine, uint8

p = argparse.ArgumentParser()
p.add_argument('--cache', type=Path, default=CACHE)
args = p.parse_args()
torch.set_num_threads(2)
net = PairLIE(args.cache)
for name,w,h in [('boat.jpg',97,65),('shinjuku.jpg',320,212),('dusk.jpg',512,334)]:
    image = Image.open(HERE.parent / 'originals' / name).convert('RGB').resize((w,h),Image.Resampling.LANCZOS)
    _, L, R = net.decompose(image)
    with TemporaryDirectory() as tmp:
        raw = Path(tmp) / 'in.rgba'
        raw.write_bytes(image.convert('RGBA').tobytes())
        prefix = str(Path(tmp)/'result')
        run(['node',HERE/'check.cjs',raw,str(w),str(h),args.cache/'PairLIE.pth',prefix],check=True)
        l = np.fromfile(prefix+'L.bin',np.float32).reshape(h,w,1)
        r = np.fromfile(prefix+'R.bin',np.float32).reshape(h,w,3)
        for g in (0.14, 0.20):
            actual = (np.power(l,g)*r*255).astype('uint8')
            ref = uint8(combine(L,R,g))
            delta = np.abs(actual.astype(int) - ref.astype(int))
            print(name, w,h, 'gamma',g, 'maximum', delta.max(), 'mean',delta.mean(), flush=True)
            assert np.isfinite(l).all() and np.isfinite(r).all()
            assert delta.max() <= 1
