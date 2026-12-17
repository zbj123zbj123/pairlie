# PairLIE | Seeing in low light

[Open the project](https://zbj123zbj123.github.io/pairlie/) · [Read the paper](https://zhenqifu.github.io/personal_page/23_CVPR.pdf) · [Authors’ repository](https://github.com/zhenqifu/PairLIE)

An independent reproduction of *Learning a Simple Low-Light Image Enhancer From Paired Low-Light Instances* by Zhenqi Fu, Yan Yang, Xiaotong Tu, Yue Huang, Xinghao Ding and Kai-Kuang Ma, CVPR 2023, pp. 22252–22261. We tested the released model without retraining. We have no affiliation with the original authors.

![Interactive PairLIE comparison](preview.jpg)

## Preview and edit

Open `dist/index.html` in a recent desktop browser. No package installation or server is required for the site. For an HTTP preview from the project root, run `python -m http.server 8000 --directory dist` and visit http://localhost:8000/.

The HTML in `dist` is the editable source. The cover, diagrams, layer viewer, aligned crops and chart use plain JavaScript. Edit `style.css`, `research.css`, `academic.css` and `pair.css` for the presentation. Keep relative URLs and include the entire directory when moving it. The published site serves the contents of `dist` on the gh-pages branch.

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

The scripts fetch the [checkpoint](https://github.com/zhenqifu/PairLIE/blob/3fd5c1586aa5f8f0736382de36d5bf46a4e208c2/weights/PairLIE.pth) and [test archive](https://huggingface.co/datasets/okita-souji/LOLv1/tree/443818c380a4159db7f344cd9319b75e85ee5cbf) when needed, verify SHA-256 digests and cache them in `.cache`. For offline runs, supply those same files as `.cache/PairLIE.pth` and `.cache/test.zip`. Alternatively, use `--data path/to/eval15` for a directory with low and high subfolders. Only the independent code and measured results are bundled. The trained weights and benchmark images remain with their respective distributors.

The evaluation runs the model once on each of the 15 aligned RGB inputs at the original 600 × 400 resolution. It computes ten outputs from the floating-point maps. It clamps to the model's sigmoid range through the network and truncates the resulting values after scaling to 8 bits. The square-root baseline rounds to the nearest byte. PSNR uses full-image RGB mean squared error and a peak of 255. SSIM uses an 11 × 11 Gaussian window with σ = 1.5, discards the five-pixel border, then averages over channels and pixels. The final scores give each image equal weight. See [the evaluation script](reproduction/evaluate.py) and [the implementation](reproduction/pairlie.py).

### Regenerate diagrams, scene layers and film

With Node.js 18+ and FFmpeg with libx264 and drawtext on your path, run

```sh
python reproduction/gallery.py
node reproduction/embed-layers.mjs
node reproduction/diagrams.mjs
node reproduction/film/create-film.mjs
```

The two SVG diagrams were drawn for this reproduction using the [paper](https://zhenqifu.github.io/personal_page/23_CVPR.pdf#page=3) and [model definitions](https://github.com/zhenqifu/PairLIE/blob/3fd5c1586aa5f8f0736382de36d5bf46a4e208c2/net/net.py). The paired views in the training diagram are illustrations. The movie is a silent 31-second H.264 file at 1600 × 900 and 30 fps. All source images, layer maps and generation scripts are included. The browser recombines stored 8-bit maps to show the effect of gamma. The browser preview has small quantization and compression differences from the full-precision experiment.

## Credits

- [Five source photographs](reproduction/originals/sources.txt) by Marek Okon, Alexandros Giannakakis, Ari Dinar, mana5280 and Fabio Sasso under the [Unsplash License](https://unsplash.com/license).
- [Mount Fuji input](reproduction/originals/fuji.png) created with OpenAI’s image generator. The [generation prompt](reproduction/originals/fuji-prompt.txt) is included. None of the six demo scenes contributes to the LOL test results.
- [LOL dataset](https://arxiv.org/abs/1808.04560), Wei et al., BMVC 2018. [SSIM](https://www.ece.uwaterloo.ca/~z70wang/publications/ssim.html), Wang et al., IEEE TIP 2004.
- [Manrope license](dist/assets/OFL.txt). The site uses the model name only to identify the research being reproduced.
