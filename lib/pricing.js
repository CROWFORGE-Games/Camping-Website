'use strict';

// KOPIE von Camping-App/pricing.js – Änderungen in beiden Repos gleich halten.

// Preisberechnung – eine Quelle für Server (require) und Browser (window.Pricing).
// Gleiche Regeln wie das Buchungsformular der Website:
// Erwachsene (+ Kurtaxe), Kinder 5–14 (unter 5 frei), Fahrzeuge/Platzwahl
// (PKW frei bei Wohnwagen), Seeplatz-Zuschlag (pro Nacht bzw. pauschal ab 7 Nächten),
// 1 Nacht in Juli/August-Zuschlag.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pricing = factory();
}(typeof self !== 'undefined' ? self : this, () => {
  const DEFAULT_PRICES = {
    adult: 7.5, touristTaxAdult: 3.5, child: 4.5, seeNight: 2, seeWeek: 10, oneNightHighSeason: 2,
  };

  const round2 = (n) => Math.round(Number(n || 0) * 100) / 100;

  const nightsBetween = (arrival, departure) => {
    if (!arrival || !departure) return 0;
    const a = Date.parse(`${String(arrival).slice(0, 10)}T00:00:00Z`);
    const d = Date.parse(`${String(departure).slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(a) || Number.isNaN(d)) return 0;
    return Math.max(0, Math.round((d - a) / 86400000));
  };

  const parseAges = (value) => String(value || '')
    .split(/[,;/\s]+/).map((s) => Number(s.replace(/[^\d]/g, ''))).filter((n) => Number.isFinite(n) && String(n) !== '' && n >= 0 && n < 120);

  const toList = (value) => (Array.isArray(value) ? value : String(value || '').split(','))
    .map((s) => String(s).trim()).filter(Boolean);

  const touchesHighSeason = (arrival, nights) => {
    const start = Date.parse(`${String(arrival).slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(start)) return false;
    for (let i = 0; i < nights; i += 1) {
      const m = new Date(start + i * 86400000).getUTCMonth();
      if (m === 6 || m === 7) return true;
    }
    return false;
  };

  const fmt = (n) => `€ ${round2(n).toFixed(2).replace('.', ',')}`;

  /**
   * @returns {{ nights, total, touristTax, lines: Array<{label, amount}> }}
   */
  const calculate = ({ arrival, departure, adults = 0, children = 0, childrenAge = '', pitchTypes = [], zone = '', prices = [] } = {}) => {
    const find = (key) => (prices || []).find((p) => p.key === key);
    const price = (key) => {
      const p = find(key);
      return p ? Number(p.amount || 0) : (DEFAULT_PRICES[key] || 0);
    };
    const label = (key, fallback) => find(key)?.label || fallback;

    const nights = nightsBetween(arrival, departure);
    const lines = [];
    const add = (text, amount) => { if (amount) lines.push({ label: text, amount: round2(amount) }); };
    if (nights <= 0) return { nights: 0, total: 0, touristTax: 0, lines };

    const nAdults = Math.max(0, Number(adults) || 0);
    let nChildren = Math.max(0, Number(children) || 0);
    const ages = parseAges(childrenAge).slice(0, nChildren);
    const freeChildren = ages.filter((a) => a < 5).length;
    nChildren = ages.filter((a) => a >= 5 && a < 15).length + Math.max(0, nChildren - ages.length);
    const nightLabel = `${nights} ${nights === 1 ? 'Nacht' : 'Nächte'}`;

    add(`${nAdults} × ${label('adult', 'Erwachsener')} × ${nightLabel}`, nAdults * nights * price('adult'));
    const touristTax = round2(nAdults * nights * price('touristTaxAdult'));
    add(`${nAdults} × ${label('touristTaxAdult', 'Kurtaxe')} × ${nightLabel}`, touristTax);
    add(`${nChildren} × ${label('child', 'Kind 5 bis 14 Jahre')} × ${nightLabel}`, nChildren * nights * price('child'));
    if (freeChildren) lines.push({ label: `${freeChildren} Kind${freeChildren === 1 ? '' : 'er'} unter 5 Jahren`, amount: 0 });

    const options = [...new Set(toList(pitchTypes))]
      .map((sel) => (prices || []).find((p) => p.selectionValue === sel || p.label === sel || p.key === sel))
      .filter(Boolean);
    const hasWohnwagen = options.some((p) => p.key === 'wohnwagen');
    options.forEach((p) => {
      if (p.key === 'pkw' && hasWohnwagen) return;
      add(`${p.label} × ${nightLabel}`, Number(p.amount || 0) * nights);
    });

    if (String(zone || '').toLowerCase().startsWith('see')) {
      if (nights >= 7) add(label('seeWeek', 'Seeplatz-Zuschlag ab einer Woche'), price('seeWeek'));
      else add(`${label('seeNight', 'Seeplatz-Zuschlag')} × ${nightLabel}`, nights * price('seeNight'));
    }
    if (nights === 1 && touchesHighSeason(arrival, nights)) {
      add(label('oneNightHighSeason', 'Kurzaufenthalt Juli / August'), price('oneNightHighSeason'));
    }

    const total = round2(lines.reduce((sum, l) => sum + l.amount, 0));
    return { nights, total, touristTax, lines };
  };

  return { calculate, nightsBetween, format: fmt, round2, parseAges };
}));
