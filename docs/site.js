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

// Links shared when the projects still opened on the home page.
function followProjectLink() {
  const path = {
    "#vision": "/vlm-psychophysics/",
    "#robot": "/robot-cues/",
    "#action": "/hashtag2action/",
    "#cvpr2025": "/bin-picking/",
  }[location.hash];
  if (path) location.replace(path);
}
followProjectLink();
window.addEventListener("hashchange", followProjectLink);
