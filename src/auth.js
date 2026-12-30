'use strict';
const crypto = require('node:crypto');
const config = require('./config');
const { unauthorized, conflict } = require('./errors');
const { requireFields, assertEmail, assertEnum } = require('./validation');
const ROLES = ['coordinator', 'worker', 'client', 'family'];
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, salt, expectedHash) {
  const actual = Buffer.from(hashPassword(password, salt).hash, 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
function createUser(store, input) {
  requireFields(input, ['name', 'email', 'password', 'role']);
  assertEmail(input.email); assertEnum(input.role, ROLES, 'role');
  if (String(input.password).length < 10) throw unauthorized('Password must be at least 10 characters');
  const email = String(input.email).toLowerCase();
  if (store.all('users').some((u) => u.email === email)) throw conflict('An account with that email already exists');
  const { salt, hash } = hashPassword(input.password);
  const user = store.insert('users', {
    id: store.nextId('user'), name: input.name, email, role: input.role,
    workerId: input.workerId || null, clientId: input.clientId || null,
    passwordSalt: salt, passwordHash: hash, createdAt: store.now().toISOString(),
  });
  return publicUser(user);
}
function publicUser(user) {
  if (!user) return null;
  const { passwordSalt, passwordHash, ...safe } = user;
  return safe;
}
function login(store, email, password) {
  const user = store.all('users').find((u) => u.email === String(email || '').toLowerCase());
  if (!user || !verifyPassword(password || '', user.passwordSalt, user.passwordHash)) {
    throw unauthorized('Email or password is incorrect');
  }
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(store.now().getTime() + config.tokenTtlMs).toISOString();
  store.sessions.set(token, { userId: user.id, expiresAt });
  return { token, expiresAt, user: publicUser(user) };
}
function authenticate(store, token) {
  if (!token) throw unauthorized();
  const session = store.sessions.get(token);
  if (!session) throw unauthorized('Session is not recognised');
  if (new Date(session.expiresAt) <= store.now()) { store.sessions.delete(token); throw unauthorized('Session has expired'); }
  const user = store.get('users', session.userId);
  if (!user) throw unauthorized('Session user no longer exists');
  return user;
}
function logout(store, token) { return store.sessions.delete(token); }
module.exports = { ROLES, hashPassword, verifyPassword, createUser, publicUser, login, authenticate, logout };
