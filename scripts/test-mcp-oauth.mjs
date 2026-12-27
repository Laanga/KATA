// Conexión completa del MCP oficial con un cliente real y un Supabase local. Ver docs/MCP.md
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const config = JSON.parse(
  fs.readFileSync(process.env.KATA_LOCAL_CONFIG ?? '/tmp/kata-local-supabase.json', 'utf8'),
);
const APP = process.env.KATA_APP_URL ?? 'http://localhost:3000';
for (const url of [config.API_URL, APP])
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url))
    throw new Error('This test requires disposable local Supabase and Kata');
const KEY = config.PUBLISHABLE_KEY || config.ANON_KEY;
const PASSWORD = 'Local-integration-only-2026!';
const RETURN_URL = 'http://localhost:9/callback';
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(config.API_URL, config.SERVICE_ROLE_KEY, options);
const people = {
  a: 'aaaaaaaa-0000-4000-8000-00000000000a',
  b: 'aaaaaaaa-0000-4000-8000-00000000000b',
  outsider: 'aaaaaaaa-0000-4000-8000-00000000000c',
};

/** Sesión web de una persona, con las cookies que guardaría su navegador. */
async function signIn(label) {
  const jar = new Map();
  const web = createServerClient(config.API_URL, KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await web.auth.signInWithPassword({
    email: `mcp-${label}@example.test`,
    password: PASSWORD,
  });
  assert.equal(error, null);
  const visit = (path, init) =>
    fetch(new URL(path, APP), {
      redirect: 'manual',
      ...init,
      headers: { cookie: [...jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('; ') },
    });
  return { web, visit };
}

/** Lo que guarda una aplicación como Claude o ChatGPT entre un paso y otro. */
function createApp(name) {
  const saved = {};
  const provider = {
    redirectUrl: RETURN_URL,
    clientMetadata: {
      client_name: name,
      redirect_uris: [RETURN_URL],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    },
    clientInformation: () => saved.client,
    saveClientInformation: (value) => void (saved.client = value),
    tokens: () => saved.tokens,
    saveTokens: (value) => void (saved.tokens = value),
    redirectToAuthorization: (url) => void (saved.authorization = url),
    saveCodeVerifier: (value) => void (saved.verifier = value),
    codeVerifier: () => saved.verifier,
  };
  const transport = () =>
    new StreamableHTTPClientTransport(new URL('/mcp', APP), { authProvider: provider });
  return { saved, transport };
}

/** La aplicación recibe el 401, se registra y abre la autorización: devuelve su identificador. */
async function requestAccess(app) {
  const transport = app.transport();
  await assert.rejects(new Client({ name: 'qa', version: '1' }).connect(transport), /Unauthorized/);
  const response = await fetch(app.saved.authorization, { redirect: 'manual' });
  const consent = new URL(response.headers.get('location'));
  assert.equal(consent.origin + consent.pathname, `${APP}/oauth/consent`);
  return { transport, id: consent.searchParams.get('authorization_id') };
}

async function connect(app, person) {
  const { transport, id } = await requestAccess(app);
  const page = await person.visit(`/oauth/consent?authorization_id=${id}`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), new RegExp(app.saved.client.client_name));
  const { data, error } = await person.web.auth.oauth.approveAuthorization(id, {
    skipBrowserRedirect: true,
  });
  assert.equal(error, null);
  await transport.finishAuth(new URL(data.redirect_url).searchParams.get('code'));
  const client = new Client({ name: 'qa', version: '1' });
  await client.connect(app.transport());
  return client;
}

async function call(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  const { text } = result.content[0];
  return result.isError ? { error: text } : JSON.parse(text);
}

const step = (message) => console.log(`✓ ${message}`);
const removePeople = () =>
  Promise.all(Object.values(people).map((id) => admin.auth.admin.deleteUser(id)));

await removePeople();
const registered = [];
try {
  for (const [label, id] of Object.entries(people)) {
    const { error } = await admin.auth.admin.createUser({
      id,
      email: `mcp-${label}@example.test`,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { username: `Qa${label}` },
    });
    assert.equal(error, null);
  }
  const [a, b, outsider] = await Promise.all(Object.keys(people).map(signIn));
  const available = async (person) => (await person.visit('/api/connected-apps')).json();
  assert.deepEqual(await available(a), { available: true });
  assert.deepEqual(await available(b), { available: true });
  assert.deepEqual(await available(outsider), { available: false });
  assert.equal((await fetch(`${APP}/api/connected-apps`)).status, 401);
  step('Solo las cuentas de prueba ven la opción en Ajustes');

  const visitor = createApp('QA visitante');
  const { id: pendingId } = await requestAccess(visitor);
  registered.push(visitor.saved.client.client_id);
  const consentPath = `/oauth/consent?authorization_id=${pendingId}`;
  const login = await fetch(APP + consentPath, { redirect: 'manual' });
  assert.equal(new URL(login.headers.get('location'), APP).pathname, '/login');
  assert.match(login.headers.get('set-cookie'), new RegExp(`kata-pending-connection=${pendingId}`));
  step('Sin sesión se pide entrar y se recuerda la conexión');

  const hidden = await outsider.visit(consentPath);
  assert.equal(hidden.status, 404);
  assert.doesNotMatch(await hidden.text(), /QA visitante/);
  // Aunque se salte la pantalla y apruebe directamente en Supabase, Kata no le deja pasar.
  await outsider.web.auth.oauth.getAuthorizationDetails(pendingId);
  const forced = await outsider.web.auth.oauth.approveAuthorization(pendingId, {
    skipBrowserRedirect: true,
  });
  assert.equal(forced.error, null);
  await visitor.transport().finishAuth(new URL(forced.data.redirect_url).searchParams.get('code'));
  const refused = await fetch(`${APP}/mcp`, {
    method: 'POST',
    headers: { authorization: `Bearer ${visitor.saved.tokens.access_token}` },
    body: '{}',
  });
  assert.equal(refused.status, 403);
  step('El resto de cuentas no puede conectar ni saltándose la pantalla');

  const denied = createApp('QA cancelada');
  const { id: deniedId } = await requestAccess(denied);
  registered.push(denied.saved.client.client_id);
  await a.visit(`/oauth/consent?authorization_id=${deniedId}`);
  const cancel = await a.web.auth.oauth.getAuthorizationDetails(deniedId);
  assert.equal(cancel.data.client.name, 'QA cancelada');
  const denial = await a.web.auth.oauth.denyAuthorization(deniedId, { skipBrowserRedirect: true });
  assert.equal(new URL(denial.data.redirect_url).searchParams.get('error'), 'access_denied');
  step('Cancelar devuelve a la aplicación sin permiso');

  const appA = createApp('QA de A');
  const appB = createApp('QA de B');
  const clientA = await connect(appA, a);
  const clientB = await connect(appB, b);
  registered.push(appA.saved.client.client_id, appB.saved.client.client_id);
  assert.equal((await clientA.listTools()).tools.length, 8);
  step('Dos cuentas conectan su aplicación y ven las 8 herramientas');

  const add = (client, title) =>
    call(client, 'kata_add_item', { type: 'BOOK', title, status: 'READING', rating: 4.5 });
  const mine = await add(clientA, 'Zzqa libro privado de A');
  const theirs = await add(clientB, 'Zzqa libro privado de B');
  assert.ok(mine.added && theirs.added, JSON.stringify([mine, theirs]));
  const titles = async (client) =>
    (await call(client, 'kata_search_library')).items.map((item) => item.title);
  assert.deepEqual(await titles(clientA), [mine.item.title]);
  assert.deepEqual(await titles(clientB), [theirs.item.title]);
  assert.ok((await call(clientB, 'kata_update_item', { id: mine.item.id, rating: 0 })).error);
  assert.ok(
    (
      await call(clientB, 'kata_add_to_collection', {
        item_id: mine.item.id,
        collection_name: 'Robada',
        create_if_missing: true,
      })
    ).error,
  );
  step('Ninguna cuenta ve ni modifica la biblioteca de la otra');

  const updated = await call(clientA, 'kata_update_item', {
    id: mine.item.id,
    status: 'COMPLETED',
    review: 'Muy bueno',
  });
  assert.equal(updated.after.status, 'COMPLETED');
  const place = { item_id: mine.item.id, collection_name: 'QA' };
  await call(clientA, 'kata_add_to_collection', { ...place, create_if_missing: true });
  assert.equal((await call(clientA, 'kata_list_collections'))[0].items.length, 1);
  await call(clientA, 'kata_remove_from_collection', place);
  assert.equal((await call(clientA, 'kata_list_collections'))[0].items.length, 0);
  assert.equal((await call(clientA, 'kata_profile')).total, 1);
  step('Todas las herramientas de la biblioteca funcionan');

  // El mismo token directamente contra Supabase, sin pasar por las herramientas.
  const token = appA.saved.tokens.access_token;
  const direct = createClient(config.API_URL, KEY, { accessToken: async () => token });
  await direct.from('media_items').delete().eq('id', mine.item.id);
  await direct.from('collections').delete().eq('user_id', people.a);
  await direct.from('collections').update({ name: 'x' }).eq('user_id', people.a);
  await direct.rpc('clear_library');
  const count = async (table) => (await a.web.from(table).select('*')).data;
  assert.equal((await count('media_items')).length, 1);
  assert.deepEqual(
    (await count('collections')).map((c) => c.name),
    ['QA'],
  );
  await a.web.from('user_preferences').insert({ user_id: people.a });
  assert.equal((await direct.from('user_preferences').select('*')).data.length, 0);
  const upload = await direct.storage
    .from('avatars')
    .upload(`${people.a}/qa.png`, Buffer.from('x'), { contentType: 'image/png' });
  assert.ok(upload.error);
  step('El token no puede borrar, vaciar, leer preferencias ni subir archivos');

  // Supabase Auth lo permitía antes de la versión 2.198 (supabase/auth#2877).
  for (const [method, path, body] of [
    ['PUT', 'user', { data: { username: 'Cambiado' } }],
    ['PUT', 'user', { password: 'Otra-clave-2026!' }],
    ['POST', 'factors', { factor_type: 'totp', friendly_name: 'QA' }],
  ]) {
    const account = await fetch(`${config.API_URL}/auth/v1/${path}`, {
      method,
      headers: {
        apikey: KEY,
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    assert.equal(account.status, 403, `${method} ${path}: usa Supabase Auth 2.198 o posterior`);
  }
  step('El token no puede cambiar la cuenta');

  const previous = appA.saved.tokens;
  appA.saved.tokens = { ...previous, access_token: 'caducado' };
  const renewed = new Client({ name: 'qa', version: '1' });
  await renewed.connect(appA.transport());
  assert.notEqual(appA.saved.tokens.access_token, 'caducado');
  assert.equal((await titles(renewed)).length, 1);
  step('La aplicación renueva su permiso sin volver a preguntar');

  const grants = await a.web.auth.oauth.listGrants();
  assert.deepEqual(
    grants.data.map((g) => g.client.name),
    ['QA de A'],
  );
  const live = appA.saved.tokens.access_token;
  const { error: revokeError } = await a.web.auth.oauth.revokeGrant({
    clientId: appA.saved.client.client_id,
  });
  assert.equal(revokeError, null);
  const after = await fetch(`${APP}/mcp`, {
    method: 'POST',
    headers: { authorization: `Bearer ${live}` },
    body: '{}',
  });
  assert.equal(after.status, 401);
  const orphan = createClient(config.API_URL, KEY, { accessToken: async () => live });
  assert.equal((await orphan.from('media_items').select('*')).data.length, 0);
  assert.equal((await titles(clientB)).length, 1);
  assert.equal((await a.visit('/library')).status, 200);
  step('Desconectar corta el acceso al momento, sin afectar a la web ni a la otra cuenta');

  let limited = 0;
  for (let i = 0; i < 13 && !limited; i++) {
    const burst = await Promise.all(
      Array.from({ length: 10 }, () =>
        fetch(`${APP}/mcp`, {
          method: 'POST',
          headers: { authorization: `Bearer ${appB.saved.tokens.access_token}` },
          body: '{',
        }),
      ),
    );
    limited = burst.filter((r) => r.status === 429).length;
  }
  assert.ok(limited > 0);
  step('El exceso de solicitudes se frena con un 429');
  console.log('PASS: conexión MCP completa');
} finally {
  await Promise.all(registered.map((id) => admin.auth.admin.oauth.deleteClient(id)));
  await removePeople();
}
