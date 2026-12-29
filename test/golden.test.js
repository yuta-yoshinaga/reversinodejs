// Replays full games and compares every reply with a recording.
// A failure means that the behavior of the game changed. Only when that is
// intended, record again: UPDATE_GOLDEN=1 npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ReversiPlay = require('../dist/ReversiPlay');
const ReversiSetting = require('../dist/ReversiSetting');
const CallbacksJson = require('../dist/CallbacksJson');
const ReversiPlayDelegate = require('../dist/ReversiPlayDelegate');
const ReversiPlayInterfaceImpl = require('../dist/ReversiPlayInterfaceImpl');

const FILE = path.join(__dirname, 'golden.json');
const UPDATE = process.env.UPDATE_GOLDEN === '1';

const games = {
  'two players, 6x6': { mMode: 1, mMasuCnt: 6 },
  'two players, 8x8': { mMode: 1, mMasuCnt: 8 },
  'two players, 16x16': { mMode: 1, mMasuCnt: 16 },
  'two players, 10x10, no assist, no end animation': { mMode: 1, mMasuCnt: 10, mAssist: 0, mEndAnim: 0 },
};
for (const [type, level] of ['easy', 'normal', 'hard', 'fair'].entries()) {
  for (const [player, color] of [[1, 'black'], [2, 'white']]) {
    games[`${color} against the ${level} CPU, 8x8`] = { mMode: 0, mType: type, mPlayer: player };
  }
}

// The CPU picks with Math.random, so give it a fixed sequence.
function withFixedRandom(run) {
  const original = Math.random;
  let state = 1;
  Math.random = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  try {
    return run();
  } finally {
    Math.random = original;
  }
}

// src/index.ts does this for every request; the session store keeps JSON.
function nextRequest(saved) {
  const play = new ReversiPlay();
  if (saved) play.setSession(JSON.parse(saved));
  play.setmDelegate(new ReversiPlayDelegate(new ReversiPlayInterfaceImpl()));
  play.setmCallbacks(new CallbacksJson());
  return play;
}

function firstLegalMove(play, size) {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (play.mReversi.getMasuStsEna(play.mCurColor, y, x) !== 0) return [y, x];
    }
  }
  return [0, 0]; // The player has to pass; any square makes the game go on.
}

function playGame(changes) {
  const setting = Object.assign(new ReversiSetting(), changes);
  const size = setting.mMasuCnt;
  const replies = crypto.createHash('sha256');
  let play = nextRequest();
  play.setSetting(setting);
  play.reset();
  let requests = 0;
  for (;;) {
    replies.update(JSON.stringify(play.getmCallbacks()));
    if (play.mGameEndSts === 1) break;
    requests++;
    assert.ok(requests <= size * size * 2, 'the game does not end');
    play = nextRequest(JSON.stringify(play));
    play.reversiPlay(...firstLegalMove(play, size));
  }
  return {
    requests,
    board: Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) => play.mReversi.getMasuSts(y, x)).join('')
    ),
    replies: replies.digest('hex'),
  };
}

const recorded = UPDATE ? {} : JSON.parse(fs.readFileSync(FILE, 'utf8'));

test('the recording has exactly the games of this file', { skip: UPDATE }, () => {
  assert.deepEqual(Object.keys(recorded).sort(), Object.keys(games).sort());
});

for (const [name, changes] of Object.entries(games)) {
  test(name, () => {
    const result = withFixedRandom(() => playGame(changes));
    if (UPDATE) recorded[name] = result;
    else assert.deepEqual(result, recorded[name]);
  });
}

if (UPDATE) test.after(() => fs.writeFileSync(FILE, `${JSON.stringify(recorded, null, 2)}\n`));
