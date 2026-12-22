# PairLIE | Seeing in low light

[Open the project](https://zbj123zbj123.github.io/pairlie/) · [Read the paper](https://zhenqifu.github.io/personal_page/23_CVPR.pdf) · [Authors’ repository](https://github.com/zhenqifu/PairLIE)

An independent reproduction of *Learning a Simple Low-Light Image Enhancer From Paired Low-Light Instances* by Zhenqi Fu, Yan Yang, Xiaotong Tu, Yue Huang, Xinghao Ding and Kai-Kuang Ma, CVPR 2023, pp. 22252–22261. We tested the released model without retraining. We have no affiliation with the original authors.

![Interactive PairLIE comparison](preview.jpg)

## Preview and edit

Open `dist/index.html` in a recent desktop browser. No package installation or server is required for the site. For an HTTP preview from the project root, run `python -m http.server 8000 --directory dist` and visit http://localhost:8000/.

The HTML in `dist` is the editable source. The cover, diagrams, layer viewer, aligned crops and chart use plain JavaScript. Edit `style.css`, `research.css`, `academic.css` and `pair.css` for the main layout. The appearance switch and local photo controls use `theme.css` and `photo.css`. Keep relative URLs and include the entire directory when moving it. The published site serves the contents of `dist` on the gh-pages branch.

## Try a photo in your browser

The sun or moon in the navigation bar switches between the default dark layout and a light reading mode. The browser stores the theme preference locally. Switching modes preserves the comparison position, the selected layer and the image pixels.

Select [Try your photo](https://zbj123zbj123.github.io/pairlie/#studio), then **Open a photo** or drop a JPEG, PNG, WebP or AVIF file onto the demo. A worker runs the three PairLIE subnetworks on the device. Drag the divider to compare results, change γ, inspect the light and reflectance maps, or save the selected view as a PNG. **Clear photo** restores the last example.

- Use a current browser with WebAssembly SIMD and Web Crypto. For smooth interaction the model processes a preview with a maximum long edge of 640 pixels and up to 250,000 pixels. The PNG uses this preview size.
- Images stay on the device. On first use the online viewer fetches the authors’ [1.4 MB model](https://github.com/zhenqifu/PairLIE/blob/3fd5c1586aa5f8f0736382de36d5bf46a4e208c2/weights/PairLIE.pth) and verifies the SHA-256 digest. If access to the host is blocked, the viewer also accepts the original `PairLIE.pth` through **Load weights**. The six built-in examples use precomputed maps.
- The course copy includes the checkpoint for offline photo processing when you open `dist/index.html` directly. The public GitHub repository omits the weights.

### Check the browser implementation

The C kernel in [reproduction/browser](reproduction/browser/) uses WebAssembly SIMD for the 3 × 3 convolutions. The [worker](reproduction/browser/worker.js) reads weights at fixed offsets from the verified checkpoint. It returns floating-point illumination and reflectance maps so adjusting the exponent does not require another neural network pass.

After installing the Python dependencies listed below, run `python reproduction/browser/validate.py` with Node.js 18+ on the path. This compares the shipped worker to PyTorch on three resized images at γ = 0.14 and 0.20. The largest absolute difference across the six checks was one 8-bit intensity level. To rebuild the worker, run `node reproduction/browser/build.mjs` with Zig 0.13.0 on the path, or supply the Zig executable as its last argument.

## Reproduction

| LOL-v1 eval15 | Mean RGB PSNR (dB) | Mean SSIM |
| --- | ---: | ---: |
| Original input | 7.7733 | 0.1952 |
| Square-root correction | 12.3288 | 0.5626 |
| PairLIE in Table 1 | 19.51 | 0.736 |
| Reproduction, γ = 0.14 | 19.5139 | 0.7359 |
| General setting, γ = 0.20 | 18.4684 | 0.7473 |

We reproduced the LOL PSNR and SSIM entries for PairLIE in Table 1. Section 4.1 of the paper specifies 0.14 for LOL and 0.20 in general. Of the ten exponents tested, 0.14 gave the highest mean PSNR and 0.20 gave the highest mean SSIM. These measurements are specific to this test set. [View all 180 measurements](dist/assets/pairlie-eval15.csv).

### Run the experiment

Use Python 3.11 in a fresh environment. From the root directory, run

```sh
python -m pip install -r reproduction/requirements.txt
python reproduction/evaluate.py
python reproduction/pairlie.py reproduction/originals/boat.jpg example.png --gamma 0.20
```

The scripts fetch the [checkpoint](https://github.com/zhenqifu/PairLIE/blob/3fd5c1586aa5f8f0736382de36d5bf46a4e208c2/weights/PairLIE.pth) and [test archive](https://huggingface.co/datasets/okita-souji/LOLv1/tree/443818c380a4159db7f344cd9319b75e85ee5cbf) when needed, verify SHA-256 digests and cache them in `.cache`. For offline runs, supply those same files as `.cache/PairLIE.pth` and `.cache/test.zip`. Alternatively, use `--data path/to/eval15` for a directory with low and high subfolders. The Python evaluation retrieves the model and benchmark separately. The benchmark images are excluded from the site and course archive.

The evaluation runs the model once on each of the 15 aligned RGB inputs at the original 600 × 400 resolution. It computes ten outputs from the floating-point maps. It clamps to the model's sigmoid range through the network and truncates the resulting values after scaling to 8 bits. The square-root baseline rounds to the nearest byte. PSNR uses full-image RGB mean squared error and a peak of 255. SSIM uses an 11 × 11 Gaussian window with σ = 1.5, discards the five-pixel border, then averages over channels and pixels. The final scores give each image equal weight. See [the evaluation script](reproduction/evaluate.py) and [the implementation](reproduction/pairlie.py).

### Regenerate diagrams, scene layers and film

With Node.js 18+ and FFmpeg with libx264 and drawtext on your path, run

```sh
python reproduction/gallery.py
node reproduction/embed-layers.mjs
node reproduction/diagrams.mjs
node reproduction/film/create-film.mjs
```

The two SVG diagrams were drawn for this reproduction using the [paper](https://zhenqifu.github.io/personal_page/23_CVPR.pdf#page=3) and [model definitions](https://github.com/zhenqifu/PairLIE/blob/3fd5c1586aa5f8f0736382de36d5bf46a4e208c2/net/net.py). The paired views in the training diagram are illustrations. The movie is a silent 31-second H.264 file at 1600 × 900 and 30 fps. All source images, layer maps and generation scripts are included. The six built-in examples use stored 8-bit maps to show the effect of gamma. These examples have small quantization and compression differences from the full-precision experiment.

## Credits

- [Five source photographs](reproduction/originals/sources.txt) by Marek Okon, Alexandros Giannakakis, Ari Dinar, mana5280 and Fabio Sasso under the [Unsplash License](https://unsplash.com/license).
- [Mount Fuji input](reproduction/originals/fuji.png) created with OpenAI’s image generator. The [generation prompt](reproduction/originals/fuji-prompt.txt) is included. None of the six demo scenes contributes to the LOL test results.
- [LOL dataset](https://arxiv.org/abs/1808.04560), Wei et al., BMVC 2018. [SSIM](https://www.ece.uwaterloo.ca/~z70wang/publications/ssim.html), Wang et al., IEEE TIP 2004.
- [Manrope license](dist/assets/OFL.txt). The site uses the model name only to identify the research being reproduced.
