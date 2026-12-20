# Yang Qian

I train video models, measure how they see motion and study how people read robot gestures.

[Portfolio](https://yangqiantwx.github.io/) · [Publications](https://yangqiantwx.github.io/#papers) · [CV](https://yangqiantwx.github.io/resume.html)

<p>
  <a href="https://yangqiantwx.github.io/hashtag2action/"><img src="docs/hashtag2action/preview.jpg" alt="Hashtag2Action" width="24%"></a>
  <a href="https://yangqiantwx.github.io/vlm-psychophysics/"><img src="docs/vlm-psychophysics/preview.jpg" alt="Video Psychophysics" width="24%"></a>
  <a href="https://robot-cues.pages.dev/"><img src="docs/robot-cues/preview.jpg" alt="Explore the seven iPad tasks" width="24%"></a>
  <a href="https://yangqiantwx.github.io/bin-picking/"><img src="docs/bin-picking/preview.jpg" alt="OpenCV Bin Picking" width="24%"></a>
</p>

<details>
<summary>How the site works</summary>

GitHub Pages serves `docs/` on `main`. All pages are static. The examples run locally in the browser, and answers stay on the device. The only saved preference is the light or dark appearance.

## Preview and edit

For video seeking, run a local server with HTTP byte ranges. From the repository root, with Starlette and Uvicorn available, run

```sh
python -c 'import uvicorn; from starlette.staticfiles import StaticFiles; uvicorn.run(StaticFiles(directory="docs", html=True), host="127.0.0.1", port=8080)'
```

Open [localhost:8080](http://127.0.0.1:8080/). Serving the site at the web root keeps project URLs and legacy links working. No build step is required for deployment.

- Edit the home page in `docs/index.html` and each research page in its own directory. `site.css` holds the shared typography and home layout. `studies.css` and `studies.js` cover shared components. Hashtag2Action uses its own `action.css` and `action.js`. The perception tests use `vision.css` and `vision.js` alongside the shared player. Edit the curves and comparison table in `benchmark.js` and `benchmark.css`.
- After changing the original images, runner or illustrated videos, run `python scripts/delivery.py` with NumPy, FFmpeg and cwebp to rebuild the smaller files. It checks the packed runner against every original coordinate. The task player loads the original video pair only when the quiz is visible.
- For versioned media, update the `?v=` references in CSS and JavaScript first, then update HTML links and `srcset` entries. Use the first eight hexadecimal digits of each file’s SHA-256.
- The interactive pages pause motion off screen and respect reduced motion. The older hashes `#vision`, `#robot`, `#action` and `#cvpr2025` lead to their standalone pages.
- Keep publications in the same order on the home page and in `docs/resume.html`. On macOS, run `python scripts/cv.py` with Beautiful Soup 4, ReportLab and Avenir Next. The script checks that publication titles and links agree before writing the two-page CV.

## Research examples

**[Video Psychophysics](https://yangqiantwx.github.io/vlm-psychophysics/)** pairs [preview clips](https://vision-tasks.pages.dev/experiments/study-media/samples.json) with accuracy curves for five open-weight models on 25,440 videos. The 700 points pool correct answers and trial counts within each model, task, scene and signal level. The 75% threshold is the first level with at least 75% accuracy there and at every higher level. Match uses magnified reference crops. The tilt exercise is untimed.

The [comparison table](https://yangqiantwx.github.io/vlm-psychophysics/#comparison) uses 1,480 shared clips and four observers. Ten models produce eleven rows because Qwen was tested with both frames and video. See the [evaluation code and counts](https://github.com/YangQiantwx/vlm-psychophysics/tree/ce6950e92045c86d124435b651e8a0a2ba6c48ff/paper_core). The site ships aggregate counts in [results.js](docs/vlm-psychophysics/results.js). To verify them against the original paper exports, run `python scripts/benchmark.py /path/to/paper --check`. Omit `--check` to regenerate the file.

**[Robot Cues](https://yangqiantwx.github.io/robot-cues/)** uses [published results](https://robot-cues.pages.dev/outcomes.csv) and cue poses from [the study](https://robot-cues.pages.dev/). The [iPad application](https://github.com/YangQiantwx/moca-robot-ipad) requires repository access. The bars show eligible trials pooled within each condition. Choose **High cue** or **Low cue** to hold that pose in the K1 animation and start the hand task with the matching cue. Play resumes the loop without changing the practice task. The illustrations use the [Booster K1 mesh](https://robot-cues.pages.dev/assets/booster-k1.glb), derived from [Booster Robotics assets](https://github.com/BoosterRobotics/booster_assets) under the [BSD 3-Clause License](docs/assets/booster-license.txt).

**[Hashtag2Action](https://yangqiantwx.github.io/hashtag2action/)** displays eight sequences of published stills from Figure 5 of the [ICCV Workshops paper](https://openaccess.thecvf.com/content/ICCV2025W/SVU/html/Qian_Hashtag2Action_Data_Engineering_and_Self-Supervised_Pre-Training_for_Action_Recognition_in_ICCVW_2025_paper.html). The sequence player steps through six stills per action at an illustrative pace. The [clip extraction animation](https://yangqiantwx.github.io/hashtag2action/#pretraining) follows Figure 4. It expands the longest of 15 shots in one 54.8 s running post. The six published stills are shown at their matched times in the post. The person detector checked ten frames. See the [training code](https://github.com/YangQiantwx/Tiktok_VideoMAE). Top-1 and top-5 scores come from Tables 2 and 3. The ViT-B comparison uses the [original VideoMAE V2 study](https://arxiv.org/abs/2303.16727) as a reference. Training schedules differ.

**[OpenCV Bin Picking](https://yangqiantwx.github.io/bin-picking/)** covers the [CVPR 2025 PIRA Workshop](https://pira-workshop.github.io/) and [CIRP Lab reference implementation](https://hgchen.com/cirp-lab/service/). The view switcher and pipeline examples use figures from the [baseline guide](https://github.com/CIRP-Lab/bpc_baseline/blob/main/blog/documentation.md). The rotating bracket is a separate illustration.

## Project covers

On macOS, run `swift scripts/previews.swift` from the repository root to render the four 1200 × 630 sharing cards. Pass the optional path to a local Robot Cues checkout to also render its iPad preview from the public task artwork. Update the image version in that project if it changes.

The Video Psychophysics cover pairs two views of Greg Zaal’s [Misty Pines](https://polyhaven.com/a/misty_pines) (CC0), a [background in the benchmark](https://vision-tasks.pages.dev/attributions.html). CSS turns the center crop into alignment on hover or keyboard focus when motion is enabled. This is an illustration. The task player uses the original published clips. The Hashtag2Action cover reuses the published figure stills.

The K1 portrait and the tray of brackets are separate camera setups in the animation scripts. To recreate them with Blender and the WebP command-line tools, place the linked K1 mesh in the working directory and run

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/robot.py -- booster-k1.glb render --cover
blender -b --factory-startup --python-exit-code 1 -P scripts/bracket.py -- render --cover
cwebp -m 6 -q 89 render/portrait.png -o docs/assets/covers/k1.webp
cwebp -m 6 -q 89 render/tray.png -o docs/assets/covers/tray.webp
```

## Motion assets

The point-cloud runner uses a CC0 rig and sprint cycle from the [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) and [KinemIQ mannequin and retargeting](https://github.com/Kinemiq/free-game-animations/releases/tag/v1.0). Each of 19 poses stores the same 7,400 surface samples in pelvis-relative horizontal coordinates, in XYZ order, as little-endian signed 16-bit integers at 24,000 units per meter. The vertical origin is 0.82 m above the ground. The shader in `docs/stride.js` interpolates poses and renders the trails.

The two six-second illustrations use Blender 5.3, Cycles and 180 frames at 30 fps. To recreate the renders with the linked K1 mesh in the current directory, run

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/robot.py -- booster-k1.glb render/k1
blender -b --factory-startup --python-exit-code 1 -P scripts/bracket.py -- render/bracket
```

Use `--draft` after the output folder to sample a few poses. The full renders are RGBA PNGs. Composite the K1 over `#e2edff` and the bracket over `#092830` before encoding H.264 MP4 with BT.709, 4:2:0 chroma, fast start and no audio. The bracket uses a 10-frame keyframe interval for responsive dragging.

</details>

The original TechFolios template license is preserved in [LICENSE.md](LICENSE.md). Research figures, models and publications retain their respective rights and credits.
