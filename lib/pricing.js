'use strict';

// KOPIE von Camping-App/pricing.js – Änderungen in beiden Repos gleich halten.

// Preisberechnung – EINE Quelle für App (Server + Browser) und Website (Server + Browser).
// Camping-Website/lib/pricing.js ist eine Kopie dieser Datei (Tests in test/pricing.test.js
// laufen in beiden Repos gegen ihre Kopie).
//
// Jede Preisposition trägt ihre Regel selbst (im Preis-Editor der App einstellbar):
//   charge  – Abrechnung: adultNight | childNight | personNight | unitNight | unitStay
//   when    – always (immer) | qty (beim Buchen, Menge) | check (beim Buchen, Häkchen) | info (nur Preisliste)
//   zones   – nur auf diesen Zonen (leer = überall), z. B. ['see']
//   minNights / maxNights – nur bei Aufenthalten ab/bis X Nächten
//   seasonFrom / seasonTo – 'MM-TT': pro Nacht nur Nächte im Zeitraum; einmalig, wenn eine Nacht darin liegt
//   includes – Schlüssel einer Position, die je Stück inklusive ist (Wohnwagen → PKW)
//   touristTax – Ortstaxe (für den Ortstaxe-Bericht)
//   ageFrom / ageTo – nur bei childNight: Kinder unter ageFrom frei, über ageTo zahlen als Erwachsene
//   active – false = ausgeblendet und nicht berechnet
// Alte Preis-Dokumente ohne Regel bekommen über normalizePrice() die bisherige Logik
// (Mathias bestätigt 2026-12-06): Kurtaxe je Erwachsenem/Nacht, Kinder <5 frei, 5–14 Kinderpreis,
// ≥15 Erwachsene, Umweltgebühr immer je Nacht, Strom per Häkchen je Nacht, Seeplatz <7 Nächte
// je Nacht / ab 7 Nächten pauschal, 1 Nacht Juli/August Zuschlag, PKW beim Wohnwagen inklusive.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pricing = factory();
}(typeof self !== 'undefined' ? self : this, () => {
  const CHARGES = {
    adultNight: 'pro Erwachsenem und Nacht',
    childNight: 'pro Kind und Nacht',
    personNight: 'pro Person und Nacht',
    unitNight: 'pro Nacht',
    unitStay: 'einmal pro Aufenthalt',
  };
  const WHEN = {
    always: 'immer',
    qty: 'beim Buchen wählbar (Anzahl)',
    check: 'beim Buchen wählbar (Häkchen)',
    info: 'nur in der Preisliste',
  };
  const GROUPS = { person: 'Personen', pitch: 'Platz & Fahrzeuge', extra: 'Zusätze', surcharge: 'Zuschläge & Gebühren' };
  const ZONES = { wiese1: 'Wiese 1', wiese2: 'Wiese 2', wiese3: 'Wiese 3', see: 'Seeplatz' };

  // Bisherige feste Regeln je Schlüssel (für Preis-Dokumente ohne eigene Regel)
  const LEGACY_RULES = {
    adult: { group: 'person', charge: 'adultNight', when: 'always' },
    touristTaxAdult: { group: 'person', charge: 'adultNight', when: 'always', touristTax: true },
    child: { group: 'person', charge: 'childNight', when: 'always', ageFrom: 5, ageTo: 14 },
    wohnwagen: { includes: 'pkw' },
    strom: { group: 'extra', charge: 'unitNight', when: 'check' },
    umwelt: { group: 'surcharge', charge: 'unitNight', when: 'always' },
    seeNight: { group: 'surcharge', charge: 'unitNight', when: 'always', zones: ['see'], maxNights: 6 },
    seeWeek: { group: 'surcharge', charge: 'unitStay', when: 'always', zones: ['see'], minNights: 7 },
    oneNightHighSeason: { group: 'surcharge', charge: 'unitStay', when: 'always', maxNights: 1, seasonFrom: '07-01', seasonTo: '08-31' },
  };
  const DEFAULT_PRICES = {
    adult: 7.5, touristTaxAdult: 3.5, child: 4.5, umwelt: 2, strom: 4,
    seeNight: 2, seeWeek: 10, oneNightHighSeason: 2,
  };
  const MAX_QTY = 20;

  const round2 = (n) => Math.round((Number(n) || 0) * 100 + Number.EPSILON) / 100;

  // Datum als reiner Kalendertag (UTC) – unabhängig von Zeitzone und Sommerzeit
  const dayNumber = (value) => {
    const m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return NaN;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000;
  };

  const nightsBetween = (arrival, departure) => {
    const a = dayNumber(arrival);
    const d = dayNumber(departure);
    if (Number.isNaN(a) || Number.isNaN(d)) return 0;
    return Math.max(0, d - a);
  };

  // „4, 9“, „4 und 9“, „4,9,“ → [4, 9]; leere Teile werden ignoriert
  const parseAges = (value) => String(value || '')
    .split(/[^\d]+/)
    .filter((s) => s !== '')
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 0 && n < 120);

  const toList = (value) => (Array.isArray(value) ? value : String(value || '').split(','))
    .map((s) => String(s).trim()).filter(Boolean);

  const qty = (n) => Math.max(0, Math.min(MAX_QTY, Math.floor(Number(n) || 0)));
  const intOrNull = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) || Number(v) <= 0
    ? null : Math.floor(Number(v)));
  const mmdd = (v) => {
    const m = String(v || '').trim().match(/^(\d{1,2})[-.](\d{1,2})$/);
    if (!m) return '';
    const month = Number(m[1]); const day = Number(m[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return '';
    return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };
  // 'TT.MM' (Anzeige) ↔ 'MM-TT' (gespeichert)
  const seasonToDisplay = (v) => (v ? `${v.slice(3, 5)}.${v.slice(0, 2)}.` : '');
  const seasonFromDisplay = (v) => {
    const m = String(v || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.?$/);
    return m ? mmdd(`${m[2]}-${m[1]}`) : mmdd(v);
  };

  const fmt = (n) => `€ ${round2(n).toFixed(2).replace('.', ',')}`;

  // Preis-Dokument (auch alte) → vollständige Regel
  const normalizePrice = (p = {}) => {
    const key = String(p.key || '');
    const legacy = LEGACY_RULES[key] || {};
    const hasRule = typeof p.charge === 'string' && CHARGES[p.charge];
    let base;
    if (hasRule) base = {};
    else if (legacy.charge) base = legacy;
    else if (p.category === 'person') base = { group: 'person', charge: 'personNight', when: 'always' };
    else if (p.bookingOption === true || (p.bookingOption === undefined && p.category === 'pitch')) {
      base = { group: 'pitch', charge: p.unit === 'flat' ? 'unitStay' : 'unitNight', when: 'qty', ...legacy };
    } else base = { group: p.category === 'surcharge' ? 'surcharge' : 'extra', charge: p.unit === 'flat' ? 'unitStay' : 'unitNight', when: 'info' };
    const r = { ...base, ...(hasRule ? p : { ...p, ...base }) };
    const charge = CHARGES[r.charge] ? r.charge : 'unitNight';
    const out = {
      key,
      label: String(p.label || key).trim(),
      labelEn: String(p.labelEn || '').trim(),
      amount: round2(Number(p.amount) || 0),
      group: GROUPS[r.group] ? r.group : (charge.endsWith('Night') && charge !== 'unitNight' ? 'person' : 'extra'),
      charge,
      when: WHEN[r.when] ? r.when : 'always',
      zones: toList(r.zones).map((z) => z.toLowerCase()).filter((z) => /^[a-z0-9_-]{1,30}$/.test(z)),
      minNights: intOrNull(r.minNights),
      maxNights: intOrNull(r.maxNights),
      seasonFrom: mmdd(r.seasonFrom),
      seasonTo: mmdd(r.seasonTo),
      includes: String(r.includes || '').trim(),
      touristTax: Boolean(r.touristTax),
      active: r.active !== false,
      selectionValue: String(p.selectionValue || p.label || key).trim(),
    };
    if (!out.seasonFrom || !out.seasonTo) { out.seasonFrom = ''; out.seasonTo = ''; }
    if (charge === 'childNight') {
      out.ageFrom = Number.isFinite(Number(r.ageFrom)) && r.ageFrom !== '' && r.ageFrom !== null ? Math.max(0, Math.floor(Number(r.ageFrom))) : 5;
      out.ageTo = Number.isFinite(Number(r.ageTo)) && r.ageTo !== '' && r.ageTo !== null ? Math.max(out.ageFrom, Math.floor(Number(r.ageTo))) : 14;
    }
    // Für ältere Programmteile, die noch category/unit/bookingOption lesen
    out.category = out.group === 'person' ? 'person' : out.group === 'surcharge' ? 'surcharge' : (out.when === 'info' ? 'misc' : 'pitch');
    out.unit = out.charge === 'unitStay' ? 'flat' : 'night';
    out.bookingOption = out.when === 'qty' || out.when === 'check';
    return out;
  };
  const normalizePrices = (prices) => (Array.isArray(prices) ? prices : []).map(normalizePrice);

  // Für den Editor: Eingaben säubern, Schlüssel eindeutig, Beträge prüfen
  const sanitizePrices = (incoming) => {
    const seen = new Set();
    const errors = [];
    const out = [];
    (Array.isArray(incoming) ? incoming : []).slice(0, 200).forEach((raw, i) => {
      let key = String(raw.key || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
      if (!key) key = `p${Date.now().toString(36)}${i}`;
      if (seen.has(key)) return;
      seen.add(key);
      const p = normalizePrice({ ...raw, key });
      p.label = p.label.slice(0, 120); p.labelEn = p.labelEn.slice(0, 120);
      if (!String(raw.label || '').trim()) errors.push(`Position ${i + 1}: Bezeichnung fehlt.`);
      const amount = Number(raw.amount);
      if (!Number.isFinite(amount) || amount < 0 || amount > 10000) errors.push(`„${p.label}“: Betrag ungültig.`);
      if (p.minNights && p.maxNights && p.minNights > p.maxNights) errors.push(`„${p.label}“: „ab Nächten“ ist größer als „bis Nächte“.`);
      if ((raw.seasonFrom || raw.seasonTo) && !p.seasonFrom) errors.push(`„${p.label}“: Zeitraum unvollständig (TT.MM.).`);
      out.push(p);
    });
    return { prices: out, errors };
  };

  const isBookingOption = (p) => {
    const n = normalizePrice(p);
    return n.active && (n.when === 'qty' || n.when === 'check');
  };

  // Auswahl normalisieren → { [priceKey]: Anzahl }.
  // extras (neu): { hund: 2, pkw: 1 } · pitchTypes (alt): ['Wohnmobil', 'Hund'] = je 1
  const resolveExtras = ({ extras, pitchTypes, prices, electricity }) => {
    const options = normalizePrices(prices).filter((p) => p.active && (p.when === 'qty' || p.when === 'check'));
    const byAny = (sel) => options.find((p) => p.key === sel || p.selectionValue === sel || p.label === sel);
    const out = {};
    const put = (p, n) => { const c = p.when === 'check' ? Math.min(1, qty(n)) : qty(n); if (c > 0) out[p.key] = Math.max(out[p.key] || 0, c); };
    if (extras && typeof extras === 'object' && !Array.isArray(extras) && Object.keys(extras).length) {
      Object.entries(extras).forEach(([k, n]) => { const p = byAny(k); if (p) put(p, n); });
    } else {
      toList(pitchTypes).forEach((sel) => {
        const m = sel.match(/^(\d+)\s*[×x]\s*(.+)$/i); // „2 × Hund“
        const p = byAny(m ? m[2].trim() : sel);
        if (p) put(p, m ? m[1] : 1);
      });
    }
    // altes Feld electricity → Häkchen „strom“
    if (electricity === true || electricity === 'true') { const p = byAny('strom'); if (p) put(p, 1); }
    return out;
  };

  // Für Anzeige/Speicherung: { hund: 2, wohnmobil: 1 } → „Wohnmobil, 2 × Hund“
  const describeExtras = (extras, prices) => Object.entries(extras || {})
    .filter(([, n]) => qty(n) > 0)
    .map(([k, n]) => {
      const p = (prices || []).find((x) => x.key === k);
      const label = p ? (p.selectionValue || p.label) : k;
      return qty(n) > 1 ? `${qty(n)} × ${label}` : label;
    })
    .join(', ');

  const inSeason = (day, from, to) => {
    const d = new Date(day * 86400000);
    const v = `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    return from <= to ? v >= from && v <= to : v >= from || v <= to; // über Jahreswechsel
  };

  // Regel in einem Satz (für Editor und Preisliste)
  const describeRule = (raw) => {
    const p = normalizePrice(raw);
    const parts = [CHARGES[p.charge]];
    if (p.when !== 'always') parts.push(WHEN[p.when]);
    if (p.zones.length) parts.push(`nur ${p.zones.map((z) => ZONES[z] || z).join(', ')}`);
    if (p.minNights && p.maxNights) parts.push(p.minNights === p.maxNights ? `nur bei ${p.minNights} ${p.minNights === 1 ? 'Nacht' : 'Nächten'}` : `bei ${p.minNights}–${p.maxNights} Nächten`);
    else if (p.minNights) parts.push(`ab ${p.minNights} ${p.minNights === 1 ? 'Nacht' : 'Nächten'}`);
    else if (p.maxNights) parts.push(`bis ${p.maxNights} ${p.maxNights === 1 ? 'Nacht' : 'Nächte'}`);
    if (p.seasonFrom) parts.push(`${seasonToDisplay(p.seasonFrom)}–${seasonToDisplay(p.seasonTo)}`);
    if (p.charge === 'childNight') parts.push(`Alter ${p.ageFrom}–${p.ageTo}, jünger frei, älter = Erwachsene`);
    if (p.includes) parts.push('inkl. 1 × ' + p.includes);
    if (p.touristTax) parts.push('Ortstaxe');
    if (!p.active) parts.push('ausgeblendet');
    return parts.join(' · ');
  };

  /**
   * @returns {{ nights, total, touristTax, persons: {adults, children, freeChildren}, extras, lines: Array<{key, label, qty, nights, amount}> }}
   */
  const calculate = ({
    arrival, departure, adults = 0, children = 0, childrenAge = '',
    pitchTypes = [], extras = null, electricity = false, zone = '', prices = [],
  } = {}) => {
    // Ohne gespeicherte Preise (z. B. Datenbank nicht erreichbar): Grundpreise
    const source = Array.isArray(prices) && prices.length ? prices
      : Object.entries(DEFAULT_PRICES).map(([key, amount]) => ({ key, amount, label: key, ...LEGACY_RULES[key] }));
    const list = normalizePrices(source).filter((p) => p.active);
    const nights = nightsBetween(arrival, departure);
    const lines = [];
    const empty = { nights: 0, total: 0, touristTax: 0, persons: { adults: 0, children: 0, freeChildren: 0 }, extras: {}, lines };
    if (nights <= 0) return empty;
    const start = dayNumber(arrival);
    const nl = (n) => `${n} ${n === 1 ? 'Nacht' : 'Nächte'}`;

    // Personen: Altersgrenzen aus der (ersten) Kinder-Position
    const childRule = list.find((p) => p.charge === 'childNight') || { ageFrom: 5, ageTo: 14 };
    const nChildrenDeclared = qty(children);
    const ages = parseAges(childrenAge).slice(0, nChildrenDeclared);
    const olderAsAdults = ages.filter((a) => a > childRule.ageTo).length;
    const freeChildren = ages.filter((a) => a < childRule.ageFrom).length;
    const payingChildren = nChildrenDeclared - olderAsAdults - freeChildren;
    const nAdults = Math.max(0, Math.floor(Number(adults) || 0)) + olderAsAdults;
    const persons = { adult: nAdults, child: payingChildren, person: nAdults + payingChildren };

    const chosen = resolveExtras({ extras, pitchTypes, prices: source, electricity });
    const z = String(zone || '').trim().toLowerCase();
    const zoneKey = z.startsWith('see') || z.startsWith('lake') ? 'see' : z.replace(/\s+/g, '');
    let touristTax = 0;

    list.forEach((p) => {
      if (p.when === 'info' || !p.amount) return;
      if (p.zones.length && !p.zones.some((x) => zoneKey.startsWith(x))) return;
      if (p.minNights && nights < p.minNights) return;
      if (p.maxNights && nights > p.maxNights) return;
      let seasonNights = nights;
      if (p.seasonFrom) {
        seasonNights = 0;
        for (let i = 0; i < nights; i += 1) if (inSeason(start + i, p.seasonFrom, p.seasonTo)) seasonNights += 1;
        if (!seasonNights) return;
      }
      let units = p.when === 'always' ? 1 : (chosen[p.key] || 0);
      // „inklusive“: z. B. je Wohnwagen ist ein PKW frei
      list.forEach((o) => { if (o.includes === p.key && chosen[o.key]) units = Math.max(0, units - chosen[o.key]); });
      if (!units) return;
      const perPerson = { adultNight: persons.adult, childNight: persons.child, personNight: persons.person }[p.charge];
      const count = perPerson === undefined ? units : perPerson * units;
      if (!count) return;
      const perNight = p.charge !== 'unitStay';
      const amount = round2(count * p.amount * (perNight ? seasonNights : 1));
      const label = `${perPerson !== undefined || count > 1 ? `${count} × ` : ''}${p.label}${perNight ? ` × ${nl(seasonNights)}` : ''}`;
      lines.push({ key: p.key, label, qty: count, nights: perNight ? seasonNights : nights, amount, touristTax: p.touristTax, group: p.group });
      if (p.touristTax) touristTax += amount;
    });
    if (freeChildren) {
      const at = lines.findIndex((l) => l.group !== 'person');
      lines.splice(at === -1 ? lines.length : at, 0, { key: 'childFree', label: `${freeChildren} Kind${freeChildren === 1 ? '' : 'er'} unter ${childRule.ageFrom} Jahren`, qty: freeChildren, nights, amount: 0, group: 'person' });
    }

    const total = round2(lines.reduce((sum, l) => sum + l.amount, 0));
    return { nights, total, touristTax: round2(touristTax), persons: { adults: nAdults, children: payingChildren, freeChildren }, extras: chosen, lines };
  };

  // Versions-Token der Preisliste (gleich in Browser und Server) – erkennt gleichzeitiges Bearbeiten
  const versionOf = (prices) => {
    const text = JSON.stringify(normalizePrices(prices));
    let h = 5381;
    for (let i = 0; i < text.length; i += 1) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
    return `${text.length.toString(36)}-${h.toString(36)}`;
  };

  return {
    versionOf, calculate, nightsBetween, format: fmt, round2, parseAges, resolveExtras, describeExtras, isBookingOption,
    normalizePrice, normalizePrices, sanitizePrices, describeRule, seasonToDisplay, seasonFromDisplay,
    CHARGES, WHEN, GROUPS, ZONES, DEFAULT_PRICES,
  };
}));
