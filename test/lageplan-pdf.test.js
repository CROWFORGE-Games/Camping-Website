const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createLageplanPdf, formatRange } = require('../lib/lageplan-pdf');

test('formatRange fasst Nummern zusammen', () => {
  assert.strictEqual(formatRange([3, 1, 2, 5, 7, 8]), '1–3, 5, 7–8');
  assert.strictEqual(formatRange([]), '');
});

test('Lageplan-PDF wird aus Vorlage und Stellplätzen erzeugt', async () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'lageplan.html'), 'utf8');
  const pitches = [
    { zone: 'see', number: 1, active: true },
    { zone: 'wiese1', number: 99, active: true }, // ohne Position -> Zonenmitte
    { zone: 'wiese2', number: 3, active: false },
  ];
  const doc = createLageplanPdf({ html, pitches, settings: { siteName: 'Test' } });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  await new Promise((resolve) => { doc.on('end', resolve); doc.end(); });
  const pdf = Buffer.concat(chunks);
  assert.ok(pdf.subarray(0, 5).toString() === '%PDF-');
  assert.ok(pdf.length > 100000);
});
