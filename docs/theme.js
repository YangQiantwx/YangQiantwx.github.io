(() => {
  const root = document.documentElement;
  const os = matchMedia("(prefers-color-scheme: dark)");
  let preference;
  try {
    preference = localStorage.getItem("appearance");
  } catch {}
  function apply() {
    const isDark = preference ? preference === "dark" : os.matches;
    root.dataset.theme = isDark ? "dark" : "light";
    const button = document.querySelector(".theme");
    if (button) button.setAttribute("aria-label", "Switch to " + (isDark ? "light" : "dark") + " mode");
    document.dispatchEvent(new Event("themechange"));
  }
  apply();
  os.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    // Native light dismiss, Escape and focus handling on narrow screens.
    // Keep the links inline if the browser cannot open a popover.
    const links = document.getElementById("section-links");
    if (links && "showPopover" in links) {
      const compact = matchMedia("(max-width: 620px)");
      const syncMenu = () => {
        if (compact.matches) links.popover = "auto";
        else links.removeAttribute("popover");
      };
      syncMenu();
      compact.addEventListener("change", syncMenu);
      links.addEventListener("click", (event) => {
        if (links.matches(":popover-open") && event.target.closest("a")) links.hidePopover();
      });
    }
    const button = document.querySelector(".theme");
    if (!button) return;
    apply();
    button.hidden = false;
    button.addEventListener("click", () => {
      preference = root.dataset.theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("appearance", preference);
      } catch {}
      apply();
    });
  });
})();
