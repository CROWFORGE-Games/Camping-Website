'use strict';

// node --test  (läuft auch in Camping-Website gegen lib/pricing.js)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');

const file = ['../pricing.js', '../lib/pricing.js'].map((p) => path.join(__dirname, p)).find((p) => fs.existsSync(p));
const Pricing = require(file);

const P = (key, label, amount, category, bookingOption) => ({ key, label, amount, category, unit: 'night', bookingOption, selectionValue: label });
const prices = [
  P('adult', 'Erwachsener ab 15 Jahre', 7.5, 'person', false),
  P('touristTaxAdult', 'Kurtaxe pro Erwachsenem', 3.5, 'person', false),
  P('child', 'Kind 5 bis 14 Jahre', 4.5, 'person', false),
  P('wohnmobil', 'Wohnmobil', 8.5, 'pitch', true),
  P('wohnwagen', 'Wohnwagen mit PKW', 8.5, 'pitch', true),
  P('transporter', 'Transporter / Bus', 7, 'pitch', true),
  P('pkw', 'Auto / Caddy', 4.5, 'pitch', true),
  P('motorrad', 'Motorrad', 3, 'pitch', true),
  P('zeltSmall', 'Zelt bis 4 Personen', 4, 'pitch', true),
  P('zeltLarge', 'Zelt ab 5 Personen', 6, 'pitch', true),
  P('hund', 'Hund', 3.5, 'pitch', true),
  P('strom', 'Strom pauschal', 4, 'pitch', false),
  P('umwelt', 'Umweltgebühr pro Nacht', 2, 'pitch', false),
  P('seeNight', 'Stellplätze am See Zuschlag pro Nacht', 2, 'surcharge', false),
  { ...P('seeWeek', 'Stellplätze am See Zuschlag ab einer Woche', 10, 'surcharge', false), unit: 'flat' },
  { ...P('oneNightHighSeason', 'Eine Nacht in der Hauptsaison Juli / August', 2, 'surcharge', false), unit: 'flat' },
];
const calc = (o) => Pricing.calculate({ prices, arrival: '2026-06-01', departure: '2026-06-04', adults: 2, ...o });
const amountOf = (r, key) => r.lines.filter((l) => l.key === key).reduce((s, l) => s + l.amount, 0);

test('Nächte: 0, negativ, ungültig → 0 €', () => {
  assert.equal(calc({ departure: '2026-06-01' }).total, 0);
  assert.equal(calc({ departure: '2026-05-30' }).total, 0);
  assert.equal(calc({ arrival: '', departure: '' }).total, 0);
  assert.equal(calc({ arrival: 'x' }).total, 0);
});

test('Nächte über Sommerzeit-Umstellung und Jahreswechsel', () => {
  assert.equal(Pricing.nightsBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(Pricing.nightsBetween('2026-10-24', '2026-10-26'), 2);
  assert.equal(Pricing.nightsBetween('2026-12-30', '2027-01-02'), 3);
  assert.equal(Pricing.nightsBetween('2028-02-28', '2028-03-01'), 2); // Schaltjahr
});

test('Grundpreis 2 Erwachsene, 3 Nächte: Person + Kurtaxe + Umweltgebühr', () => {
  const r = calc({});
  assert.equal(amountOf(r, 'adult'), 45);
  assert.equal(amountOf(r, 'touristTaxAdult'), 21);
  assert.equal(r.touristTax, 21);
  assert.equal(amountOf(r, 'umwelt'), 6);
  assert.equal(r.total, 72);
});

test('Kinder: <5 frei, 5–14 Kinderpreis, ≥15 Erwachsener + Kurtaxe, ohne Alter = Kinderpreis', () => {
  const r = calc({ children: 4, childrenAge: '3, 9, 15, 4' });
  assert.deepEqual(r.persons, { adults: 3, children: 1, freeChildren: 2 });
  assert.equal(amountOf(r, 'adult'), 3 * 3 * 7.5);
  assert.equal(amountOf(r, 'touristTaxAdult'), 3 * 3 * 3.5);
  assert.equal(amountOf(r, 'child'), 3 * 4.5);
  const noAge = calc({ children: 2, childrenAge: '' });
  assert.deepEqual(noAge.persons, { adults: 2, children: 2, freeChildren: 0 });
  const partial = calc({ children: 2, childrenAge: '3' });
  assert.deepEqual(partial.persons, { adults: 2, children: 1, freeChildren: 1 });
});

test('Alterseingabe: Kommas am Ende, Wörter, zu viele Angaben', () => {
  assert.deepEqual(Pricing.parseAges('4, 9,'), [4, 9]);
  assert.deepEqual(Pricing.parseAges(',,4  und 9 Jahre'), [4, 9]);
  assert.deepEqual(calc({ children: 1, childrenAge: '9, 3' }).persons, { adults: 2, children: 1, freeChildren: 0 });
  assert.deepEqual(calc({ children: 2, childrenAge: '9,' }).persons, { adults: 2, children: 2, freeChildren: 0 });
});

test('Fahrzeuge und Hunde mit Anzahl', () => {
  const r = calc({ extras: { hund: 2, wohnmobil: 1, pkw: 2 } });
  assert.equal(amountOf(r, 'hund'), 2 * 3 * 3.5);
  assert.equal(amountOf(r, 'wohnmobil'), 3 * 8.5);
  assert.equal(amountOf(r, 'pkw'), 2 * 3 * 4.5);
  assert.equal(calc({ extras: { hund: 99 } }).extras.hund, 20);
  assert.equal(calc({ extras: { hund: -1 } }).extras.hund, undefined);
});

test('Wohnwagen mit PKW: ein Auto inklusive, zweites kostet', () => {
  assert.equal(amountOf(calc({ extras: { wohnwagen: 1, pkw: 1 } }), 'pkw'), 0);
  assert.equal(amountOf(calc({ extras: { wohnwagen: 1, pkw: 2 } }), 'pkw'), 3 * 4.5);
  assert.equal(amountOf(calc({ pitchTypes: ['Wohnwagen mit PKW', 'Auto / Caddy'] }), 'pkw'), 0);
});

test('Alte Auswahl (pitchTypes) wird weiter verstanden, auch „2 × Hund“', () => {
  const r = calc({ pitchTypes: 'Wohnmobil, 2 × Hund' });
  assert.deepEqual(r.extras, { wohnmobil: 1, hund: 2 });
  assert.equal(calc({ pitchTypes: ['Unbekannt'] }).total, 72);
});

test('Strom nur wenn gewählt, pro Nacht', () => {
  assert.equal(amountOf(calc({}), 'strom'), 0);
  assert.equal(amountOf(calc({ electricity: true }), 'strom'), 12);
});

test('Seeplatz: <7 Nächte 2 €/Nacht, ab 7 pauschal 10 €', () => {
  assert.equal(amountOf(calc({ zone: 'see', departure: '2026-06-07' }), 'seeNight'), 12);
  assert.equal(amountOf(calc({ zone: 'Seeplatz', departure: '2026-06-08' }), 'seeWeek'), 10);
  assert.equal(amountOf(calc({ zone: 'see', departure: '2026-06-15' }), 'seeWeek'), 10);
  assert.equal(amountOf(calc({ zone: 'wiese1' }), 'seeNight'), 0);
});

test('Eine Nacht Juli/August: Zuschlag, sonst nicht', () => {
  const one = (a, d) => amountOf(calc({ arrival: a, departure: d }), 'oneNightHighSeason');
  assert.equal(one('2026-07-01', '2026-07-02'), 2);
  assert.equal(one('2026-08-31', '2026-09-01'), 2);
  assert.equal(one('2026-06-30', '2026-07-01'), 0);
  assert.equal(one('2026-07-10', '2026-07-12'), 0);
});

test('Rundung auf Cent, keine Float-Fehler', () => {
  const custom = prices.map((p) => (p.key === 'adult' ? { ...p, amount: 0.1 } : p));
  const r = Pricing.calculate({ prices: custom, arrival: '2026-06-01', departure: '2026-06-04', adults: 1 });
  assert.equal(amountOf(r, 'adult'), 0.3);
  assert.equal(Pricing.format(1234.5), '€ 1234,50');
});

test('Ohne Preise in der Datenbank: Standardpreise', () => {
  const r = Pricing.calculate({ arrival: '2026-06-01', departure: '2026-06-02', adults: 1 });
  assert.equal(r.total, 7.5 + 3.5 + 2);
});

test('Komplettbeispiel Familie am See, 7 Nächte', () => {
  const r = calc({
    departure: '2026-06-08', children: 2, childrenAge: '4, 10',
    extras: { wohnwagen: 1, pkw: 1, hund: 1 }, electricity: true, zone: 'see',
  });
  // 2×7×11 + 1×7×4,5 + 7×8,5 + 7×3,5 + 7×2 + 7×4 + 10
  assert.equal(r.total, 154 + 31.5 + 59.5 + 24.5 + 14 + 28 + 10);
});
