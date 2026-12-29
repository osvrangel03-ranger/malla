// Servidor de pruebas: responde como Supabase usando la base en memoria de backend.mjs.
// Uso: node tests/servidor.mjs   (y la app con VITE_SUPABASE_URL=http://localhost:54321)
// Para elegir con qué persona "entra" Google: GET /__persona?n=ana
import crypto from 'node:crypto';
import http from 'node:http';
import { as, createDb } from './backend.mjs';

const PORT = 54321;
const PEOPLE = { ana: 'Ana López', beto: 'Beto Ruiz', osv: 'Osvaldo' };
const idOf = (name) => {
  const hex = crypto.createHash('md5').update(name).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
};
const db = await createDb();
await db.query('insert into private.moderators values ($1)', [idOf('osv')]);
const files = new Map();
const codes = new Map();
let person = 'ana';
let down = false;
// La función de verdad, con un OpenAI de mentira: GET /__revisor?v=ok|sexual|caido
let reviewer = 'ok';
let checkPhoto;
globalThis.Deno = {
  env: { get: (name) => ({ SUPABASE_URL: `http://localhost:${PORT}`, SUPABASE_SECRET_KEYS: '{"default":"sb_secret_prueba"}' })[name] },
  serve: (fn) => { checkPhoto = fn; },
};
const realFetch = globalThis.fetch;
globalThis.fetch = (url, init) => {
  if (!String(url).includes('api.openai.com')) return realFetch(url, init);
  if (reviewer === 'caido') return Promise.resolve(new Response('', { status: 503 }));
  return Promise.resolve(Response.json({ results: [{ categories: { [reviewer]: true } }] }));
};
await import('../../supabase/functions/revisar-foto/index.ts');
await db.query('select private.start_photo_filter()');

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
function sessionFor(name) {
  const id = idOf(name);
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id, aud: 'authenticated', role: 'authenticated', email: `${name}@prueba.test`,
    user_metadata: { name: PEOPLE[name] }, app_metadata: { provider: 'google' },
    created_at: new Date().toISOString(),
  };
  return {
    access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp, role: 'authenticated' })}.x`,
    token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: name, user,
  };
}
const userOf = (request) => {
  const part = (request.headers.authorization ?? '').split('.')[1];
  try { return JSON.parse(Buffer.from(part, 'base64url')).sub ?? null; } catch { return null; }
};
const safe = (name) => { if (!/^[a-z_]+$/.test(name)) throw new Error('nombre'); return name; };

async function handle(request, body) {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  const json = () => JSON.parse(body.toString() || '{}');
  const user = userOf(request);
  const path = url.pathname;

  if (path === '/__persona') { person = url.searchParams.get('n'); return [200, {}]; }
  if (path === '/__revisor') { reviewer = url.searchParams.get('v'); return [200, {}]; }
  if (path === '/functions/v1/revisar-foto') {
    const response = await checkPhoto(new Request(url, { method: 'POST', headers: request.headers, body }));
    return [response.status, await response.json()];
  }
  if (path === '/auth/v1/user') return user ? [200, { id: user }] : [401, {}];
  const isServer = request.headers.apikey === 'sb_secret_prueba';
  if (path === '/__caido') { down = url.searchParams.get('v') === '1'; return [200, {}]; }

  if (path === '/auth/v1/authorize') {
    const id = idOf(person);
    await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [id]);
    const code = crypto.randomUUID();
    codes.set(code, { name: person, challenge: url.searchParams.get('code_challenge') });
    return [302, null, { location: `${url.searchParams.get('redirect_to')}?code=${code}` }];
  }
  if (path === '/auth/v1/token') {
    if (url.searchParams.get('grant_type') === 'refresh_token') return [200, sessionFor(json().refresh_token)];
    const { auth_code, code_verifier } = json();
    const saved = codes.get(auth_code);
    const hash = crypto.createHash('sha256').update(code_verifier ?? '').digest('base64url');
    if (!saved || saved.challenge !== hash) return [400, { message: 'pkce' }];
    codes.delete(auth_code);
    return [200, sessionFor(saved.name)];
  }
  if (path === '/auth/v1/logout') return [204, null];

  let match = path.match(/^\/rest\/v1\/rpc\/(\w+)$/);
  if (match) {
    const args = Object.entries(json());
    const list = args.map(([key], i) => `${safe(key)} => $${i + 1}`).join(', ');
    const sql = `select * from public.${safe(match[1])}(${list})`;
    const values = args.map(([, v]) => v);
    const rows = isServer ? (await db.query(sql, values)).rows : await as(db, user, sql, values);
    // Como PostgREST: un valor suelto si la función devuelve uno, lista si devuelve varios.
    const { rows: [fn] } = await db.query(
      `select proretset as many, prorettype = 'void'::regtype as void,
         proargmodes is null and typtype <> 'c' as plain
       from pg_proc join pg_type t on t.oid = prorettype
       where proname = $1 and pronamespace = 'public'::regnamespace`, [match[1]]);
    if (fn.void) return [204, null];
    if (!fn.plain) return [200, rows];
    const items = rows.map((row) => row[match[1]]);
    return [200, fn.many ? items : items[0] ?? null];
  }
  match = path.match(/^\/rest\/v1\/(\w+)$/);
  if (match) {
    const table = safe(match[1]);
    const row = request.method === 'DELETE' ? [] : Object.entries(json());
    const filters = [...url.searchParams].filter(([, v]) => v.startsWith('eq.'));
    const values = [...row.map(([, v]) => v), ...filters.map(([, v]) => v.slice(3))];
    const where = filters.map(([k], i) => `${safe(k)} = $${row.length + i + 1}`).join(' and ');
    if (request.method === 'POST') {
      await as(db, user, `insert into public.${table} (${row.map(([k]) => safe(k))}) values (${row.map((_, i) => `$${i + 1}`)})`, values);
    } else if (request.method === 'PATCH') {
      await as(db, user, `update public.${table} set ${row.map(([k], i) => `${safe(k)} = $${i + 1}`)} where ${where}`, values);
    } else await as(db, user, `delete from public.${table} where ${where}`, values);
    return [request.method === 'POST' ? 201 : 204, null];
  }

  if (path.startsWith('/storage/v1/object/public/fotos/')) {
    const file = files.get(path.slice('/storage/v1/object/public/fotos/'.length));
    return file ? [200, file.data, { 'content-type': file.type }] : [404, {}];
  }
  if (path === '/storage/v1/object/list/fotos') {
    const rows = await as(db, user, 'select name from storage.objects where name like $1', [`${json().prefix}/%`]);
    return [200, rows.map((row) => ({ name: row.name.split('/')[1] }))];
  }
  if (path === '/storage/v1/object/fotos' && request.method === 'DELETE') {
    const rows = await as(db, user, 'delete from storage.objects where name = any($1) returning name', [json().prefixes]);
    for (const row of rows) files.delete(row.name);
    return [200, rows];
  }
  if (path.startsWith('/storage/v1/object/fotos/')) {
    const name = path.slice('/storage/v1/object/fotos/'.length);
    if (request.method === 'DELETE' && isServer) {
      await db.query('delete from storage.objects where name = $1', [name]);
      files.delete(name);
      return [200, {}];
    }
    const form = await new Response(body, { headers: { 'content-type': request.headers['content-type'] } }).formData();
    const blob = [...form.values()].find((value) => typeof value !== 'string');
    await as(db, user, `insert into storage.objects (bucket_id, name) values ('fotos', $1)`, [name]);
    files.set(name, { data: Buffer.from(await blob.arrayBuffer()), type: blob.type });
    return [200, { Key: `fotos/${name}`, path: name }];
  }
  return [404, { message: `sin ruta: ${request.method} ${path}` }];
}

http.createServer((request, response) => {
  const chunks = [];
  request.on('data', (chunk) => chunks.push(chunk));
  request.on('end', async () => {
    const cors = {
      'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
      'access-control-allow-methods': '*', 'cache-control': 'no-store',
    };
    cors['access-control-allow-headers'] = request.headers['access-control-request-headers'] ?? '*';
    if (request.method === 'OPTIONS') return response.writeHead(204, cors).end();
    if (down && !request.url.startsWith('/__')) return request.socket.destroy();
    let result;
    try { result = await handle(request, Buffer.concat(chunks)); } catch (error) {
      result = [400, { message: error.message, code: error.code }];
      console.log(request.method, request.url, error.message);
    }
    const [status, data, headers] = result;
    const isRaw = Buffer.isBuffer(data);
    response.writeHead(status, { ...cors, 'content-type': 'application/json', ...headers });
    response.end(data === null ? undefined : isRaw ? data : JSON.stringify(data));
  });
}).listen(PORT, () => console.log(`Supabase de prueba en http://localhost:${PORT}`));
