"""Export aggregate video results for the portfolio. No individual answers or clip IDs."""

import argparse
import csv
import json
import re
from pathlib import Path

TASKS = ("T1", "T2", "T3", "T4", "T5")
SCENES = ("classic", "natural")
MODELS = ("qwen", "cosmos", "nemo", "gemma", "glimmer")
PANEL = ("astra", "opus-5.5", "kimi-k3.1-pro", "gemini-4-argon",
         "qwen_png_low", *MODELS, "molmo")
SIZES = (352, 320, 456, 256, 96)
FULL = (8448, 7680, 5472, 3072, 768)
LEVELS = (11, 20, 29, 8, 2)


def curves(paper):
    source = paper / "figures/muse-preview/muse-comparison.csv"
    receipt = json.loads((paper / "analysis/muse-comparison-receipt.json").read_text())
    expected = {(model, row["task"], row["domain"]): (row["correct"], row["n"])
                for model in MODELS for row in receipt["models"][model]["video"]["cells"]}
    with source.open(newline="") as stream:
        rows = [r for r in csv.DictReader(stream) if r["modality"] == "video"]
    result = []
    for task, size, levels in zip(TASKS, FULL, LEVELS):
        block = {"correct": {}}
        for model in MODELS:
            block["correct"][model] = []
            for scene in SCENES:
                group = [r for r in rows if (r["model"], r["task"], r["domain"]) == (model, task, scene)]
                total, = [r for r in group if r["level"] == "all"]
                # The source also contains a subtotal for small angles. Sort levels numerically.
                points = sorted(
                    ({"single": 1, "dual": 2}[r["level"]] if task == "T5" else float(r["level"]),
                     int(r["n_correct"]), int(r["n"]))
                    for r in group if r["level"] not in {"≤4", "all"}
                )
                x, correct, n = map(list, zip(*points))
                assert len(set(x)) == len(x) == levels
                assert sum(n) == int(total["n"]) == size // 2
                assert sum(correct) == int(total["n_correct"])
                if (sum(correct), sum(n)) != expected[model, task, scene]:
                    raise ValueError(f"Full-set count mismatch for {model} {task} {scene}")
                assert all(0 <= c <= count and count > 0 for c, count in zip(correct, n))
                if block.setdefault("x", x) != x or block.setdefault("n", n) != n:
                    raise ValueError(f"Unexpected stimulus grid for {model} {task} {scene}")
                block["correct"][model].append(correct)
        result.append(block)
    assert sum(2 * sum(g["n"]) for g in result) == 25440
    return result


def check_table(folder, correct):
    """Check the rounded numbers against the exact rows used to typeset Table 4."""
    tex = (folder / "frontier_panel.tex").read_text().split(r"\XFrontierMainRows}", 1)[1]
    human = (folder / "human_pilot.tex").read_text().split(r"\XHumanMainRow}", 1)[1].splitlines()[0]
    rows = [human] + [line for line in tex.splitlines() if line.count(" & ") == 8]
    # The paper places Qwen video first. The heatmap puts its frames run next to the API runs.
    keys = ["human", *PANEL[:4], "qwen", "qwen_png_low", *PANEL[6:]]
    if len(rows) != len(keys):
        raise ValueError("Review the model list in the paper's comparison panel.")
    for key, line in zip(keys, rows):
        observed = correct[key]
        trials = 4 if key == "human" else 1
        scores = [f"{100 * n / (d * trials):.1f}"
                  for n, d in zip([sum(observed), *observed], [sum(SIZES), *SIZES])]
        published = re.findall(r"\d+\.\d+", " ".join(line.split(" & ")[-6:]))
        if scores != published:
            raise ValueError(f"Table 4 mismatch for {key}: {scores} vs {published}")


def matched(folder):
    receipt = json.loads((folder / "frontier_panel_receipt.json").read_text())
    observers = json.loads((folder / "human_observers.json").read_text())
    common = observers["all_active_common_clips"]
    assert common["clips"] == sum(SIZES) == 1480 and common["observer_count"] == 4
    assert observers["panel_manifest_sha256"] == receipt["panel_sha256"]
    human = []
    for task, size in zip(TASKS, SIZES):
        total = 0
        for scene in SCENES:
            cell = common["tasks"][task][scene]
            scores = list(cell["observer_correct"].values())
            assert cell["clips"] * 2 == size and len(scores) == 4
            assert all(0 <= c <= cell["clips"] for c in scores)
            total += sum(scores)
        human.append(total)
    assert sum(human) == sum(person["correct"] for person in observers["coverage"].values())
    correct = {"human": human}
    for model in PANEL:
        row = receipt["video"][model]
        assert tuple(row[t]["n"] for t in TASKS) == SIZES
        assert row["all"]["n"] == sum(SIZES)
        correct[model] = [row[t]["correct"] for t in TASKS]
        # The planned clip count includes unanswered trials, consistent with Table 4.
        assert all(row[t]["correct"] <= row[t]["valid"] <= row[t]["n"] for t in TASKS)
        assert sum(correct[model]) == row["all"]["correct"]
    check_table(folder, correct)
    return {"clips": SIZES, "people": 4, "correct": correct}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paper", type=Path, help="Video Psychophysics paper directory")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = {"full": curves(args.paper),
            "panel": matched(args.paper / "analysis")}
    target = Path(__file__).resolve().parents[1] / "docs/vlm-psychophysics/results.js"
    source = "// Generated by scripts/benchmark.py. Correct counts, Classic then Natural.\n"
    source += "const videoResults = " + json.dumps(data, separators=(",", ":")) + ";\n"
    if args.check:
        if source != target.read_text():
            raise SystemExit("Portfolio results differ from source counts.")
    else:
        target.write_text(source)
    print("Verified 5 × 25,440 videos, 11 model configurations × 1,480 clips and 5,920 human judgments.")
