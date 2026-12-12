# Yang Qian

My [research site](https://yangqiantwx.github.io/) and [selected CV](https://yangqiantwx.github.io/resume.html). GitHub Pages serves `docs/` from `main` directly. The site needs no build service or external JavaScript. The demos run in the browser and do not send answers anywhere.

## Local preview

Run `python -m http.server 8080 --bind 127.0.0.1 --directory docs` and open [localhost:8080](http://127.0.0.1:8080/). Use HTTP so the animation can load its binary data.

- [Video perception](https://yangqiantwx.github.io/#vision), [Robot Cues](https://yangqiantwx.github.io/#robot) and [Hashtag2Action](https://yangqiantwx.github.io/#action) are native dialogs defined in `docs/index.html`. Without JavaScript their cards link to the original projects.
- Edit the public CV in `docs/resume.html`. On macOS, run `python scripts/cv.py` with Beautiful Soup 4, ReportLab and Avenir Next to regenerate the one-page PDF. The committed PDF is ready to serve.
- The theme follows the operating system until a visitor selects a preference on this device. The motion study supports reduced motion, manual scrubbing and a static poster.

## Visual sources

The runner is an illustration. The rig and sprint cycle come from the CC0 [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) and [KinemIQ mannequin and retargeting](https://github.com/Kinemiq/free-game-animations/releases/tag/v1.0). Each of 19 poses stores the same 7,400 surface samples in pelvis-relative horizontal coordinates, in XYZ order, as little-endian signed 16-bit integers at 24,000 units per meter. The vertical origin is 0.82 m above the ground. The shader in `docs/stride.js` interpolates poses and renders the trails.

The Booster K1 photos show the cue positions used in [Robot Cues](https://robot-cues.pages.dev/). The video frames are from Figure 5 of our [Hashtag2Action paper](https://openaccess.thecvf.com/content/ICCV2025W/SVU/html/Qian_Hashtag2Action_Data_Engineering_and_Self-Supervised_Pre-Training_for_Action_Recognition_in_ICCVW_2025_paper.html). The angle demo is an untimed illustration of the [visual task](https://vision-tasks.pages.dev/library/).

The original TechFolios template license is preserved in `LICENSE.md`. That license does not grant rights to redistribute research images or publications.
