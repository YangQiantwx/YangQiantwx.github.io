"use strict";

(() => {
  const { full, panel } = videoResults;
  const models = {
    qwen: ["Qwen", "Qwen3.8 Flash Next"],
    cosmos: ["Cosmos", "Cosmos3 Super Reasoner"],
    nemo: ["Nemotron", "Nemotron3.5 Super VL"],
    gemma: ["Gemma", "Gemma4-31B-it"],
    glimmer: ["Muse", "Muse Glimmer 30B"],
  };
  const keys = Object.keys(models);
  const percent = (n) => (100 * n).toFixed(1) + "%";
  const tasks = [
    {
      axis: "Stripe contrast (log scale)", example: 0.5, ticks: [0.05, 0.2, 0.5, 1], scale: Math.log,
      finding: "Across 11 contrast levels, all five models stayed below 54% on stripe direction.",
      note: "Each point pools eight stripe spacings. The dashed line marks chance (50%).",
    },
    {
      axis: "Luminance ΔY (log scale)", example: 0.05, ticks: [0.05, 0.1, 0.2, 0.4], scale: Math.log,
      finding: "At the smallest brightness change in natural scenes, Cosmos scored 88.5% and Qwen 86.5%.",
      note: "Four models reached the 75% threshold in both scenes. Muse reached it in natural scenes only.",
    },
    {
      axis: "Tilt · log scale above 2.5°", example: 2, scale: tiltPosition,
      finding: document.getElementById("curve-finding").textContent,
      note: "The ranges above are the 75% thresholds for Qwen, Cosmos, Nemotron and Gemma. Muse reached 45° for bars only.",
    },
    {
      axis: "Motion coherence", example: 0.625, ticks: [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
      finding: "In Classic, Qwen rose from 56.8% to 93.2% as more elements moved together.",
      note: "Coherence is the share of elements moving together. Only Qwen in Classic sustained 75%, starting at 62.5% coherence.",
    },
    {
      axis: "Candidates", example: 1, ticks: [1, 2],
      finding: "In natural scenes, Qwen scored 80.2% with one candidate and 58.9% with two.",
      note: "The two points compare one and two candidates. The dashed line marks chance (50%).",
    },
  ];
  const tabs = [...document.querySelectorAll(".task-tabs button")];
  const charts = [...document.querySelectorAll(".line-chart")];
  const tools = document.getElementById("curve-tools");
  const legend = tools.querySelector(".series-key");
  const readings = document.getElementById("readings");
  const slider = document.getElementById("signal-level");
  const output = tools.querySelector("output");
  let selected = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
  let focus = null;
  let positions = [];

  const mark = (key) => '<i aria-hidden="true" class="series ' + key + '"></i>';
  for (const key of keys) {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = mark(key) + models[key][0];
    button.title = "Highlight " + models[key][1];
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      focus = focus === key ? null : key;
      [...legend.children].forEach((b, i) => b.setAttribute("aria-pressed", String(keys[i] === focus)));
      draw();
    });
    legend.append(button);
  }

  function format(value) {
    if (selected === 2) return value + "°";
    if (selected === 3) return 100 * value + "%";
    return String(value);
  }
  // Mark only the first *sustained* crossing on tasks with an ordered signal.
  function threshold(scene) {
    if (!focus || selected === 0 || selected === 4) return null;
    const { correct, n } = full[selected];
    const lastMiss = correct[focus][scene].findLastIndex((c, i) => 4 * c < 3 * n[i]);
    return lastMiss + 1;
  }
  function inspect(index) {
    const { x, n, correct } = full[selected];
    const point = format(x[index]);
    slider.value = index;
    slider.setAttribute("aria-valuetext", point);
    output.textContent = point;
    charts.forEach((chart) => {
      chart.querySelector(".locator").setAttribute("x1", positions[index]);
      chart.querySelector(".locator").setAttribute("x2", positions[index]);
      chart.querySelectorAll(".current").forEach((el) => el.classList.remove("current"));
      chart.querySelectorAll('[data-i="' + index + '"]').forEach((el) => el.classList.add("current"));
    });
    const cell = (key, scene) => {
      const c = correct[key][scene][index];
      return '<span title="' + c + " / " + n[index] + '">' + percent(c / n[index]) + "</span>";
    };
    readings.innerHTML = '<div><b>' + point + '</b><span>Classic</span><span>Natural</span></div>' +
      keys.map((key) => '<div class="' + (key === focus ? "chosen" : "") + '"><b>' +
        mark(key) + models[key][0] + "</b>" + cell(key, 0) + cell(key, 1) + "</div>").join("");
  }

  function draw() {
    const width = charts[0].clientWidth;
    if (!width) return;
    const small = width < 410;
    const height = Math.round(Math.min(302, Math.max(224, width * 0.53)));
    const left = small ? 42 : 60, right = width - (small ? 17 : 22);
    const top = 13, bottom = height - 50;
    const task = tasks[selected];
    const { x, n, correct } = full[selected];
    const transform = task.scale || ((v) => v);
    const scaleX = (v) => left + (right - left) * (transform(v) - transform(x[0])) /
      (transform(x.at(-1)) - transform(x[0]));
    const scaleY = (v) => top + (bottom - top) * (100 - v) / 75;
    const dashed = selected > 0 && selected < 4 ? 75 : 50;
    positions = x.map(scaleX);
    // Leave room for the longer percentage labels on narrow screens.
    const tickGap = selected === 3 ? 46 : 35;
    const ticks = selected === 2 ? tiltTicks(right - left) : task.ticks.filter((value, i) => {
      if (i === 0 || i === task.ticks.length - 1) return true;
      if (scaleX(value) > right - tickGap) return false;
      return i % 2 === 0 || scaleX(value) - scaleX(task.ticks[i - 1]) >= tickGap;
    });
    const yGrid = [25, 37.5, 50, 62.5, 75, 87.5, 100].map((v) => {
      const y = scaleY(v);
      return '<path class="' + (v === dashed ? "criterion" : "grid") + '" d="M' + left + " " + y +
        "H" + right + '"/>' + (v % 25 === 0 ? '<text text-anchor="end" x="' + (left - 7) +
        '" y="' + (y + 4) + '">' + v + "%</text>" : "");
    }).join("");
    const xGrid = ticks.map((value) => '<path class="grid" d="M' + scaleX(value) + " " + top +
      "V" + bottom + '"/><text x="' + scaleX(value) + '" y="' + (bottom + 20) + '">' +
      format(value) + "</text>").join("");
    charts.forEach((chart, scene) => {
      function series(key) {
        const points = correct[key][scene].map((c, i) => [positions[i], scaleY(100 * c / n[i])]);
        const muted = focus && key !== focus;
        return '<g class="curve ' + key + (muted ? " muted" : "") + '"><polyline points="' +
          points.map((p) => p.join(",")).join(" ") + '"/>' +
          points.map(([cx, cy], i) => '<circle data-i="' + i + '" cx="' + cx + '" cy="' + cy +
            '" r="' + (small ? 2 : 2.5) + '"/>').join("") + "</g>";
      }
      const order = keys.filter((k) => k !== focus).reverse();
      if (focus) order.push(focus);
      const cut = threshold(scene);
      const count = n.reduce((a, b) => a + b).toLocaleString("en-US") + " clips";
      const cutoff = cut === null ? count :
        cut === x.length ? "75% not sustained" : "75% from " + format(x[cut]);
      chart.previousElementSibling.querySelector("span").textContent = cutoff;
      const label = (scene ? "Natural" : "Classic") + " accuracy by " + task.axis +
        ". Use the slider to read all five models.";
      chart.innerHTML = '<svg viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="' + label +
        '" text-anchor="middle">' +
        (cut !== null && cut < x.length ? '<rect class="range ' + focus + '" x="' + positions[cut] +
          '" y="' + top + '" width="' + (right - positions[cut]) + '" height="' + (bottom - top) + '"/>' : "") +
        xGrid + yGrid +
        '<text class="axis-label" x="' + ((left + right) / 2) + '" y="' + (height - 5) + '">' + task.axis + "</text>" +
        (small ? "" : '<text class="axis-label" transform="translate(13 ' + ((bottom + top) / 2) + ') rotate(-90)">Accuracy</text>') +
        '<line class="locator" y1="' + top + '" y2="' + bottom + '"/>' + order.map(series).join("") + "</svg>";
    });
    inspect(slider.valueAsNumber);
  }

  function select(index) {
    selected = index;
    const task = tasks[index], data = full[index];
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    document.getElementById("curve-panel").setAttribute("aria-labelledby", tabs[index].id);
    document.getElementById("curve-finding").textContent = task.finding;
    const threshold = index > 0 && index < 4;
    document.getElementById("curve-note").textContent = task.note + (threshold ?
      " The threshold is the first tested level with at least 75% accuracy there and at every higher level." : "");
    slider.max = data.x.length - 1;
    slider.value = data.x.indexOf(task.example);
    slider.setAttribute("aria-label", task.axis);
    draw();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(i));
    tab.addEventListener("keydown", (event) => {
      const next = { ArrowLeft: (i + 4) % 5, ArrowRight: (i + 1) % 5, Home: 0, End: 4 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].click();
      tabs[next].focus();
    });
  });
  for (const chart of charts) {
    function trace(event) {
      const x = event.clientX - chart.getBoundingClientRect().left;
      const index = positions.reduce((best, v, i) =>
        Math.abs(v - x) < Math.abs(positions[best] - x) ? i : best, 0);
      if (slider.valueAsNumber !== index) inspect(index);
    }
    chart.addEventListener("pointermove", trace);
    chart.addEventListener("pointerdown", trace);
  }
  slider.addEventListener("input", () => inspect(slider.valueAsNumber));
  tools.inert = false;
  select(selected);
  const mode = document.querySelector(".view-mode");
  const quiz = document.getElementById("examples");
  const plots = document.getElementById("model-view");
  function showQuiz(on) {
    plots.hidden = on;
    quiz.hidden = !on;
    [...mode.children].forEach((button, i) => button.setAttribute("aria-pressed", String(!!i === on)));
    if (!on) draw();
  }
  [...mode.children].forEach((button, i) => button.addEventListener("click", () => showQuiz(i === 1)));
  mode.inert = false;
  if (location.hash === "#examples") showQuiz(true);
  window.addEventListener("hashchange", () => {
    if (location.hash === "#examples") showQuiz(true);
    if (location.hash === "#curves") showQuiz(false);
  });
  new ResizeObserver(draw).observe(charts[0]);

  // One shared stimulus set. Use the clip-weighted total, before rounding any task scores.
  const labels = {
    human: ["Humans", "Human mean (4)"],
    astra: ["Astra", "GPT-6 Astra"],
    "opus-5.5": ["Opus", "Claude Opus 5.5"],
    "kimi-k3.1-pro": ["Kimi", "Kimi K3.1 Pro"],
    "gemini-4-argon": ["Gemini", "Gemini 4 Argon"],
    qwen_png_low: ["Qwen · F", "Qwen3.8 Flash Next · frames"],
    ...models,
    qwen: ["Qwen · V", "Qwen3.8 Flash Next · video"],
    molmo: ["Molmo", "Molmo2-8B"],
  };
  const controls = document.querySelector(".heat-controls");
  const table = document.querySelector(".heatmap");
  const note = document.getElementById("table-note");
  const totals = (values) => [values.reduce((a, b) => a + b), ...values];
  const clips = totals(panel.clips);
  const people = totals(panel.correct.human);
  const heads = ["Overall", ...tabs.map((t) => t.textContent.trim())];
  const shortHeads = ["All", "Drift", "Light", "Tilt", "Move", "Match"];
  const responsive = (long, short) => '<span class="long">' + long +
    '</span><span class="short" aria-hidden="true">' + short + "</span>";
  table.tHead.innerHTML = '<tr><th scope="col">Observer</th>' +
    heads.map((name, i) => '<th scope="col">' + responsive(name, shortHeads[i]) +
      '<small>' + clips[i].toLocaleString("en-US") + "</small></th>").join("") + "</tr>";
  const modes = [
    ["Accuracy (%)", "45%", "100%", "Each of four study authors judged all 1,480 clips. The human row pools 5,920 judgments."],
    ["Model minus human accuracy (percentage points)", "−60", "+20", "Percentage points above or below the human mean. Gaps use unrounded scores."],
    ["Correct answers", "45%", "100%", "Correct / total. Shading shows accuracy."],
  ];
  function compare(mode) {
    const [name, low, high, detail] = modes[mode];
    [...controls.querySelectorAll("button")].forEach((button, i) =>
      button.setAttribute("aria-pressed", String(i === mode)));
    controls.dataset.mode = mode;
    controls.querySelector(".scale").innerHTML = low + "<i></i>" + high;
    table.caption.textContent = name + " by task. Header counts are clips.";
    note.textContent = detail;
    const rows = Object.entries(panel.correct).map(([key, counts]) => {
      const cells = totals(counts).map((correct, i) => {
        const total = clips[i] * (key === "human" ? panel.people : 1);
        const accuracy = correct / total;
        const delta = 100 * (accuracy - people[i] / (clips[i] * panel.people));
        const gap = mode === 1;
        const proportion = gap ? Math.abs(delta) / (delta > 0 ? 20 : 60) : (accuracy - 0.45) / 0.55;
        const tone = Math.round(100 * Math.max(0, Math.min(1, proportion)));
        const color = gap && delta < 0 ? "amber" : "blue";
        const score = gap ? (delta > 0 ? "+" : "") + delta.toFixed(1).replace("-", "−") :
          mode === 2 ? correct + "<wbr>/" + total : percent(accuracy).slice(0, -1) + '<span class="unit">%</span>';
        // At these sRGB mix levels white overtakes black for contrast in the light theme.
        const lightInk = tone >= (color === "amber" ? 78 : 70);
        return '<td class="' + color + (lightInk ? " light-ink" : "") +
          '" style="--intensity:' + tone + '%" title="' + correct + " / " + total + '">' + score + "</td>";
      });
      const [short, long] = labels[key];
      return '<tr><th scope="row">' + responsive(long, short) + "</th>" + cells.join("") + "</tr>";
    });
    table.tBodies[0].innerHTML = rows.join("");
  }
  controls.querySelectorAll("button").forEach((button, i) =>
    button.addEventListener("click", () => compare(i)));
  compare(0);
  controls.hidden = table.hidden = false;
})();
