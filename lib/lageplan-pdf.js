'use strict';
// Lageplan als PDF (A4 hoch), erzeugt aus denselben Daten wie der Live-Lageplan:
// Luftbild, Zonen-Umrisse und Hinweise aus lageplan.html, Zonen-Ausschnitte aus
// script.js, Stellplatz-Positionen aus den Vorlagen + Firestore (content.applyContent),
// aktive Stellplätze aus Firestore. Belegung steht bewusst nicht drin (ändert sich täglich).

const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const ROOT = path.join(__dirname, '..');
const MAP_W = 1028;
const MAP_H = 552;
const WEB_MAP_PX = 852; // Breite der Desktop-Karte, Bezug für Hinweis-Schildchen
const ZONES = [
  { zone: 'see', title: 'Seeplätze' },
  { zone: 'wiese1', title: 'Wiese 1' },
  { zone: 'wiese2', title: 'Wiese 2' },
  { zone: 'wiese3', title: 'Wiese 3' },
];
const COLORS = {
  ink: '#163039',
  soft: '#5b6b70',
  forest: '#3f5d4f',
  sand: '#ddb684',
  zone: '#e8f5dc',
  lake: '#bfe6f5',
  paper: '#faf7f1',
};

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const parseBoxes = (script) => {
  const block = script.match(/const ZONE_MAP_BOXES = \{([\s\S]*?)\};/);
  if (!block) throw new Error('ZONE_MAP_BOXES nicht gefunden');
  const boxes = {};
  for (const m of block[1].matchAll(/(\w+):\s*\{\s*x:\s*([\d.]+),\s*y:\s*([\d.]+),\s*w:\s*([\d.]+),\s*h:\s*([\d.]+)\s*\}/g)) {
    boxes[m[1]] = { x: +m[2], y: +m[3], w: +m[4], h: +m[5] };
  }
  return boxes;
};

const parsePolygons = (html) => {
  const polys = {};
  for (const m of html.matchAll(/<polygon class="zone-shape[^"]*" data-zone="(\w+)"[^>]*points="([^"]+)"/g)) {
    polys[m[1]] = m[2].trim().split(/\s+/).map((pair) => pair.split(',').map(Number));
  }
  return polys;
};

const parseLandmarks = (html) =>
  [...html.matchAll(/class="zone-landmark" style="left: ([\d.]+)%; top: ([\d.]+)%;">([^<]+)</g)].map((m) => ({
    x: (+m[1] / 100) * MAP_W,
    y: (+m[2] / 100) * MAP_H,
    label: m[3].trim(),
  }));

const parsePositions = (html) => {
  const positions = {};
  for (const t of html.matchAll(/<template id="pitch-template-(\w+)">([\s\S]*?)<\/template>/g)) {
    positions[t[1]] = {};
    for (const b of t[2].matchAll(/data-pitch-number="(\d+)" style="left: ([\d.]+)%; top: ([\d.]+)%/g)) {
      positions[t[1]][b[1]] = { left: +b[2], top: +b[3] };
    }
  }
  return positions;
};

const centroid = (poly) => [
  poly.reduce((s, p) => s + p[0], 0) / poly.length,
  poly.reduce((s, p) => s + p[1], 0) / poly.length,
];

const formatRange = (numbers) => {
  if (!numbers.length) return '';
  const sorted = [...numbers].sort((a, b) => a - b);
  const parts = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (const n of sorted.slice(1).concat([Infinity])) {
    if (n === prev + 1) { prev = n; continue; }
    parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = n;
    prev = n;
  }
  return parts.join(', ');
};

// Weltkoordinaten (1028x552) aller aktiven Stellplätze je Zone
const buildPitchPoints = ({ boxes, polygons, positions, pitches }) => {
  const result = {};
  ZONES.forEach(({ zone }) => {
    const box = boxes[zone];
    if (!box) return;
    const numbers = pitches.filter((p) => p.zone === zone && p.active !== false).map((p) => Number(p.number)).sort((a, b) => a - b);
    const [cx, cy] = polygons[zone] ? centroid(polygons[zone]) : [box.x + box.w / 2, box.y + box.h / 2];
    let fallbackIndex = 0;
    result[zone] = numbers.map((number) => {
      const pos = positions[zone] && positions[zone][String(number)];
      if (pos) return { number, x: box.x + (box.w * pos.left) / 100, y: box.y + (box.h * pos.top) / 100 };
      const offset = (fallbackIndex++ % 5) * 6;
      return { number, x: cx + offset, y: cy + offset };
    });
  });
  return result;
};

// Statische TTF-Instanzen der Website-Schriften (variable woff2 kann pdfkit nicht einbetten)
const registerFonts = (doc) => {
  try {
    doc.registerFont('body', path.join(ROOT, 'assets/fonts/pdf/sora-400.ttf'));
    doc.registerFont('bold', path.join(ROOT, 'assets/fonts/pdf/sora-600.ttf'));
    doc.registerFont('title', path.join(ROOT, 'assets/fonts/pdf/cormorant-600.ttf'));
    return { body: 'body', bold: 'bold', title: 'title' };
  } catch (_error) {
    return { body: 'Helvetica', bold: 'Helvetica-Bold', title: 'Times-Bold' };
  }
};

// Zeichnet einen Ausschnitt (Weltkoordinaten) des Luftbilds in ein Rechteck der Seite.
const drawMap = (doc, image, view, rect, draw) => {
  const scale = rect.w / view.w;
  doc.save();
  doc.roundedRect(rect.x, rect.y, rect.w, rect.h, 8).clip();
  doc.image(image, rect.x - view.x * scale, rect.y - view.y * scale, { width: MAP_W * scale });
  const toPage = (x, y) => [rect.x + (x - view.x) * scale, rect.y + (y - view.y) * scale];
  draw({ scale, toPage });
  doc.restore();
};

const drawPolygon = (doc, poly, toPage, color, scale, dim = false) => {
  const pts = poly.map(([x, y]) => toPage(x, y));
  if (dim) {
    doc.save();
    doc.rect(-1000, -1000, 4000, 4000);
    doc.polygon(...pts);
    doc.fillOpacity(0.38).fill('#0b1f26', 'even-odd');
    doc.restore();
  }
  doc.save();
  doc.polygon(...pts).lineWidth(Math.max(1.2, 1.6 * Math.min(scale, 1.6))).dash(4, { space: 3 }).strokeOpacity(0.95).stroke(color);
  doc.restore();
};

const drawPitch = (doc, fonts, x, y, number, radius) => {
  doc.save();
  doc.circle(x, y, radius).fillOpacity(1).fill('#ffffff');
  doc.circle(x, y, radius).lineWidth(Math.max(0.8, radius * 0.16)).stroke(COLORS.forest);
  const size = radius * (String(number).length > 1 ? 1.0 : 1.15);
  doc.font(fonts.bold).fontSize(size).fillColor(COLORS.ink);
  const w = doc.widthOfString(String(number));
  doc.text(String(number), x - w / 2, y - size * 0.62, { lineBreak: false });
  doc.restore();
};

const drawPill = (doc, fonts, cx, cy, lines, { size = 9, dark = false } = {}) => {
  doc.save();
  doc.font(fonts.bold);
  const widths = lines.map((l) => { doc.fontSize(l.size || size); return doc.widthOfString(l.text); });
  const w = Math.max(...widths) + size * 1.6;
  const h = lines.reduce((s, l) => s + (l.size || size) * 1.3, 0) + size * 0.7;
  doc.roundedRect(cx - w / 2, cy - h / 2, w, h, Math.min(h / 2, 9)).fillOpacity(dark ? 0.85 : 0.94).fill(dark ? '#0f2f38' : COLORS.paper);
  let y = cy - h / 2 + size * 0.45;
  lines.forEach((l, i) => {
    doc.fontSize(l.size || size).fillOpacity(1).fillColor(l.color || (dark ? '#f4efe6' : COLORS.ink));
    doc.text(l.text, cx - widths[i] / 2, y, { lineBreak: false });
    y += (l.size || size) * 1.3;
  });
  doc.restore();
};

// Hinweis-Schild wie im Web: Position = Mitte des Schilds, Punkt links darin.
const drawLandmark = (doc, fonts, x, y, label, k) => {
  const size = 11.2 * k;
  doc.save();
  doc.font(fonts.bold).fontSize(size);
  const textW = doc.widthOfString(label);
  const padL = 6.4 * k;
  const dot = 8 * k;
  const gap = 5.6 * k;
  const padR = 8.8 * k;
  const w = padL + dot + gap + textW + padR;
  const h = size * 1.25 + 7 * k;
  doc.roundedRect(x - w / 2, y - h / 2, w, h, h / 2).fillOpacity(0.85).fill('#0f2f38');
  doc.circle(x - w / 2 + padL + dot / 2, y, dot / 2).fillOpacity(1).fill(COLORS.sand);
  doc.fillColor('#f4efe6').text(label, x - w / 2 + padL + dot + gap, y - size * 0.62, { lineBreak: false });
  doc.restore();
};

const header = (doc, fonts, { title, subtitle, margin }) => {
  doc.font(fonts.title).fontSize(26).fillColor(COLORS.ink).text(title, margin, margin - 6, { lineBreak: false });
  doc.font(fonts.body).fontSize(9.5).fillColor(COLORS.soft).text(subtitle, margin, margin + 26, { lineBreak: false });
};

const footer = (doc, fonts, { settings, margin, page, pages }) => {
  const y = doc.page.height - margin + 6;
  const contact = [settings.siteName, settings.bookingPhone, settings.bookingRecipientEmail].filter(Boolean).join('  ·  ');
  doc.font(fonts.body).fontSize(7.5).fillColor(COLORS.soft);
  doc.text(contact, margin, y, { lineBreak: false });
  const right = `Luftbild: basemap.at, CC BY 4.0  ·  Seite ${page}/${pages}`;
  doc.text(right, doc.page.width - margin - doc.widthOfString(right), y, { lineBreak: false });
};

const createLageplanPdf = ({ html, pitches, settings = {}, generatedAt = new Date() }) => {
  const script = read('script.js');
  const boxes = parseBoxes(script);
  const polygons = parsePolygons(html);
  const landmarks = parseLandmarks(html);
  const positions = parsePositions(html);
  const points = buildPitchPoints({ boxes, polygons, positions, pitches });
  const image = path.join(ROOT, 'assets/lageplan-luftbild.jpg');
  const dateText = generatedAt.toLocaleDateString('de-AT', { timeZone: 'Europe/Vienna', day: '2-digit', month: '2-digit', year: 'numeric' });

  const doc = new PDFDocument({
    size: 'A4',
    layout: 'portrait',
    margin: 0,
    info: { Title: `Lageplan ${settings.siteName || ''}`.trim(), Author: settings.siteName || '' },
  });
  const fonts = registerFonts(doc);
  const margin = 36;
  const contentW = doc.page.width - margin * 2;

  // ── Seite 1: Übersicht ──────────────────────────────────────────────────
  header(doc, fonts, { title: 'Lageplan', subtitle: `${settings.siteName || ''} · Stand ${dateText}`, margin });
  const overview = { x: 0, y: 0, w: MAP_W, h: MAP_H };
  const mapRect = { x: margin, y: margin + 50, w: contentW, h: contentW * (MAP_H / MAP_W) };
  drawMap(doc, image, overview, mapRect, ({ scale, toPage }) => {
    ZONES.forEach(({ zone }) => polygons[zone] && drawPolygon(doc, polygons[zone], toPage, zone === 'see' ? COLORS.lake : COLORS.zone, scale));
    const k = mapRect.w / WEB_MAP_PX;
    landmarks.forEach((lm) => { const [x, y] = toPage(lm.x, lm.y); drawLandmark(doc, fonts, x, y, lm.label, k); });
    ZONES.forEach(({ zone, title }) => {
      if (!polygons[zone]) return;
      const poly = polygons[zone];
      const xs = poly.map((p) => p[0]);
      const ys = poly.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      // Schild oberhalb der Zone, bei Wiese 2 unterhalb (wie im Web)
      const below = zone === 'wiese2';
      const [x, y] = toPage(cx, below ? Math.max(...ys) + 22 : Math.min(...ys) - 22);
      drawPill(doc, fonts, x, y, [
        { text: title, size: 9 },
        { text: `Plätze ${formatRange((points[zone] || []).map((p) => p.number))}`, size: 6.5, color: COLORS.forest },
      ], { size: 9 });
    });
    doc.font(fonts.title).fontSize(15).fillColor('#ffffff').fillOpacity(0.9);
    const [lx, ly] = toPage(1000, 210);
    doc.save().rotate(90, { origin: [lx, ly] }).text('Thiersee', lx, ly, { lineBreak: false }).restore();
  });

  // Legende / Übersichtstabelle
  let y = mapRect.y + mapRect.h + 22;
  doc.font(fonts.bold).fontSize(12).fillColor(COLORS.ink).text('Zonen und Stellplätze', margin, y);
  y += 22;
  const colW = contentW / 2;
  ZONES.forEach(({ zone, title }, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = margin + col * colW;
    const yy = y + row * 44;
    const list = points[zone] || [];
    doc.save();
    doc.roundedRect(x, yy, colW - 10, 36, 8).fill(zone === 'see' ? '#eaf6fb' : '#eef5e8');
    doc.restore();
    doc.font(fonts.bold).fontSize(10).fillColor(COLORS.ink).text(title, x + 12, yy + 7, { lineBreak: false });
    doc.font(fonts.body).fontSize(8).fillColor(COLORS.soft)
      .text(`${list.length} Stellplätze · Nr. ${formatRange(list.map((p) => p.number))}`, x + 12, yy + 21, { lineBreak: false, width: colW - 34, ellipsis: true });
  });
  y += 2 * 44 + 10;
  doc.font(fonts.body).fontSize(8.5).fillColor(COLORS.soft);
  doc.text('WC / Duschen und Hiasen-Hof sind auf dem Plan markiert. Freie Plätze und Buchung: siehe Lageplan auf der Website. Die Detailansicht aller Plätze finden Sie auf Seite 2.', margin, y, { width: contentW, lineGap: 2 });
  footer(doc, fonts, { settings, margin, page: 1, pages: 2 });

  // ── Seite 2: Zonen im Detail ─────────────────────────────────────────────
  doc.addPage({ size: 'A4', layout: 'portrait', margin: 0 });
  header(doc, fonts, { title: 'Stellplätze im Detail', subtitle: 'Nummern wie bei der Buchung', margin });

  const viewFor = (zone, aspect) => {
    const poly = polygons[zone] || [];
    const xs = poly.map((p) => p[0]).concat((points[zone] || []).map((p) => p.x));
    const ys = poly.map((p) => p[1]).concat((points[zone] || []).map((p) => p.y));
    const pad = 12;
    let x0 = Math.min(...xs) - pad;
    let x1 = Math.max(...xs) + pad;
    let y0 = Math.min(...ys) - pad;
    let y1 = Math.max(...ys) + pad;
    // auf das Seitenverhältnis des Rahmens erweitern
    const w = x1 - x0;
    const h = y1 - y0;
    if (w / h < aspect) { const nw = h * aspect; x0 -= (nw - w) / 2; x1 = x0 + nw; } else { const nh = w / aspect; y0 -= (nh - h) / 2; y1 = y0 + nh; }
    // im Luftbild bleiben (kein grauer Rand)
    const vw = x1 - x0;
    const vh = y1 - y0;
    x0 = Math.max(0, Math.min(MAP_W - vw, x0));
    y0 = Math.max(0, Math.min(MAP_H - vh, y0));
    return { x: x0, y: y0, w: vw, h: vh };
  };

  const drawZoneDetail = (zone, title, rect) => {
    doc.font(fonts.bold).fontSize(11).fillColor(COLORS.ink).text(title, rect.x, rect.y - 16, { lineBreak: false });
    const view = viewFor(zone, rect.w / rect.h);
    drawMap(doc, image, view, rect, ({ scale, toPage }) => {
      if (polygons[zone]) drawPolygon(doc, polygons[zone], toPage, zone === 'see' ? COLORS.lake : COLORS.zone, scale, true);
      const radius = Math.max(7, Math.min(9.5, 5 * scale));
      (points[zone] || []).forEach((p) => { const [x, y] = toPage(p.x, p.y); drawPitch(doc, fonts, x, y, p.number, radius); });
    });
  };

  const top = margin + 66;
  const seeRect = { x: margin, y: top, w: contentW, h: contentW / 1.75 };
  drawZoneDetail('see', 'Seeplätze', seeRect);
  const rowY = seeRect.y + seeRect.h + 34;
  const gap = 12;
  const rowH = doc.page.height - margin - 16 - rowY;
  // Wiese 1 ist breiter, Wiese 2 und 3 schmal und hoch
  const shares = [['wiese1', 'Wiese 1', 0.44], ['wiese2', 'Wiese 2', 0.28], ['wiese3', 'Wiese 3', 0.28]];
  let x = margin;
  shares.forEach(([zone, title, share]) => {
    const w = (contentW - 2 * gap) * share;
    drawZoneDetail(zone, title, { x, y: rowY, w, h: rowH });
    x += w + gap;
  });
  footer(doc, fonts, { settings, margin, page: 2, pages: 2 });

  return doc;
};

module.exports = { createLageplanPdf, formatRange };
