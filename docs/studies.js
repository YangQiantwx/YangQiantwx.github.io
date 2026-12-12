"use strict";

const $ = (selector, host = document) => host.querySelector(selector);
const list = (selector, host) => Array.from(host.querySelectorAll(selector));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Native buttons stay tabbable, and only enhanced controls appear when JS loads.
function switcher(group, select) {
  const buttons = list("button", group);
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      select(index);
    });
  });
  group.hidden = false;
}

function watchVisibility(host, update) {
  let inside = false;
  const refresh = () => update(inside && !document.hidden);
  new IntersectionObserver(([entry]) => {
    inside = entry.isIntersecting;
    refresh();
  }).observe(host);
  document.addEventListener("visibilitychange", refresh);
}

// Keys correspond to the published preview filenames. Frame numbers are zero-based.
const tasks = [
  [
    "Which way do the stripes move?",
    "Left in both scenes. The window stays still as the stripes move.",
    0,
  ],
  ["Which side gets brighter?", "The left object brightens in both clips for half a second.", 103],
  [
    "Which object is closer to vertical?",
    "The left one is vertical. The object on the right tilts 32°.",
    103,
  ],
  ["Which way does the group move?", "Left. Five of the eight elements move left together.", 0],
  [
    "Does either event match the reference orientation?",
    "Yes. The first object, at the top, matches. The next one, on the left, is rotated 90°.",
    75,
  ],
];

function setupPlayer(host) {
  const kind = host.dataset.player;
  const videos = list("video", host);
  const [first, other] = videos;
  const fps = other ? 60 : 30;
  const label = { examples: "both videos", robot: "robot animation", part: "rotation" }[kind];
  const toggle = $(".playback", host);
  const slider = $(".seek", host);
  const time = $(".time", host);
  const controller = $(".controller", host);
  const error = $(".movie-error", host);
  const poses = $(".poses", host);
  const poseButtons = poses && list("button", poses);
  let wanted = !reduced.matches;
  let visible = false;
  let epoch = 0;
  let raf = 0;
  let pendingFrame;
  let buffering = false;
  let currentFrame = 0;
  let selectedTask = 0;

  function showFrame(frame) {
    currentFrame = frame;
    if (poseButtons) {
      // The high/low holds in scripts/robot.py span 12% on either side of
      // frames 0 and 90. Neither cue is active while the arm moves.
      const distances = [Math.min(frame, 180 - frame), Math.abs(frame - 90)];
      poseButtons.forEach((button, index) => {
        const pressed = String(distances[index] <= 0.12 * 180);
        if (button.getAttribute("aria-pressed") !== pressed)
          button.setAttribute("aria-pressed", pressed);
      });
    }
    if (!slider) return;
    slider.value = String(frame);
    const value = kind === "part" ? frame * 2 + "°" : (frame / fps).toFixed(2) + " / 3 s";
    time.textContent = value;
    slider.setAttribute("aria-valuetext", kind === "part" ? value : `Frame ${frame + 1} of 180`);
  }
  function move(frame) {
    showFrame(frame);
    // Seek inside a frame instead of its boundary, including at the final frame.
    const t = frame ? (frame + 0.25) / fps : 0;
    pendingFrame = videos.every((v) => v.readyState >= 1) ? undefined : frame;
    for (const video of videos)
      if (video.readyState >= 1 && Math.abs(video.currentTime - t) > 0.0001) video.currentTime = t;
  }
  function tick() {
    if (!wanted || !visible) return;
    const t = first.currentTime;
    const frame = Math.min(179, Math.floor(t * fps + 1e-5));
    if (frame !== currentFrame) showFrame(frame);
    if (other && other.readyState >= 2 && !first.seeking && !other.seeking) {
      const delta = Math.abs(other.currentTime - t);
      if (Math.min(delta, Math.abs(3 - delta)) > 1 / fps) {
        // Recover together after a stall or a delayed loop on one decoder.
        for (const video of videos) video.pause();
        move(frame);
        refresh();
        return;
      }
    }
    raf = requestAnimationFrame(tick);
  }
  function pairReady() {
    return videos.every(
      (video) => !video.seeking && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA,
    );
  }
  function refresh() {
    const ticket = ++epoch;
    cancelAnimationFrame(raf);
    toggle.classList.toggle("paused", !wanted);
    toggle.setAttribute("aria-label", `${wanted ? "Pause" : "Play"} ${label}`);
    // A small classic clip may arrive well before the natural one. Start both
    // decoders on the same turn, including after a rapid change of task.
    buffering = Boolean(other && wanted && visible && !pairReady());
    if (other) {
      host.setAttribute("aria-busy", String(buffering));
      if (buffering) time.textContent = "Loading…";
      else showFrame(currentFrame);
    }
    if (!wanted || !visible || buffering) {
      for (const video of videos) video.pause();
      return;
    }
    Promise.all(videos.map((video) => video.play()))
      .then(() => {
        if (ticket === epoch) tick();
      })
      .catch(() => {
        if (ticket !== epoch) return;
        wanted = false;
        refresh();
      });
  }
  function pauseAt(frame) {
    if (wanted) {
      wanted = false;
      refresh();
    }
    move(frame);
  }
  for (const video of videos) {
    video.muted = true;
    video.controls = false;
    if (other) {
      const resume = () => {
        if (buffering && pairReady()) refresh();
      };
      video.addEventListener("canplay", resume);
      video.addEventListener("seeked", resume);
      video.addEventListener("waiting", () => {
        if (visible && wanted && !buffering && !pairReady()) refresh();
      });
    }
    video.addEventListener("loadedmetadata", () => {
      if (pendingFrame !== undefined) move(pendingFrame);
    });
    video.addEventListener("error", () => {
      wanted = false;
      refresh();
      if (error) error.textContent = "Video unavailable. See the video library below.";
      else {
        toggle.hidden = true;
        if (poses) poses.hidden = true;
        if (slider) slider.hidden = time.hidden = true;
      }
    });
  }
  toggle.addEventListener("click", () => {
    if (wanted) pauseAt(Math.min(179, Math.floor(first.currentTime * fps)));
    else {
      wanted = true;
      refresh();
    }
  });
  slider?.addEventListener("input", () => pauseAt(slider.valueAsNumber));
  if (poses) {
    poseButtons.forEach((button, index) => {
      button.addEventListener("click", () => pauseAt(index * 90));
    });
    poses.hidden = false;
  }
  if (kind === "part") {
    slider.hidden = time.hidden = false;
    let drag;
    first.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      drag = { x: event.clientX, frame: currentFrame };
      first.setPointerCapture(event.pointerId);
    });
    first.addEventListener("pointermove", (event) => {
      if (!drag || !event.isPrimary) return;
      const distance = (event.clientX - drag.x) / first.clientWidth;
      if (Math.abs(distance) < 0.01 && wanted) return;
      const raw = drag.frame + Math.round(180 * distance);
      pauseAt(((raw % 180) + 180) % 180);
    });
    first.addEventListener("lostpointercapture", () => {
      drag = undefined;
    });
  }
  if (other) {
    const reveal = $(".reveal", host),
      solution = $("#solution", host);
    const showAnswer = (on) => {
      reveal.setAttribute("aria-expanded", String(on));
      reveal.textContent = on ? "Hide answer" : "Show answer";
      solution.hidden = !on;
    };
    reveal.addEventListener("click", () => showAnswer(solution.hidden));
    switcher($(".tasks", host), (index) => {
      const [question, answer, sample] = tasks[index];
      selectedTask = index;
      showAnswer(false);
      error.textContent = "";
      $("#question", host).textContent = question;
      solution.textContent = answer;
      list(".ref", host).forEach((ref) => {
        ref.hidden = index !== 4;
      });
      pendingFrame = wanted ? 0 : sample;
      showFrame(pendingFrame);
      for (const video of videos) {
        const base = `/assets/vision/${video.dataset.scene}-t${index + 1}`;
        video.poster = base + ".webp";
        video.src = base + ".mp4";
        video.setAttribute("aria-label", `${video.dataset.scene} scene. ${question}`);
        video.load();
      }
      refresh();
    });
    controller.hidden = reveal.hidden = false;
  }
  toggle.hidden = false;
  showFrame(0);
  reduced.addEventListener("change", () => {
    if (reduced.matches) pauseAt(other ? tasks[selectedTask][2] : currentFrame);
  });
  watchVisibility(host, (inside) => {
    visible = inside;
    if (inside) for (const video of videos) video.preload = "auto";
    refresh();
  });
  refresh();
}
document.querySelectorAll("[data-player]").forEach(setupPlayer);

// Orientation trials, grouped by tilt from the public x-results-cells.csv.
// Degrees, correct classic, correct natural, and sample size per scene.
const tilts = [
  [0.5, 45, 41, 96],
  [0.6, 49, 47, 96],
  [0.7, 55, 48, 96],
  [0.8, 83, 51, 96],
  [0.9, 87, 42, 96],
  [1, 93, 52, 96],
  [1.1, 94, 50, 96],
  [1.2, 93, 48, 96],
  [1.3, 93, 44, 96],
  [1.4, 96, 52, 96],
  [1.5, 96, 47, 96],
  [1.6, 96, 39, 96],
  [1.7, 96, 46, 96],
  [1.8, 96, 49, 96],
  [1.9, 96, 46, 96],
  [2, 96, 57, 96],
  [2.1, 96, 51, 96],
  [2.2, 96, 48, 96],
  [2.3, 96, 48, 96],
  [2.4, 96, 54, 96],
  [2.5, 96, 44, 96],
  [3, 96, 52, 96],
  [3.5, 96, 50, 96],
  [4, 96, 49, 96],
  [8, 96, 71, 96],
  [16, 96, 91, 96],
  [32, 96, 92, 96],
  [45, 96, 95, 96],
  [90, 48, 47, 48],
];
function quiz(container, makeRound, advance) {
  const choices = list(".choices button", container);
  const message = $("[role=status]", container);
  let trial;
  function reset() {
    message.textContent = "";
    for (const button of choices) {
      button.removeAttribute("aria-disabled");
      delete button.dataset.result;
    }
    trial = makeRound(choices);
  }
  choices.forEach((button, i) =>
    button.addEventListener("click", () => {
      if (button.hasAttribute("aria-disabled")) return;
      choices.forEach((item) => item.setAttribute("aria-disabled", "true"));
      button.dataset.result = "wrong";
      choices[trial.correct].dataset.result = "answer";
      message.textContent = (trial.correct === i ? "Correct. " : "") + trial.reason;
    }),
  );
  $(".again", container).addEventListener("click", () => {
    advance?.();
    reset();
    choices[0].focus({ preventScroll: true });
  });
  return reset;
}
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
if ($(".angles")) orientation();

async function handTask() {
  const task = $(".cue-quiz"),
    display = $(".cue-pair"),
    arm = $("img", display);
  const signals = ["rise", "lower", "raise-left", "lower-left"];
  let flip = false,
    pose = 0,
    reset;
  // Only a deliberate selection in the animation changes the practice cue.
  // Remember it even if the stills are not done loading yet.
  list(".poses button", document).forEach((button, index) => {
    button.addEventListener("click", () => {
      pose = index;
      reset?.();
    });
  });
  // Keep the tablet and robot in the same state even on a slow connection.
  const poses = signals.map((name) => {
    const photo = new Image();
    photo.src = "/assets/" + name + ".webp";
    return photo;
  });
  try {
    await Promise.all(poses.map((photo) => photo.decode()));
  } catch {
    return;
  }

  task.hidden = false;
  reset = quiz(
    task,
    () => {
      const high = pose % 2 === 0;
      const fist = high !== flip;
      display.dataset.level = high ? "high" : "low";
      $(".device", display).setAttribute("aria-label", high ? "Top dot lit" : "Bottom dot lit");
      arm.src = poses[pose].src;
      arm.alt = `One robot arm ${high ? "raised" : "lowered"} and the other level.`;
      return {
        correct: fist ? 0 : 1,
        reason: `${high ? "High" : "Low"} cue. ${fist ? "Make a fist." : "Open your palm."}`,
      };
    },
    () => {
      pose = (pose + 1) % signals.length;
    },
  );
  // Keep the pose when reversing the rule so the change is visible.
  switcher($(".segments", task), (index) => {
    flip = Boolean(index);
    $(".mapping", task).textContent = flip
      ? "High → open palm  ·  Low → fist"
      : "High → fist  ·  Low → open palm";
    reset();
  });
  reset();
}
if ($(".cue-quiz")) handTask();

function film() {
  const labels = [
    "The camera follows the pianist’s hands across the keyboard.",
    "A boxer punches a wall-mounted pad.",
    "A gloved hand holds the shoe in place as the tool moves along its edge.",
    "Watch how the fingers change position as the hands cross.",
  ];
  const host = $(".frames"),
    controls = $(".film-controls", host);
  const preview = $(".preview", host);
  const strip = $(".filmstrip", host);
  const frames = list(".filmstrip i", host).map((thumb, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Show frame " + (index + 1));
    button.style.setProperty("--x", thumb.style.getPropertyValue("--x"));
    button.addEventListener("click", () => {
      playing = false;
      select(index);
      update();
    });
    thumb.replaceWith(button);
    return button;
  });
  strip.setAttribute("role", "group");
  preview.hidden = false;
  const toggle = $(".playback", host),
    slider = $("input", controls);
  let playing = !reduced.matches,
    visible = false,
    timer;
  function select(index) {
    preview.style.setProperty("--x", frames[index].style.getPropertyValue("--x"));
    frames.forEach((item, i) => {
      item.classList.toggle("current", i === index);
      item.setAttribute("aria-pressed", String(i === index));
    });
    $(".time", controls).textContent = `${index + 1} / 6`;
    slider.value = String(index + 1);
  }
  function update() {
    clearInterval(timer);
    toggle.classList.toggle("paused", !playing);
    toggle.setAttribute("aria-label", playing ? "Pause frames" : "Play frames");
    if (visible && playing) timer = setInterval(() => select(slider.valueAsNumber % 6), 720);
  }
  switcher($(".segments", host), (i) => {
    host.dataset.row = String(i);
    $(".sequence-text", host).textContent = labels[i];
    $(".filmstrip", host).setAttribute("aria-label", labels[i]);
    select(i === 0 ? 2 : 0);
    update();
  });
  slider.addEventListener("input", () => {
    playing = false;
    select(slider.valueAsNumber - 1);
    update();
  });
  toggle.addEventListener("click", () => {
    playing = !playing;
    update();
  });
  reduced.addEventListener("change", () => {
    if (reduced.matches) {
      playing = false;
      update();
    }
  });
  watchVisibility(host, (on) => {
    visible = on;
    update();
  });
  controls.hidden = toggle.hidden = false;
  // The opening camera pan is soft. Use the third published still for the initial view.
  select(2);
  update();
  const table = $(".tables");
  const first = $(".definition", table).textContent;
  switcher($(".segments", table), (i) => {
    for (const cell of list("td", table)) {
      const value = cell.textContent;
      cell.textContent = cell.dataset.other;
      cell.dataset.other = value;
    }
    $(".definition", table).textContent = i
      ? "Top 5 counts a prediction as correct if the label appears among the model’s first five choices."
      : first;
  });
}
if ($(".frames")) film();
function views() {
  const host = $(".view-demo");
  const zoom = $(".zoom", host);
  const area = $(".observation", host);
  const views = [
    ["50%", "84%"],
    ["31%", "0%"],
    ["52%", "0%"],
  ];
  zoom.hidden = false;
  zoom.addEventListener("click", () => {
    const on = area.classList.toggle("close-up");
    zoom.setAttribute("aria-pressed", String(on));
    $("span", zoom).textContent = on ? "Full view" : "Zoom in";
  });
  const img = $("img", host),
    caption = $("figcaption span", host);
  const descriptions = [
    caption.textContent,
    "In the second view, the two detected parts sit to the left of center. The mesh partly obscures another part.",
    "The overlays follow the outlines of the two parts more closely from this angle.",
  ];
  const alts = [
    img.alt,
    "Second view of the bin. Two dark overlays mark the estimated poses.",
    "Third view, with closer alignment between the two overlays and the parts.",
  ];
  switcher($(".segments", host), (i) => {
    area.style.setProperty("--focus-x", views[i][0]);
    area.style.setProperty("--focus-y", views[i][1]);
    img.src = `/assets/bpc/view-${i + 1}.webp`;
    img.alt = alts[i];
    caption.textContent = descriptions[i];
  });
}
if ($(".view-demo")) views();
