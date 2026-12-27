(() => {
  const page = document.documentElement;
  const slider = document.querySelector(".route");
  const curtain = document.querySelector(".opening");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const range = () => Math.max(1, page.scrollHeight - page.clientHeight);
  const y = () => Math.max(0, Math.min(scrollY, range()));
  let previous = 0;

  // Scroll position and direction only control the motorcycle.
  function updateRoute(trackDirection = true) {
    const current = y();
    const progress = current / range();
    const change = current - previous;
    if (trackDirection && change && curtain.hidden) {
      slider.classList.toggle("reverse", change < 0);
    }
    previous = current;
    slider.style.setProperty("--position", progress * 100 + "%");
    slider.setAttribute("aria-valuenow", Math.round(progress * 100));
  }
  addEventListener("scroll", () => updateRoute(), { passive: true });
  addEventListener("resize", () => updateRoute(false));
  new ResizeObserver(() => updateRoute(false)).observe(document.body);

  const moveTo = (fraction) =>
    scrollTo({ top: clamp(fraction) * range(), behavior: "instant" });
  let grabOffset = 0;
  function seek(event) {
    const rect = slider.getBoundingClientRect();
    moveTo((event.clientY - rect.top - grabOffset) / rect.height);
  }
  slider.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const rect = slider.getBoundingClientRect();
    grabOffset = event.target.closest(".rider")
      ? event.clientY - rect.top - (rect.height * y()) / range()
      : 0;
    slider.setPointerCapture(event.pointerId);
    seek(event);
  });
  slider.addEventListener("pointermove", (event) => {
    if (slider.hasPointerCapture(event.pointerId)) seek(event);
  });
  slider.addEventListener("keydown", (event) => {
    const p = y() / range(),
      step = (innerHeight * 0.85) / range();
    const positions = {
      Home: 0,
      End: 1,
      ArrowUp: p - 0.025,
      ArrowDown: p + 0.025,
      PageUp: p - step,
      PageDown: p + step,
    };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    moveTo(positions[event.key]);
  });

  // Keyframes for sky, horizon, paper, sun and dark panels in local trip hours.
  const channels = ["zenith", "haze", "light", "sun", "shade"];
  const frames = [
    [6, "ffae86", "ffe7bc", "fff3dd", "ff4719", "392127"],
    [8, "ffce93", "ffedc7", "fff7df", "ff7925", "443026"],
    [10, "97cee0", "dbf1ea", "fffbe9", "ffbc30", "1b3640"],
    [12, "67b8e6", "bfe4f5", "eef9fa", "fff6b4", "153449"],
    [15, "88b7db", "ffddae", "fff3d6", "ffca50", "34334a"],
    [17, "fb925a", "ffc373", "ffe4bc", "ff591a", "50252a"],
    [18, "c35a70", "ff8752", "ffdbb6", "ffed8d", "472134"],
    [19, "584975", "f38a74", "f5d3d2", "ffc185", "22203c"],
    [19.55, "413c69", "bd7b8a", "c1a6b6", "ffae88", "181930"],
    [20.35, "202550", "655881", "555a79", "ffcaab", "13162b"],
    [20.9, "101b3d", "40517c", "313955", "eaf3ff", "10142a"],
    [21.5, "090f27", "203760", "101a33", "eaf3ff", "0b1022"],
    [24, "050a1b", "172847", "0b1329", "eaf3ff", "080e1c"],
    [26, "0a1230", "253761", "101933", "eaf3ff", "101329"],
    [27.5, "222453", "545587", "303c62", "eaf3ff", "161832"],
    [28, "444478", "83678c", "575b7c", "f4daeb", "201c35"],
    [28.6, "755c91", "cb88a0", "bdacbc", "ffb68f", "261e37"],
    [29, "a07498", "ffb09a", "ffded0", "ff7954", "312139"],
    [29.5, "e99788", "ffd0a5", "ffe9d1", "ff5728", "392331"],
  ].map(([hour, ...colors]) => [
    hour,
    ...colors.map((hex) => hex.match(/../g).map((s) => parseInt(s, 16))),
  ]);
  // Interpolate through midnight in one 06:00–30:00 window.
  frames.push([30, ...frames[0].slice(1)]);

  function paint(hour) {
    const index = frames.findIndex((frame) => frame[0] >= hour);
    const end = frames[index],
      start = frames[index - 1] || end;
    const mix = (hour - start[0]) / (end[0] - start[0] || 1);
    channels.forEach((channel, i) => {
      const rgb = start[i + 1].map((color, j) =>
        Math.round(color + (end[i + 1][j] - color) * mix),
      );
      page.style.setProperty("--" + channel, "rgb(" + rgb.join(",") + ")");
    });
    // Keep both arcs continuous across midnight. Reset positions only while hidden.
    const dayHour = hour < 24 ? hour : hour - 24;
    const progress = clamp((dayHour - 6) / 13.5);
    const night = clamp((hour - 19) / 2.5) * clamp((29.5 - hour) / 3.5);
    // Reach full headlight visibility as the page switches to its night palette.
    const routeDarkness = clamp((hour - 19.15) / 0.9) * clamp((29 - hour) / 0.8);
    const moon = clamp((hour - 19.5) / 9.5);
    const sunrise = clamp(dayHour - 5);
    page.classList.toggle("night", hour >= 20.05 && hour < 28.21);
    page.style.setProperty("--stars", night);
    page.style.setProperty("--route-darkness", routeDarkness);
    page.style.setProperty(
      "--sunlight",
      sunrise * clamp((19.7 - dayHour) / 0.9),
    );
    page.style.setProperty(
      "--moonlight",
      clamp((hour - 19.5) / 1.5) * clamp((29 - hour) / 2),
    );
    page.style.setProperty(
      "--moon-height",
      44 - 24 * Math.sin(moon * Math.PI) + "%",
    );
    page.style.setProperty("--moon-x", 65 + moon * 19 + "%");
    page.style.setProperty("--east", 66 + progress * 18 + "%");
    const belowHorizon = dayHour < 6 ? (1 - sunrise) * 21 : night * 32;
    page.style.setProperty(
      "--altitude",
      39 -
        21 * Math.sin(Math.PI * progress) +
        progress * 5 +
        belowHorizon +
        "%",
    );
  }

  // One full orbit every two minutes of visible viewing time, independent of scrolling.
  const cycleMs = 120_000;
  let elapsed = 0;
  let started = null;
  let timer;
  function tick() {
    const phase = (elapsed + performance.now() - started) % cycleMs;
    paint(6 + (24 * phase) / cycleMs);
    timer = setTimeout(tick, reducedMotion.matches ? 250 : 50);
  }

  function checkVisibility() {
    const running = !document.hidden && curtain.hidden;
    if (running && started === null) {
      started = performance.now();
      tick();
    } else if (!running && started !== null) {
      elapsed += performance.now() - started;
      started = null;
      clearTimeout(timer);
    }
  }
  document.addEventListener("visibilitychange", checkVisibility);
  new MutationObserver(checkVisibility).observe(curtain, {
    attributes: true,
    attributeFilter: ["hidden"],
  });
  slider.hidden = false;
  updateRoute();
  checkVisibility();
})();
