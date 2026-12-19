"use strict";

const $ = (selector, host = document) => host.querySelector(selector);
const list = (selector, host) => Array.from(host.querySelectorAll(selector));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Native buttons stay tabbable, and only enhanced controls appear when JS loads.
function switcher(group, select) {
  const buttons = list("button", group);
  const state = group.role === "tablist" ? "aria-selected" : "aria-pressed";
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => {
      if (button.getAttribute(state) === "true") return;
      buttons.forEach((item) => item.setAttribute(state, String(item === button)));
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

// Both scenes share one question and answer key. Frames are zero-based.
const videoTasks = [
  {
    question: "Which way do the stripes move?", answer: "Left", frame: 0,
    why: "The stripes move left inside a circle that stays still.",
  },
  {
    question: "Which side gets brighter?", answer: "Left", frame: 103,
    why: "The left object brightens for half a second in both clips.",
  },
  {
    question: "Which object is closer to vertical?", answer: "Left", frame: 103,
    why: "The left object is vertical in both clips. The one on the right tilts 32°.",
  },
  {
    question: "Which way does the group move?", answer: "Left", frame: 0,
    why: "Five of the eight objects move straight to the left in each clip.",
  },
  {
    question: "Does either object match the reference orientation?", answer: "Yes", frame: 75,
    options: ["Yes", "No"],
    why: "The first object, at the top, matches. The one on the left is rotated 90°.",
  },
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
  let wanted = !reduced.matches && !navigator.connection?.saveData;
  let visible = false;
  let epoch = 0;
  let raf = 0;
  let pendingFrame;
  let buffering = false;
  let currentFrame = 0;
  let selectedTask = 0;
  let loadedTask = -1;

  // The chart and the quiz share their tabs. Fetch only the pair the visitor
  // actually opens, even after switching tasks several times on the chart.
  function loadPair() {
    loadedTask = selectedTask;
    for (const video of videos) {
      const base = `/assets/vision/${video.dataset.scene}-t${selectedTask + 1}`;
      video.preload = "auto";
      video.poster = base + ".webp";
      video.src = base + ".mp4";
      video.load();
    }
  }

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
    if (other && visible && loadedTask !== selectedTask && !host.closest("[hidden]")) loadPair();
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
    if (!other && !first.readyState) first.preload = "auto";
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
    function selectTask(index) {
      const { question, why, frame } = videoTasks[index];
      selectedTask = index;
      loadedTask = -1;
      showAnswer(false);
      error.textContent = "";
      $("#question", host).textContent = question;
      solution.textContent = why;
      list(".ref", host).forEach((ref) => {
        ref.hidden = index !== 4;
      });
      pendingFrame = wanted ? 0 : frame;
      showFrame(pendingFrame);
      for (const video of videos)
        video.setAttribute("aria-label", `${video.dataset.scene} scene. ${question}`);
      refresh();
    }
    const tasks = $(".tasks");
    switcher(tasks, selectTask);
    selectTask(list("button", tasks).findIndex((b) => b.getAttribute("aria-selected") === "true"));
    controller.hidden = reveal.hidden = false;
  }
  toggle.hidden = false;
  if (!other) showFrame(0);
  reduced.addEventListener("change", () => {
    if (reduced.matches) pauseAt(other ? videoTasks[selectedTask].frame : currentFrame);
  });
  watchVisibility(host, (inside) => {
    visible = inside;
    refresh();
  });
  refresh();
}
document.querySelectorAll("[data-player]").forEach(setupPlayer);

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
  const img = $("img", area),
    caption = $("figcaption span", host);
  const descriptions = [
    caption.textContent,
    "View 2 separates the two detections from a partly hidden third part.",
    "View 3 shows the closest alignment along both outlines.",
  ];
  const alts = [
    img.alt,
    "Second view of the bin. Two dark overlays mark the estimated poses.",
    "Third view, with closer alignment between the two overlays and the parts.",
  ];
  switcher($(".segments", host), (i) => {
    area.style.setProperty("--focus-x", views[i][0]);
    area.style.setProperty("--focus-y", views[i][1]);
    img.src = list(".segments img", host)[i].src;
    img.alt = alts[i];
    caption.textContent = descriptions[i];
  });
}
if ($(".view-demo")) views();
