(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const gallery = document.querySelector(".gallery");
  const actions = Array.from(gallery.children);
  const transport = document.querySelector(".transport");
  const play = transport.querySelector(".reel-toggle");
  const timeline = transport.querySelector("input");
  const ticks = transport.querySelectorAll("i");
  const announcement = document.querySelector(".reel [role=status]");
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
    announcement.textContent = current.textContent + ". " + descriptions[action];
    showFrame(action === "piano" || action === "running" ? 3 : action === "handdance" ? 2 : 1);
    syncPlayback();
    if (moveFocus) current.focus({ preventScroll: true });
  }

  // One 30 fps #running post, with exclusive cut boundaries from PySceneDetect.
  // The six Figure 5 stills are located within this shot, not the detector's 10 samples.
  const extraction = document.querySelector(".extraction");
  const strip = extraction.querySelector(".run-strip");
  const toggle = extraction.querySelector(".clip-play");
  const cuts = extraction.querySelector(".cuts");
  const edges = [0, 115, 209, 315, 440, 537, 739, 874, 947, 1085, 1178, 1285, 1375, 1474, 1561, 1644];
  const lengths = edges.slice(1).map((end, i) => end - edges[i]);
  const longest = lengths.indexOf(Math.max(...lengths));
  const fps = 30;
  const scale = (frame) => 1000 * frame / edges.at(-1);
  const left = scale(edges[longest]), right = scale(edges[longest + 1]);
  const start = `M${left} 0 C${left} 49 1 27 1 90`;
  const end = `C999 27 ${right} 49 ${right} 0`;
  extraction.querySelector(".zoom-fill").setAttribute("d", start + "H999 " + end + "Z");
  extraction.querySelector(".zoom-lines").setAttribute("d", start + "M999 90 " + end);
  extraction.style.setProperty("--duration", lengths[longest] / fps + "s");
  for (const [i, frames] of lengths.entries()) {
    const shot = document.createElement("i");
    shot.style.flexGrow = frames;
    shot.style.setProperty("--delay", i * 34 + "ms");
    shot.title = "Shot " + (i + 1) + " · " + (frames / fps).toFixed(2) + " s";
    if (i === longest) shot.className = "retained";
    cuts.append(shot);
  }
  for (const cell of strip.children) {
    cell.style.setProperty("--offset", (Number(cell.dataset.frame) - edges[longest]) / fps + "s");
  }
  cuts.hidden = false;

  let inView = false;
  let pending = true;
  let paused = false;
  function syncExtraction() {
    const running = extraction.classList.contains("animating");
    const label = running ? (paused ? "Play" : "Pause") : "Replay";
    toggle.querySelector("span").textContent = label;
    toggle.setAttribute("aria-label", label + " clip extraction");
    toggle.dataset.state = label.toLowerCase();
    extraction.classList.toggle("paused", paused || !inView || document.hidden);
  }
  function startExtraction() {
    pending = false;
    paused = false;
    extraction.classList.add("animating");
    syncExtraction();
  }
  function completeExtraction() {
    extraction.classList.remove("animating");
    syncExtraction();
  }
  toggle.addEventListener("click", () => {
    if (!extraction.classList.contains("animating")) return startExtraction();
    paused = !paused;
    syncExtraction();
  });
  extraction.addEventListener("animationend", (event) => {
    if (event.animationName === "shotClock") completeExtraction();
  });
  document.addEventListener("visibilitychange", syncExtraction);
  motion.addEventListener("change", () => {
    if (motion.matches) completeExtraction();
  });

  // Reuse the gallery sheet. Start the clock only once the pictures are ready.
  let ready = false;
  function enterExtraction() {
    if (pending && ready && inView && !motion.matches) startExtraction();
    else syncExtraction();
  }
  function loadStrip() {
    extraction.classList.add("loaded");
    const sheet = new Image();
    sheet.src = "/hashtag2action/scenes.webp?v=2bbe795b";
    sheet.decode().then(() => {
      ready = true;
      toggle.hidden = false;
      enterExtraction();
    }).catch(() => {
      strip.hidden = true;
      extraction.querySelector("figcaption span").firstChild.textContent = "View six examples in ";
    });
  }
  if ("IntersectionObserver" in window) {
    const preload = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      preload.disconnect();
      loadStrip();
    }, { rootMargin: "260px 0px" });
    preload.observe(extraction);
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.3;
      enterExtraction();
    }, { threshold: 0.3 }).observe(extraction);
  } else {
    inView = true;
    loadStrip();
  }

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
