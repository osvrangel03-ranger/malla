// Páginas, verificados, grupos, historias, marketplace, buzón y pioneros.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { before, test } from 'node:test';
import { as, createDb } from './backend.mjs';

const [ANA, BETO, MOD] = ['a', 'b', 'c'].map((x) => `${x.repeat(8)}-0000-4000-8000-000000000000`);
const TEAM = '00000000-0000-4000-8000-000000000001';
let db;
let tienda;
const run = (user, sql, params) => as(db, user, sql, params);
const denied = (promise, pattern = /permission denied|row-level security|sin_permiso/) => assert.rejects(promise, pattern);
const one = async (user, sql, params) => (await run(user, sql, params))[0];
const page = (user, handle) => run(user, `select create_page($1, 'Una página', '', 'Negocio')`, [handle]);
let n = 0;
const photo = (user) => `${user}/foto-${n++}.webp`;
const insertPost = (user, author, group = null) =>
  run(user, `insert into posts (author_id, group_id, image, width, height, caption) values ($1, $2, $3, 9, 9, 'x')`,
    [author, group, photo(user)]);
const sell = (user, seller, extra = {}) => {
  const row = { seller_id: seller, title: 'Bicicleta rodada 26', price: 1500, category: 'deportes', images: [photo(user)], place: 'Centro, Tampico', phone: '8331234567', ...extra };
  const keys = Object.keys(row);
  return run(user, `insert into listings (${keys}) values (${keys.map((_, i) => `$${i + 1}`)}) returning id`, Object.values(row));
};

before(async () => {
  db = await createDb();
  for (const [id, handle] of [[ANA, 'ana'], [BETO, 'beto'], [MOD, 'osv']]) {
    await db.query('insert into auth.users (id) values ($1)', [id]);
    await run(id, `insert into profiles (handle, name) values ($1, $1)`, [handle]);
  }
  await db.query('insert into private.moderators values ($1)', [MOD]);
  await page(ANA, 'tienda_ana');
  tienda = (await one(ANA, 'select id from my_pages()')).id;
});

test('página: solo la maneja su dueña y no se ve quién es', async () => {
  await insertPost(ANA, tienda);
  await denied(insertPost(BETO, tienda));
  await run(ANA, `update profiles set bio = 'Abrimos diario', place = 'Centro', phone = '8330000000' where id = $1`, [tienda]);
  await run(BETO, `update profiles set bio = 'hackeada' where id = $1`, [tienda]);
  const seen = await one(BETO, `select * from profile_page('tienda_ana')`);
  assert.equal(seen.bio, 'Abrimos diario');
  assert.equal(seen.mine, false);
  assert.ok(!('owner_id' in seen));
  await denied(run(BETO, 'select owner_id from profiles'));
  await denied(run(BETO, 'select created_by from posts'));
  await denied(run(BETO, 'select delete_page($1)', [tienda]));
  await denied(run(ANA, `update profiles set owner_id = $1`, [BETO]));
  await assert.rejects(page(BETO, 'malla_tampico'), /usuario_reservado/);
  await denied(run(null, `select create_page('x_y_z', 'x', '', 'x')`));
});

test('la página de Malla la maneja moderación y nadie más', async () => {
  assert.deepEqual((await run(MOD, 'select handle from my_pages()')).map((p) => p.handle), ['malla']);
  await insertPost(MOD, TEAM);
  await run(MOD, `update profiles set bio = 'Hola' where id = $1`, [TEAM]);
  assert.equal((await one(null, `select bio from profile_page('malla')`)).bio, 'Hola');
  await denied(insertPost(ANA, TEAM));
  await denied(run(ANA, `insert into comments (post_id, author_id, text) values ('00000000-0000-4000-8000-000000000011', $1, 'soy malla')`, [TEAM]));
  await assert.rejects(run(MOD, `update profiles set handle = 'otra' where id = $1`, [TEAM]), /usuario_fijo/);
  await assert.rejects(run(MOD, 'select ban_account($1)', [TEAM]), /es_moderador/);
});

test('verificado: solo lo da moderación y se conserva al cambiar de nombre', async () => {
  const badge = async () => (await one(null, `select verified from profile_page('tienda_ana')`)).verified;
  await denied(run(ANA, 'select set_verified($1, true)', [tienda]));
  await denied(run(ANA, 'update profiles set verified = true'));
  await run(MOD, 'select set_verified($1, true)', [tienda]);
  assert.equal(await badge(), true);
  await run(ANA, `update profiles set bio = 'x', name = 'Una página' where id = $1`, [tienda]);
  assert.equal(await badge(), true);
  await run(ANA, `update profiles set name = 'Protección Civil' where id = $1`, [tienda]);
  assert.equal(await badge(), true);
  const notes = await run(MOD, `select reasons from open_reports() where handle = 'tienda_ana'`);
  assert.match(notes[0].reasons.join(), /de "Una página" a "Protección Civil"/);
  // Otro cambio reemplaza el aviso; quien no es moderación no lo ve ni lo borra.
  await run(ANA, `update profiles set name = 'Una página' where id = $1`, [tienda]);
  assert.equal((await run(MOD, `select total from open_reports() where handle = 'tienda_ana'`))[0].total, 1);
  assert.deepEqual(await run(ANA, 'select * from open_reports()'), []);
  await run(MOD, 'delete from reports where profile_id = $1', [tienda]);
});

test('grupos: publica quien es miembro y modera quien lo creó', async () => {
  const group = (await one(ANA, `select create_group('Colonia Águila', 'Vecinos', 'Tampico') as id`)).id;
  await denied(insertPost(BETO, BETO, group));
  await run(BETO, 'insert into group_members (group_id) values ($1)', [group]);
  await denied(run(BETO, 'insert into group_members (group_id, user_id) values ($1, $2)', [group, MOD]));
  await run(BETO, `insert into posts (group_id, caption) values ($1, 'Se fue la luz')`, [group]);
  await assert.rejects(run(BETO, `insert into posts (caption) values ('sin foto y sin grupo')`), /check/);
  assert.equal((await run(null, 'select * from feed(in_group => $1)', [group])).length, 1);
  assert.equal((await run(null, 'select * from feed()')).filter((p) => p.group_id).length, 0, 'no sale en Explorar');
  assert.equal((await run(ANA, 'select * from feed(only_following => true)')).filter((p) => p.group_id).length, 1);
  assert.equal((await run(MOD, 'select * from feed(only_following => true)')).filter((p) => p.group_id).length, 0);
  assert.equal((await one(BETO, `select members from local_groups('aguila')`)).members, 2);
  await run(BETO, `update groups set name = 'Otro nombre'`);
  await run(BETO, 'delete from groups');
  assert.equal((await one(BETO, 'select name from local_groups()')).name, 'Colonia Águila');
  await run(ANA, 'delete from posts where group_id = $1', [group]);
  assert.equal((await run(null, 'select * from feed(in_group => $1)', [group])).length, 0);
});

test('historias: duran un día y solo a nombre propio', async () => {
  await run(BETO, `insert into stories (image, text) values ($1, 'hola')`, [photo(BETO)]);
  await denied(run(BETO, `insert into stories (author_id, image) values ($1, $2)`, [ANA, photo(BETO)]));
  await denied(run(BETO, `insert into stories (image) values ($1)`, [photo(ANA)]));
  await denied(run(BETO, `insert into stories (image, created_at) values ($1, now() + interval '9 days')`, [photo(BETO)]));
  assert.equal((await run(null, `select * from live_stories('beto')`)).length, 1);
  await db.query(`update stories set created_at = now() - interval '25 hours'`);
  assert.equal((await run(null, `select * from live_stories('beto')`)).length, 0);
  assert.equal((await run(ANA, 'select * from clean_stories()')).length, 0);
  assert.equal((await run(BETO, 'select * from clean_stories()')).length, 1);
});

test('marketplace: vender, buscar, y el teléfono solo con sesión', async () => {
  const { id } = (await sell(ANA, ANA))[0];
  await sell(ANA, tienda, { title: 'Sillón café', price: 0, category: 'hogar' });
  await denied(sell(BETO, ANA));
  await denied(sell(BETO, BETO, { images: [photo(BETO), photo(ANA)] }));
  await denied(sell(BETO, BETO, { images: ['https://malo/x.webp'] }));
  await assert.rejects(sell(BETO, BETO, { price: -1 }), /check/);
  await assert.rejects(sell(BETO, BETO, { images: [] }), /check|row-level/);
  await assert.rejects(sell(BETO, BETO, { phone: '833' }), /check/);
  const titles = async (args, user = null) => (await run(user, `select title from market(${args})`)).map((l) => l.title);
  assert.deepEqual(await titles(`search => 'SILLON cafe'`), ['Sillón café']);
  assert.deepEqual(await titles(`min_price => 100`), ['Bicicleta rodada 26']);
  assert.deepEqual(await titles(`sort => 'cheap'`), ['Sillón café', 'Bicicleta rodada 26']);
  assert.deepEqual(await titles(`search => '%'`), []);
  const phone = async (user, args) => (await one(user, `select phone, has_phone from market(${args})`, args.includes('$') ? [id] : []));
  assert.deepEqual(await phone(null, 'only_listing => $1'), { phone: null, has_phone: true });
  assert.equal((await phone(BETO, 'only_listing => $1')).phone, '8331234567');
  assert.equal((await phone(BETO, `search => 'bici'`)).phone, null, 'la lista no trae teléfonos');
  await denied(run(BETO, 'select phone from listings'));

  await run(BETO, 'insert into saves (listing_id) values ($1)', [id]);
  assert.deepEqual(await titles('only_saved => true', BETO), ['Bicicleta rodada 26']);
  await run(BETO, 'update listings set price = 1');
  await run(BETO, 'delete from listings');
  assert.equal((await one(null, 'select price from market(only_listing => $1)', [id])).price, 1500);
  await run(BETO, `insert into comments (listing_id, text) values ($1, '¿Sigue disponible?')`, [id]);
  assert.equal((await one(ANA, 'select can_delete from post_comments(of_listing => $1)', [id])).can_delete, true);
  await run(ANA, 'update listings set sold = true where id = $1', [id]);
  assert.deepEqual(await titles(''), ['Sillón café']);
});

test('buzón: cada quien ve solo lo suyo y Malla contesta sin nombres', async () => {
  await run(ANA, `select send_message('Hola Malla')`);
  await denied(run(BETO, 'select * from read_messages($1)', [ANA]));
  await denied(run(BETO, `select send_message('soy malla', $1)`, [ANA]));
  await denied(run(BETO, 'select * from private.messages'));
  assert.equal((await run(BETO, 'select * from inbox()')).length, 0);
  assert.equal((await run(BETO, 'select * from read_messages()')).length, 0);
  await denied(run(null, 'select * from read_messages()'));

  assert.equal((await one(MOD, 'select unread from inbox()')).unread, 1);
  await run(MOD, 'select * from read_messages($1)', [ANA]);
  assert.equal((await one(MOD, 'select unread from inbox()')).unread, 0);
  await run(MOD, `select send_message('Qué tal', $1)`, [ANA]);
  assert.equal((await one(ANA, 'select unread from me()')).unread, 1);
  const chat = await run(ANA, 'select * from read_messages()');
  assert.deepEqual(chat.map((m) => m.from_team), [false, true]);
  assert.deepEqual(Object.keys(chat[0]).sort(), ['created_at', 'from_team', 'id', 'text']);
  assert.equal((await one(ANA, 'select unread from me()')).unread, 0);
});

test('pioneros: la primera persona de cada ciudad, sin importar acentos', async () => {
  await run(ANA, `select claim_city('Ciudad Victoria', 'Tamaulipas')`);
  await run(BETO, `select claim_city(' ciudad victoria', 'TAMAULIPAS')`);
  assert.equal((await one(ANA, 'select turn from my_city()')).turn, 1);
  assert.equal((await one(BETO, 'select turn from my_city()')).turn, 2);
  await run(BETO, `select claim_city('Mante', 'Tamaulipas')`);
  assert.equal((await one(BETO, 'select turn from my_city()')).turn, 1);
  const arrived = await run(MOD, 'select handle, city, last_text from inbox()');
  assert.ok(arrived.some((x) => x.handle === 'beto' && x.city === 'Mante' && /Quiero abrir Malla en Mante/.test(x.last_text)));
});

test('reportes de artículos, perfiles y grupos llegan a moderación', async () => {
  const { id } = await one(null, 'select id from market()');
  await run(BETO, `insert into reports (listing_id, reason) values ($1, 'engaño')`, [id]);
  await run(BETO, `insert into reports (profile_id, reason) values ($1, 'suplanta')`, [tienda]);
  await run(BETO, `insert into reports (group_id, reason) select id, 'spam' from local_groups()`);
  await assert.rejects(run(BETO, `insert into reports (listing_id, profile_id, reason) values ($1, $2, 'x')`, [id, tienda]), /check/);
  assert.deepEqual((await run(MOD, 'select target_type from open_reports()')).map((r) => r.target_type).sort(), ['group', 'listing', 'profile']);
  assert.equal((await run(ANA, 'select * from open_reports()')).length, 0);
});

test('suspender a alguien oculta sus páginas, artículos y grupos', async () => {
  await run(MOD, 'select ban_account($1)', [ANA]);
  assert.equal((await run(null, `select * from profile_page('tienda_ana')`)).length, 0);
  assert.equal((await run(null, 'select * from market()')).length, 0);
  assert.equal((await run(null, 'select * from local_groups()')).length, 0);
  await denied(insertPost(ANA, tienda));
  await denied(run(ANA, `select send_message('hola')`));
  await run(ANA, `update profiles set bio = 'cambiada' where id = $1`, [tienda]);
  assert.equal((await db.query('select bio from profiles where id = $1', [tienda])).rows[0].bio, 'x');
  await db.query('delete from private.bans');
});

test('borrar la cuenta se lleva sus páginas y deja viva la de Malla', async () => {
  await run(ANA, 'select delete_my_account()');
  assert.equal((await run(null, `select * from profile_page('tienda_ana')`)).length, 0);
  assert.equal((await run(null, `select * from profile_page('malla')`)).length, 1);
  await run(MOD, 'select delete_my_account()');
  assert.equal((await run(null, `select * from profile_page('malla')`)).length, 1);
});

test('sobre datos reales: la migración conserva cuentas, fotos y comentarios', async () => {
  const old = await createDb(['20261227000000_malla.sql']);
  await old.query('insert into auth.users (id) values ($1)', [ANA]);
  await as(old, ANA, `insert into profiles (handle, name) values ('ana', 'Ana')`);
  const [{ id }] = await as(old, ANA, `insert into posts (image, width, height, caption) values ($1, 9, 9, 'Tobi') returning id`, [`${ANA}/a.webp`]);
  await as(old, ANA, `insert into comments (post_id, text) values ($1, 'hola')`, [id]);
  await old.exec(fs.readFileSync(new URL('../../supabase/migrations/20261228000000_comunidad.sql', import.meta.url), 'utf8'));
  assert.equal((await as(old, null, 'select * from feed()')).length, 5);
  assert.equal((await as(old, null, 'select * from post_comments($1)', [id])).length, 1);
  await as(old, ANA, `insert into posts (image, width, height, caption) values ($1, 9, 9, 'la app 0.4 sigue')`, [`${ANA}/b.webp`]);
  await as(old, ANA, 'select delete_my_account()');
  assert.equal((await as(old, null, 'select * from feed()')).length, 4);
  await old.close();
});
