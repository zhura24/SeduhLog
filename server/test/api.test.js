import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataType, newDb } from 'pg-mem';
import supertest from 'supertest';
import app from '../src/app.js';
import { closePool, getPool, initializeDatabase, setPoolForTests } from '../src/db/pool.js';
import { seedAdminAccount, seedDatabase } from '../src/seed.js';
import { hashPassword, verifyPassword } from '../src/middleware/auth.js';

let memoryPool;
let authToken;
let adminToken;
let userId;
const request = app => {
  const agent = supertest(app);
  return new Proxy(agent, {
    get(target, property) {
      if (['get', 'post', 'put', 'patch', 'delete'].includes(property)) {
        return (...args) => target[property](...args).set('Authorization', `Bearer ${authToken}`);
      }
      return Reflect.get(target, property, target);
    }
  });
};
beforeAll(async () => {
  const db = newDb();
  db.public.registerFunction({
    name: 'char_length',
    args: [DataType.text],
    returns: DataType.integer,
    implementation: value => value.length
  });
  const { Pool } = db.adapters.createPg();
  memoryPool = new Pool();
  setPoolForTests(memoryPool);
  await initializeDatabase();
  await seedDatabase();
  userId = (await getPool().query("SELECT id FROM users WHERE login_id = 'user'")).rows[0].id;
  authToken = (await supertest(app).post('/api/auth/login').send({ loginId: 'user', password: 'user12345' }).expect(200)).body.data.token;
  adminToken = (await supertest(app).post('/api/auth/login').send({ loginId: 'admin', password: 'admin123' }).expect(200)).body.data.token;
});
beforeEach(async () => {
  await getPool().query('DELETE FROM brews');
  await getPool().query('DELETE FROM beans');
});
afterAll(async () => { await closePool(); });

async function addBean() {
  const { rows } = await getPool().query(
    `INSERT INTO beans (id, user_id, name, origin) VALUES ($1, $2, 'Kopi Gayo', 'Aceh') RETURNING id`,
    [randomUUID(), userId]
  );
  return rows[0].id;
}

describe('SeduhLog API', () => {
  it('mendaftarkan akun pengguna dengan password ter-hash dan tidak mengizinkan self-assignment admin', async () => {
    const loginId = `kopi_${randomUUID().replace(/-/g, '').slice(0, 8)}`;
    const password = 'password-baru-123';
    const registration = await supertest(app).post('/api/auth/register').send({
      loginId, password, role: 'admin'
    }).expect(201);
    expect(registration.body.data.user).toMatchObject({ loginId, role: 'user' });
    expect(registration.body.data).not.toHaveProperty('password');
    const account = await getPool().query('SELECT password_hash FROM users WHERE login_id = $1', [loginId]);
    expect(account.rows[0].password_hash).toMatch(/^scrypt\$/);
    expect(account.rows[0].password_hash).not.toBe(password);
    await supertest(app).get('/api/beans')
      .set('Authorization', `Bearer ${registration.body.data.token}`).expect(200);
    await supertest(app).post('/api/auth/register').send({ loginId, password }).expect(409);
    await supertest(app).post('/api/auth/register').send({ loginId: 'aa', password: 'short' }).expect(400);
    await supertest(app).post('/api/auth/register').send({ loginId: 'ADMIN', password }).expect(409);
    await getPool().query('DELETE FROM users WHERE login_id = $1', [loginId]);
  });
  it('mengganti password setelah memverifikasi password lama dan mencabut sesi perangkat lain', async () => {
    const loginId = `ganti_${randomUUID().replace(/-/g, '').slice(0, 8)}`;
    const oldPassword = 'password-awal-123';
    const newPassword = 'password-baru-456';
    const registration = await supertest(app).post('/api/auth/register').send({ loginId, password: oldPassword }).expect(201);
    const otherToken = (await supertest(app).post('/api/auth/login')
      .send({ loginId, password: oldPassword }).expect(200)).body.data.token;
    const currentToken = registration.body.data.token;

    await supertest(app).patch('/api/auth/password').set('Authorization', `Bearer ${currentToken}`)
      .send({ currentPassword: 'bukan-password-yang-benar', newPassword }).expect(401);
    await supertest(app).patch('/api/auth/password').set('Authorization', `Bearer ${currentToken}`)
      .send({ currentPassword: oldPassword, newPassword: 'pendek' }).expect(400);
    await supertest(app).patch('/api/auth/password').set('Authorization', `Bearer ${currentToken}`)
      .send({ currentPassword: oldPassword, newPassword: oldPassword }).expect(400);
    const changed = await supertest(app).patch('/api/auth/password').set('Authorization', `Bearer ${currentToken}`)
      .send({ currentPassword: oldPassword, newPassword }).expect(200);
    expect(changed.body.message).toMatch(/berhasil diubah/i);
    await supertest(app).get('/api/beans').set('Authorization', `Bearer ${currentToken}`).expect(200);
    await supertest(app).get('/api/beans').set('Authorization', `Bearer ${otherToken}`).expect(401);

    const account = await getPool().query('SELECT password_hash FROM users WHERE login_id = $1', [loginId]);
    expect(verifyPassword(oldPassword, account.rows[0].password_hash)).toBe(false);
    expect(verifyPassword(newPassword, account.rows[0].password_hash)).toBe(true);
    await getPool().query('DELETE FROM users WHERE login_id = $1', [loginId]);
  });
  it('mewajibkan login dan memisahkan data antar akun', async () => {
    await supertest(app).get('/api/beans').expect(401);
    const bean = await addBean();
    const secondUserId = randomUUID();
    await getPool().query(
      'INSERT INTO users (id, login_id, password_hash, role) VALUES ($1, $2, $3, $4)',
      [secondUserId, 'user-dua', hashPassword('password-dua'), 'user']
    );
    const secondToken = (await supertest(app).post('/api/auth/login').send({ loginId: 'user-dua', password: 'password-dua' }).expect(200)).body.data.token;
    const adminRequest = supertest(app);
    await adminRequest.get(`/api/beans/${bean}`).set('Authorization', `Bearer ${secondToken}`).expect(404);
    await adminRequest.get('/api/admin/overview').set('Authorization', `Bearer ${authToken}`).expect(403);
    const overview = await adminRequest.get('/api/admin/overview').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(overview.body.data.users).toHaveLength(3);
    expect(Number(overview.body.data.totals.users)).toBe(3);
    await adminRequest.get('/api/beans').set('Authorization', `Bearer ${adminToken}`).expect(403);
    await adminRequest.post('/api/beans').set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Kopi admin', origin: 'Aceh' }).expect(403);
    await adminRequest.get('/api/brews').set('Authorization', `Bearer ${adminToken}`).expect(403);
    await adminRequest.get('/api/stats').set('Authorization', `Bearer ${adminToken}`).expect(403);
    await adminRequest.get('/api/archive/beans').set('Authorization', `Bearer ${adminToken}`).expect(403);
    const inventory = await adminRequest.get('/api/admin/data?type=beans').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(inventory.body.meta.total).toBe(1);
    expect(inventory.body.data[0]).toMatchObject({ id: bean, ownerLoginId: 'user' });
  });
  it('membatasi seduhan publik ke pengguna login dan mengizinkan admin memoderasinya', async () => {
    const bean = await addBean();
    const created = await request(app).post('/api/brews').send({
      bean, method: 'v60', doseGrams: 15, waterGrams: 240, grindSize: 'medium', rating: 4, isPublic: true, notes: 'Rasa floral'
    }).expect(201);
    const brewId = created.body.data.id;
    const publicFeed = await request(app).get('/api/community/brews').expect(200);
    expect(publicFeed.body.data[0].ownerLoginId).toBe('user');
    const otherFeed = await supertest(app).get('/api/community/brews').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(otherFeed.body.data[0].id).toBe(brewId);
    await supertest(app).get(`/api/admin/brews/${brewId}`).set('Authorization', `Bearer ${authToken}`).expect(403);
    expect((await supertest(app).get(`/api/admin/brews/${brewId}`)
      .set('Authorization', `Bearer ${adminToken}`).expect(200)).body.data.ownerLoginId).toBe('user');
    const changed = await supertest(app).patch(`/api/admin/brews/${brewId}/visibility`)
      .set('Authorization', `Bearer ${adminToken}`).send({ isPublic: false }).expect(200);
    expect(changed.body.data.isPublic).toBe(false);
    await supertest(app).get(`/api/admin/brews/${brewId}`).set('Authorization', `Bearer ${adminToken}`).expect(404);
    const privateInventory = await supertest(app).get('/api/admin/data?type=brews').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(privateInventory.body.data[0]).toMatchObject({ id: brewId, isPublic: false, ownerLoginId: 'user' });
    expect((await request(app).get('/api/community/brews')).body.meta.total).toBe(0);
    await supertest(app).patch(`/api/admin/brews/${brewId}/visibility`)
      .set('Authorization', `Bearer ${adminToken}`).send({ isPublic: true }).expect(200);
    await supertest(app).put(`/api/admin/brews/${brewId}`).set('Authorization', `Bearer ${adminToken}`)
      .send({ rating: 5, notes: 'Catatan dimoderasi admin' }).expect(200);
    expect((await request(app).get(`/api/brews/${brewId}`)).body.data.rating).toBe(5);
    await supertest(app).delete(`/api/admin/brews/${brewId}`).set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect((await request(app).get('/api/community/brews')).body.meta.total).toBe(0);
  });
  it('menambahkan seed contoh hanya ke database kosong', async () => {
    const seeded = await seedDatabase();
    expect(seeded).toEqual({ seeded: true, beanCount: 17, brewCount: 50 });
    const counts = await getPool().query(
      'SELECT (SELECT COUNT(*)::int FROM beans) AS beans, (SELECT COUNT(*)::int FROM brews) AS brews'
    );
    expect(Number(counts.rows[0].beans)).toBe(17);
    expect(Number(counts.rows[0].brews)).toBe(50);
    expect((await seedDatabase()).seeded).toBe(false);
  });
  it('menambahkan admin tanpa mengubah password pengguna atau data aplikasi', async () => {
    const userPasswordHash = (await getPool().query(
      "SELECT password_hash FROM users WHERE login_id = 'user'"
    )).rows[0].password_hash;
    const previousAdminPassword = process.env.SEED_ADMIN_PASSWORD;
    process.env.SEED_ADMIN_PASSWORD = 'password-admin-baru';
    try {
      await getPool().query("DELETE FROM users WHERE login_id = 'admin'");
      expect(await seedAdminAccount()).toEqual({ created: true });

      const adminHash = (await getPool().query(
        "SELECT password_hash FROM users WHERE login_id = 'admin'"
      )).rows[0].password_hash;
      expect(verifyPassword('password-admin-baru', adminHash)).toBe(true);
      expect((await getPool().query(
        "SELECT password_hash FROM users WHERE login_id = 'user'"
      )).rows[0].password_hash).toBe(userPasswordHash);
      expect(Number((await getPool().query('SELECT COUNT(*) AS count FROM beans')).rows[0].count)).toBe(0);
      expect(Number((await getPool().query('SELECT COUNT(*) AS count FROM brews')).rows[0].count)).toBe(0);

      process.env.SEED_ADMIN_PASSWORD = 'admin123';
      expect(await seedAdminAccount()).toEqual({ created: false });
      adminToken = (await supertest(app).post('/api/auth/login')
        .send({ loginId: 'admin', password: 'admin123' }).expect(200)).body.data.token;
    } finally {
      if (previousAdminPassword === undefined) delete process.env.SEED_ADMIN_PASSWORD;
      else process.env.SEED_ADMIN_PASSWORD = previousAdminPassword;
    }
  });
  it('melayani health check', async () => {
    const { body } = await request(app).get('/api/health').expect(200);
    expect(body.data.status).toBe('ok');
  });
  it('membuat dan menampilkan biji kopi', async () => {
    const created = await request(app).post('/api/beans').send({ name: 'Kopi Gayo', origin: 'Aceh' }).expect(201);
    expect(created.body.data.id).toBeTruthy();
    expect((await request(app).get('/api/beans')).body.meta.total).toBe(1);
    await request(app).put(`/api/beans/${created.body.data.id}`).send({ name: 'Gayo Premium', origin: 'Aceh' }).expect(200);
    expect((await request(app).get(`/api/beans/${created.body.data.id}`)).body.data.name).toBe('Gayo Premium');
    await request(app).delete(`/api/beans/${created.body.data.id}`).expect(200);
  });
  it('menolak data biji tidak valid dengan 400', async () => {
    const result = await request(app).post('/api/beans').send({ name: 'x', origin: '' }).expect(400);
    expect(result.body.errors).toContainEqual({ field: 'name', message: 'Nama Biji Kopi minimal 2 karakter' });
  });
  it('menyimpan foto biji kopi yang diunggah sebagai data URL', async () => {
    const imageUrl = `data:image/webp;base64,${Buffer.alloc(500 * 1024).toString('base64')}`;
    const created = await request(app).post('/api/beans').send({ name: 'Kopi Foto', origin: 'Aceh', imageUrl }).expect(201);
    expect(created.body.data.imageUrl).toBe(imageUrl);
    expect((await request(app).get(`/api/beans/${created.body.data.id}`).expect(200)).body.data.imageUrl).toBe(imageUrl);
  });
  it('menolak foto biji kopi dengan tipe data yang tidak didukung', async () => {
    const result = await request(app).post('/api/beans').send({
      name: 'Kopi Foto', origin: 'Aceh', imageUrl: 'data:image/svg+xml;base64,PHN2Zy8+'
    }).expect(400);
    expect(result.body.errors).toContainEqual(expect.objectContaining({ field: 'imageUrl' }));
  });
  it('mengarsipkan Biji Kopi beserta Seduhan terkait dan memulihkannya bersama', async () => {
    const bean = await addBean();
    const privateBrew = await request(app).post('/api/brews').send({ bean, method: 'v60', doseGrams: 15, waterGrams: 240, grindSize: 'medium', rating: 4 }).expect(201);
    const publicBrew = await request(app).post('/api/brews').send({
      bean, method: 'v60', doseGrams: 16, waterGrams: 250, grindSize: 'medium', rating: 5, isPublic: true
    }).expect(201);
    const archived = await request(app).delete(`/api/beans/${bean}`).expect(200);
    expect(archived.body.data.archivedBrews).toBe(2);
    expect((await request(app).get('/api/beans')).body.meta.total).toBe(0);
    expect((await request(app).get('/api/brews')).body.meta.total).toBe(0);
    expect((await request(app).get('/api/stats')).body.data.totalBrews).toBe(0);
    expect((await request(app).get('/api/stats')).body.data.totalBeans).toBe(0);
    expect((await request(app).get('/api/archive/beans')).body.meta.total).toBe(1);
    const archivedBrews = await request(app).get('/api/archive/brews');
    expect(archivedBrews.body.meta.total).toBe(2);
    expect(archivedBrews.body.data.map(brew => brew.id)).toEqual(expect.arrayContaining([
      privateBrew.body.data.id, publicBrew.body.data.id
    ]));
    await request(app).post('/api/brews').send({ bean, method: 'v60', doseGrams: 15, waterGrams: 240, rating: 4 }).expect(404);
    const restored = await request(app).patch(`/api/archive/beans/${bean}/restore`).expect(200);
    expect(restored.body.data.restoredBrews).toBe(2);
    expect((await request(app).get('/api/beans')).body.meta.total).toBe(1);
    expect((await request(app).get('/api/brews')).body.meta.total).toBe(2);
    const restoredPrivateBrew = await request(app).get(`/api/brews/${privateBrew.body.data.id}`).expect(200);
    const restoredPublicBrew = await request(app).get(`/api/brews/${publicBrew.body.data.id}`).expect(200);
    expect(restoredPrivateBrew.body.data.isPublic).toBe(false);
    expect(restoredPublicBrew.body.data.isPublic).toBe(true);
  });
  it('memulihkan dan menghapus permanen Seduhan melalui Arsip', async () => {
    const bean = await addBean();
    const brew = await request(app).post('/api/brews').send({
      bean, method: 'v60', doseGrams: 15, waterGrams: 240, grindSize: 'medium', rating: 4
    }).expect(201);
    const id = brew.body.data.id;
    await request(app).delete(`/api/brews/${id}`).expect(200);
    expect((await request(app).get('/api/archive/brews')).body.meta.total).toBe(1);
    await request(app).patch(`/api/archive/brews/${id}/restore`).expect(200);
    expect((await request(app).get('/api/brews')).body.meta.total).toBe(1);
    await request(app).delete(`/api/brews/${id}`).expect(200);
    await request(app).delete(`/api/archive/brews/${id}`).expect(200);
    expect((await request(app).get('/api/archive/brews')).body.meta.total).toBe(0);
  });
  it('tidak memulihkan Seduhan yang diarsipkan mandiri saat Biji Kopi dipulihkan', async () => {
    const bean = await addBean();
    const createBrew = () => request(app).post('/api/brews').send({
      bean, method: 'v60', doseGrams: 15, waterGrams: 240, grindSize: 'medium', rating: 4
    }).expect(201);
    const independentlyArchived = await createBrew();
    await createBrew();
    await request(app).delete(`/api/brews/${independentlyArchived.body.data.id}`).expect(200);
    await request(app).delete(`/api/beans/${bean}`).expect(200);
    await request(app).patch(`/api/archive/beans/${bean}/restore`).expect(200);
    expect((await request(app).get('/api/brews')).body.meta.total).toBe(1);
    expect((await request(app).get('/api/archive/brews')).body.meta.total).toBe(1);
    await request(app).patch(`/api/archive/brews/${independentlyArchived.body.data.id}/restore`).expect(200);
    expect((await request(app).get('/api/brews')).body.meta.total).toBe(2);
  });
  it('menghapus permanen Biji Kopi terarsip beserta Seduhan terkait', async () => {
    const bean = await addBean();
    await request(app).post('/api/brews').send({ bean, method: 'v60', doseGrams: 15, waterGrams: 240, grindSize: 'medium', rating: 4 }).expect(201);
    await request(app).delete(`/api/beans/${bean}`).expect(200);
    const result = await request(app).delete(`/api/archive/beans/${bean}`).expect(200);
    expect(result.body.data.deletedBrews).toBe(1);
    expect((await request(app).get('/api/archive/beans')).body.meta.total).toBe(0);
    expect((await request(app).get('/api/archive/brews')).body.meta.total).toBe(0);
  });
  it('menolak penghapusan permanen jika data belum masuk Arsip', async () => {
    const bean = await addBean();
    const brew = await request(app).post('/api/brews').send({
      bean, method: 'v60', doseGrams: 15, waterGrams: 240, grindSize: 'medium', rating: 4
    }).expect(201);
    await request(app).delete(`/api/archive/brews/${brew.body.data.id}`).expect(409);
    await request(app).delete(`/api/archive/beans/${bean}`).expect(404);
  });
  it('membuat, menampilkan, dan mengganti status favorit seduhan', async () => {
    const bean = await addBean();
    const created = await request(app).post('/api/brews').send({
      bean, method: 'v60', doseGrams: 15, waterGrams: 240, grindSize: 'medium', rating: 5, cupping: { aroma: 8, flavor: 9 }
    }).expect(201);
    expect(created.body.data.ratio).toBe(16);
    expect(created.body.data.cuppingAverage).toBe(8.5);
    expect(created.body.data.bean.name).toBe('Kopi Gayo');
    const beanDetail = (await request(app).get(`/api/beans/${bean}`).expect(200)).body.data;
    expect(beanDetail.brewCount).toBe(1);
    expect(beanDetail.avgRating).toBe(5);
    expect((await request(app).get('/api/beans').expect(200)).body.data[0].brewCount).toBe(1);
    const updated = await request(app).patch(`/api/brews/${created.body.data.id}/favorite`).expect(200);
    expect(updated.body.data.isFavorite).toBe(true);
    expect((await request(app).get(`/api/brews/${created.body.data.id}`)).body.data.bean.origin).toBe('Aceh');
    const listed = await request(app).get('/api/brews').query({ beanId: bean, favorite: 'true' }).expect(200);
    expect(listed.body.meta.total).toBe(1);
    expect(listed.body.data[0].bean.name).toBe('Kopi Gayo');
    const stats = (await request(app).get('/api/stats').expect(200)).body.data;
    expect(stats.totalBrews).toBe(1);
    expect(stats.topBean.count).toBe(1);
    expect(stats.methodBreakdown[0].count).toBe(1);
    await request(app).put(`/api/brews/${created.body.data.id}`).send({ rating: 4 }).expect(200);
    expect((await request(app).get(`/api/brews/${created.body.data.id}`)).body.data.rating).toBe(4);
    await request(app).delete(`/api/brews/${created.body.data.id}`).expect(200);
  });
  it('menolak cupping score di luar rentang', async () => {
    const bean = await addBean();
    const result = await request(app).post('/api/brews').send({
      bean, method: 'v60', doseGrams: 15, waterGrams: 240, rating: 4, cupping: { aroma: 11 }
    }).expect(400);
    expect(result.body.errors).toContainEqual({ field: 'cupping.aroma', message: 'Nilai aroma maksimal 10' });
  });
  it('menyediakan statistik dan 404 untuk data yang tidak ada', async () => {
    expect((await request(app).get('/api/stats')).body.data.totalBrews).toBe(0);
    await request(app).get(`/api/beans/${randomUUID()}`).expect(404);
  });
  it('menolak format ID yang tidak valid', async () => {
    await request(app).get('/api/brews/nope').expect(400);
  });
});
