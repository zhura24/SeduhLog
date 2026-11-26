import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { getPool } from '../db/pool.js';

const SESSION_DAYS = 30;
const fakePasswordHash = 'scrypt$00000000000000000000000000000000$' + '0'.repeat(128);

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password, storedHash) {
  const [algorithm, salt, expectedHex] = String(storedHash || '').split('$');
  if (algorithm !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/i.test(expectedHex || '')) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

const hashToken = token => createHash('sha256').update(token).digest('hex');

export async function login(req, res, next) {
  try {
    const loginId = typeof req.body?.loginId === 'string' ? req.body.loginId.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!/^[a-z0-9_-]{3,40}$/.test(loginId) || password.length < 1 || password.length > 200) {
      return res.status(401).json({ success: false, message: 'ID atau password tidak sesuai', errors: [] });
    }

    const { rows } = await getPool().query(
      'SELECT id, login_id, password_hash, role FROM users WHERE login_id = $1',
      [loginId]
    );
    const account = rows[0];
    if (!verifyPassword(password, account?.password_hash || fakePasswordHash) || !account) {
      return res.status(401).json({ success: false, message: 'ID atau password tidak sesuai', errors: [] });
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
    await getPool().query(
      'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [hashToken(token), account.id, expiresAt]
    );
    res.set('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: { token, user: { id: account.id, loginId: account.login_id, role: account.role } },
      message: 'Berhasil masuk'
    });
  } catch (error) {
    next(error);
  }
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{40,60})$/)?.[1];
    if (!token) return res.status(401).json({ success: false, message: 'Silakan masuk untuk melanjutkan', errors: [] });

    const { rows } = await getPool().query(
      `SELECT u.id, u.login_id, u.role FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [hashToken(token)]
    );
    if (!rows[0]) return res.status(401).json({ success: false, message: 'Sesi tidak valid atau sudah berakhir', errors: [] });
    req.user = { id: rows[0].id, loginId: rows[0].login_id, role: rows[0].role };
    next();
  } catch (error) {
    next(error);
  }
}

export async function logout(req, res, next) {
  try {
    const token = req.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{40,60})$/)?.[1];
    if (token) await getPool().query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
    res.json({ success: true, data: null, message: 'Berhasil keluar' });
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Akses khusus admin', errors: [] });
  }
  next();
}
