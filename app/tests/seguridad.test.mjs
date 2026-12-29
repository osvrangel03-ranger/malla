// Ataques a la base: una persona cualquiera contra la moderación, otras cuentas y las tablas.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { as, createDb } from './backend.mjs';

const [MALO, ANA, MOD] = ['d', 'e', 'f'].map((x) => `${x.repeat(8)}-0000-4000-8000-000000000000`);
const TEAM = '00000000-0000-4000-8000-000000000001';
let db;
let post;
let pagina;
const run = (user, sql, params) => as(db, user, sql, params);
const rejects = (promise, pattern = /permission denied|row-level security|sin_permiso/) => assert.rejects(promise, pattern);
const verified = async (id) => (await db.query('select verified from profiles where id = $1', [id])).rows[0].verified;
const signUp = async (id, handle, name = handle, email = `${handle}@prueba.test`) => {
  await db.query('insert into auth.users (id, email) values ($1, $2)', [id, email]);
  await run(id, 'insert into profiles (handle, name) values ($1, $2)', [handle, name]);
};

before(async () => {
  db = await createDb();
  await signUp(MALO, 'malo');
  await signUp(ANA, 'ana');
  await signUp(MOD, 'osv');
  await db.query('insert into private.moderators values ($1)', [MOD]);
  [{ id: post }] = await run(ANA, `insert into posts (image, width, height, caption) values ($1, 1, 1, 'mía') returning id`, [`${ANA}/a.webp`]);
  await run(ANA, `select create_page('pagina_ana', 'Página de Ana', '', 'Negocio')`);
  [{ id: pagina }] = await run(ANA, 'select id from my_pages()');
});

test('nadie se vuelve moderador ni toca la lista', async () => {
  for (const user of [MALO, ANA, MOD, null]) {
    await rejects(run(user, 'insert into private.moderators values ($1)', [MALO]));
    await rejects(run(user, 'select * from private.moderators'));
    await rejects(run(user, 'delete from private.moderators'));
    await rejects(run(user, 'delete from private.bans'));
  }
  // Ninguna función de la base escribe esa lista: solo se cambia a mano en Supabase.
  const { rows } = await db.query(`select proname from pg_proc where prosrc ~* '(insert into|update|delete from)\\s+private\\.moderators'`);
  assert.deepEqual(rows, []);
  assert.equal((await run(MALO, 'select is_moderator from me()'))[0].is_moderator, false);
  assert.equal((await run(MOD, 'select is_moderator from me()'))[0].is_moderator, true);
});

test('verificar: solo moderación, por ningún camino', async () => {
  for (const user of [MALO, null]) {
    await rejects(run(user, 'select set_verified($1, true)', [MALO]));
    await rejects(run(user, 'update profiles set verified = true where id = $1', [MALO]));
    await rejects(run(user, `insert into profiles (handle, name, verified) values ('otro', 'x', true)`));
  }
  await rejects(run(ANA, 'update profiles set verified = true where id = $1', [pagina]));
  assert.equal(await verified(MALO), false);
  assert.equal(await verified(pagina), false);
  await run(MOD, 'select set_verified($1, true)', [ANA]);
  assert.equal(await verified(ANA), true);
});

test('las herramientas de moderación no le responden a nadie más', async () => {
  await run(ANA, `insert into reports (post_id, reason) values ('00000000-0000-4000-8000-000000000011', 'x')`);
  await run(ANA, `select send_message('hola, esto es privado')`);
  await rejects(run(MALO, 'select ban_account($1)', [ANA]));
  await rejects(run(MALO, 'select ban_account($1)', [MOD]));
  await rejects(run(MALO, 'select * from read_messages($1)', [ANA]));
  await rejects(run(MALO, `select send_message('soy Malla', $1)`, [ANA]));
  assert.deepEqual(await run(MALO, 'select * from inbox()'), []);
  assert.deepEqual(await run(MALO, 'select * from open_reports()'), []);
  assert.deepEqual(await run(MALO, 'select * from reports'), []);
  await run(MALO, 'delete from reports');
  assert.equal((await run(MOD, 'select * from open_reports()')).length, 1);
});

test('no se tocan cuentas, páginas ni publicaciones ajenas', async () => {
  for (const id of [MOD, ANA, pagina, TEAM]) {
    await run(MALO, `update profiles set name = 'Robada', bio = 'x' where id = $1`, [id]);
    await rejects(run(MALO, `insert into posts (author_id, image, width, height) values ($1, $2, 1, 1)`, [id, `${MALO}/x.webp`]));
    await rejects(run(MALO, `insert into stories (author_id, image) values ($1, $2)`, [id, `${MALO}/x.webp`]));
    await rejects(run(MALO, `insert into comments (post_id, author_id, text) values ($1, $2, 'x')`, [post, id]));
    await rejects(run(MALO, `insert into listings (seller_id, title, price, category, images, place, phone) values ($1, 'xxx', 1, 'otros', $2, 'x', '8331234567')`, [id, [`${MALO}/x.webp`]]));
  }
  await run(MALO, 'delete from posts');
  await rejects(run(MALO, 'delete from profiles'));
  await rejects(run(MALO, 'select delete_page($1)', [pagina]));
  await rejects(run(MALO, `update posts set caption = 'x'`));
  const { rows } = await db.query(`select (select count(*)::int from posts) as posts, (select count(*)::int from profiles where name = 'Robada') as robadas`);
  assert.deepEqual(rows, [{ posts: 5, robadas: 0 }]);
  // Ni dando me gusta, siguiendo o reportando a nombre de otra persona.
  await rejects(run(MALO, 'insert into likes (post_id, user_id) values ($1, $2)', [post, ANA]));
  await rejects(run(MALO, 'insert into follows (follower_id, followed_id) values ($1, $2)', [ANA, MALO]));
  await rejects(run(MALO, `insert into posts (image, width, height, link_label, link_href) values ($1, 1, 1, 'x', 'javascript:alert(1)')`, [`${MALO}/y.webp`]));
});

test('nadie se hace pasar por Malla ni por verificado con su nombre', async () => {
  const rename = (name) => run(MALO, 'update profiles set name = $1 where id = $2', [name, MALO]);
  for (const name of ['Malla', 'MALLA Oficial', 'm.a.l.l.a', '𝗠𝗮𝗹𝗹𝗮', 'Soporte Malla', 'Equipo de Malla', 'Moderador', 'Маlla', 'Ma\u200Blla ✅'])
    await rejects(rename(name), /usuario_reservado/);
  await rename('Osvaldo ✅\u202E✔️');
  assert.ok(!/[✅✔\u202E]/.test((await db.query('select name from profiles where id = $1', [MALO])).rows[0].name));
  for (const name of ['Mallas y Cercas García', 'José Ñoño 🌮', 'La Mallá Ciclónica']) await rename(name);
  await assert.rejects(rename('✅'), /profiles_name_check/);
  await rejects(run(MALO, `select create_page('una_pagina', 'Malla Tampico', '', 'x')`), /usuario_reservado/);
  await rejects(run(MALO, `select create_group('Malla oficial', '', null)`), /usuario_reservado/);
  await run(MOD, `update profiles set bio = 'Hola', name = 'Malla' where id = $1`, [TEAM]);
});

test('una cuenta suspendida no se limpia borrándose', async () => {
  const [first, second, other] = ['1', '2', '3'].map((x) => `${x.repeat(8)}-1111-4111-8111-111111111111`);
  await signUp(first, 'vetado', 'Vetado', 'Vetado@prueba.test');
  await run(MOD, 'select ban_account($1)', [first]);
  await run(first, 'select delete_my_account()');
  await rejects(signUp(second, 'vetado2', 'Otro', 'vetado@prueba.test'), /cuenta_suspendida/);
  await rejects(run(second, `insert into posts (image, width, height) values ($1, 1, 1)`, [`${second}/x.webp`]), /./);
  // Quien se va sin estar suspendido sí puede volver, y de él no se guarda nada.
  await signUp(other, 'normal');
  await run(other, 'select delete_my_account()');
  await signUp(other, 'normal');
  const { rows } = await db.query('select hash from private.banned_emails');
  assert.equal(rows.length, 1);
  assert.ok(!rows[0].hash.includes('@'));
});

test('aros: historias vivas de todos, sin suspendidos ni vencidas', async () => {
  await run(ANA, `insert into stories (author_id, image) values ($1, $2)`, [ANA, `${ANA}/h1.webp`]);
  await run(MALO, `insert into stories (author_id, image) values ($1, $2)`, [MALO, `${MALO}/h1.webp`]);
  await db.query(`update stories set created_at = now() - interval '25 hours' where author_id = $1`, [MALO]);
  assert.deepEqual((await run(null, 'select author_id from stories_now()')).map((s) => s.author_id), [ANA]);
});

test('todas las tablas y funciones están cerradas como se espera', async () => {
  const { rows: open } = await db.query(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private') and c.relkind = 'r' and not c.relrowsecurity`);
  assert.deepEqual(open, [], 'tablas sin reglas por renglón');
  const { rows: loose } = await db.query(`
    select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosecdef
      and not coalesce(p.proconfig::text like '%search_path=%', false)`);
  assert.deepEqual(loose, [], 'funciones con permisos altos sin search_path fijo');
  const { rows: anon } = await db.query(`
    select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute') order by 1`);
  // Las dos de avisos piden la clave secreta del teléfono: preguntan en segundo plano, sin sesión.
  assert.deepEqual(anon.map((f) => f.proname), [
    'device_notices', 'explore', 'feed', 'forget_device', 'live_stories', 'local_groups', 'market', 'post_comments', 'profile_page',
    'search_people', 'search_posts', 'stories_now']);
  const { rows: inner } = await db.query(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'authenticated']) r
    where n.nspname = 'private' and c.relkind = 'r' and has_table_privilege(r, c.oid, 'select, insert, update, delete')`);
  assert.deepEqual(inner, [], 'tablas privadas a la vista');
  const { rows: writes } = await db.query(`
    select table_name || '.' || column_name as field from information_schema.column_privileges
    where grantee in ('anon', 'authenticated') and table_schema = 'public' and privilege_type in ('INSERT', 'UPDATE')
      and column_name in ('verified', 'kind', 'owner_id', 'created_by', 'link_href', 'created_at', 'reporter_id', 'user_id', 'follower_id')`);
  assert.deepEqual(writes, [], 'columnas delicadas que alguien puede escribir');
});

test('el @ se elige una vez y no se repite', async () => {
  await rejects(run(MALO, `update profiles set handle = 'nuevo' where id = $1`, [MALO]), /usuario_fijo/);
  await rejects(run(ANA, `update profiles set handle = 'otra' where id = $1`, [pagina]), /usuario_fijo/);
  // La versión anterior de la app manda el mismo @ al guardar: debe seguir funcionando.
  await run(ANA, `update profiles set handle = 'ana', bio = 'hola' where id = $1`, [ANA]);
  await rejects(run(ANA, `select create_page('malo', 'Copia', '', 'x')`), /profiles_handle_key/);
});

test('textos: límites, limpieza y freno al spam', async () => {
  const say = async (text, on = post) => (await run(MALO, 'insert into comments (post_id, author_id, text) values ($1, $2, $3) returning text', [on, MALO, text]))[0].text;
  assert.equal(await say('jajajajaja qué chido 🔥🔥🔥'), 'jajajajaja qué chido 🔥🔥🔥');
  assert.equal(await say(`hola${'a'.repeat(200)}\n\n\n\n\nadiós`), `hol${'a'.repeat(12)}\n\nadiós`);
  await rejects(say('x '.repeat(200)), /comments_text_check/);
  await rejects(say('   \n  '), /comments_text_check/);
  await rejects(say('jajajajaja qué chido 🔥🔥🔥'), /texto_repetido/);
  await rejects(say('http://a.mx http://b.mx www.c.mx'), /muchos_enlaces/);
  const [a, b, c] = ['11', '12', '13'].map((n) => `00000000-0000-4000-8000-0000000000${n}`);
  await say('jaja', a); await say('jaja', b); await say('jaja', c);
  const long = 'Compra seguidores baratos conmigo';
  await say(long, a); await say(long, b);
  await rejects(say(long, c), /texto_repetido/);
  await say('uno'); await say('dos'); await say('tres');
  await rejects(say('cuatro'), /limite_comentarios/);
  await rejects(run(MALO, 'update profiles set name = $1 where id = $2', ['nombre '.repeat(9), MALO]), /profiles_name_check/);
  await rejects(run(ANA, `insert into posts (image, width, height, caption) values ($1, 1, 1, $2)`, [`${ANA}/z.webp`, 'ab '.repeat(200)]), /posts_caption_check/);
});
