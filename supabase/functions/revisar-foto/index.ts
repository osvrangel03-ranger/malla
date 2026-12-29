// Revisa cada foto antes de que se pueda publicar.
// La app sube la foto y llama aquí con su ruta. OpenAI dice si trae contenido sexual,
// sangriento o de autolesión; el resultado queda en la base, que es quien deja publicar.
//
// Secreto: OPENAI_API_KEY. Lo escribe Osvaldo en Supabase; nunca va en la app ni en git.
// Para cambiar de proveedor basta con reescribir `review`.

const env = (name: string) => Deno.env.get(name) ?? '';
const URL_BASE = env('SUPABASE_URL');
const SERVER_KEY =
  (JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}') as Record<string, string>).default ||
  env('SUPABASE_SERVICE_ROLE_KEY');
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const BLOCKED = ['sexual', 'violence/graphic', 'self-harm', 'self-harm/intent', 'self-harm/instructions'];

type Verdict = { status: 'ok' | 'blocked' | 'pending'; reason: string };

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
  });

/** Las llaves viejas (JWT) van también en Authorization; las nuevas solo en apikey. */
const asServer = (): Record<string, string> => ({
  apikey: SERVER_KEY,
  'content-type': 'application/json',
  ...(SERVER_KEY.startsWith('eyJ') ? { authorization: `Bearer ${SERVER_KEY}` } : {}),
});

async function rpc<T>(name: string, args: unknown): Promise<T> {
  const response = await fetch(`${URL_BASE}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: asServer(),
    body: JSON.stringify(args),
  });
  const text = await response.text();
  if (!response.ok) throw new Error((JSON.parse(text || '{}') as { message?: string }).message ?? name);
  return (text ? JSON.parse(text) : null) as T;
}

async function whoAsks(authorization: string): Promise<string | null> {
  const response = await fetch(`${URL_BASE}/auth/v1/user`, {
    headers: { apikey: SERVER_KEY, authorization },
  });
  return response.ok ? ((await response.json()) as { id: string }).id : null;
}

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(text);
}

/** Si el revisor no contesta, la foto espera a que moderación la vea. */
async function review(image: string): Promise<Verdict> {
  const photo = await fetch(`${URL_BASE}/storage/v1/object/public/fotos/${image}`);
  if (!photo.ok) throw new Error(`foto ${photo.status}`);
  const type = image.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  const url = `data:${type};base64,${toBase64(new Uint8Array(await photo.arrayBuffer()))}`;
  const response = await fetch('https://api.openai.com/v1/moderations', {
    method: 'POST',
    headers: { authorization: `Bearer ${env('OPENAI_API_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'omni-moderation-latest',
      input: [{ type: 'image_url', image_url: { url } }],
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`revisor ${response.status}`);
  const { results } = (await response.json()) as { results: { categories: Record<string, boolean> }[] };
  const found = results[0]!.categories;
  const reasons = BLOCKED.filter((name) => found[name]);
  return reasons.length
    ? { status: 'blocked', reason: reasons.join(', ') }
    : { status: 'ok', reason: '' };
}

async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') return reply(405, { error: 'metodo' });
  const who = await whoAsks(request.headers.get('authorization') ?? '');
  if (!who) return reply(401, { error: 'sin_sesion' });
  const { image } = (await request.json().catch(() => ({}))) as { image?: unknown };
  if (typeof image !== 'string') return reply(400, { error: 'foto' });

  let known: string;
  try {
    known = await rpc<string>('begin_photo_check', { photo: image, who });
  } catch (error) {
    return reply(400, { error: (error as Error).message });
  }
  if (known !== 'new') return reply(200, { status: known });

  let verdict: Verdict;
  try {
    verdict = await review(image);
  } catch (error) {
    // Solo el motivo técnico: ni la foto ni de quién es.
    console.error('en espera:', (error as Error).message);
    verdict = { status: 'pending', reason: 'El revisor no contestó' };
  }
  await rpc('save_photo_check', { photo: image, result: verdict.status, why: verdict.reason });
  if (verdict.status === 'blocked') {
    await fetch(`${URL_BASE}/storage/v1/object/fotos/${image}`, {
      method: 'DELETE',
      headers: asServer(),
    }).catch(() => {});
  }
  return reply(200, { status: verdict.status });
}

Deno.serve((request: Request) =>
  handle(request).catch((error: Error) => {
    console.error(error.message);
    return reply(500, { error: 'interno' });
  }),
);
