// Print only the part of the sheet the reader can see, including scrolled text.
function printSheet(panel, width, height) {
  const sheet = document.createElement("canvas");
  sheet.width = width;
  sheet.height = height;
  const ctx = sheet.getContext("2d");
  const bounds = panel.getBoundingClientRect();
  const surface = getComputedStyle(panel).backgroundColor;
  const range = document.createRange();
  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = "middle";

  function print(el) {
    const style = getComputedStyle(el);
    ctx.font = [style.fontWeight, style.fontSize, style.fontFamily].join(" ");
    ctx.fillStyle = style.color;
    ctx.letterSpacing = style.letterSpacing;
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      for (const match of node.data.matchAll(/\S+/g)) {
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const rect = range.getBoundingClientRect();
        if (rect.bottom < bounds.top || rect.top > bounds.bottom) continue;
        const word =
          style.textTransform === "uppercase"
            ? match[0].toUpperCase()
            : match[0];
        ctx.fillText(
          word,
          rect.left - bounds.left,
          rect.top - bounds.top + rect.height / 2,
          rect.width,
        );
      }
    }
  }

  panel.querySelectorAll("h2, .detail-meta, h3, p").forEach(print);
  for (const button of panel.querySelectorAll(".pill, .player")) {
    const r = button.getBoundingClientRect();
    ctx.fillStyle = getComputedStyle(button).backgroundColor;
    ctx.beginPath();
    ctx.roundRect(
      r.x - bounds.x,
      r.y - bounds.y,
      r.width,
      r.height,
      r.height / 2,
    );
    ctx.fill();
    print(button);
  }
  const header = panel.querySelector("form");
  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, width, header.offsetHeight);
  print(header.querySelector(".kicker"));
  print(header.querySelector("button"));
  return sheet;
}

// Irregular triangles share vertices, so adjoining folds stay connected.
function paperMesh(width, height) {
  const cols = 9,
    rows = 10;
  const points = [],
    faces = [];
  const jitter = () => Math.random() - 0.5;
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= cols; col++) {
      const x =
        ((col + (col && col < cols ? jitter() * 0.65 : 0)) / cols) * 2 - 1;
      const y =
        ((row + (row && row < rows ? jitter() * 0.65 : 0)) / rows) * 2 - 1;
      // Fold the perimeter behind the center, leaving uneven ridges on the ball.
      const r = Math.hypot(x, y);
      const angle = r * 2.28;
      const radius = Math.min(width, height) * (0.127 + jitter() * 0.052);
      const scale = (radius * Math.sin(angle)) / (r || 1);
      const point = {
        u: ((x + 1) * width) / 2,
        v: ((y + 1) * height) / 2,
        bx: x * scale,
        by: y * scale,
        bz: radius * Math.cos(angle),
        dx: jitter() * width * 0.135,
        dy: jitter() * height * 0.135,
        dz: jitter() * Math.min(width, height) * 0.24,
        lag: Math.random() * 0.17,
      };
      points.push(point);
      if (!row || !col) continue;
      const i = points.length - 1;
      const left = points[i - 1],
        top = points[i - cols - 1],
        corner = points[i - cols - 2];
      if ((col + row) % 2) faces.push([corner, top, left], [left, top, point]);
      else faces.push([corner, top, point], [corner, point, left]);
    }
  }
  return { points, faces };
}

// Affine map from the printed triangle to its new position on the folded sheet.
function drawFold(ctx, sheet, [a, b, c], amount) {
  const u = b.u - a.u,
    v = b.v - a.v,
    s = c.u - a.u,
    t = c.v - a.v;
  const det = u * t - v * s;
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z;
  const X = c.x - a.x,
    Y = c.y - a.y,
    Z = c.z - a.z;
  const nx = y * Z - z * Y,
    ny = z * X - x * Z,
    nz = x * Y - y * X;
  if (Math.abs(nz) < 0.1) return;
  const light =
    ((-0.46 * nx - 0.62 * ny + 0.63 * nz) * Math.sign(nz)) /
    Math.hypot(nx, ny, nz);
  const shade = amount * (light - 0.63);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.closePath();
  // A narrow underprint seals antialiased seams between the facets.
  ctx.strokeStyle = "#bdb7ad";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();
  ctx.save();
  ctx.transform(
    (x * t - X * v) / det,
    (y * t - Y * v) / det,
    (X * u - x * s) / det,
    (Y * u - y * s) / det,
    a.x,
    a.y,
  );
  ctx.drawImage(sheet, -a.u, -a.v);
  ctx.restore();
  ctx.fillStyle =
    shade < 0
      ? "rgba(33,25,20," + -shade * 0.41 + ")"
      : "rgba(255,255,252," + shade * 0.95 + ")";
  ctx.fill();
  ctx.restore();
}

async function tossPaper(dialog) {
  const panel = dialog.querySelector(".detail-panel");
  const width = panel.offsetWidth,
    height = panel.offsetHeight;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * 1.2);
  canvas.height = Math.round(height * 1.2);
  const ctx = canvas.getContext("2d");
  if (!ctx || !ctx.roundRect) return;
  const sheet = printSheet(panel, width, height);
  const { points, faces } = paperMesh(width, height);
  canvas.className = "paper-toss";
  canvas.setAttribute("aria-hidden", "true");
  dialog.append(canvas);
  dialog.classList.add("discarding");
  const start = performance.now();
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const depth = ([a, b, c]) => a.z + b.z + c.z;
  const lift = Math.min(innerHeight * 0.34, 290);
  const distance = innerWidth * 0.56 + width * 0.2;
  try {
    while (dialog.open && !document.hidden) {
      const ms = performance.now() - start;
      if (ms >= 900) break;
      const crush = clamp(ms / 440);
      const flight = clamp((ms - 430) / 470);
      const spin = flight * 4.8;
      const balance = Math.sin(crush * Math.PI);
      for (const p of points) {
        const f = clamp((crush - p.lag) / (1 - p.lag));
        const fold = f * f * (3 - 2 * f);
        const ridge = Math.sin(f * Math.PI);
        const px = (p.u - width / 2) * (1 - fold) + p.bx * fold + p.dx * ridge;
        const pz = p.bz * fold + p.dz * ridge;
        p.x = px * Math.cos(spin) + pz * Math.sin(spin);
        p.y = (p.v - height / 2) * (1 - fold) + p.by * fold + p.dy * ridge;
        p.z = pz * Math.cos(spin) - px * Math.sin(spin);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      faces.sort((a, b) => depth(a) - depth(b));
      const creases = clamp(crush * 4);
      for (const face of faces) drawFold(ctx, sheet, face, creases);
      const x = flight * distance - balance * 12;
      const y = 20 * crush - lift * (3.8 * flight - 4.4 * flight * flight);
      canvas.style.transform =
        "translate(" +
        x +
        "px," +
        y +
        "px) rotate(" +
        (-12 * crush + flight * 425) +
        "deg)";
      await new Promise(requestAnimationFrame);
    }
  } finally {
    canvas.remove();
  }
}
