// Que la app y el servidor entiendan lo mismo, y qué sale en Explorar y en la lupa.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { registerHooks } from 'node:module';
import { as, createDb } from './backend.mjs';

// Los archivos de la app se importan sin extensión.
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\/\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { expand, matcher, sound, toDoc } = await import('../src/lib/search.ts');

const ANA = '11111111-1111-4111-8111-111111111111';
const BETO = '22222222-2222-4222-8222-222222222222';
const CARO = '33333333-3333-4333-8333-333333333333';
let db;
const run = (user, sql, params) => as(db, user, sql, params);
const post = async (user, name, caption, hours, place = null) => {
  const [{ id }] = await run(user, `insert into posts (author_id, image, width, height, caption, place) values ($1, $2, 1, 1, $3, $4) returning id`, [user, `${user}/${name}.webp`, caption, place]);
  await db.query(`update posts set created_at = now() - $2 * interval '1 hour' where id = $1`, [id, hours]);
  return id;
};

before(async () => {
  db = await createDb();
  for (const [id, handle, name] of [[ANA, 'ana', 'Ana López'], [BETO, 'beto_g', 'Roberto González'], [CARO, 'caro', 'Carolina Vázquez']]) {
    await db.query('insert into auth.users (id) values ($1)', [id]);
    await run(id, `insert into profiles (handle, name) values ($1, $2)`, [handle, name]);
  }
});

const CASES = [
  // [lo que se escribe, lo que hay, ¿debe salir?]
  ['vodega aurera', 'Bodega Aurrera', true],
  ['tacos', 'Taquería El Güero', true],
  ['tacso', 'Los mejores tacos', true],
  ['basques', 'Carolina Vázquez', true],
  ['gonsales', 'Roberto González', true],
  ['refri', 'Refrigerador Mabe seminuevo', true],
  ['carro barato', 'Coche en venta, barato', true],
  ['cel', 'Teléfono Samsung', true],
  ['donde hay una farmasia', 'Farmacia Guadalajara', true],
  ['guadalahara', 'Farmacia Guadalajara', true],
  ['biscicleta', 'Bici rodada 26', true],
  ['bicicleta', 'Bici rodada 26', true],
  ['electrodomestcos', 'Venta de electrodomésticos', true],
  ['tiendaana', 'Tienda Ana', true],
  ['cuadra 200', 'Cuadra 100', false],
  ['madero', 'Tampico', false],
  ['pizza', 'Plaza', false],
  ['lopez', 'Lomas', false],
  ['', 'Lo que sea', false],
  ['%_|', 'Lo que sea', false],
];

test('la app y el servidor califican igual', async () => {
  for (const [query, doc, expected] of CASES) {
    const asked = expand(query);
    const local = matcher(asked)(toDoc(doc));
    const { rows: [server] } = await db.query('select private.score($1, $2) as value, private.sound($2) as heard', [asked, doc]);
    assert.equal(local > 0, expected, `${query} / ${doc}: ${local}`);
    assert.ok(Math.abs(local - server.value) < 0.001, `${query} / ${doc}: app ${local}, servidor ${server.value}`);
    assert.equal(sound(doc), server.heard);
  }
});

test('la lupa encuentra personas y publicaciones', async () => {
  const found = await run(null, 'select * from search_people($1)', [expand('carolina basques')]);
  assert.equal(found[0].handle, 'caro');
  assert.ok(!('phone' in found[0]) && !('owner_id' in found[0]));
  const id = await post(BETO, 'p1', 'Atardecer hermoso', 1, 'Playa Miramar');
  const posts = await run(null, 'select * from search_posts($1)', [expand('plalla miramr')]);
  assert.ok(posts.some((item) => item.id === id));
  await db.query('insert into private.bans (user_id) values ($1)', [BETO]);
  assert.equal((await run(null, 'select * from search_people($1)', ['roberto'])).length, 0);
  assert.equal((await run(null, 'select * from search_posts($1)', ['atardecer'])).length, 0);
  await db.query('delete from private.bans');
  await db.query('delete from posts where id = $1', [id]);
});

test('lo de un grupo solo le sale a sus miembros', async () => {
  const [{ create_group: group }] = await run(ANA, `select create_group('Vecinos Tolteca', '', null)`);
  await run(ANA, `insert into posts (author_id, group_id, caption) values ($1, $2, 'Junta de vecinos el sábado')`, [ANA, group]);
  assert.equal((await run(ANA, `select * from search_posts('junta')`)).length, 1);
  assert.equal((await run(BETO, `select * from search_posts('junta')`)).length, 0);
  assert.equal((await run(BETO, `select * from local_groups('besinos')`))[0].id, group);
});

test('Marketplace: primero lo que mejor responde', async () => {
  const sell = (title, description) => run(ANA, `insert into listings (title, price, category, description, images, place, phone) values ($1, 1, 'otros', $2, $3, 'Centro', '8331234567')`, [title, description, [`${ANA}/x.webp`]]);
  await sell('Refrigerador Mabe', '');
  await sell('Mesa', 'cabe junto al refrigerador');
  const found = await run(null, 'select title from market(search => $1)', [expand('refrijerador')]);
  assert.deepEqual(found.map((item) => item.title), ['Refrigerador Mabe', 'Mesa']);
  assert.equal((await run(null, `select * from market()`)).length, 2);
});

test('Explorar: lo que no sigues, primero lo más movido', async () => {
  const quiet = await post(BETO, 'a', 'Nueva sin reacciones', 1);
  const hot = await post(BETO, 'b', 'De ayer, muy comentada', 10);
  const own = await post(BETO, 'c', 'Me doy me gusta solo', 2);
  const mine = await post(ANA, 'd', 'Mía', 1);
  await run(BETO, 'insert into likes (post_id) values ($1)', [own]);
  await run(CARO, 'insert into likes (post_id) values ($1)', [hot]);
  await run(CARO, `insert into comments (post_id, author_id, text) values ($1, $2, 'wow')`, [hot, CARO]);
  const ids = async (user, args = '') => (await run(user, `select id from explore(${args})`)).map((row) => row.id);
  const beto = [hot, quiet, own];
  assert.deepEqual((await ids(ANA)).filter((id) => beto.includes(id)), beto);
  assert.ok(!(await ids(ANA)).includes(mine));
  assert.deepEqual(await ids(ANA, '1, 1'), [(await ids(ANA))[1]]);
  await run(ANA, 'insert into follows (followed_id) values ($1)', [BETO]);
  assert.ok(!(await ids(ANA)).some((id) => beto.includes(id)));
  assert.ok((await ids(null)).includes(mine));
});
