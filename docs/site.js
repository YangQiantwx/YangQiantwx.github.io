"use strict";

// Keep the local clock on Hawaiʻi time, independent of the visitor's location.
const local = document.querySelector(".place time");
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "Pacific/Honolulu",
  hour: "numeric",
  minute: "2-digit",
});
function updateTime() {
  const now = new Date();
  const hour = (now.getUTCHours() + 14) % 24;
  const day = hour >= 6 && hour < 18;
  const icon = document.querySelector(".place .icon");
  icon.querySelector("use").setAttribute("href", day ? "#sun" : "#moon");
  icon.classList.toggle("moon", !day);
  local.dateTime = now.toISOString();
  local.textContent = clock.format(now);
  local.hidden = false;
  setTimeout(updateTime, 60000 - now.getSeconds() * 1000 - now.getMilliseconds());
}
updateTime();

function wireChoices(host, next, check) {
  const buttons = Array.from(host.querySelectorAll(".choices button"));
  const output = host.querySelector("[role=status]");
  const nextButton = host.querySelector(".again");
  let answered = false;
  let ticket = 0;
  function reset() {
    answered = false;
    for (const button of buttons) {
      button.removeAttribute("aria-disabled");
      delete button.dataset.result;
    }
    output.textContent = "";
    const hold = next(buttons);
    if (!hold) return;
    const id = ++ticket;
    for (const b of buttons) b.setAttribute("aria-disabled", "true");
    answered = true;
    hold
      .then(() => {
        if (id !== ticket) return;
        for (const b of buttons) b.removeAttribute("aria-disabled");
        answered = false;
      })
      .catch(() => {
        if (id === ticket) output.textContent = "This image could not load. Try the next cue.";
      });
  }
  buttons.forEach((button, i) =>
    button.addEventListener("click", () => {
      if (answered) return;
      answered = true;
      const { answer, reason } = check();
      for (const b of buttons) b.setAttribute("aria-disabled", "true");
      if (answer !== i) button.dataset.result = "miss";
      buttons[answer].dataset.result = "answer";
      output.textContent = (answer === i ? "Correct. " : "") + reason;
    }),
  );
  nextButton.addEventListener("click", () => {
    reset();
    buttons[0].focus({ preventScroll: true });
  });
  reset();
}

// These examples are untimed, generated here, and never recorded.
let trial = 0,
  vertical,
  angle;
const levels = [4, 2, 1, 0.5, 8];
wireChoices(
  document.querySelector(".tilt"),
  (buttons) => {
    vertical = Math.random() < 0.5 ? 0 : 1;
    angle = levels[trial++ % levels.length];
    const direction = Math.random() < 0.5 ? -1 : 1;
    buttons[vertical].style.setProperty("--angle", "0deg");
    buttons[1 - vertical].style.setProperty("--angle", angle * direction + "deg");
  },
  () => ({
    answer: vertical,
    reason:
      (vertical === 0 ? "Left" : "Right") + " is vertical. The other line tilts by " + angle + "°.",
  }),
);

const cues = [
  { image: "rise", high: true },
  { image: "lower", high: false },
  { image: "raise-left", high: true },
  { image: "lower-left", high: false },
];
const robot = document.querySelector(".stage img");
let cue = 0,
  cueCount = 0;
wireChoices(
  document.querySelector(".posture"),
  () => {
    // Show the contrast on the first two trials. Vary arm and posture thereafter.
    if (cueCount === 1) cue = 1;
    else if (cueCount > 1) cue = (cue + 1 + Math.floor(Math.random() * 3)) % 4;
    cueCount++;
    const pose = cues[cue];
    robot.style.visibility = "hidden";
    robot.src = "assets/" + pose.image + ".webp";
    robot.alt = "K1 holds one arm level and " + (pose.high ? "raises" : "lowers") + " the other.";
    const src = robot.src;
    return robot.decode().then(() => {
      if (robot.src === src) robot.style.visibility = "visible";
    });
  },
  () => ({
    answer: cues[cue].high ? 0 : 1,
    reason: cues[cue].high ? "A raised arm calls for a fist." : "A lowered arm calls for an open palm.",
  }),
);

const strip = document.querySelector(".filmstrip");
const descriptions = ["playing the piano", "boxing", "repairing a shoe"];
document.querySelector(".segments").addEventListener("change", (event) => {
  const i = Number(event.target.value);
  strip.style.setProperty("--row", i * 50 + "%");
  strip.setAttribute("aria-label", "Six frames of a person " + descriptions[i] + ".");
});

// Each project is addressable. A regular link still takes the reader to the
// study or paper in browsers without script or native dialogs.
if (typeof HTMLDialogElement !== "undefined" && HTMLDialogElement.prototype.showModal) {
  const projects = new Map(
    Array.from(document.querySelectorAll("[data-project]"), (link) => {
      const key = link.dataset.project;
      return [key, { link, dialog: document.getElementById(key) }];
    }),
  );
  let showing;
  function route() {
    const current = projects.get(location.hash.slice(1));
    if (current === showing) return;
    const last = showing;
    if (last) last.dialog.close();
    showing = current;
    if (current) {
      current.dialog.showModal();
      current.dialog.scrollTop = 0;
    } else if (last) {
      last.link.focus({ preventScroll: true });
    }
    document.dispatchEvent(new Event("projectchange"));
  }
  function closeProject() {
    if (history.state?.project === showing?.dialog.id) history.back();
    else {
      history.replaceState(null, "", location.pathname + location.search + "#research");
      route();
      document.querySelector("#research").scrollIntoView({ behavior: "instant" });
    }
  }
  for (const [id, { link, dialog }] of projects) {
    link.setAttribute("href", "#" + id);
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.altKey || event.shiftKey || event.ctrlKey || event.button) return;
      event.preventDefault();
      history.pushState({ project: id }, "", "#" + id);
      route();
    });
    dialog.querySelector(".close").addEventListener("click", closeProject);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeProject();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (
        event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom
      )
        closeProject();
    });
  }
  window.addEventListener("popstate", route);
  window.addEventListener("hashchange", route);
  route();
}
