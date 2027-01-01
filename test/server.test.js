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

async function startServer(env = {}, nodeArgs = [], stdio = 'pipe') {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  const childEnv = { ...process.env };
  delete childEnv.SESSION_SECRET;
  delete childEnv.RENDER_GIT_COMMIT;
  server = spawn(process.execPath, [...nodeArgs, 'dist/index.js'], { cwd: ROOT, stdio, env: { ...childEnv, ...env, PORT: String(port) } });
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
  // Only the session, so that these games are not brought back by the game cookie.
  const setCookie = response.headers.getSetCookie().map((value) => value.split(';')[0]).find((value) => value.startsWith('connect.sid='));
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
  // The same session; only its time limit is new.
  assert.equal(authentic.setCookie, started.cookie);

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

test('serves the Render commit without creating cookies', async () => {
  await startServer({ RENDER_GIT_COMMIT: '0123456789abcdef' });
  const response = await fetch(`${base}/version`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '0123456789abcdef\n');
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('referrer-policy'), 'same-origin');
  assert.deepEqual(response.headers.getSetCookie(), []);
});

test('serves unknown when the Render commit is unset', async () => {
  await startServer();
  const response = await fetch(`${base}/version`);
  assert.equal(await response.text(), 'unknown\n');
  assert.deepEqual(response.headers.getSetCookie(), []);
});

test('serves unknown when the Render commit is empty', async () => {
  await startServer({ RENDER_GIT_COMMIT: '' });
  const response = await fetch(`${base}/version`);
  assert.equal(await response.text(), 'unknown\n');
  assert.deepEqual(response.headers.getSetCookie(), []);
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

test('the cookies are secure behind the HTTPS proxy and work without it', async () => {
  await startServer();
  const attributes = async (headers) => {
    const cookies = (await post({ func: 'setSetting', para: TWO_PLAYERS }, headers)).headers.getSetCookie();
    return Object.fromEntries(cookies.map((cookie) => {
      const [value, ...rest] = cookie.split('; ');
      return [value.split('=')[0], rest.filter((part) => !part.startsWith('Expires=')).sort()];
    }));
  };
  const session = ['HttpOnly', 'Path=/', 'SameSite=Lax'];
  const game = ['HttpOnly', 'Max-Age=2592000', 'Path=/FrontController', 'SameSite=Lax'];
  assert.deepEqual(await attributes({}), { 'connect.sid': session, 'reversi-game': game });
  assert.deepEqual(await attributes({ 'x-forwarded-proto': 'https' }), { 'connect.sid': [...session, 'Secure'], 'reversi-game': [...game, 'Secure'] });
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

// A browser: it keeps all cookies, and forgets the expired ones.
class Browser {
  jar = new Map();

  async post(fields) {
    const cookie = [...this.jar].map((pair) => pair.join('=')).join('; ');
    const response = await post(fields, cookie ? { cookie } : {});
    for (const line of response.headers.getSetCookie()) {
      const [name, value] = line.split(';')[0].split('=');
      if (/Max-Age=0|Expires=Thu, 01 Jan 1970/.test(line)) {
        // A browser removes only the cookie with the same path.
        assert.match(line, /; Path=\/FrontController(;|$)/);
        this.jar.delete(name);
      }
      else this.jar.set(name, value);
    }
    return { status: response.status, body: await response.json() };
  }
}

async function restartServer() {
  server.kill();
  await new Promise((resolve) => server.once('exit', resolve));
  await startServer();
}

test('a game goes on after a restart before any move', async () => {
  const changes = { ...JSON.parse(TWO_PLAYERS), MasuCnt: 6, Assist: 1, GameSpd: 2, EndAnim: 1, EndDrawInterVal: 166 };
  await startServer();
  const page = new Browser();
  const steady = new Browser();
  const start = { func: 'setSetting', para: JSON.stringify(changes) };
  await page.post(start);
  await steady.post(start);
  // First the whole game without a break, then the same moves with one before each.
  const played = [];
  for (let ended = false; !ended;) {
    const before = played.length;
    for (let square = 0; square < 36 && !ended; square++) {
      const move = { func: 'reversiPlay', y: Math.floor(square / 6), x: square % 6 };
      const reply = await steady.post(move);
      if (reply.body.Callbacks.Funcs.some((call) => call.Param1 === 'エラー')) continue;
      played.push([move, reply]);
      ended = reply.body.Callbacks.Funcs.some((call) => call.Param1 === 'ゲーム終了');
    }
    assert.ok(played.length > before);
  }
  for (const [n, [move, reply]] of played.entries()) {
    // The server does not find the session of this page any more, for one reason or the other.
    if (n % 8 === 3) await restartServer();
    else page.jar.delete('connect.sid');
    assert.deepEqual(await page.post(move), reply, `move ${n}`);
  }
  // There is nothing to bring back after the end.
  assert.equal(page.jar.has('reversi-game'), false);
  page.jar.delete('connect.sid');
  assert.equal((await page.post({ func: 'redraw' })).status, 409);
});

test('a reload after a restart resumes the game, with new hints too', async () => {
  await startServer();
  const page = new Browser();
  await page.post({ func: 'setSetting', para: TWO_PLAYERS });
  await page.post({ func: 'reversiPlay', y: 2, x: 4 });
  const board = await page.post({ func: 'redraw' });
  await restartServer();
  assert.deepEqual(await page.post({ func: 'resume', para: TWO_PLAYERS }), board);

  const hints = JSON.stringify({ ...JSON.parse(TWO_PLAYERS), Assist: 1 });
  await restartServer();
  const marked = await page.post({ func: 'resume', para: hints });
  assert.notDeepEqual(marked, board);
  await restartServer();
  assert.deepEqual(await page.post({ func: 'redraw' }), marked);

  await restartServer();
  const larger = JSON.stringify({ ...JSON.parse(TWO_PLAYERS), MasuCnt: 10 });
  assert.equal(discs((await page.post({ func: 'resume', para: larger })).body).length, 4);
});

test('an undo after a restart', async () => {
  await startServer();
  const page = new Browser();
  await page.post({ func: 'setSetting', para: TWO_PLAYERS });
  await page.post({ func: 'reversiPlay', y: 2, x: 4 });
  const before = await page.post({ func: 'redraw' });
  await page.post({ func: 'reversiPlay', y: 2, x: 5 });
  await restartServer();
  assert.deepEqual(await page.post({ func: 'undo' }), before);
  assert.match(page.jar.get('reversi-game'), /\.8\.1\.24$/);
  await restartServer();
  assert.equal((await page.post({ func: 'reset' })).status, 200);
  assert.match(page.jar.get('reversi-game'), /\.8\.0\.$/);
});

test('the game of the session wins over the cookie', async () => {
  await startServer();
  const page = new Browser();
  await page.post({ func: 'setSetting', para: TWO_PLAYERS });
  const older = page.jar.get('reversi-game');
  await page.post({ func: 'reversiPlay', y: 2, x: 4 });
  const want = await page.post({ func: 'redraw' });
  page.jar.set('reversi-game', older);
  assert.deepEqual(await page.post({ func: 'redraw' }), want);
});

test('a finished game of the session is not replaced by an old cookie', async () => {
  await startServer();
  const page = new Browser();
  await page.post({ func: 'setSetting', para: JSON.stringify({ ...JSON.parse(TWO_PLAYERS), MasuCnt: 6 }) });
  let older;
  for (let end = false; !end;) {
    for (let square = 0; square < 36 && !end; square++) {
      older = page.jar.get('reversi-game');
      const { body } = await page.post({ func: 'reversiPlay', y: Math.floor(square / 6), x: square % 6 });
      end = body.Callbacks.Funcs.some((call) => call.Param1 === 'ゲーム終了');
    }
  }
  page.jar.set('reversi-game', older);
  const { body } = await page.post({ func: 'redraw' });
  assert.ok(body.Callbacks.Funcs.some((call) => call.Function === 'GameResult'));
});

test('an edited cookie counts as a lost game', async () => {
  await startServer();
  const played = '2.1.2.1.1.1.1.6.0.1312';
  const status = async (value, func = 'redraw') => (await post({ func }, { cookie: `connect.sid=old; reversi-game=${value}` })).status;
  assert.equal(await status(played), 200);
  for (const value of ['', '%%%', '%', '%E3%81', '""', `"${played}`, `${played}00`, `${played}zz`, `3${played.slice(1)}`, played.replace('.6.', '.1000.'), `${played}${'0'.repeat(8000)}`]) {
    for (const func of ['redraw', 'undo', 'reset', 'reversiPlay']) assert.equal(await status(value, func), 409, `${func} ${value.slice(0, 40)}`);
  }
  // The first of two cookies with this name has the longer path, so it is the one of this server.
  assert.equal((await post({ func: 'redraw' }, { cookie: `reversi-game=${played}; reversi-game=x` })).status, 200);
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

// Runs in the server before its own code: a clock that moves only on request, and a look at the stored sessions.
const CLOCK = `
import { mock } from 'node:test';
import { createRequire } from 'node:module';
const { MemoryStore } = createRequire(process.cwd() + '/')('express-session');
const set = MemoryStore.prototype.set;
let store;
MemoryStore.prototype.set = function (...args) { store = this; return set.apply(this, args); };
mock.timers.enable({ apis: ['Date', 'setInterval'], now: Date.now() });
process.on('message', (ms) => {
  mock.timers.tick(ms);
  process.send(Object.keys(store.sessions).length);
});
process.channel.unref();
`;
const MINUTE = 60 * 1000;

const startServerWithClock = () =>
  startServer({}, ['--import', `data:text/javascript,${encodeURIComponent(CLOCK)}`], ['pipe', 'pipe', 'pipe', 'ipc']);

// Moves the clock of the server and answers how many sessions it still stores.
function pass(ms) {
  return new Promise((resolve) => {
    server.once('message', resolve);
    server.send(ms);
  });
}

const sessionCookie = (response) => response.headers.getSetCookie().find((value) => value.startsWith('connect.sid='));

test('a session that nobody uses for 30 minutes leaves the memory, and its game goes on', async () => {
  await startServerWithClock();
  const started = await post({ func: 'setSetting', para: TWO_PLAYERS });
  const cookie = started.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  assert.match(cookie, /reversi-game=/);

  assert.equal(await pass(29 * MINUTE), 1, 'kept while it is valid');
  assert.equal(await pass(7 * MINUTE), 0, 'removed without a request that reads it');

  const redrawn = await post({ func: 'redraw' }, { cookie });
  assert.equal(redrawn.status, 200);
  assert.deepEqual(discs(await redrawn.json()), discs(await started.json()));
});

test('every command gives the session and its cookie another 30 minutes', async () => {
  await startServerWithClock();
  const started = sessionCookie(await post({ func: 'setSetting', para: TWO_PLAYERS }));
  const cookie = started.split(';')[0];
  const until = (value) => Date.parse(value.match(/Expires=([^;]+)/)?.[1]);
  let expires = until(started);
  assert.ok(expires > 0, 'the cookie has a time limit');
  // A redraw changes nothing in the session, so nothing else would send the cookie again.
  for (let i = 1; i <= 3; i++) {
    assert.equal(await pass(20 * MINUTE), 1);
    const response = await post({ func: 'redraw' }, { cookie });
    assert.equal(response.status, 200);
    const renewed = sessionCookie(response);
    assert.ok(renewed, `redraw ${i} renews the cookie`);
    assert.ok(until(renewed) - expires >= 19 * MINUTE, `redraw ${i} moves the time limit`);
    expires = until(renewed);
  }
});

test('every response has the protective headers and does not name Express', async () => {
  await startServer();
  const responses = {
    page: await fetch(`${base}/`),
    script: await fetch(`${base}/js/func.js`),
    command: await post({ func: 'setSetting', para: TWO_PLAYERS }),
    refused: await fetch(`${base}/FrontController`, { method: 'POST', headers: { origin: 'https://example.com' } }),
    missing: await fetch(`${base}/missing`),
  };
  assert.deepEqual(Object.values(responses).map((response) => response.status), [200, 200, 200, 403, 404]);
  for (const [name, response] of Object.entries(responses)) {
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', name);
    assert.equal(response.headers.get('referrer-policy'), 'same-origin', name);
    assert.equal(response.headers.get('x-powered-by'), null, name);
  }
});
