import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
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

async function createSession(userId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await getPool().query(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
    [hashToken(token), userId, expiresAt]
  );
  return token;
}

const authUser = account => ({ id: account.id, loginId: account.login_id, role: account.role });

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

    const token = await createSession(account.id);
    res.set('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: { token, user: authUser(account) },
      message: 'Berhasil masuk'
    });
  } catch (error) {
    next(error);
  }
}

export async function register(req, res, next) {
  try {
    const loginId = typeof req.body?.loginId === 'string' ? req.body.loginId.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const errors = [];
    if (!/^[a-z0-9_-]{3,40}$/.test(loginId)) {
      errors.push({ field: 'loginId', message: 'ID harus 3–40 karakter: huruf, angka, garis bawah, atau tanda hubung' });
    }
    if (password.length < 8 || password.length > 200) {
      errors.push({ field: 'password', message: 'Password harus 8–200 karakter' });
    }
    if (errors.length) {
      return res.status(400).json({ success: false, message: 'Data pendaftaran belum valid', errors });
    }
    if (loginId === 'admin') {
      return res.status(409).json({
        success: false, message: 'ID tersebut tidak tersedia', errors: [{ field: 'loginId', message: 'Pilih ID yang lain' }]
      });
    }

    const duplicateResponse = () => res.status(409).json({
      success: false, message: 'ID tersebut sudah digunakan', errors: [{ field: 'loginId', message: 'Pilih ID yang lain' }]
    });
    const existing = await getPool().query('SELECT id FROM users WHERE login_id = $1', [loginId]);
    if (existing.rows[0]) return duplicateResponse();

    let rows;
    try {
      ({ rows } = await getPool().query(
        `INSERT INTO users (id, login_id, password_hash, role)
         VALUES ($1, $2, $3, 'user')
         RETURNING id, login_id, role`,
        [randomUUID(), loginId, hashPassword(password)]
      ));
    } catch (error) {
      if (error.code === '23505') return duplicateResponse();
      throw error;
    }
    const account = rows[0];

    const token = await createSession(account.id);
    res.set('Cache-Control', 'no-store');
    res.status(201).json({
      success: true,
      data: { token, user: authUser(account) },
      message: 'Akun berhasil dibuat'
    });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const errors = [];
    if (currentPassword.length < 1 || currentPassword.length > 200) {
      errors.push({ field: 'currentPassword', message: 'Masukkan password saat ini' });
    }
    if (newPassword.length < 8 || newPassword.length > 200) {
      errors.push({ field: 'newPassword', message: 'Password baru harus 8–200 karakter' });
    }
    if (errors.length) {
      return res.status(400).json({ success: false, message: 'Data password belum valid', errors });
    }

    const token = req.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{40,60})$/)?.[1];
    if (!token) {
      return res.status(401).json({ success: false, message: 'Silakan masuk kembali untuk mengganti password', errors: [] });
    }

    const client = await getPool().connect();
    try {
      let transactionOpen = false;
      try {
        await client.query('BEGIN');
        transactionOpen = true;
        const { rows } = await client.query('SELECT password_hash FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);
        const storedHash = rows[0]?.password_hash;
        if (!storedHash || !verifyPassword(currentPassword, storedHash)) {
          await client.query('ROLLBACK');
          transactionOpen = false;
          return res.status(401).json({ success: false, message: 'Password saat ini tidak sesuai', errors: [] });
        }
        if (verifyPassword(newPassword, storedHash)) {
          await client.query('ROLLBACK');
          transactionOpen = false;
          return res.status(400).json({
            success: false, message: 'Password baru harus berbeda', errors: [{ field: 'newPassword', message: 'Gunakan password yang berbeda' }]
          });
        }

        await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hashPassword(newPassword), req.user.id]);
        await client.query(
          'DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2',
          [req.user.id, hashToken(token)]
        );
        await client.query('COMMIT');
        transactionOpen = false;
      } catch (error) {
        if (transactionOpen) await client.query('ROLLBACK');
        throw error;
      }
    } finally {
      client.release();
    }

    res.set('Cache-Control', 'no-store');
    res.json({ success: true, data: null, message: 'Password berhasil diubah. Sesi di perangkat lain telah dikeluarkan.' });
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

export function requireUser(req, res, next) {
  if (req.user?.role !== 'user') {
    return res.status(403).json({ success: false, message: 'Fitur ini khusus akun pengguna', errors: [] });
  }
  next();
}
