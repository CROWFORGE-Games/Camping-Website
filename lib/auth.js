'use strict';

// Login über Firebase Authentication (E-Mail/Passwort).
// Der Server prüft das Passwort über die Identity-Toolkit-REST-API und gibt
// ein Firebase-Session-Cookie (bis 14 Tage gültig, widerrufbar) als Token aus.
// Zugriff haben nur Benutzer mit Custom Claim `camping` ("admin" oder "editor").
// Eigener Claim-Name, weil Firebase Auth projektweit mit anderen Apps geteilt wird.

const { auth } = require("./firebase");

const CAMPING_ROLES = ['admin', 'editor'];
const hasCampingAccess = (claims) => Boolean(claims) && CAMPING_ROLES.includes(claims.camping);

const WEB_API_KEY = String(process.env.FIREBASE_WEB_API_KEY || '').trim();
const SESSION_DAYS = Math.min(14, Math.max(1, Number(process.env.SESSION_DAYS || 7)));
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

// Mindestlänge 4 Zeichen (Vorgabe Betreiber). Firebase verlangt mind. 6 –
// kürzere Passwörter werden daher deterministisch aufgefüllt, bevor sie an
// Firebase gehen (bei Anlegen, Login und Passwortänderung identisch).
const MIN_PASSWORD_LENGTH = 4;
const FIREBASE_MIN_LENGTH = 6;
const PASSWORD_PAD = '~~~~~~';
const toFirebasePassword = (password) => {
  const value = String(password);
  return value.length >= FIREBASE_MIN_LENGTH ? value : value + PASSWORD_PAD.slice(0, FIREBASE_MIN_LENGTH - value.length);
};

class AuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.status = status;
  }
}

const identityToolkitUrl = (method) => {
  const emulator = String(process.env.FIREBASE_AUTH_EMULATOR_HOST || '').trim();
  const base = emulator
    ? `http://${emulator}/identitytoolkit.googleapis.com/v1`
    : 'https://identitytoolkit.googleapis.com/v1';
  return `${base}/accounts:${method}?key=${encodeURIComponent(WEB_API_KEY || 'emulator')}`;
};

const signInWithPassword = async (email, password) => {
  if (!WEB_API_KEY && !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new AuthError('Login nicht konfiguriert (FIREBASE_WEB_API_KEY fehlt).', 500);
  }
  const res = await fetch(identityToolkitUrl('signInWithPassword'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: toFirebasePassword(password), returnSecureToken: true }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = String(data?.error?.message || '');
    if (code.startsWith('TOO_MANY_ATTEMPTS')) throw new AuthError('Zu viele Versuche. Bitte später erneut probieren.', 429);
    throw new AuthError('Ungültige Anmeldedaten.');
  }
  return data; // { idToken, localId, email, ... }
};

const toUser = (decoded) => ({
  id: decoded.uid,
  email: decoded.email || '',
  role: CAMPING_ROLES.includes(decoded.camping) ? decoded.camping : 'none',
});

// Login → Session-Cookie. Nicht-Admins werden abgewiesen.
const login = async (email, password) => {
  const { idToken } = await signInWithPassword(String(email).trim(), String(password));
  const decoded = await auth.verifyIdToken(idToken);
  if (!hasCampingAccess(decoded)) throw new AuthError('Kein Zugriff für dieses Konto.', 403);
  const token = await auth.createSessionCookie(idToken, { expiresIn: SESSION_MS });
  return { token, user: toUser(decoded), expiresIn: SESSION_MS };
};

// Session prüfen (inkl. Widerruf). Gibt null bei ungültiger Session.
const verifySession = async (token) => {
  if (!token) return null;
  try {
    const decoded = await auth.verifySessionCookie(token, true);
    if (!hasCampingAccess(decoded)) return null;
    return toUser(decoded);
  } catch {
    return null;
  }
};

// Alle Sessions des Benutzers widerrufen (Logout überall).
const revokeSessions = async (uid) => {
  await auth.revokeRefreshTokens(uid);
};

// Passwort ändern: aktuelles Passwort prüfen, neues setzen, alte Sessions
// widerrufen und eine frische Session zurückgeben.
const changePassword = async (user, currentPassword, newPassword) => {
  if (String(newPassword).length < MIN_PASSWORD_LENGTH) throw new AuthError(`Neues Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein.`, 400);
  try {
    await signInWithPassword(user.email, currentPassword);
  } catch (err) {
    if (err.status === 401) throw new AuthError('Das aktuelle Passwort ist nicht korrekt.');
    throw err;
  }
  await auth.updateUser(user.id, { password: toFirebasePassword(newPassword) });
  await revokeSessions(user.id);
  // Revocation-Zeitstempel hat Sekundengenauigkeit → kurz warten, sonst gilt
  // das neue Token sofort als widerrufen.
  await new Promise((r) => setTimeout(r, 1100));
  return login(user.email, newPassword);
};

module.exports = { toFirebasePassword, MIN_PASSWORD_LENGTH, login, verifySession, revokeSessions, changePassword, AuthError, SESSION_MS };

// ─── Benutzerverwaltung (Admin-Oberfläche) ───────────────────────────────────

const listAdminUsers = async () => {
  const users = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    page.users
      .filter((u) => hasCampingAccess(u.customClaims))
      .forEach((u) => users.push({
        id: u.uid,
        email: u.email || '',
        role: u.customClaims.camping,
        createdAt: u.metadata.creationTime ? new Date(u.metadata.creationTime).toISOString() : '',
        disabled: u.disabled,
      }));
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
};

const createAdminUser = async ({ email, password, role = 'admin' }) => {
  if (String(password).length < MIN_PASSWORD_LENGTH) throw new AuthError(`Das Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein.`, 400);
  let user;
  try {
    user = await auth.createUser({ email: String(email).trim().toLowerCase(), password: toFirebasePassword(password) });
  } catch (err) {
    if (err.code === 'auth/email-already-exists') throw new AuthError('Benutzer existiert bereits.', 409);
    if (err.code === 'auth/invalid-email') throw new AuthError('Ungültige E-Mail-Adresse.', 400);
    throw err;
  }
  const campingRole = CAMPING_ROLES.includes(role) ? role : 'editor';
  await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), camping: campingRole });
  return user;
};

module.exports.listAdminUsers = listAdminUsers;
module.exports.createAdminUser = createAdminUser;
