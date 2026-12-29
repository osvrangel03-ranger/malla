// Avisos: a quién le llegan, cuándo se juntan y qué no revelan. Y el WhatsApp al vender.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { as, createDb } from './backend.mjs';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [ANA, BETO] = [id(101), id(102)];
const FANS = Array.from({ length: 8 }, (_, i) => id(110 + i));
let db;
let post;
let token;
const run = (who, sql, params) => as(db, who, sql, params);
const push = (device = token) => run(null, 'select * from device_notices($1)', [device]);
const notices = async (who = ANA) => Number((await run(who, 'select notices from me()'))[0].notices);
const sell = (phone) =>
  run(ANA, `insert into listings (title, price, category, images, place, phone)
    values ('Mesa', 5, 'hogar', $1, 'Centro', $2) returning id`, [[`${ANA}/m.webp`], phone]);

before(async () => {
  db = await createDb();
  for (const [i, who] of [ANA, BETO, ...FANS].entries()) {
    await db.query('insert into auth.users (id) values ($1)', [who]);
    await run(who, 'insert into profiles (handle, name) values ($1, $2)', [`cuenta${i}`, `Cuenta ${i}`]);
  }
  await run(ANA, `insert into posts (image, width, height) values ($1, 9, 9)`, [`${ANA}/a.webp`]);
  [{ id: post }] = (await db.query('select id from posts where author_id = $1', [ANA])).rows;
  [{ register_device: token }] = await run(ANA, 'select register_device()');
});

test('pocas cosas se avisan por separado y una sola vez', async () => {
  assert.deepEqual(await push(), []);
  await run(BETO, 'insert into follows (followed_id) values ($1)', [ANA]);
  await run(BETO, 'insert into likes (post_id) values ($1)', [post]);
  await run(BETO, `insert into comments (post_id, author_id, text) values ($1, $2, 'qué bonita')`, [post, BETO]);
  await run(ANA, 'insert into likes (post_id) values ($1)', [post]);
  assert.equal(await notices(), 3);
  assert.equal(await notices(BETO), 0);
  const rows = await push();
  assert.deepEqual(rows.map((r) => [r.title, r.body, r.route]).sort(), [
    ['Cuenta 1 comentó', 'qué bonita', `#/publicacion/${post}`],
    ['Cuenta 1 te sigue', '@cuenta1', '#/perfil/cuenta1'],
    ['Me gusta', 'A alguien le gustó tu publicación', `#/publicacion/${post}`],
  ]);
  assert.deepEqual(await push(), []);
});

test('los me gusta no dicen quién', async () => {
  const like = (await run(ANA, 'select * from my_notices()')).find((n) => n.kind === 'like');
  assert.equal(like.handle, null);
  assert.equal(like.name, null);
  assert.ok(!JSON.stringify(like).includes(BETO));
});

test('más de 5 llegan en un solo resumen y luego descansa', async () => {
  for (const fan of FANS) await run(fan, 'insert into likes (post_id) values ($1)', [post]);
  await run(FANS[0], `insert into comments (post_id, author_id, text) values ($1, $2, 'hola')`, [post, FANS[0]]);
  const rows = await push();
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].title, rows[0].body, rows[0].route],
    ['Tienes 9 reacciones nuevas', '8 me gusta, 1 comentario', '#/avisos']);
  await run(FANS[1], 'insert into follows (followed_id) values ($1)', [ANA]);
  assert.deepEqual(await push(), []);
  await db.query(`update private.devices set next_at = now()`);
  assert.equal((await push()).length, 1);
});

test('al verlos se apagan, y quitar un me gusta quita el aviso', async () => {
  await run(ANA, 'select see_notices()');
  assert.equal(await notices(), 0);
  assert.ok((await run(ANA, 'select * from my_notices()')).every((n) => !n.unread));
  await run(BETO, 'delete from likes');
  await run(BETO, 'insert into likes (post_id) values ($1)', [post]);
  assert.equal(await notices(), 1);
  await run(BETO, 'delete from likes');
  assert.equal(await notices(), 0);
});

test('lo de una página le llega a quien la maneja, sin decirlo en público', async () => {
  await run(ANA, `select create_page('tacos', 'Tacos Lupe', '', 'Comida')`);
  const [page] = (await db.query(`select id from profiles where handle = 'tacos'`)).rows;
  await run(BETO, 'insert into follows (followed_id) values ($1)', [page.id]);
  assert.equal(await notices(), 1);
  assert.equal((await push())[0].title, 'Cuenta 1 te sigue · Tacos Lupe');
});

test('las claves de los teléfonos están protegidas', async () => {
  assert.deepEqual(await push('inventada'), []);
  assert.equal((await db.query('select 1 from private.devices where hash = $1', [token])).rows.length, 0);
  await assert.rejects(run(null, 'select register_device()'), /permission denied/);
  await assert.rejects(run(null, 'select * from my_notices()'), /permission denied/);
  await assert.rejects(run(BETO, 'select * from private.devices'), /permission denied/);
  await assert.rejects(run(BETO, 'select * from private.events($1, now())', [ANA]), /permission denied/);
  for (let i = 0; i < 6; i += 1) await run(BETO, 'select register_device()');
  const { rows } = await db.query('select count(*) from private.devices where user_id = $1', [BETO]);
  assert.equal(Number(rows[0].count), 5);
  await run(null, 'select forget_device($1)', [token]);
  await run(BETO, `insert into likes (post_id) values ($1)`, [post]);
  assert.deepEqual(await push(), []);
});

test('vender pide WhatsApp; lo de antes se puede marcar vendido', async () => {
  await assert.rejects(sell(null), /falta_whatsapp/);
  const [{ id: item }] = await sell('8331234567');
  await assert.rejects(run(ANA, 'update listings set phone = null where id = $1', [item]), /falta_whatsapp/);
  await db.query('update listings set phone = null');
  await run(ANA, 'update listings set sold = true where id = $1', [item]);
  await run(BETO, `insert into comments (listing_id, author_id, text) values ($1, $2, 'sigue?')`, [item, BETO]);
  const [notice] = await run(ANA, 'select * from my_notices()');
  assert.deepEqual([notice.kind, notice.listing_id], ['comment', item]);
});
