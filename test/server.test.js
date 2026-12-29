// Starts the server the way Render does and talks to it over HTTP.
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const TWO_PLAYERS = JSON.stringify({ Mode: 1, Type: 0, Player: 1, Assist: 0, GameSpd: 0, EndAnim: 0, MasuCntMenu: 1, MasuCnt: 8 });
let server;
let base;

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function startServer(env = {}) {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  const childEnv = { ...process.env };
  delete childEnv.SESSION_SECRET;
  server = spawn(process.execPath, ['dist/index.js'], { cwd: ROOT, env: { ...childEnv, ...env, PORT: String(port) } });
  await new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error(`no start within 10 s: ${output}`)), 10000);
    const read = (chunk) => {
      output += chunk;
      if (output.includes('listening on port')) {
        clearTimeout(timer);
        resolve();
      }
    };
    server.stdout.on('data', read);
    server.stderr.on('data', read);
    server.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`exit ${code}: ${output}`));
    });
  });
}

test.afterEach(async () => {
  if (server && server.exitCode === null) {
    server.kill();
    await new Promise((resolve) => server.once('exit', resolve));
  }
  server = undefined;
});

async function send(fields, cookie) {
  const response = await fetch(`${base}/FrontController`, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers: cookie ? { cookie } : {},
  });
  assert.equal(response.status, 200);
  const setCookie = response.headers.getSetCookie().map((value) => value.split(';')[0])[0];
  return { cookie: setCookie ?? cookie, setCookie, body: await response.json() };
}

// A new game draws the board twice, so count each drawn square once.
function discs(body) {
  const drawn = body.Callbacks.Funcs.filter((call) => call.Function === 'DrawSingle' && call.Param3 !== '0');
  return [...new Set(drawn.map((call) => `${call.Param1},${call.Param2}=${call.Param3}`))].sort();
}

function signedCookie(secret, sid) {
  const sig = crypto.createHmac('sha256', secret).update(sid).digest('base64').replace(/=+$/, '');
  return `connect.sid=${encodeURIComponent(`s:${sid}.${sig}`)}`;
}

function cookieParts(cookie) {
  const value = decodeURIComponent(cookie.split(';')[0].slice('connect.sid='.length));
  const match = /^s:(.+)\.([^.]*)$/.exec(value);
  assert.ok(match, `invalid session cookie: ${cookie}`);
  return { sid: match[1], sig: match[2] };
}

test('a cookie signed with a guessed secret is not accepted', async () => {
  await startServer();
  const started = await send({ func: 'setSetting', para: TWO_PLAYERS });
  const authentic = await send({ func: 'reversiPlay', y: 2, x: 4 }, started.cookie);
  assert.equal(authentic.setCookie, undefined);

  const { sid } = cookieParts(started.cookie);
  // White could play here in the real game.
  const forged = await post({ func: 'reversiPlay', y: 2, x: 3 }, { cookie: signedCookie('secret', sid) });
  assert.equal(forged.status, 409);
});

test('SESSION_SECRET signs the session', async () => {
  await startServer({ SESSION_SECRET: 'known-value' });
  const started = await send({ func: 'setSetting', para: TWO_PLAYERS });
  const { sid, sig } = cookieParts(started.cookie);
  assert.equal(sig, cookieParts(signedCookie('known-value', sid)).sig);
});

test('an empty SESSION_SECRET uses a generated secret', async () => {
  await startServer({ SESSION_SECRET: '' });
  const started = await send({ func: 'setSetting', para: TWO_PLAYERS });
  const { sid, sig } = cookieParts(started.cookie);
  assert.notEqual(sig, cookieParts(signedCookie('', sid)).sig);
});

test('serves the page', async () => {
  await startServer();
  const response = await fetch(`${base}/`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /<html/i);
});

test('starts a game and keeps it in the session', async () => {
  await startServer();
  const started = await send({ func: 'setSetting', para: TWO_PLAYERS });
  assert.equal(started.body.Auth, '[SUCCESS]');
  assert.deepEqual(discs(started.body), ['3,3=1', '3,4=2', '4,3=2', '4,4=1']);

  const black = await send({ func: 'reversiPlay', y: 2, x: 4 }, started.cookie);
  assert.deepEqual(discs(black.body), ['2,4=1', '3,4=1']);

  // White can play 2,3 only if the server remembers the move of black.
  const white = await send({ func: 'reversiPlay', y: 2, x: 3 }, started.cookie);
  assert.deepEqual(discs(white.body), ['2,3=2', '3,3=2']);
});

test('refuses a move on a square that is not legal', async () => {
  await startServer();
  const { cookie } = await send({ func: 'setSetting', para: TWO_PLAYERS });
  const { body } = await send({ func: 'reversiPlay', y: 0, x: 0 }, cookie);
  assert.deepEqual(
    body.Callbacks.Funcs.map((call) => [call.Function, call.Param1, call.Param2]),
    [['ViewMsgDlg', 'エラー', 'そのマスには置けません。'], ['Moves', '', '']]
  );
});

test('refuses a move outside the largest board', async () => {
  await startServer();
  const para = JSON.stringify({ ...JSON.parse(TWO_PLAYERS), MasuCntMenu: 5, MasuCnt: 16 });
  const { cookie } = await send({ func: 'setSetting', para });
  for (const [y, x] of [[16, 0], [0, 16]]) {
    const { body } = await send({ func: 'reversiPlay', y, x }, cookie);
    assert.deepEqual(body.Callbacks.Funcs.map((call) => call.Function), ['ViewMsgDlg', 'Moves'], `${y},${x}`);
  }
});

function post(fields, headers) {
  return fetch(`${base}/FrontController`, { method: 'POST', body: new URLSearchParams(fields), headers });
}

test('refuses a command from another site and leaves the game alone', async () => {
  await startServer();
  const { cookie } = await send({ func: 'setSetting', para: TWO_PLAYERS });
  const move = { func: 'reversiPlay', y: 2, x: 4 };
  for (const headers of [
    { origin: 'https://evil.example' },
    { origin: 'null' },
    { origin: `${base}.evil.example` },
    { 'sec-fetch-site': 'cross-site' },
    { 'sec-fetch-site': 'same-site' },
    { 'sec-fetch-site': 'cross-site', origin: base },
  ]) {
    const response = await post(move, { cookie, ...headers });
    assert.equal(response.status, 403, JSON.stringify(headers));
    assert.deepEqual(response.headers.getSetCookie(), []);
  }
  // The same move is still open, so none of the refused ones was played.
  const { body } = await send(move, cookie);
  assert.deepEqual(discs(body), ['2,4=1', '3,4=1']);
});

test('accepts a command from its own page', async () => {
  await startServer();
  const { cookie } = await send({ func: 'setSetting', para: TWO_PLAYERS });
  for (const headers of [
    {},
    { origin: base },
    { 'sec-fetch-site': 'same-origin', origin: base },
    { 'sec-fetch-site': 'same-origin' },
    { 'sec-fetch-site': 'none' },
  ]) {
    const response = await post({ func: 'reset' }, { cookie, ...headers });
    assert.equal(response.status, 200, JSON.stringify(headers));
  }
});

test('the session cookie is secure behind the HTTPS proxy and works without it', async () => {
  await startServer();
  const attributes = async (headers) => {
    const [cookie] = (await post({ func: 'setSetting', para: TWO_PLAYERS }, headers)).headers.getSetCookie();
    return cookie.split('; ').slice(1).sort();
  };
  assert.deepEqual(await attributes({ 'x-forwarded-proto': 'https' }), ['HttpOnly', 'Path=/', 'SameSite=Lax', 'Secure']);
  assert.deepEqual(await attributes({}), ['HttpOnly', 'Path=/', 'SameSite=Lax']);
});

test('answers 409 for a game that the server does not have, and starts none', async () => {
  await startServer();
  for (const command of [{ func: 'reversiPlay', y: 2, x: 4 }, { func: 'reset' }, { func: 'redraw' }, { func: 'undo' }]) {
    const response = await post(command, {});
    assert.equal(response.status, 409, command.func);
    assert.deepEqual(await response.json(), { Auth: '', Callbacks: { Funcs: [] } });
    assert.deepEqual(response.headers.getSetCookie(), []);
  }
});

const BAD_SETTINGS = {
  'no para': {},
  'broken JSON': { para: '{' },
  'form fields': { 'para[Mode]': 1 },
  'a board without squares': { para: '{"MasuCnt":0}' },
  'a board above the limit': { para: '{"MasuCnt":17}' },
  'a huge board': { para: '{"MasuCnt":100}' },
  'a board size that is no number': { para: '{"MasuCnt":"abc"}' },
  'an unknown mode': { para: '{"Mode":2}' },
};

test('answers 400 for settings that are not valid, and starts no game', async () => {
  await startServer();
  for (const [name, fields] of Object.entries(BAD_SETTINGS)) {
    const response = await post({ func: 'setSetting', ...fields }, {});
    assert.equal(response.status, 400, name);
    assert.deepEqual(await response.json(), { Auth: '', Callbacks: { Funcs: [] } }, name);
    assert.deepEqual(response.headers.getSetCookie(), [], name);
  }
});

test('settings that are not valid leave the game alone', async () => {
  await startServer();
  const { cookie } = await send({ func: 'setSetting', para: TWO_PLAYERS });
  await send({ func: 'reversiPlay', y: 2, x: 4 }, cookie);
  for (const [name, fields] of Object.entries(BAD_SETTINGS)) {
    assert.equal((await post({ func: 'setSetting', ...fields }, { cookie })).status, 400, name);
  }
  // White can play 2,3 only after the move of black.
  const { body } = await send({ func: 'reversiPlay', y: 2, x: 3 }, cookie);
  assert.deepEqual(discs(body), ['2,3=2', '3,3=2']);
});

test('a reloaded page resumes its game', async () => {
  await startServer();
  const { cookie } = await send({ func: 'setSetting', para: TWO_PLAYERS });
  await send({ func: 'reversiPlay', y: 2, x: 4 }, cookie);
  const board = ['2,4=1', '3,3=1', '3,4=1', '4,3=2', '4,4=1'];

  const hints = JSON.stringify({ ...JSON.parse(TWO_PLAYERS), Assist: 1 });
  for (const command of [{ func: 'resume', para: TWO_PLAYERS }, { func: 'redraw' }, { func: 'resume', para: hints }]) {
    const { body } = await send(command, cookie);
    assert.equal(body.Auth, '[SUCCESS]');
    assert.deepEqual(discs(body), board, command.func);
  }
  const { body } = await send({ func: 'reversiPlay', y: 2, x: 3 }, cookie);
  // The hints draw every square again.
  assert.deepEqual(discs(body), ['2,3=2', '2,4=1', '3,3=2', '3,4=1', '4,3=2', '4,4=1']);

  for (const [name, fields] of Object.entries(BAD_SETTINGS)) {
    assert.equal((await post({ func: 'resume', ...fields }, { cookie })).status, 400, name);
  }
  assert.equal(discs((await send({ func: 'redraw' }, cookie)).body).length, 6);
});

test('resume starts a new game without one, or with settings of another one', async () => {
  await startServer();
  const started = await send({ func: 'resume', para: TWO_PLAYERS });
  assert.equal(started.body.Auth, '[SUCCESS]');
  assert.equal(discs(started.body).length, 4);
  await send({ func: 'reversiPlay', y: 2, x: 4 }, started.cookie);
  const larger = JSON.stringify({ ...JSON.parse(TWO_PLAYERS), MasuCntMenu: 2, MasuCnt: 10 });
  const { body } = await send({ func: 'resume', para: larger }, started.cookie);
  assert.deepEqual(discs(body), ['4,4=1', '4,5=2', '5,4=2', '5,5=1']);
});

test('undo takes the last move back', async () => {
  await startServer();
  const { cookie } = await send({ func: 'setSetting', para: TWO_PLAYERS });
  const moves = async (fields) => {
    const { body } = await send(fields, cookie);
    assert.equal(body.Auth, '[SUCCESS]');
    const { Param1, Param2 } = body.Callbacks.Funcs.findLast((call) => call.Function === 'Moves');
    return [Param1, Param2, discs(body).length];
  };
  assert.deepEqual(await moves({ func: 'reversiPlay', y: 2, x: 4 }), ['1e3', '1', 2]);
  assert.deepEqual((await moves({ func: 'reversiPlay', y: 2, x: 3 })).slice(0, 2), ['1e3 2d3', '1']);
  assert.deepEqual(await moves({ func: 'undo' }), ['1e3', '1', 5]);
  assert.deepEqual(await moves({ func: 'undo' }), ['', '', 4]);
  assert.deepEqual(await moves({ func: 'undo' }), ['', '', 4]);
});

test('a first resume starts the same game as setSetting', async () => {
  await startServer();
  for (const para of ['{}', TWO_PLAYERS]) {
    assert.deepEqual((await send({ func: 'resume', para })).body, (await send({ func: 'setSetting', para })).body);
  }
});

test('a restarted server reports the lost game, and the page can start a new one', async () => {
  await startServer();
  const { cookie } = await send({ func: 'setSetting', para: TWO_PLAYERS });
  server.kill();
  await new Promise((resolve) => server.once('exit', resolve));
  await startServer();
  assert.equal((await post({ func: 'reversiPlay', y: 2, x: 4 }, { cookie })).status, 409);
  const started = await send({ func: 'setSetting', para: TWO_PLAYERS }, cookie);
  const move = await send({ func: 'reversiPlay', y: 2, x: 4 }, started.cookie);
  assert.deepEqual(discs(move.body), ['2,4=1', '3,4=1']);
});

test('answers a command without a body that it can read', async () => {
  await startServer();
  for (const request of [{}, { body: 'func=reset', headers: { 'content-type': 'text/plain' } }]) {
    const response = await fetch(`${base}/FrontController`, { method: 'POST', ...request });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { Auth: '', Callbacks: { Funcs: [] } });
  }
});

test('fails to start on a port that is in use', async () => {
  const taken = net.createServer();
  await new Promise((resolve) => taken.listen(0, resolve));
  const child = spawn(process.execPath, ['dist/index.js'], { cwd: ROOT, env: { ...process.env, PORT: String(taken.address().port) } });
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  const code = await new Promise((resolve) => child.once('close', resolve));
  await new Promise((resolve) => taken.close(resolve));
  assert.equal(code, 1);
  assert.match(output, /EADDRINUSE/);
  assert.doesNotMatch(output, /listening on port/);
});
