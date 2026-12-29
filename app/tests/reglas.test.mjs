// Uso: node --test tests/reglas.test.mjs
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { as, createDb } from './backend.mjs';

const [ANA, BETO, MOD, NEW] = ['a', 'b', 'c', 'd'].map((x) => `${x.repeat(8)}-0000-4000-8000-000000000000`);
const MALLA_POST = '00000000-0000-4000-8000-000000000011';
let db;
const run = (user, sql, params) => as(db, user, sql, params);
const denied = (promise, pattern = /permission denied|row-level security/) => assert.rejects(promise, pattern);
const post = async (user, file, extra = 'x') =>
  (await run(user, `insert into posts (image, width, height, caption) values ($1, 900, 1200, $2) returning id`,
    [`${user}/${file}.webp`, extra]))[0].id;

before(async () => {
  db = await createDb();
  for (const id of [ANA, BETO, MOD, NEW]) await db.query('insert into auth.users (id) values ($1)', [id]);
  await run(ANA, `insert into profiles (handle, name) values ('ana', 'Ana')`);
  await run(BETO, `insert into profiles (handle, name) values ('beto', 'Beto')`);
  await run(MOD, `insert into profiles (handle, name) values ('osv', 'Osv')`);
  await db.query('insert into private.moderators values ($1)', [MOD]);
});

test('sin sesión se lee pero no se escribe', async () => {
  assert.equal((await run(null, 'select * from feed()')).length, 4);
  await denied(run(null, `insert into comments (post_id, text) values ($1, 'hola')`, [MALLA_POST]));
  await denied(run(null, `insert into profiles (handle, name) values ('nadie', 'N')`));
  await denied(run(null, 'select * from me()'));
  await denied(run(null, 'select * from likes'));
});

test('no se puede suplantar a Malla ni volverse oficial o moderador', async () => {
  await denied(run(NEW, `insert into profiles (handle, name) values ('malla_oficial', 'M')`));
  await denied(run(NEW, `insert into profiles (handle, name, kind) values ('otro', 'M', 'team')`));
  await denied(run(ANA, `update profiles set kind = 'team'`));
  await denied(run(ANA, `update profiles set handle = 'soporte'`), /usuario_fijo/);
  await denied(run(ANA, 'insert into private.moderators values ($1)', [ANA]));
  await denied(run(ANA, 'select * from private.bans'));
  await assert.rejects(run(NEW, `insert into profiles (handle, name) values ('ana', 'Otra')`), /unique/);
  await assert.rejects(run(NEW, `insert into profiles (handle, name) values ('Ana!', 'Otra')`), /check/);
});

test('sin perfil no se publica ni se suben fotos', async () => {
  await assert.rejects(post(NEW, 'a'), /foreign key/);
  await denied(run(NEW, `insert into storage.objects (bucket_id, name) values ('fotos', $1)`, [`${NEW}/a.webp`]));
});

test('publicar solo a nombre propio y con foto propia', async () => {
  const id = await post(ANA, 'uno');
  await denied(run(ANA, `insert into posts (image, width, height) values ($1, 1, 1)`, [`${BETO}/x.webp`]));
  await denied(run(ANA, `insert into posts (image, width, height) values ('/feed/centro.webp', 1, 1)`));
  await denied(run(ANA, `insert into posts (image, width, height, author_id) values ($1, 1, 1, $2)`, [`${ANA}/y.webp`, BETO]));
  await denied(run(ANA, `insert into posts (image, width, height, link_href) values ($1, 1, 1, 'https://malo')`, [`${ANA}/z.webp`]));
  await denied(run(ANA, `update posts set caption = 'otro'`));
  await run(BETO, 'delete from posts where id = $1', [id]);
  assert.equal((await run(null, 'select * from feed(only_post => $1)', [id])).length, 1, 'Beto no borra lo de Ana');
  await run(ANA, 'delete from posts where id = $1', [id]);
  assert.equal((await run(null, 'select * from feed(only_post => $1)', [id])).length, 0);
});

test('fotos: solo en la carpeta propia', async () => {
  const add = (user, name) => run(user, `insert into storage.objects (bucket_id, name) values ('fotos', $1)`, [name]);
  await add(ANA, `${ANA}/foto.webp`);
  await denied(add(ANA, `${BETO}/foto.webp`));
  await run(BETO, 'delete from storage.objects');
  assert.equal((await db.query('select * from storage.objects')).rows.length, 1);
  assert.equal((await run(BETO, 'select * from storage.objects')).length, 0);
});

test('me gusta, seguir y conteos', async () => {
  await run(ANA, 'insert into likes (post_id) values ($1)', [MALLA_POST]);
  await assert.rejects(run(ANA, 'insert into likes (post_id) values ($1)', [MALLA_POST]), /duplicate/);
  const seen = async (user) => (await run(user, 'select likes, liked from feed(only_post => $1)', [MALLA_POST]))[0];
  assert.deepEqual(await seen(ANA), { likes: 1, liked: true });
  assert.deepEqual(await seen(BETO), { likes: 1, liked: false });
  assert.equal((await run(BETO, 'select * from likes')).length, 0, 'no se ve quién dio me gusta');

  const id = await post(BETO, 'seguido');
  assert.equal((await run(ANA, 'select * from feed(only_following => true)')).length, 0);
  await run(ANA, 'insert into follows (followed_id) values ($1)', [BETO]);
  assert.deepEqual((await run(ANA, 'select id from feed(only_following => true)')).map((p) => p.id), [id]);
  const [page] = await run(ANA, `select followers, followed from profile_page('beto')`);
  assert.deepEqual(page, { followers: 1, followed: true });
  await assert.rejects(run(ANA, 'insert into follows (followed_id) values ($1)', [ANA]), /check/);
});

test('comentarios: borra quien escribió, el dueño de la publicación o moderación', async () => {
  const id = await post(ANA, 'comentada');
  const say = async (user) =>
    (await run(user, `insert into comments (post_id, text) values ($1, 'hola') returning id`, [id]))[0].id;
  const count = async () => (await run(null, 'select * from post_comments($1)', [id])).length;
  const fromAna = await say(ANA);
  const fromBeto = await say(BETO);
  await run(BETO, 'delete from comments where id = $1', [fromAna]);
  assert.equal(await count(), 2);
  await run(ANA, 'delete from comments where id = $1', [fromBeto]);
  assert.equal(await count(), 1);
  await run(MOD, 'delete from comments where id = $1', [fromAna]);
  assert.equal(await count(), 0);
  await denied(run(ANA, `insert into comments (post_id, text, author_id) values ($1, 'x', $2)`, [id, BETO]));
});

test('reportes: solo moderación los ve; suspender oculta y bloquea', async () => {
  const bad = await post(BETO, 'mala', 'spam');
  await run(ANA, `insert into reports (post_id, reason) values ($1, 'Es spam')`, [bad]);
  assert.equal((await run(ANA, 'select * from open_reports()')).length, 0);
  assert.equal((await run(ANA, 'select * from reports')).length, 0);
  const [report] = await run(MOD, 'select * from open_reports()');
  assert.equal(report.target, bad);
  assert.deepEqual(report.reasons, ['Es spam']);

  await assert.rejects(run(ANA, 'select ban_account($1)', [BETO]), /sin_permiso/);
  await assert.rejects(run(MOD, 'select ban_account($1)', [MOD]), /es_moderador/);
  await run(MOD, 'select ban_account($1)', [BETO]);
  assert.equal((await run(null, 'select * from feed(only_post => $1)', [bad])).length, 0);
  assert.equal((await run(null, `select * from profile_page('beto')`)).length, 0);
  await denied(post(BETO, 'otra'));
  await denied(run(BETO, 'insert into likes (post_id) values ($1)', [MALLA_POST]));
  await db.query('delete from private.bans');
});

test('límite de publicaciones por día', async () => {
  await assert.rejects(
    (async () => { for (let i = 0; i < 25; i++) await post(MOD, `n${i}`); })(),
    /limite_publicaciones/,
  );
});

test('borrar mi cuenta se lleva todo lo mío y nada más', async () => {
  await run(ANA, 'select delete_my_account()');
  assert.equal((await run(null, `select * from profile_page('ana')`)).length, 0);
  const left = await db.query('select 1 from posts where author_id = $1 union all select 1 from likes where user_id = $1', [ANA]);
  assert.equal(left.rows.length, 0);
  assert.equal((await run(null, `select * from profile_page('beto')`)).length, 1);
  await assert.rejects(run(null, 'select delete_my_account()'), /permission denied/);
});
