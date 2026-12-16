"use strict";

(() => {
  const player = document.querySelector(".video-lab");
  const tasks = player.querySelector(".tasks");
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
