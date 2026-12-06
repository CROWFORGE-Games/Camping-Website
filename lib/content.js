'use strict';

// Strukturierte Website-Inhalte.
//
// Die HTML-Vorlagen im Repo markieren editierbare Stellen:
//   data-c="key"           Text (kurzes HTML: fett, kursiv, Links, Zeilenumbruch)
//   data-c="key" data-c-type="list"   Aufzählung (ein Eintrag pro <li>)
//   data-c-img="key"       <img>, src austauschbar
//   data-c-bg="key"        Hintergrundbild (CSS-Variable --c-bg), optional data-c-fallback="key"
//
// In Firestore (camping_content/site) liegen nur die Abweichungen von der Vorlage:
//   texts:  { key: { de, en } }
//   images: { key: url }
//   pitchPositions: { zone: { nummer: { left, top } } }
// Vorlagen-Änderungen erreichen damit immer alle Seiten; gespeichert werden nur Inhalte.

const fs = require('fs');
const path = require('path');

const KEY_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;
const TEXT_ELEMENT_RE = /<([a-zA-Z][a-zA-Z0-9]*)(\s[^>]*?\bdata-c="([a-z0-9-]+)"[^>]*)>([\s\S]*?)<\/\1\s*>/g;

const escapeAttr = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeText = (value) => String(value).replace(/&(?![a-zA-Z]+;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ─── Bereinigung von Editor-HTML ──────────────────────────────────────────────
// Erlaubt nur Inline-Formatierung und Links. Alles andere wird zu Text bzw. entfernt.
const INLINE_TAGS = new Set(['strong', 'b', 'em', 'i', 'u', 'a']);
const BREAK_TAGS = new Set(['div', 'p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol']);
const SAFE_HREF_RE = /^(https?:\/\/|mailto:|tel:|\.\/|\/(?!\/)|#)/i;

const readAttr = (attrs, name) => {
  const match = String(attrs || '').match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  if (!match) return '';
  return (match[2] ?? match[3] ?? match[4] ?? '').replace(/&amp;/g, '&').trim();
};

const sanitizeInline = (input, { allowLinks = true, allowFormatting = true } = {}) => {
  const source = String(input || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|template|iframe|svg|button|select|textarea)\b[\s\S]*?<\/\1\s*>/gi, '');
  const out = [];
  const stack = [];
  const tokenRe = /<\/?([a-zA-Z][a-zA-Z0-9]*)([^>]*)>|([^<]+)|</g;
  let match;
  while ((match = tokenRe.exec(source))) {
    if (match[3] !== undefined) {
      out.push(escapeText(match[3]));
      continue;
    }
    if (match[1] === undefined) {
      out.push('&lt;');
      continue;
    }
    const tag = match[1].toLowerCase();
    const closing = match[0].startsWith('</');
    if (tag === 'br') {
      out.push('<br>');
      continue;
    }
    if (BREAK_TAGS.has(tag)) {
      // Blockgrenzen aus contenteditable → Zeilenumbruch
      if (!closing && out.length && !/<br>\s*$/.test(out[out.length - 1])) out.push('<br>');
      continue;
    }
    if (!INLINE_TAGS.has(tag) || (tag === 'a' && !allowLinks) || (tag !== 'a' && !allowFormatting)) continue;
    if (closing) {
      const index = stack.lastIndexOf(tag);
      if (index === -1) continue;
      while (stack.length > index) out.push(`</${stack.pop()}>`);
      continue;
    }
    if (tag === 'a') {
      if (stack.includes('a')) continue;
      const href = readAttr(match[2], 'href');
      if (!SAFE_HREF_RE.test(href)) continue;
      const external = /^https?:/i.test(href);
      out.push(`<a href="${escapeAttr(href)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>`);
    } else {
      out.push(`<${tag}>`);
    }
    stack.push(tag);
  }
  while (stack.length) out.push(`</${stack.pop()}>`);
  return out.join('').replace(/^(\s*<br>)+|(<br>\s*)+$/g, '').trim();
};

const sanitizeImageUrl = (value) => {
  const url = String(value || '').trim();
  if (/^\/uploads\/[A-Za-z0-9._-]+$/.test(url)) return url;
  if (/^\.\/assets\/[A-Za-z0-9._/-]+$/.test(url) && !url.includes('..')) return url;
  if (/^https:\/\/[^\s"'()<>]+$/.test(url)) return url;
  return '';
};

// ─── Vorlagen einlesen (bekannte Schlüssel) ───────────────────────────────────
const stripTags = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const scanTemplate = (html, page) => {
  const fields = [];
  let match;
  TEXT_ELEMENT_RE.lastIndex = 0;
  while ((match = TEXT_ELEMENT_RE.exec(html))) {
    const [, tag, attrs, key, inner] = match;
    const type = /data-c-type="list"/.test(attrs) ? 'list' : 'text';
    fields.push({ key, page, kind: 'text', type, tag: tag.toLowerCase(), preview: stripTags(inner).slice(0, 160) });
  }
  const imageRe = /<([a-zA-Z]+)\b[^>]*?\bdata-c-(img|bg)="([a-z0-9-]+)"[^>]*>/g;
  while ((match = imageRe.exec(html))) {
    const fallback = (match[0].match(/data-c-fallback="([a-z0-9-]+)"/) || [])[1] || '';
    fields.push({ key: match[3], page, kind: 'image', type: match[2], fallback });
  }
  return fields;
};

const createContentModel = (rootDir, files) => {
  const fields = new Map();
  files.forEach(({ slug, file }) => {
    const html = fs.readFileSync(path.join(rootDir, file), 'utf8');
    scanTemplate(html, slug).forEach((field) => {
      const existing = fields.get(field.key);
      if (existing) {
        existing.pages = [...new Set([...existing.pages, slug])];
        return;
      }
      fields.set(field.key, { ...field, pages: [slug] });
      if (field.fallback && !fields.has(field.fallback)) {
        fields.set(field.fallback, { key: field.fallback, page: '*', pages: ['*'], kind: 'image', type: 'bg', shared: true });
      }
    });
  });
  return fields;
};

// ─── Eingaben prüfen ──────────────────────────────────────────────────────────
// Liefert { texts: {key: {lang: value|null}}, images: {key: url|null}, pitchPositions }
const normalizeContentUpdate = (body, fields, lang) => {
  const result = { texts: {}, images: {}, pitchPositions: {} };
  const errors = [];
  Object.entries((body && body.texts) || {}).forEach(([key, value]) => {
    const field = fields.get(key);
    if (!KEY_RE.test(key) || !field || field.kind !== 'text') {
      errors.push(`Unbekanntes Textfeld: ${key}`);
      return;
    }
    if (value === null || value === '') {
      result.texts[key] = null;
      return;
    }
    const plain = field.tag === 'a' || /^h[1-6]$/.test(field.tag);
    const clean = (item) => sanitizeInline(item, { allowLinks: !plain && field.tag !== 'a', allowFormatting: field.tag !== 'a' });
    if (field.type === 'list') {
      const items = (Array.isArray(value) ? value : String(value).split(/<br\s*\/?>|\n/)).map(clean).filter(Boolean).slice(0, 50);
      result.texts[key] = items.length ? items : null;
    } else {
      const text = clean(value).slice(0, 5000);
      result.texts[key] = text || null;
    }
  });
  Object.entries((body && body.images) || {}).forEach(([key, value]) => {
    const field = fields.get(key);
    if (!KEY_RE.test(key) || !field || field.kind !== 'image') {
      errors.push(`Unbekanntes Bildfeld: ${key}`);
      return;
    }
    if (value === null || value === '') {
      result.images[key] = null;
      return;
    }
    const url = sanitizeImageUrl(value);
    if (!url) errors.push(`Ungültige Bild-URL für ${key}`);
    else result.images[key] = url;
  });
  Object.entries((body && body.pitchPositions) || {}).forEach(([zone, points]) => {
    if (!/^[a-z0-9]{1,20}$/.test(zone) || !points || typeof points !== 'object') return;
    Object.entries(points).forEach(([number, pos]) => {
      if (!/^\d{1,3}$/.test(number) || !pos) return;
      const pct = (v) => {
        const n = Number(String(v).replace('%', ''));
        return Number.isFinite(n) && n >= 0 && n <= 100 ? `${Math.round(n * 100) / 100}%` : null;
      };
      const left = pct(pos.left);
      const top = pct(pos.top);
      if (left && top) {
        result.pitchPositions[zone] = result.pitchPositions[zone] || {};
        result.pitchPositions[zone][number] = { left, top };
      }
    });
  });
  return { update: result, errors, lang: lang === 'en' ? 'en' : 'de' };
};

// ─── Ausliefern ──────────────────────────────────────────────────────────────
const resolveText = (entry, lang) => {
  if (!entry) return null;
  if (lang === 'en') {
    if (entry.en !== undefined && entry.en !== null) return entry.en;
    // Nur Deutsch geändert: lieber den aktuellen deutschen Text zeigen
    // als eine veraltete automatische Übersetzung.
    if (entry.de !== undefined && entry.de !== null) return entry.de;
    return null;
  }
  return entry.de !== undefined && entry.de !== null ? entry.de : null;
};

const addAttr = (attrs, attr) => (attrs.includes(attr) ? attrs : `${attrs} ${attr}`);

// Stellplatz-Positionen sind Prozentwerte im Zonen-Ausschnitt. Mit dem neuen
// Luftbild (basemap.at) haben sich die Ausschnitte geändert. Früher gespeicherte
// Positionen (Schlüssel "wiese1" usw.) werden auf den neuen Ausschnitt umgerechnet,
// neue Positionen liegen unter "wiese1v2" usw. und gelten unverändert.
// Rahmen: [x, y, Breite, Höhe] im Koordinatenrahmen 1028 x 552 der Übersicht.
const PITCH_FRAMES = {
  wiese1: { from: [464.8, 58.5, 147.5, 147.0], to: [402.7, 42.0, 283.0, 152.0] },
  wiese2: { from: [197.0, 237.0, 89.1, 204.8], to: [46.7, 229.2, 386.9, 207.8] },
  wiese3: { from: [167.9, 74.3, 80.9, 148.2], to: [29.1, 51.3, 360.8, 193.7] },
  see: { from: [669.4, 335.4, 263.2, 143.4], to: [632.5, 310.7, 341.3, 183.3] },
};
const PITCH_POSITION_VERSION = 'v2';

const convertLegacyPosition = (zone, pos) => {
  const frame = PITCH_FRAMES[zone];
  const left = parseFloat(pos.left);
  const top = parseFloat(pos.top);
  if (!frame || !Number.isFinite(left) || !Number.isFinite(top)) return null;
  const [fx, fy, fw, fh] = frame.from;
  const [tx, ty, tw, th] = frame.to;
  const clamp = (v) => Math.max(0, Math.min(100, Math.round(v * 100) / 100));
  return {
    left: `${clamp(((fx + (left / 100) * fw - tx) / tw) * 100)}%`,
    top: `${clamp(((fy + (top / 100) * fh - ty) / th) * 100)}%`,
  };
};

const resolvePitchPositions = (positions) => {
  const result = {};
  Object.entries(positions || {}).forEach(([key, points]) => {
    if (!points || typeof points !== 'object' || key.endsWith(PITCH_POSITION_VERSION)) return;
    Object.entries(points).forEach(([number, pos]) => {
      const converted = pos && convertLegacyPosition(key, pos);
      if (converted) {
        result[key] = result[key] || {};
        result[key][number] = converted;
      }
    });
  });
  Object.entries(positions || {}).forEach(([key, points]) => {
    if (!points || typeof points !== 'object' || !key.endsWith(PITCH_POSITION_VERSION)) return;
    const zone = key.slice(0, -PITCH_POSITION_VERSION.length);
    result[zone] = { ...(result[zone] || {}), ...points };
  });
  return result;
};

const applyContent = (html, content, lang) => {
  const texts = (content && content.texts) || {};
  const images = (content && content.images) || {};
  const positions = (content && content.pitchPositions) || {};
  let out = String(html || '');

  out = out.replace(TEXT_ELEMENT_RE, (whole, tag, attrs, key, inner) => {
    const value = resolveText(texts[key], lang);
    if (value === null) return whole;
    const isList = /data-c-type="list"/.test(attrs);
    let body;
    if (isList) {
      const items = Array.isArray(value) ? value : [String(value)];
      const indent = (inner.match(/\n(\s*)<li/) || [])[1] || '';
      body = `${items.map((item) => `\n${indent}<li>${item}</li>`).join('')}\n${indent.slice(2)}`;
    } else {
      body = String(value);
    }
    return `<${tag}${addAttr(attrs, 'data-i18n-skip')}>${body}</${tag}>`;
  });

  out = out.replace(/<img\b([^>]*?\bdata-c-img="([a-z0-9-]+)"[^>]*)>/g, (whole, attrs, key) => {
    const url = images[key];
    if (!url) return whole;
    return `<img${attrs.replace(/\ssrc="[^"]*"/, ` src="${escapeAttr(url)}"`)}>`;
  });

  out = out.replace(/<([a-zA-Z]+)\b([^>]*?\bdata-c-bg="([a-z0-9-]+)"[^>]*)>/g, (whole, tag, attrs, key) => {
    const fallback = (attrs.match(/data-c-fallback="([a-z0-9-]+)"/) || [])[1];
    const url = images[key] || (fallback && images[fallback]);
    if (!url) return whole;
    const declaration = `--c-bg: url(&quot;${escapeAttr(url)}&quot;);`;
    const withStyle = /\sstyle="/.test(attrs)
      ? attrs.replace(/\sstyle="/, ` style="${declaration} `)
      : `${attrs} style="${declaration}"`;
    return `<${tag}${withStyle}>`;
  });

  Object.entries(resolvePitchPositions(positions)).forEach(([zone, points]) => {
    out = out.replace(
      new RegExp(`(<template id="pitch-template-${zone}">)([\\s\\S]*?)(</template>)`, 'g'),
      (_m, open, inner, close) => {
        const updated = inner.replace(/<button\b([^>]*?\bdata-pitch-number="(\d+)"[^>]*)>/g, (button, attrs, number) => {
          const pos = points[number];
          if (!pos) return button;
          const style = `left: ${pos.left}; top: ${pos.top};`;
          return `<button${/\sstyle="/.test(attrs) ? attrs.replace(/\sstyle="[^"]*"/, ` style="${style}"`) : `${attrs} style="${style}"`}>`;
        });
        // Im Edit-Modus neu angelegte Plätze haben keinen Eintrag in der Vorlage.
        const existing = new Set([...inner.matchAll(/data-pitch-number="(\d+)"/g)].map((m) => m[1]));
        const added = Object.entries(points)
          .filter(([number, pos]) => /^\d{1,3}$/.test(number) && !existing.has(number) && pos && /^[\d.]+%$/.test(pos.left) && /^[\d.]+%$/.test(pos.top))
          .map(([number, pos]) => `<button type="button" class="pitch-point" data-pitch-number="${number}" style="left: ${pos.left}; top: ${pos.top};">${number}</button>`)
          .join('');
        if (!added) return `${open}${updated}${close}`;
        const withAdded = updated.replace(/(<div class="pitch-detail-overlay">)/, `$1${added}`);
        return `${open}${withAdded}${close}`;
      },
    );
  });

  return out;
};

module.exports = {
  resolvePitchPositions,
  PITCH_POSITION_VERSION,
  KEY_RE,
  sanitizeInline,
  sanitizeImageUrl,
  scanTemplate,
  createContentModel,
  normalizeContentUpdate,
  applyContent,
  resolveText,
};
