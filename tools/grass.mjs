// Erzeugt die freigestellten Gräser für die Parallaxe im Kopfbereich
// (assets/grass-front.svg, assets/grass-back.svg). Deterministisch (feste Seeds),
// horizontal kachelbar. Aufruf: node tools/grass.mjs
const rng = (seed) => {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    uniform: (lo, hi) => lo + (hi - lo) * next(),
    gauss: (mu, sigma) => mu + sigma * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
};

const f = (n) => n.toFixed(1);

const blades = (seed, W, H, n, hmin, hmax, wmin, wmax, colors, heads = 0) => {
  const r = rng(seed);
  const items = [];
  for (let i = 0; i < n; i += 1) {
    const h = H * (hmin + (hmax - hmin) * r.next() ** 1.6);
    items.push({ x: r.uniform(0, W), h, w: r.uniform(wmin, wmax), lean: r.gauss(0, h * 0.28), col: r.pick(colors) });
  }
  for (let i = 0; i < heads; i += 1) {
    const h = H * r.uniform(hmax * 0.8, hmax);
    items.push({ head: true, x: r.uniform(0, W), h, lean: r.gauss(0, h * 0.1), col: r.pick(colors) });
  }
  // Mischen, damit Rispen nicht alle obenauf liegen
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r.next() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  const out = [];
  const b = H + 6;
  items.forEach(({ head, x: x0, h, w, lean, col }) => {
    [-W, 0, W].forEach((dx) => {
      const x = x0 + dx;
      if (x < -80 || x > W + 80) return;
      const tx = x + lean;
      const ty = H - h;
      if (head) {
        out.push(`<path fill="none" stroke="url(#${col})" stroke-width="2.2" d="M${f(x)} ${b}Q${f(x + lean * 0.3)} ${f(H - h * 0.5)} ${f(tx)} ${f(ty)}"/>`);
        for (let k = 0; k < 5; k += 1) {
          const a = (k - 2) * 0.5;
          const cx = f(tx + a * 7);
          const cy = f(ty + 4 + Math.abs(a) * 6);
          out.push(`<ellipse fill="url(#${col})" cx="${cx}" cy="${cy}" rx="2.6" ry="${f((9 + (k % 2) * 4) / 2)}" transform="rotate(${Math.round(a * 35)} ${cx} ${cy})"/>`);
        }
        return;
      }
      // gebogener Halm: unten fast senkrecht, oben stärker geneigt
      out.push(
        `<path fill="url(#${col})" d="M${f(x - w / 2)} ${b}C${f(x - w * 0.45)} ${f(H - h * 0.45)} ${f(x + lean * 0.45 - w * 0.15)} ${f(H - h * 0.85)} ${f(tx)} ${f(ty)}` +
          `C${f(x + lean * 0.5 + w * 0.1)} ${f(H - h * 0.8)} ${f(x + w * 0.45)} ${f(H - h * 0.4)} ${f(x + w / 2)} ${b}Z"/>`,
      );
    });
  });
  return out;
};

const grad = (id, top, bottom) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;

const svg = (W, H, defs, body, { blur = 0, base }) => {
  const filter = blur ? `<filter id="b" x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="${blur}"/></filter>` : "";
  // Sockel mit weichem Übergang nach oben, damit keine harte Kante sichtbar ist
  const baseGrad = `<linearGradient id="base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${base[1]}" stop-opacity="0"/><stop offset="0.55" stop-color="${base[1]}"/></linearGradient>`;
  const rect = `<rect x="-10" y="${H - base[0] * 1.6}" width="${W + 20}" height="${base[0] * 1.6 + 10}" fill="url(#base)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}${baseGrad}${filter}</defs><g${blur ? ' filter="url(#b)"' : ""}>${rect}${body.join("")}</g></svg>`;
};

export const buildGrass = () => {
  const W = 1600;
  const front = svg(
    W,
    420,
    grad("a", "#5b7a3a", "#0f1a0c") + grad("c", "#486a2e", "#0c160a") + grad("d", "#6d8442", "#162412") + grad("e", "#3a5426", "#0a1208"),
    [...blades(7, W, 420, 300, 0.06, 0.9, 7, 20, ["a", "c", "d", "e"], 7), ...blades(8, W, 420, 260, 0.04, 0.32, 8, 22, ["c", "e"])],
    { base: [34, "#0c160a"] },
  );
  const back = svg(
    W,
    300,
    grad("a", "#8fa35c", "#2b3d20") + grad("c", "#a2ae68", "#34482a") + grad("d", "#7b9550", "#22331a"),
    blades(21, W, 300, 420, 0.1, 0.95, 7, 18, ["a", "c", "d"], 5),
    { blur: 2.2, base: [30, "#22331a"] },
  );
  return { front, back };
};

if (typeof process !== "undefined" && process.argv[1]?.endsWith("grass.mjs")) {
  const { writeFileSync } = await import("node:fs");
  const { front, back } = buildGrass();
  writeFileSync(new URL("../assets/grass-front.svg", import.meta.url), front);
  writeFileSync(new URL("../assets/grass-back.svg", import.meta.url), back);
  console.log("assets/grass-front.svg", front.length, "assets/grass-back.svg", back.length);
}
