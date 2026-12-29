// The cookie that brings an unfinished game back after the server has restarted.
// The browser holds it, so it can contain anything.
const test = require('node:test');
const assert = require('node:assert/strict');
const GameCookie = require('../dist/GameCookie');
const ReversiPlay = require('../dist/ReversiPlay');
const ReversiSetting = require('../dist/ReversiSetting');
const CallbacksJson = require('../dist/CallbacksJson');
const ReversiPlayDelegate = require('../dist/ReversiPlayDelegate');
const ReversiPlayInterfaceImpl = require('../dist/ReversiPlayInterfaceImpl');

const DEFAULTS = { mMode: 0, mType: 1, mPlayer: 1, mAssist: 1, mGameSpd: 1, mEndAnim: 1, mMasuCnt: 8 };
const connect = (play) => {
  play.setmDelegate(new ReversiPlayDelegate(new ReversiPlayInterfaceImpl()));
  play.setmCallbacks(new CallbacksJson());
  return play;
};

function start(changes) {
  const play = connect(new ReversiPlay());
  play.setSetting(Object.assign(new ReversiSetting(), DEFAULTS, changes));
  play.reset();
  return play;
}

function drawn(play) {
  connect(play).redraw();
  return play.getmCallbacks().Funcs;
}

test('writes the settings and the moves as reversigo does', () => {
  const play = start({ mMode: 1, mMasuCnt: 6, mType: 2 });
  assert.equal(GameCookie.encode(play), '2.1.2.1.1.1.1.6.0.');
  play.play(1, 3);
  play.play(1, 2);
  assert.equal(GameCookie.encode(play), '2.1.2.1.1.1.1.6.0.1312');
  play.undo();
  assert.equal(GameCookie.encode(play), '2.1.2.1.1.1.1.6.1.13');
  assert.equal(GameCookie.decode('2.1.2.1.1.1.1.6.1.13').mUndone, true);
});

test('keeps every setting that a game needs', () => {
  for (const changes of [{}, { mMode: 1 }, { mType: 0 }, { mType: 2 }, { mType: 3 }, { mPlayer: 2 }, { mAssist: 0 }, { mGameSpd: 0 }, { mGameSpd: 2 }, { mEndAnim: 0 }, { mMasuCnt: 10 }]) {
    const play = start(changes);
    const again = GameCookie.decode(GameCookie.encode(play));
    const name = JSON.stringify(changes);
    assert.ok(again, name);
    for (const field of [...Object.keys(DEFAULTS), 'mPlayDrawInterVal', 'mPlayCpuInterVal']) assert.equal(again.mSetting[field], play.mSetting[field], `${name} ${field}`);
    assert.deepEqual(drawn(again), drawn(play), name);
  }
});

test('the end animation takes as long as the page asks for', () => {
  // The cookie does not have this delay. The page sends the longest time divided by the squares.
  for (const [mGameSpd, mMasuCnt, delay] of [[0, 8, 15], [1, 8, 46], [2, 6, 166], [1, 16, 11]]) {
    assert.equal(GameCookie.decode(GameCookie.encode(start({ mMode: 1, mGameSpd, mMasuCnt }))).mSetting.mEndDrawInterVal, delay);
  }
});

test('the longest game fits into a cookie and comes back', () => {
  const play = start({ mMode: 1, mMasuCnt: 16 });
  let longest;
  while (play.mGameEndSts === 0) {
    longest = GameCookie.encode(play);
    const { y, x } = play.mReversi.getPoint(play.mCurColor, 0);
    play.play(y, x);
  }
  assert.ok(longest.length >= 400 && longest.length <= 1024, `${longest.length} bytes`);
  // Browsers must not have to quote it.
  assert.match(longest, /^[0-9a-z.]+$/);
  assert.equal(GameCookie.encode(GameCookie.decode(longest)), longest);
});

const PLAYED = '2.1.2.1.1.1.1.6.0.1312';

test('refuses everything that cannot happen in a game', () => {
  assert.ok(GameCookie.decode(PLAYED));
  const fields = PLAYED.split('.');
  const damaged = {
    'nothing': undefined,
    'empty': '',
    'garbage': '%%%',
    'the format without moves': `1${PLAYED.slice(1)}`,
    'an unknown format': `3${PLAYED.slice(1)}`,
    'a missing field': PLAYED.slice(2),
    'one more field': `${PLAYED}.0`,
    'very long': PLAYED + '0'.repeat(1 << 20),
    'very long, but a number': `2.1.2.1.1.1.1.${'0'.repeat(600)}6.0.`,
    'an illegal move': `${PLAYED}00`,
    'half a move': `${PLAYED}1`,
    'not a digit': `${PLAYED}+1`,
    'a space': `${PLAYED} 1`,
    'a full-width digit': `${PLAYED}１１`,
    'an upper-case digit': `${PLAYED}1A`,
    'outside': `${PLAYED}zz`,
    'the turn of the CPU': '2.0.2.1.1.1.1.6.0.13',
  };
  for (let i = 1; i < 9; i++) {
    for (const value of ['', 'x', '9', '-1', '+1', ' 1', '1.5', '1e1', '0x1', 'Infinity', '1000', '99999999999999999999']) {
      const changed = [...fields];
      changed[i] = value;
      damaged[`field ${i} is ${JSON.stringify(value)}`] = changed.join('.');
    }
  }
  for (const [name, value] of Object.entries(damaged)) assert.equal(GameCookie.decode(value), null, name);
});

test('random values never throw', () => {
  let state = 7;
  const next = (n) => {
    state = (state * 48271) % 2147483647;
    return state % n;
  };
  const letters = '0123456789abcdefghijklmnopqrstuvwxyz.%-+ é';
  let games = 0;
  for (let i = 0; i < 20000; i++) {
    const value = [...PLAYED];
    for (let n = next(4); n >= 0; n--) value.splice(next(value.length + 1), next(3), letters[next(letters.length)]);
    const play = GameCookie.decode(value.join(''));
    if (play === null) continue;
    games++;
    assert.ok(play instanceof ReversiPlay);
    assert.equal(play.mGameEndSts, 0);
  }
  assert.ok(games > 0);
});
