"use strict";

(() => {
  const player = document.querySelector(".video-lab");
  const tasks = document.querySelector(".tasks");
  // Only add the quiz once studies.js has initialized synchronized playback.
  if (tasks.hidden) return;
  const tabs = [...tasks.querySelectorAll("button")];
  const reveal = player.querySelector(".reveal");
  const solution = player.querySelector("#solution");
  const picks = player.querySelector(".picks");
  const verdict = player.querySelector(".verdict");
  const advance = player.querySelector(".advance");
  const question = player.querySelector("#question");
  const answers = [...picks.querySelectorAll("button")];

  // Both published preview clips in a pair have the same answer.
  const rounds = [
    {
      answer: "Left",
      why: "The stripes move left inside a circle that stays still.",
    },
    {
      answer: "Left",
      why: "The left dot and the left apple brighten for half a second.",
    },
    {
      answer: "Right",
      ask: "Which object is tilted?",
      why: "The bar and the pen on the right tilt 32°. The ones on the left are vertical.",
    },
    {
      answer: "Left",
      ask: "Which way do most objects move?",
      why: "Five of the eight objects move straight to the left in each clip.",
    },
    {
      answer: "Yes",
      ask: "Does either match the reference orientation?",
      why: "The first object, at the top, matches. The one on the left is rotated 90°.",
      options: ["Yes", "No"],
    },
  ];
  let current = 0;
  let choice = null;

  function updateAnswers() {
    const shown = !solution.hidden;
    const { answer } = rounds[current];
    answers.forEach((button) => {
      button.setAttribute("aria-disabled", String(shown));
      delete button.dataset.result;
      if (!shown) return;
      if (button.textContent === answer) button.dataset.result = "answer";
      else if (choice === button.textContent) button.dataset.result = "wrong";
    });
    verdict.textContent =
      shown && choice !== null ? (answer === choice ? "Correct." : "Not quite.") : "";
    advance.hidden = !shown;
  }

  function prepare(index) {
    current = index;
    const { ask, why, options = ["Left", "Right"] } = rounds[index];
    if (ask) {
      question.textContent = ask;
      player.querySelectorAll("video").forEach((movie) => {
        movie.setAttribute("aria-label", movie.dataset.scene + " scene. " + ask);
      });
    }
    solution.textContent = why;
    advance.querySelector("span").textContent =
      index === tabs.length - 1 ? "Try the tilt test" : "Next task";
    answers.forEach((button, i) => {
      button.textContent = options[i];
    });
    choice = null;
    updateAnswers();
  }

  // studies.js handles clip selection, synchronized playback and revealing the solution.
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => {
      if (i !== current) prepare(i);
    });
  });
  answers.forEach((button) => {
    button.addEventListener("click", () => {
      if (!solution.hidden) return;
      choice = button.textContent;
      reveal.click();
    });
  });
  reveal.addEventListener("click", () => {
    if (solution.hidden) choice = null;
    updateAnswers();
  });
  advance.addEventListener("click", () => {
    if (current === tabs.length - 1) {
      const practice = document.querySelector("#tilt");
      practice.querySelector(".line").focus({ preventScroll: true });
      practice.scrollIntoView({ block: "start" });
    } else {
      const next = tabs[current + 1];
      next.click();
      next.focus({ preventScroll: true });
      if (tasks.getBoundingClientRect().top < 0) tasks.scrollIntoView({ block: "start" });
    }
  });
  picks.hidden = false;
  prepare(0);

  // The shared keyboard-accessible toggle controls the pair, even on small screens.
  const playback = player.querySelector(".playback");
  player.querySelectorAll("video").forEach((movie) => {
    movie.addEventListener("click", () => playback.click());
  });
  player.classList.add("tap-to-play");

  const tiltTask = videoResults.full[2];
  const tilts = tiltTask.x.map((degree, i) => [
    degree, tiltTask.correct.qwen[0][i], tiltTask.correct.qwen[1][i], tiltTask.n[i],
  ]);
  function orientation() {
    const container = $(".tilt-demo");
    const slide = $(".angle", container);
    const readout = $("output", container);
    const plot = $("#plot");
    const counts = list(".scores strong", document);
    container.hidden = false;
    slide.max = tilts.length - 1;
    const newRound = quiz(container, (buttons) => {
      const degree = tilts[slide.valueAsNumber][0];
      const straight = Math.random() < 0.5 ? 0 : 1,
        sign = Math.random() < 0.5 ? 1 : -1;
      buttons[straight].style.setProperty("--tilt", "0deg");
      buttons[1 - straight].style.setProperty("--tilt", degree * sign + "deg");
      return { correct: straight, reason: `The ${straight ? "right" : "left"} line is vertical.` };
    });
    function draw() {
      const width = Math.max(255, plot.clientWidth);
      const height = Math.round(Math.max(238, Math.min(325, width * 0.53)));
      const l = width < 420 ? 39 : 49,
        r = width - 18,
        t = 31,
        b = height - 54;
      const x = (angle) => l + ((r - l) * Math.log(angle / 0.5)) / Math.log(180);
      const y = (score) => b - (b - t) * score;
      const col = slide.valueAsNumber;
      const [deg, classic, natural, total] = tilts[col];
      const a = x(deg);
      const point = (name, i) =>
        `<polyline class="track ${name}" points="${tilts.map((row) => [x(row[0]), y(row[i] / row[3])].join(",")).join(" ")}"/>`;
      const ticks = width < 400 ? [0.5, 2, 10, 90] : [0.5, 1, 2, 4, 8, 16, 32, 90];
      const mark = Math.max(l + 2, Math.min(r - 3, a));
      const lines = [0, 0.25, 0.5, 0.75, 1]
        .map(
          (score) =>
            `<line class="${score === 0.75 ? "threshold" : "axis"}" x1="${l}" x2="${r}" y1="${y(score)}" y2="${y(score)}"/><text x="${l - 7}" y="${y(score) + 4}" text-anchor="end">${score * 100}%</text>`,
        )
        .join("");
      const title = `Accuracy at ${deg} degrees. Classic, ${classic} out of ${total}. Natural, ${natural} out of ${total}.`;
      plot.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-size="${width < 420 ? 12 : 14}" role="img" aria-label="${title}">
      ${lines}
      ${ticks.map((d) => `<text x="${x(d)}" y="${b + 21}" text-anchor="middle">${d}°</text>`).join("")}
      <text x="${(l + r) / 2}" y="${height - 5}" text-anchor="middle">Tilt in degrees · log scale</text>
      <line class="cursor" x1="${a}" x2="${a}" y1="${t - 4}" y2="${b}"/>
      <text class="on" x="${mark}" y="16" text-anchor="middle" font-size="16">${deg}°</text>
      ${point("natural", 2)}
      ${point("classic", 1)}
      <rect x="${a - 6}" y="${y(natural / total) - 6}" width="12" height="12" rx="1" class="natural point"/>
      <circle cx="${a}" cy="${y(classic / total)}" r="5.4" class="classic point"/>
      </svg>`;
    }
    function change() {
      const [degrees, classic, natural, n] = tilts[slide.valueAsNumber];
      slide.setAttribute("aria-valuetext", degrees + " degrees");
      readout.textContent = degrees + "°";
      counts[0].textContent = `${classic}/${n}`;
      counts[1].textContent = `${natural}/${n}`;
      newRound();
      draw();
    }
    slide.addEventListener("input", change);
    new ResizeObserver(draw).observe(plot);
    change();
  }
  orientation();

  // Use the same 29 measured angles as the slider. The chart uses a logarithmic x-axis.
  const angle = document.querySelector("#angle");
  const label = document.querySelector("#score-angle");
  const plot = document.querySelector("#plot");
  angle.addEventListener("input", () => {
    label.textContent = document.querySelector(".adjust output").textContent;
  });
  const logAngles = tilts.map(([degrees]) => Math.log(degrees));
  function pickAngle(event) {
    if (!plot.hasPointerCapture(event.pointerId)) return;
    const axis = plot.querySelector(".axis").getBoundingClientRect();
    const position = (event.clientX - axis.left) / axis.width;
    const target = logAngles[0] + position * (logAngles.at(-1) - logAngles[0]);
    const nearest = logAngles.reduce(
      (closest, value, i) =>
        Math.abs(value - target) < Math.abs(logAngles[closest] - target) ? i : closest,
      0,
    );
    if (angle.valueAsNumber === nearest) return;
    angle.valueAsNumber = nearest;
    angle.dispatchEvent(new Event("input", { bubbles: true }));
  }
  plot.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    plot.setPointerCapture(event.pointerId);
    pickAngle(event);
  });
  plot.addEventListener("pointermove", pickAngle);
})();
