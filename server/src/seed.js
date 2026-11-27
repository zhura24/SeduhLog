import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { beans, brews } from './data/seedData.js';
import { closePool, getPool, initializeDatabase } from './db/pool.js';
import { hashPassword } from './middleware/auth.js';

const cuppingFields = ['aroma', 'flavor', 'acidity', 'body', 'sweetness', 'aftertaste', 'balance'];
const seedUsers = [
  { id: '00000000-0000-4000-8000-000000000001', loginId: 'admin', role: 'admin', password: process.env.SEED_ADMIN_PASSWORD || 'admin123' },
  { id: '00000000-0000-4000-8000-000000000002', loginId: 'user', role: 'user', password: process.env.SEED_USER_PASSWORD || 'user12345' }
];

function brewDate(daysAgo, hour, now) {
  const date = new Date(now);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, 0, 0, 0);
  return date;
}

function dateOnly(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function seedDatabase() {
  if (process.env.NODE_ENV === 'production' &&
      [process.env.SEED_ADMIN_PASSWORD, process.env.SEED_USER_PASSWORD].some(password => !password || password.length < 12)) {
    throw new Error('Production membutuhkan SEED_ADMIN_PASSWORD dan SEED_USER_PASSWORD minimal 12 karakter sebelum menjalankan seed');
  }
  await initializeDatabase();
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const user of seedUsers) {
      await client.query(
        `INSERT INTO users (id, login_id, password_hash, role) VALUES ($1, $2, $3, $4)
         ON CONFLICT (login_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role`,
        [user.id, user.loginId, hashPassword(user.password), user.role]
      );
    }
    const [{ rows: adminRows }, { rows: demoRows }] = await Promise.all([
      client.query('SELECT id, role FROM users WHERE login_id = $1', [seedUsers[0].loginId]),
      client.query('SELECT id, role FROM users WHERE login_id = $1', [seedUsers[1].loginId])
    ]);
    if (!adminRows[0] || adminRows[0].role !== 'admin' || !demoRows[0] || demoRows[0].role !== 'user') {
      throw new Error('Akun seed admin/user sudah digunakan dengan role berbeda');
    }
    const demoUserId = demoRows[0].id;
    await client.query('UPDATE beans SET user_id = $1 WHERE user_id IS NULL', [demoUserId]);
    const legacyBrews = await client.query(
      'SELECT r.id, b.user_id FROM brews r JOIN beans b ON b.id = r.bean_id WHERE r.user_id IS NULL'
    );
    for (const brew of legacyBrews.rows) {
      await client.query('UPDATE brews SET user_id = $1 WHERE id = $2', [brew.user_id || demoUserId, brew.id]);
    }
    await client.query('ALTER TABLE beans ALTER COLUMN user_id SET NOT NULL');
    await client.query('ALTER TABLE brews ALTER COLUMN user_id SET NOT NULL');
    const existing = await client.query('SELECT (SELECT COUNT(*) FROM beans) + (SELECT COUNT(*) FROM brews) AS count');
    if (Number(existing.rows[0].count) > 0) {
      await client.query('COMMIT');
      return { seeded: false, beanCount: 0, brewCount: 0 };
    }

    const now = new Date();
    const brewRows = brews.map((row, index) => ({
      row,
      isPublic: index % 6 === 0,
      brewedAt: brewDate(row[13], row[14], now)
    }));
    const beanIds = new Map();

    for (const bean of beans) {
      const oldestBrew = brewRows
        .filter(item => item.row[0] === bean.key)
        .reduce((oldest, item) => !oldest || item.brewedAt < oldest ? item.brewedAt : oldest, null);
      const roastedAt = oldestBrew
        ? new Date(oldestBrew)
        : new Date(now);
      roastedAt.setDate(roastedAt.getDate() - (oldestBrew ? bean.restDays : bean.roastDaysAgo));

      const { rows } = await client.query(
        `INSERT INTO beans (id, user_id, name, origin, roaster, process, roast_level, variety, altitude_masl,
          roast_date, flavor_notes, image_url, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::numeric,$10::date,$11::text[],$12,$13) RETURNING id`,
        [randomUUID(), demoUserId, bean.name, bean.origin, bean.roaster || null, bean.process, bean.roastLevel,
          bean.variety || null, bean.altitudeMasl ?? null, dateOnly(roastedAt), bean.flavorNotes, bean.imageUrl || null, bean.notes || null]
      );
      beanIds.set(bean.key, rows[0].id);
    }

    for (const item of brewRows) {
      const { row, brewedAt, isPublic } = item;
      const [beanKey, method, doseGrams, waterGrams, waterTempC, grindSize, grinderSetting,
        brewTimeSeconds, tdsPercent, rating, scores, tasteTags, notes, , , isFavorite] = row;
      const cupping = scores
        ? Object.fromEntries(cuppingFields.map((field, index) => [field, scores[index]]))
        : {};
      await client.query(
        `INSERT INTO brews (id, user_id, bean_id, method, dose_grams, water_grams, water_temp_c, grind_size,
          grinder_setting, brew_time_seconds, tds_percent, rating, is_public, cupping, taste_tags, notes, is_favorite, brewed_at)
         VALUES ($1,$2,$3,$4,$5::numeric,$6::numeric,$7::numeric,$8,$9,$10::numeric,$11::numeric,
          $12::integer,$13::boolean,$14::jsonb,$15::text[],$16,$17::boolean,$18::timestamptz)`,
        [randomUUID(), demoUserId, beanIds.get(beanKey), method, doseGrams, waterGrams, waterTempC,
          grindSize || null, grinderSetting || null, brewTimeSeconds, tdsPercent, rating, isPublic,
          JSON.stringify(cupping), tasteTags || [], notes || null, isFavorite, brewedAt]
      );
    }

    await client.query('COMMIT');
    return { seeded: true, beanCount: beans.length, brewCount: brews.length };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function seedAdminAccount() {
  const password = process.env.SEED_ADMIN_PASSWORD || seedUsers[0].password;
  if (process.env.NODE_ENV === 'production' && password.length < 12) {
    throw new Error('Production membutuhkan SEED_ADMIN_PASSWORD minimal 12 karakter sebelum menambahkan admin');
  }

  await initializeDatabase();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT id, role FROM users WHERE login_id = $1 FOR UPDATE',
      [seedUsers[0].loginId]
    );
    if (rows[0] && rows[0].role !== 'admin') {
      throw new Error('ID admin sudah digunakan dengan role berbeda');
    }

    if (rows[0]) {
      await client.query(
        'UPDATE users SET password_hash = $1 WHERE id = $2',
        [hashPassword(password), rows[0].id]
      );
    } else {
      await client.query(
        'INSERT INTO users (id, login_id, password_hash, role) VALUES ($1, $2, $3, $4)',
        [seedUsers[0].id, seedUsers[0].loginId, hashPassword(password), seedUsers[0].role]
      );
    }
    await client.query('COMMIT');
    return { created: !rows[0] };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.includes('--admin-only')) {
      const result = await seedAdminAccount();
      process.stdout.write(result.created
        ? 'Akun admin berhasil ditambahkan.\n'
        : 'Password akun admin berhasil diperbarui.\n');
    } else {
      const result = await seedDatabase();
      process.stdout.write(result.seeded
        ? `Seed berhasil: ${result.beanCount} biji kopi dan ${result.brewCount} seduhan.\n`
        : 'Database sudah berisi data; seed dilewati agar data yang ada tidak tertimpa.\n');
    }
  } catch (error) {
    console.error(`Seed gagal: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}
