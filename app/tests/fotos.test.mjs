// El filtro de fotos: lo que decide la base y lo que hace la función revisar-foto.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { as, createDb } from './backend.mjs';

const ANA = '00000000-0000-4000-8000-00000000000a';
const MOD = '00000000-0000-4000-8000-00000000000c';
let db;
let n = 0;
const run = (who, sql, params) => as(db, who, sql, params);
const upload = async (who = ANA) => {
  const name = `${who}/f${(n += 1)}.webp`;
  await run(who, `insert into storage.objects (bucket_id, name) values ('fotos', $1)`, [name]);
  return name;
};
const mark = async (image, status) => {
  await db.query('select begin_photo_check($1, $2)', [image, image.split('/')[0]]);
  await db.query(`select save_photo_check($1, $2, '')`, [image, status]);
};
const post = (image, who = ANA) =>
  run(who, `insert into posts (image, width, height, caption) values ($1, 9, 9, 'hola')`, [image]);
const count = async (table) => Number((await db.query(`select count(*) from ${table}`)).rows[0].count);

before(async () => {
  db = await createDb();
  for (const [id, handle] of [[ANA, 'ana'], [MOD, 'osv']]) {
    await db.query('insert into auth.users (id) values ($1)', [id]);
    await run(id, 'insert into profiles (handle, name) values ($1, $1)', [handle]);
  }
  await db.query('insert into private.moderators values ($1)', [MOD]);
});

test('apagado no estorba; encendido exige revisar', async () => {
  const old = await upload();
  await post(old);
  await db.query('select private.start_photo_filter()');
  await assert.rejects(post(await upload()), /foto_sin_revisar/);
  await assert.rejects(run(ANA, 'update profiles set avatar = $1', [old]), /foto_sin_revisar/);
});

test('aprobada se publica, rechazada no, y nadie se aprueba solo', async () => {
  const [good, bad, mine] = [await upload(), await upload(), await upload()];
  await mark(good, 'ok');
  await post(good);
  await mark(bad, 'blocked');
  await assert.rejects(post(bad), /foto_no_permitida/);
  await assert.rejects(run(ANA, 'select begin_photo_check($1, $2)', [mine, ANA]), /permission denied/);
  await assert.rejects(run(ANA, `select save_photo_check($1, 'ok', '')`, [mine]), /permission denied/);
  await assert.rejects(run(ANA, 'select private.start_photo_filter()'), /permission denied/);
  await assert.rejects(run(ANA, `insert into private.photo_checks values ($1, 'ok')`, [mine]), /permission denied/);
  await assert.rejects(run(ANA, 'select * from held_photos()'), /sin_permiso/);
});

test('no se cambia la foto aprobada por otra con el mismo nombre', async () => {
  const image = await upload();
  await mark(image, 'ok');
  await run(ANA, 'delete from storage.objects where name = $1', [image]);
  await db.query('delete from storage.objects where name = $1', [image]);
  await assert.rejects(
    run(ANA, `insert into storage.objects (bucket_id, name) values ('fotos', $1)`, [image]),
    /row-level security/,
  );
});

test('en espera no se ve hasta que moderación la aprueba', async () => {
  const total = await count('posts');
  const [a, b] = [await upload(), await upload()];
  await mark(a, 'pending');
  await mark(b, 'pending');
  await post(a);
  await run(ANA, `insert into listings (title, price, category, images, place, phone) values ('Mesa', 5, 'hogar', $1, 'Centro', '8331234567')`, [[b]]);
  assert.equal(await count('posts'), total);
  assert.equal(await count('listings'), 0);
  assert.equal(Number((await run(MOD, 'select pending from me()'))[0].pending), 2);
  const held = await run(MOD, 'select * from held_photos()');
  assert.deepEqual(held.map((h) => [h.kind, h.handle, h.text]), [['posts', 'ana', 'hola'], ['listings', 'ana', 'Mesa']]);
  await assert.rejects(run(ANA, 'select decide_photo($1, true)', [held[0].id]), /sin_permiso/);
  await run(MOD, 'select decide_photo($1, true)', [held[0].id]);
  const [saved] = (await db.query('select author_id, created_by, caption from posts where image = $1', [a])).rows;
  assert.deepEqual(saved, { author_id: ANA, created_by: ANA, caption: 'hola' });
  assert.deepEqual((await run(MOD, 'select decide_photo($1, false)', [held[1].id])).map((r) => r.decide_photo), [b]);
  assert.equal(await count('listings'), 0);
  await assert.rejects(run(ANA, `insert into stories (image) values ($1)`, [b]), /foto_no_permitida/);
});

test('la foto de perfil en espera deja la anterior y guarda lo demás', async () => {
  const [first, second] = [await upload(), await upload()];
  await mark(first, 'ok');
  await run(ANA, 'update profiles set avatar = $1', [first]);
  await mark(second, 'pending');
  await run(ANA, `update profiles set avatar = $1, bio = 'nueva'`, [second]);
  const read = async () => (await run(null, `select avatar, bio from profiles where handle = 'ana'`))[0];
  assert.deepEqual(await read(), { avatar: first, bio: 'nueva' });
  const [held] = await run(MOD, 'select * from held_photos()');
  assert.deepEqual((await run(MOD, 'select decide_photo($1, true)', [held.id])).map((r) => r.decide_photo), [first]);
  assert.equal((await read()).avatar, second);
});

test('no se puede apartar a nombre de otra persona, y hay tope de espera', async () => {
  const image = await upload();
  await mark(image, 'pending');
  await assert.rejects(
    run(ANA, `insert into posts (author_id, image, width, height) values ($1, $2, 9, 9)`, [MOD, image]),
    /row-level security/,
  );
  for (let i = 0; i < 5; i += 1) {
    const other = await upload();
    await mark(other, 'pending');
    await post(other);
  }
  await assert.rejects(post(image), /limite_espera/);
  await run(ANA, 'select delete_my_account()');
  assert.equal(await count('private.held'), 0);
});

test('la función: sesión, resultado, caída del revisor y borrado de lo prohibido', async () => {
  let handler;
  let answer = () => Response.json({ results: [{ categories: {} }] });
  const calls = [];
  globalThis.Deno = {
    env: { get: (name) => ({ SUPABASE_URL: 'http://db', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', OPENAI_API_KEY: 'k' })[name] },
    serve: (fn) => { handler = fn; },
  };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    calls.push([init.method ?? 'GET', url, init.body && JSON.parse(init.body)]);
    if (url.endsWith('/auth/v1/user')) {
      return init.headers.authorization === 'Bearer ana' ? Response.json({ id: ANA }) : new Response('', { status: 401 });
    }
    if (url.includes('begin_photo_check')) return Response.json('new');
    if (url.includes('save_photo_check')) return new Response(null, { status: 204 });
    if (url.includes('openai.com')) return answer();
    return new Response(new Uint8Array([1, 2, 3]));
  };
  try {
    await import('../../supabase/functions/revisar-foto/index.ts');
    const ask = async (token) => {
      calls.length = 0;
      const response = await handler(new Request('http://f', {
        method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ image: `${ANA}/a.webp` }),
      }));
      return [response.status, (await response.json()).status];
    };
    const saved = () => calls.find(([, url]) => url.includes('save_photo_check'))[2].result;
    assert.deepEqual(await ask('otro'), [401, undefined]);
    assert.equal(calls.length, 1);
    assert.deepEqual(await ask('ana'), [200, 'ok']);
    assert.equal(calls.find(([, url]) => url.includes('openai'))[2].input[0].image_url.url, 'data:image/webp;base64,AQID');
    answer = () => Response.json({ results: [{ categories: { violence: true } }] });
    assert.deepEqual(await ask('ana'), [200, 'ok']);
    for (const name of ['sexual', 'violence/graphic', 'self-harm']) {
      answer = () => Response.json({ results: [{ categories: { [name]: true } }] });
      assert.deepEqual(await ask('ana'), [200, 'blocked']);
      assert.equal(saved(), 'blocked');
      assert.ok(calls.some(([method, url]) => method === 'DELETE' && url.endsWith(`${ANA}/a.webp`)));
    }
    for (const fail of [() => new Response('', { status: 429 }), () => { throw new Error('red'); }, () => Response.json({})]) {
      answer = fail;
      assert.deepEqual(await ask('ana'), [200, 'pending']);
      assert.equal(saved(), 'pending');
    }
  } finally {
    globalThis.fetch = real;
  }
});
