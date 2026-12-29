// A page that was reloaded or missed a reply goes on with the game that the server still has.
const test = require('node:test');
const assert = require('node:assert/strict');
const ReversiPlay = require('../dist/ReversiPlay');
const ReversiSetting = require('../dist/ReversiSetting');
const CallbacksJson = require('../dist/CallbacksJson');
const ReversiPlayDelegate = require('../dist/ReversiPlayDelegate');
const ReversiPlayInterfaceImpl = require('../dist/ReversiPlayInterfaceImpl');

const BASE = { mMode: 1, mType: 1, mPlayer: 1, mAssist: 1, mGameSpd: 1, mEndAnim: 1, mMasuCnt: 6 };
const settingOf = (changes) => Object.assign(new ReversiSetting(), BASE, changes);

// Runs commands as separate requests; the session store keeps JSON.
class Page {
  constructor(changes) {
    this.request((play) => {
      play.setSetting(settingOf(changes));
      play.reset();
    });
  }

  request(run) {
    const play = new ReversiPlay();
    if (this.saved) play.setSession(JSON.parse(this.saved));
    play.setmDelegate(new ReversiPlayDelegate(new ReversiPlayInterfaceImpl()));
    play.setmCallbacks(new CallbacksJson());
    const value = run(play);
    this.funcs = play.getmCallbacks().Funcs;
    this.play = play;
    this.saved = JSON.stringify(play);
    return value;
  }

  // The last drawing of each square: stone, mark and number.
  drawn() {
    const squares = new Map();
    for (const call of this.funcs) if (call.Function === 'DrawSingle') squares.set(`${call.Param1},${call.Param2}`, [call.Param3, call.Param4, call.Param5]);
    return squares;
  }

  stones() {
    return Array.from({ length: 36 }, (_, i) => this.play.mReversi.getMasuSts(Math.floor(i / 6), i % 6));
  }

  of(...names) {
    return this.funcs.filter((call) => names.includes(call.Function));
  }
}

function played(changes) {
  const page = new Page(changes);
  for (const [y, x] of [[1, 3], [1, 2], [1, 1]]) page.request((play) => play.reversiPlay(y, x));
  return page;
}

function finished(changes) {
  const page = new Page(changes);
  for (let n = 0; page.play.mGameEndSts === 0; n++) {
    assert.ok(n < 72);
    const { mReversi, mCurColor } = page.play;
    const point = mReversi.getPoint(mCurColor, 0) ?? { y: 0, x: 0 };
    page.request((play) => play.reversiPlay(point.y, point.x));
  }
  return page;
}

test('redraw draws the whole board and changes nothing', () => {
  for (const mAssist of [0, 1]) {
    const page = played({ mAssist });
    const stones = page.stones();
    const saved = JSON.parse(page.saved);
    page.request((play) => play.redraw());
    const drawn = page.drawn();
    assert.equal(drawn.size, 36);
    assert.deepEqual([...drawn.values()].map(([stone]) => Number(stone)), stones);
    const marks = [...drawn.values()].filter(([, mark]) => mark !== '0').length;
    assert.equal(marks, mAssist ? page.play.mReversi.getPointCnt(page.play.mCurColor) : 0);
    assert.deepEqual(page.of('CurColMsg').at(-1).Param1, 'プレイヤー2の番です ');
    assert.equal(page.of('CurStsMsg').length, 1);
    assert.equal(page.of('GameResult', 'ViewMsgDlg').length, 0);
    const now = JSON.parse(page.saved);
    delete saved.mCallbacks;
    delete now.mCallbacks;
    assert.deepEqual(now, saved);
  }
});

test('redraw after the end repeats the result', () => {
  for (const changes of [{ mMode: 1 }, { mMode: 0 }, { mMode: 0, mPlayer: 2 }]) {
    for (const mEndAnim of [0, 1]) {
      const page = finished({ ...changes, mEndAnim });
      const announced = page.of('GameResult', 'ViewMsgDlg').slice(-2);
      assert.deepEqual(announced.map((call) => call.Function), ['GameResult', 'ViewMsgDlg']);
      const stones = page.stones();
      page.request((play) => play.redraw());
      assert.deepEqual(page.of('GameResult', 'ViewMsgDlg'), announced);
      assert.deepEqual([...page.drawn().values()].map(([stone]) => Number(stone)), stones);
      assert.ok([...page.drawn().values()].every(([, mark]) => mark === '0'));
    }
  }
});

test('the game goes on with the same settings', () => {
  const page = played();
  const stones = page.stones();
  assert.equal(page.request((play) => play.continueGame(settingOf())), true);
  assert.deepEqual(page.stones(), stones);
  assert.equal(page.drawn().size, 36);
  assert.equal(page.play.mCurColor, 2);
});

test('other hints, another speed or end animation change the game that goes on', () => {
  const page = played({ mAssist: 0 });
  const stones = page.stones();
  assert.equal(page.request((play) => play.continueGame(settingOf({ mAssist: 1, mGameSpd: 0, mEndAnim: 0, mEndDrawInterVal: 7, mPlayDrawInterVal: 999 }))), true);
  assert.deepEqual(page.stones(), stones);
  assert.ok([...page.drawn().values()].some(([, mark]) => mark !== '0'));
  const { mAssist, mGameSpd, mEndAnim, mEndDrawInterVal, mPlayDrawInterVal, mPlayCpuInterVal } = page.play.mSetting;
  // The speed decides about the delays of a move, not the page.
  assert.deepEqual([mAssist, mGameSpd, mEndAnim, mEndDrawInterVal, mPlayDrawInterVal, mPlayCpuInterVal], [1, 0, 0, 7, 0, 0]);
});

test('a game of another kind does not go on, and nothing changes', () => {
  for (const other of [{ mMode: 0 }, { mType: 2 }, { mPlayer: 2 }, { mMasuCnt: 8 }]) {
    const page = played();
    const saved = page.play.mSetting;
    const stones = page.stones();
    assert.equal(page.request((play) => play.continueGame(settingOf({ ...other, mAssist: 0 }))), false, JSON.stringify(other));
    assert.deepEqual(page.stones(), stones);
    assert.equal(page.play.mSetting.mAssist, saved.mAssist);
    assert.deepEqual(page.funcs, []);
  }
});

test('a finished game does not go on', () => {
  for (const mMode of [0, 1]) {
    const page = finished({ mMode });
    assert.equal(page.request((play) => play.continueGame(settingOf({ mMode }))), false);
    assert.deepEqual(page.funcs, []);
  }
});
