// The MP3 has a baked-in gain of 0.18, including on devices with fixed media volume.
const soundtrack = document.querySelector("#track");
const clack = document.querySelector("#clack");
const player = document.querySelector(".player");
const opening = document.querySelector(".opening");
const replay = document.querySelector(".replay");
const main = document.querySelector("main");
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const detailModal = document.querySelector("dialog");
let manuallyPaused = false;
let starting = false;

function updatePlayer() {
  const playing = !soundtrack.paused;
  player.classList.toggle("playing", playing);
  const label = playing ? "Pause soundtrack" : "Play soundtrack";
  player.setAttribute("aria-label", label);
  player.title = label + " · Second Gear";
}
async function startSound() {
  if (manuallyPaused || !soundtrack.paused || starting) return;
  starting = true;
  try {
    await soundtrack.play();
  } catch {
    // Browser autoplay policy can require a click or keyboard action first.
    updatePlayer();
  } finally {
    starting = false;
  }
}
player.addEventListener("click", () => {
  manuallyPaused = !soundtrack.paused;
  if (manuallyPaused) {
    soundtrack.pause();
    clack.pause();
  } else startSound();
});
soundtrack.addEventListener("play", updatePlayer);
soundtrack.addEventListener("pause", updatePlayer);
soundtrack.addEventListener(
  "playing",
  () => {
    document.removeEventListener("click", allowSound, true);
    document.removeEventListener("keydown", allowSound, true);
    document.removeEventListener("touchend", allowSound, true);
  },
  { once: true },
);
function allowSound(event) {
  if (!player.contains(event.target) && !event.metaKey && !event.ctrlKey)
    startSound();
}
for (const type of ["click", "keydown", "touchend"])
  document.addEventListener(type, allowSound, true);
// Keep the control usable while the rest of the page is inert behind a modal.
new MutationObserver(() => {
  if (detailModal.open) {
    detailModal.querySelector(".detail-panel").append(player);
    if (!reduced.matches) towDetails();
  } else opening.after(player);
}).observe(detailModal, { attributes: true, attributeFilter: ["open"] });

// Use the actual tire radius so the two wheels roll at the speed of the panel.
function towDetails() {
  const bike = detailModal.querySelector(".motorcycle");
  const radius = (bike.clientWidth * 53) / 360;
  if (!radius) return;
  const panelEdge = (innerWidth + detailModal.offsetWidth) / 2;
  const distance = panelEdge + detailModal.querySelector(".tow").offsetWidth;
  const exit = innerWidth - panelEdge + 32;
  const style = detailModal.style;
  style.setProperty("--travel", distance + "px");
  style.setProperty("--turn", distance / radius + "rad");
  style.setProperty("--exit", exit + "px");
  style.setProperty("--exit-turn", exit / radius + "rad");
}

// The sound file starts with 210 ms of silence to match the falling arm.
function playClap() {
  if (manuallyPaused || reduced.matches) return;
  startSound();
  clack.currentTime = 0;
  clack.play().catch(() => {});
}

let timer;
let closing = false;
const timerText = opening.querySelector(".clock span");
function showOpening() {
  root.classList.add("on-set");
  main.classList.remove("cue");
  opening.classList.remove("cut");
  opening.hidden = false;
  window.scrollTo({ top: 0, behavior: "instant" });
  timerText.textContent = "00:00:00:00";
  const start = performance.now();
  if (!reduced.matches)
    timer = setInterval(() => {
      const t = (performance.now() - start) / 1000;
      timerText.textContent = [t / 3600, (t / 60) % 60, t % 60, (t % 1) * 24]
        .map((n) => String(Math.floor(n)).padStart(2, "0"))
        .join(":");
    }, 1000 / 24);
}
function enter(skip = false) {
  if (opening.hidden || closing) return;
  closing = true;
  const immediate = skip || reduced.matches;
  if (!immediate) {
    opening.classList.add("cut");
    playClap();
    setTimeout(() => main.classList.add("cue"), 500);
  }
  function finish() {
    clearInterval(timer);
    opening.hidden = true;
    root.classList.remove("on-set");
    closing = false;
    if (document.activeElement !== player) main.focus({ preventScroll: true });
  }
  if (immediate) finish();
  else setTimeout(finish, 1000);
}
opening.querySelector(".skip-intro").onclick = () => enter(true);
opening.querySelector(".slate").onclick = opening.querySelector(
  ".begin",
).onclick = () => enter();
replay.onclick = () => {
  history.replaceState(null, "", location.pathname + location.search);
  showOpening();
  opening.querySelector(".slate").focus({ preventScroll: true });
};
window.addEventListener(
  "wheel",
  (event) => {
    if (event.deltaY > 0 && !event.ctrlKey) enter();
  },
  { passive: true },
);
let fingerY;
window.addEventListener(
  "touchstart",
  (e) => {
    fingerY = e.touches[0].clientY;
  },
  { passive: true },
);
window.addEventListener(
  "touchmove",
  (e) => {
    if (e.touches.length === 1 && fingerY - e.touches[0].clientY > 18) enter();
  },
  { passive: true },
);
window.addEventListener("keydown", (event) => {
  if (opening.hidden || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === "Escape") enter(true);
  if (
    ["PageDown", "ArrowDown", "End"].includes(event.key) ||
    ([" ", "Enter"].includes(event.key) && !event.target.closest("button"))
  ) {
    event.preventDefault();
    enter();
  }
});
if (root.classList.contains("on-set")) showOpening();
startSound();

// Start when the roll is readable. Keep its place if the visitor scrolls away.
function setupCredits() {
  if (!("IntersectionObserver" in window)) return;
  const credits = document.querySelector(".credits");
  const roll = credits.querySelector(".roll");
  const control = credits.querySelector("button");
  const label = control.querySelector("span");
  const labels = {
    playing: "Pause credits",
    paused: "Resume credits",
    finished: "Replay credits",
  };
  let visible = false;
  function updateVisibility() {
    credits.classList.toggle("in-view", visible && !document.hidden);
  }
  function setState(state) {
    credits.dataset.state = state;
    label.textContent = labels[state];
  }
  function updateMotion() {
    control.hidden = reduced.matches;
    if (reduced.matches) delete credits.dataset.state;
    else setState("playing");
  }
  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.75;
      if (visible) credits.classList.add("started");
      updateVisibility();
    },
    { threshold: 0.75 },
  );
  observer.observe(credits.querySelector(".screen"));
  document.addEventListener("visibilitychange", updateVisibility);
  reduced.addEventListener("change", updateMotion);
  updateMotion();

  roll.addEventListener("animationend", (event) => {
    if (event.animationName === "closing-credits") setState("finished");
  });
  control.addEventListener("click", () => {
    const state = credits.dataset.state;
    if (state === "finished") {
      for (const animation of roll.getAnimations()) animation.currentTime = 0;
    }
    setState(state === "playing" ? "paused" : "playing");
  });
}
setupCredits();
