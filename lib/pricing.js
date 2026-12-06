'use strict';

// KOPIE von Camping-App/pricing.js – Änderungen in beiden Repos gleich halten.

// Preisberechnung – EINE Quelle für App (Server + Browser) und Website (Server + Browser).
// Camping-Website/lib/pricing.js ist eine Kopie dieser Datei (Tests in test/pricing.test.js
// laufen in beiden Repos gegen ihre Kopie).
//
// Regeln (Preisliste „Preise pro Tag/Übernachtung“, bestätigt von Mathias 2026-12-06):
// - Erwachsene ab 15 Jahre: Personenpreis + Kurtaxe je Nacht. Kinder mit Altersangabe ≥ 15
//   zählen als Erwachsene. Kinder 5–14: Kinderpreis. Kinder unter 5: frei.
//   Kinder ohne Altersangabe: Kinderpreis.
// - Fahrzeuge/Zelt/Hund: Preis × Anzahl × Nächte. „Auto / Caddy“ ist bei „Wohnwagen mit PKW“
//   für ein Auto inklusive.
// - Umweltgebühr: pro Stellplatz und Nacht, immer.
// - Strom: pro Nacht, nur wenn gewählt.
// - Seeplatz: < 7 Nächte 2 €/Nacht, ab 7 Nächten pauschal 10 €.
// - Genau 1 Nacht im Juli/August: Zuschlag pauschal.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pricing = factory();
}(typeof self !== 'undefined' ? self : this, () => {
  const DEFAULT_PRICES = {
    adult: 7.5, touristTaxAdult: 3.5, child: 4.5, umwelt: 2, strom: 4,
    seeNight: 2, seeWeek: 10, oneNightHighSeason: 2,
  };
  const DEFAULT_LABELS = {
    adult: 'Erwachsener ab 15 Jahre', touristTaxAdult: 'Kurtaxe pro Erwachsenem', child: 'Kind 5 bis 14 Jahre',
    umwelt: 'Umweltgebühr', strom: 'Strom', seeNight: 'Seeplatz-Zuschlag', seeWeek: 'Seeplatz-Zuschlag ab einer Woche',
    oneNightHighSeason: 'Eine Nacht in der Hauptsaison Juli / August',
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

  const touchesHighSeason = (arrival, nights) => {
    const start = dayNumber(arrival);
    if (Number.isNaN(start)) return false;
    for (let i = 0; i < nights; i += 1) {
      const m = new Date((start + i) * 86400000).getUTCMonth();
      if (m === 6 || m === 7) return true;
    }
    return false;
  };

  const fmt = (n) => `€ ${round2(n).toFixed(2).replace('.', ',')}`;

  const isBookingOption = (p) => (typeof p.bookingOption === 'boolean'
    ? p.bookingOption
    : p.category === 'pitch' && !['strom', 'umwelt'].includes(String(p.key || '')));

  // Auswahl normalisieren → { [priceKey]: Anzahl }.
  // extras (neu): { hund: 2, pkw: 1 } · pitchTypes (alt): ['Wohnmobil', 'Hund'] = je 1
  const resolveExtras = ({ extras, pitchTypes, prices }) => {
    const options = (prices || []).filter(isBookingOption);
    const byAny = (sel) => options.find((p) => p.key === sel || p.selectionValue === sel || p.label === sel);
    const out = {};
    if (extras && typeof extras === 'object' && !Array.isArray(extras) && Object.keys(extras).length) {
      Object.entries(extras).forEach(([k, n]) => {
        const p = byAny(k);
        if (p && qty(n) > 0) out[p.key] = qty(n);
      });
      return out;
    }
    toList(pitchTypes).forEach((sel) => {
      const m = sel.match(/^(\d+)\s*[×x]\s*(.+)$/i); // „2 × Hund“
      const p = byAny(m ? m[2].trim() : sel);
      if (p) out[p.key] = Math.max(out[p.key] || 0, m ? qty(m[1]) : 1);
    });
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

  /**
   * @returns {{ nights, total, touristTax, persons: {adults, children, freeChildren}, extras, lines: Array<{key, label, qty, nights, amount}> }}
   */
  const calculate = ({
    arrival, departure, adults = 0, children = 0, childrenAge = '',
    pitchTypes = [], extras = null, electricity = false, zone = '', prices = [],
  } = {}) => {
    const find = (key) => (prices || []).find((p) => p.key === key);
    const price = (key) => {
      const p = find(key);
      return p ? Number(p.amount || 0) : (DEFAULT_PRICES[key] || 0);
    };
    const label = (key) => find(key)?.label || DEFAULT_LABELS[key] || key;

    const nights = nightsBetween(arrival, departure);
    const lines = [];
    const add = (key, text, count, n, amount) => {
      if (!amount) return;
      lines.push({ key, label: text, qty: count, nights: n, amount: round2(amount) });
    };
    const empty = { nights: 0, total: 0, touristTax: 0, persons: { adults: 0, children: 0, freeChildren: 0 }, extras: {}, lines };
    if (nights <= 0) return empty;

    // Personen: Kinder mit Alter ≥ 15 → Erwachsene; < 5 → frei; ohne Alter → Kinderpreis
    const nChildrenDeclared = qty(children);
    const ages = parseAges(childrenAge).slice(0, nChildrenDeclared);
    const olderAsAdults = ages.filter((a) => a >= 15).length;
    const freeChildren = ages.filter((a) => a < 5).length;
    const payingChildren = nChildrenDeclared - olderAsAdults - freeChildren;
    const nAdults = Math.max(0, Math.floor(Number(adults) || 0)) + olderAsAdults;
    const nl = `${nights} ${nights === 1 ? 'Nacht' : 'Nächte'}`;

    add('adult', `${nAdults} × ${label('adult')} × ${nl}`, nAdults, nights, nAdults * nights * price('adult'));
    const touristTax = round2(nAdults * nights * price('touristTaxAdult'));
    add('touristTaxAdult', `${nAdults} × ${label('touristTaxAdult')} × ${nl}`, nAdults, nights, touristTax);
    add('child', `${payingChildren} × ${label('child')} × ${nl}`, payingChildren, nights, payingChildren * nights * price('child'));
    if (freeChildren) lines.push({ key: 'childFree', label: `${freeChildren} Kind${freeChildren === 1 ? '' : 'er'} unter 5 Jahren`, qty: freeChildren, nights, amount: 0 });

    // Fahrzeuge, Zelte, Hunde
    const chosen = resolveExtras({ extras, pitchTypes, prices });
    const options = (prices || []).filter(isBookingOption);
    options.forEach((p) => {
      let n = chosen[p.key] || 0;
      if (p.key === 'pkw' && chosen.wohnwagen) n = Math.max(0, n - chosen.wohnwagen); // PKW beim Wohnwagen inklusive
      if (n > 0) add(p.key, `${n > 1 ? `${n} × ` : ''}${p.label} × ${nl}`, n, nights, n * nights * Number(p.amount || 0));
    });

    // Stellplatz-Gebühren
    add('umwelt', `${label('umwelt')} × ${nl}`, 1, nights, nights * price('umwelt'));
    if (electricity) add('strom', `${label('strom')} × ${nl}`, 1, nights, nights * price('strom'));
    if (String(zone || '').trim().toLowerCase().startsWith('see')) {
      if (nights >= 7) add('seeWeek', label('seeWeek'), 1, nights, price('seeWeek'));
      else add('seeNight', `${label('seeNight')} × ${nl}`, 1, nights, nights * price('seeNight'));
    }
    if (nights === 1 && touchesHighSeason(arrival, nights)) {
      add('oneNightHighSeason', label('oneNightHighSeason'), 1, 1, price('oneNightHighSeason'));
    }

    const total = round2(lines.reduce((sum, l) => sum + l.amount, 0));
    return { nights, total, touristTax, persons: { adults: nAdults, children: payingChildren, freeChildren }, extras: chosen, lines };
  };

  return { calculate, nightsBetween, format: fmt, round2, parseAges, resolveExtras, describeExtras, isBookingOption, DEFAULT_PRICES };
}));
