(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const gallery = document.querySelector(".gallery");
  const actions = Array.from(gallery.children);
  const transport = document.querySelector(".transport");
  const play = transport.querySelector(".reel-toggle");
  const timeline = transport.querySelector("input");
  const ticks = transport.querySelectorAll("i");
  const announcement = document.querySelector(".reel [role=status]");
  const demo = document.querySelector(".mask-demo");
  const picker = demo.querySelector("select");
  const samples = demo.querySelectorAll(".still");
  const amount = demo.querySelector("input");
  const caption = demo.querySelector("figcaption");
  const instructions = caption.textContent;
  const descriptions = {
    running: "A runner approaches the camera on a tree-lined path.",
    piano: "A pianist moves both hands across the keyboard.",
    handdance: "A dancer moves both hands in front of the camera.",
    shoerepair: "Gloved hands hold a shoe as a tool taps the sole.",
    basketball: "A basketball player dribbles toward the basket.",
    deadlift: "A weightlifter lifts a barbell from the floor.",
    boxing: "A boxer punches a wall-mounted pad.",
    yoga: "A person twists and stretches on a yoga mat.",
  };

  let active = actions.findIndex((button) => button.dataset.slot === "0");
  let playing = !motion.matches;
  let visible = false;
  let timer;

  function showFrame(number) {
    actions[active].style.setProperty("--x", (number - 1) * 20 + "%");
    timeline.value = String(number);
    timeline.setAttribute("aria-valuetext", "Frame " + number + " of 6");
    transport.querySelector(".counter").textContent = number + " / 6";
    ticks.forEach((tick, index) => tick.classList.toggle("filled", index < number));
  }

  function syncPlayback() {
    clearInterval(timer);
    play.classList.toggle("playing", playing);
    const label = playing ? "Pause frames" : "Play frames";
    play.setAttribute("aria-label", label);
    actions[active].setAttribute("aria-label", actions[active].textContent + ". " + label);
    if (playing && visible && !document.hidden) {
      timer = setInterval(() => showFrame((timeline.valueAsNumber % 6) + 1), 790);
    }
  }

  function togglePlayback() {
    playing = !playing;
    syncPlayback();
  }

  function choose(index) {
    const n = actions.length;
    const moveFocus = gallery.contains(document.activeElement);
    actions[active].style.removeProperty("--x");
    active = (index + n) % n;
    actions.forEach((button, i) => {
      const slot = ((i - active + n + 3) % n) - 3;
      button.dataset.slot = String(slot);
      button.tabIndex = slot === 0 ? 0 : -1;
      button.setAttribute("aria-label", "Show " + button.textContent);
      if (Math.abs(slot) > 2) button.setAttribute("aria-hidden", "true");
      else button.removeAttribute("aria-hidden");
    });
    const current = actions[active];
    const action = current.dataset.action;
    picker.value = demo.dataset.action = action;
    announcement.textContent = current.textContent + ". " + descriptions[action];
    showFrame(action === "piano" || action === "running" ? 3 : action === "handdance" ? 2 : 1);
    syncPlayback();
    updateMask();
    if (moveFocus) current.focus({ preventScroll: true });
  }

  // The same illustrative pattern covers all six frames, keeping motion visible.
  // Each fifth percentile uses a separate path, so the slider changes only opacity.
  const svgNS = "http://www.w3.org/2000/svg";
  const grid = document.createElementNS(svgNS, "svg");
  grid.setAttribute("viewBox", "0 0 100 100");
  grid.setAttribute("preserveAspectRatio", "none");
  grid.setAttribute("aria-hidden", "true");
  const order = Array.from({ length: 100 }, (_, i) => i);
  for (let i = order.length - 1; i > 0; --i) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < 90; i += 5) {
    const path = document.createElementNS(svgNS, "path");
    const cells = order.slice(i, i + 5).map((k) => {
      const x = (k % 10) * 10;
      const y = Math.floor(k / 10) * 10;
      return "M" + x + " " + y + "h10v10h-10Z";
    });
    path.setAttribute("d", cells.join(""));
    grid.append(path);
  }

  function updateMask() {
    const percent = amount.valueAsNumber;
    demo.querySelector("output").value = percent + "%";
    caption.textContent = percent ? instructions : "All six original frames are visible. Drag the slider to hide patches.";
    amount.setAttribute("aria-valuetext", percent + "% hidden");
    samples.forEach((sample, i) => {
      sample.disabled = percent === 0;
      sample.setAttribute("aria-label", (percent ? "Reveal original frame " : "Original frame ") + (i + 1));
      sample.setAttribute("aria-pressed", "false");
      sample.querySelectorAll("path").forEach((path, j) => {
        path.setAttribute("opacity", j * 5 < percent ? "1" : "0");
      });
    });
  }

  samples.forEach((sample) => {
    sample.append(grid.cloneNode(true));
    sample.addEventListener("click", () => {
      sample.setAttribute("aria-pressed", String(sample.getAttribute("aria-pressed") !== "true"));
    });
  });
  amount.addEventListener("input", updateMask);
  picker.addEventListener("change", () => choose(picker.selectedIndex));
  demo.querySelector(".mask-bar").hidden = caption.hidden = false;

  // A horizontal swipe changes the example. A vertical gesture still scrolls the page.
  let swipe;
  let swiped = false;
  gallery.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary) return;
    swipe = { x: event.clientX, y: event.clientY };
    swiped = false;
  });
  gallery.addEventListener("pointercancel", () => { swipe = null; });
  gallery.addEventListener("pointerup", (event) => {
    if (!event.isPrimary || !swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy)) return;
    swiped = true;
    choose(active - Math.sign(dx));
  });
  actions.forEach((button, i) => {
    picker.add(new Option(button.textContent, button.dataset.action));
    button.hidden = button.disabled = false;
    button.addEventListener("click", (event) => {
      if (swiped && event.detail) return;
      if (i === active) togglePlayback();
      else choose(i);
    });
  });
  gallery.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    choose(active + (event.key === "ArrowRight" ? 1 : -1));
  });
  transport.querySelector(".previous").addEventListener("click", () => choose(active - 1));
  transport.querySelector(".following").addEventListener("click", () => choose(active + 1));
  play.addEventListener("click", togglePlayback);
  timeline.addEventListener("input", () => {
    playing = false;
    showFrame(timeline.valueAsNumber);
    syncPlayback();
  });
  motion.addEventListener("change", () => {
    if (motion.matches) playing = false;
    syncPlayback();
  });
  document.addEventListener("visibilitychange", syncPlayback);
  choose(active);
  transport.hidden = false;

  const table = document.querySelector(".scoreboard");
  const scores = [...table.querySelectorAll("td")].map((cell) => ({
    cell, values: [cell.textContent, cell.dataset.five],
  }));
  const metrics = document.querySelector(".scores-head .segments");
  const status = document.querySelector("#results [role=status]");
  const definition = [status.textContent, "Top 5 counts a match among the first five guesses."];
  function showMetric(index) {
    for (const { cell, values } of scores) {
      cell.textContent = values[index];
      cell.style.setProperty("--score", String(parseFloat(values[index]) / 100));
    }
    Array.from(metrics.children).forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === index));
    });
    table.caption.textContent = "VideoMAE V2 after pretraining on Hashtag2Action. " +
      metrics.children[index].textContent + " accuracy.";
    status.textContent = definition[index];
  }
  Array.from(metrics.children).forEach((button, i) => {
    button.addEventListener("click", () => showMetric(i));
  });
  metrics.hidden = false;
  showMetric(0);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === gallery) {
          visible = entry.isIntersecting;
          syncPlayback();
        } else if (entry.isIntersecting) {
          entry.target.classList.add("enter");
          observer.unobserve(entry.target);
        }
      }
    });
    observer.observe(gallery);
    observer.observe(document.querySelector(".charts"));
  } else {
    visible = true;
    syncPlayback();
  }
})();
