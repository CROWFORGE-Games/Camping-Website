'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { SETTING_KEYS, DEFAULT_SETTINGS, resolveSettings, pickSettings } = require('../lib/settings');

test('ohne gespeicherte Werte gelten die Standardwerte, Kopie ist aus', () => {
  const s = resolveSettings({});
  assert.deepStrictEqual(Object.keys(s).sort(), [...SETTING_KEYS].sort());
  assert.strictEqual(s.bookingPhone, DEFAULT_SETTINGS.bookingPhone);
  assert.strictEqual(s.cc, '');
  assert.match(s.guestMailTextDe, /Guten Tag/);
});

test('leere Felder fallen auf den Standard zurück, geleerte Kopie bleibt leer', () => {
  const s = resolveSettings({ senderName: ' ', bookingRecipientEmail: 'hof@example.at', cc: '' });
  assert.strictEqual(s.senderName, DEFAULT_SETTINGS.senderName);
  assert.strictEqual(s.cc, '');
});

test('nie eingestellte Kopie geht an den gespeicherten Buchungs-Empfänger', () => {
  assert.strictEqual(resolveSettings({ bookingRecipientEmail: 'hof@example.at' }).cc, 'hof@example.at');
});

test('pickSettings übernimmt nur bekannte, mitgeschickte Felder', () => {
  assert.deepStrictEqual(pickSettings({ cc: ' a@b.at ', enabled: true, passwordHash: 'x', siteName: null }), { cc: 'a@b.at' });
  assert.deepStrictEqual(pickSettings(undefined), {});
});
