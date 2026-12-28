// Starts the server the way Render does and talks to it over HTTP.
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');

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

test.before(async () => {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ['dist/index.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port) } });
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
});

test.after(() => server.kill());

async function send(fields, cookie) {
  const response = await fetch(`${base}/FrontController`, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers: cookie ? { cookie } : {},
  });
  assert.equal(response.status, 200);
  const session = response.headers.getSetCookie().map((value) => value.split(';')[0])[0];
  return { cookie: session ?? cookie, body: await response.json() };
}

// A new game draws the board twice, so count each drawn square once.
function discs(body) {
  const drawn = body.Callbacks.Funcs.filter((call) => call.Function === 'DrawSingle' && call.Param3 !== '0');
  return [...new Set(drawn.map((call) => `${call.Param1},${call.Param2}=${call.Param3}`))].sort();
}

test('serves the page', async () => {
  const response = await fetch(`${base}/`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /<html/i);
});

test('starts a game and keeps it in the session', async () => {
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
  const { cookie } = await send({ func: 'setSetting', para: TWO_PLAYERS });
  const { body } = await send({ func: 'reversiPlay', y: 0, x: 0 }, cookie);
  assert.deepEqual(
    body.Callbacks.Funcs.map((call) => [call.Function, call.Param1, call.Param2]),
    [['ViewMsgDlg', 'エラー', 'そのマスには置けません。']]
  );
});

test('refuses a move outside the largest board', async () => {
  const para = JSON.stringify({ ...JSON.parse(TWO_PLAYERS), MasuCntMenu: 5, MasuCnt: 16 });
  const { cookie } = await send({ func: 'setSetting', para });
  for (const [y, x] of [[16, 0], [0, 16]]) {
    const { body } = await send({ func: 'reversiPlay', y, x }, cookie);
    assert.deepEqual(body.Callbacks.Funcs.map((call) => call.Function), ['ViewMsgDlg'], `${y},${x}`);
  }
});
