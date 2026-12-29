// The list of moves, the mark of the last move, and taking moves back.
const test = require('node:test');
const assert = require('node:assert/strict');
const ReversiPlay = require('../dist/ReversiPlay');
const ReversiSetting = require('../dist/ReversiSetting');
const ReversiPoint = require('../dist/ReversiPoint');
const CallbacksJson = require('../dist/CallbacksJson');
const ReversiPlayDelegate = require('../dist/ReversiPlayDelegate');
const ReversiPlayInterfaceImpl = require('../dist/ReversiPlayInterfaceImpl');

const BLACK = 1;
const WHITE = 2;

// One request after the other, as in src/index.ts; the session store keeps JSON.
class Page {
  constructor(changes) {
    this.setting = Object.assign(new ReversiSetting(), { mMasuCnt: 6, mType: 0, mEndAnim: 0 }, changes);
    this.request((play) => {
      play.setSetting(this.setting);
      play.reset();
    });
  }

  request(run) {
    const play = new ReversiPlay();
    if (this.saved) play.setSession(JSON.parse(this.saved));
    play.setmDelegate(new ReversiPlayDelegate(new ReversiPlayInterfaceImpl()));
    play.setmCallbacks(new CallbacksJson());
    run(play);
    this.play = play;
    this.funcs = play.getmCallbacks().Funcs;
    this.saved = JSON.stringify(play);
  }

  move(y, x) {
    this.request((play) => play.play(y, x));
  }

  undo() {
    this.request((play) => play.undo());
  }

  legal(n) {
    const { mReversi, mCurColor } = this.play;
    return mReversi.getPoint(mCurColor, n % mReversi.getPointCnt(mCurColor));
  }

  ended() {
    return this.play.mGameEndSts !== 0;
  }

  // The stones and the color to move.
  position() {
    const size = this.setting.mMasuCnt;
    const stones = Array.from({ length: size * size }, (_, i) => this.play.mReversi.getMasuSts(Math.floor(i / size), i % size));
    return `${stones.join('')} ${this.play.mCurColor}`;
  }

  all(name) {
    return this.funcs.filter((call) => call.Function === name);
  }

  // The last call with this name: [Param1, Param2, Param3].
  last(name) {
    const call = this.all(name).at(-1);
    assert.ok(call, `no ${name}`);
    return [call.Param1, call.Param2, call.Param3];
  }
}

function finished(changes, round = 0) {
  const page = new Page(changes);
  for (let n = 0; !page.ended(); n++) {
    assert.ok(n < 300);
    const { y, x } = page.legal(round);
    page.move(y, x);
  }
  return page;
}

test('lists the moves and whether one can be taken back', () => {
  const page = new Page({ mMode: 1, mMasuCnt: 8 });
  const check = (moves, undo, square) => {
    assert.equal(page.all('Moves').length, 1);
    assert.deepEqual(page.last('Moves').slice(0, 2), [moves, undo]);
    assert.deepEqual(page.last('LastMove').slice(0, 2), square);
  };
  check('', '', ['-1', '-1']);
  page.move(2, 4);
  check('1e3', '1', ['2', '4']);
  page.move(2, 5);
  check('1e3 2f3', '1', ['2', '5']);
  page.move(0, 0); // Illegal: the list stays, and the page keeps its mark.
  assert.deepEqual(page.last('Moves').slice(0, 2), ['1e3 2f3', '1']);
  assert.equal(page.all('LastMove').length, 0);
  page.undo();
  check('1e3', '1', ['2', '4']);
  page.undo();
  check('', '', ['-1', '-1']);
  page.undo();
  check('', '', ['-1', '-1']);
});

test('marks each stone before the stones that it turns', () => {
  const page = new Page({ mMode: 0, mPlayer: BLACK, mMasuCnt: 8 });
  page.move(2, 4);
  const calls = page.funcs.filter((call) => call.Function === 'LastMove');
  assert.equal(calls.length, 2, 'one for the player and one for the CPU');
  assert.deepEqual([calls[0].Param1, calls[0].Param2], ['2', '4']);
  for (const call of calls) {
    const stone = page.funcs[page.funcs.indexOf(call) - 1];
    assert.deepEqual([stone.Function, stone.Param1, stone.Param2], ['DrawSingle', call.Param1, call.Param2]);
  }
});

test('the opening of the CPU is marked and cannot be taken back', () => {
  const page = new Page({ mMode: 0, mPlayer: WHITE });
  const [moves, undo] = page.last('Moves');
  assert.match(moves, /^1[a-f][1-6]$/);
  assert.equal(undo, '');
  assert.notDeepEqual(page.last('LastMove').slice(0, 2), ['-1', '-1']);
});

test('the names of the squares go up to p16', () => {
  const page = finished({ mMode: 1, mMasuCnt: 16 });
  const moves = page.last('Moves')[0].split(' ');
  assert.equal(new Set(moves.map((move) => move.slice(1))).size, moves.length);
  for (const name of ['p16', 'a1', 'a16', 'p1']) assert.ok(moves.some((move) => move.slice(1) === name), name);
});

test('undo gives every earlier position back, also over passes', () => {
  let passes = 0;
  for (const changes of [{ mMode: 1 }, { mMode: 0, mPlayer: BLACK }, { mMode: 0, mPlayer: WHITE }]) {
    for (let round = 0; round < 12; round++) {
      const page = new Page(changes);
      const seen = [];
      let beforeEnd;
      for (;;) {
        seen.push(page.position());
        beforeEnd = page.saved;
        const color = page.play.mCurColor;
        const { y, x } = page.legal(round);
        page.move(y, x);
        if (page.ended()) break;
        if (changes.mMode === 1 && page.play.mCurColor === color) passes++;
        assert.ok(seen.length < 40);
      }
      page.saved = beforeEnd;
      for (let i = seen.length - 2; i >= 0; i--) {
        page.undo();
        const name = `${JSON.stringify(changes)}, round ${round}, turn ${i}`;
        assert.equal(page.position(), seen[i], name);
        assert.equal(page.last('Moves')[1], i > 0 ? '1' : '', name);
        const { funcs } = page;
        page.request((play) => play.redraw());
        assert.deepEqual(funcs, page.funcs, name);
      }
      // Nothing is left but the opening move of the CPU, if it has one.
      page.undo();
      assert.equal(page.position(), seen[0]);
      const { y, x } = page.legal(round);
      page.move(y, x);
      assert.equal(page.all('ViewMsgDlg').filter((call) => call.Param1 === 'エラー').length, 0);
    }
  }
  assert.ok(passes > 0, 'no game had a pass');
});

test('undo after the end only draws the game and its result again', () => {
  for (const mMode of [0, 1]) {
    for (const mEndAnim of [0, 1]) {
      const page = finished({ mMode, mEndAnim });
      const position = page.position();
      const result = [page.last('GameResult'), page.last('ViewMsgDlg'), page.last('Moves')];
      assert.equal(result[2][1], '');
      page.undo();
      assert.equal(page.position(), position);
      assert.deepEqual([page.last('GameResult'), page.last('ViewMsgDlg'), page.last('Moves')], result);
      // The end animation sorts the stones, so no square is the last move.
      assert.equal(page.last('LastMove')[0] === '-1', mEndAnim === 1);
    }
  }
});

test('a game against the CPU with an undo does not count', () => {
  const NOT_COUNTED = '待ったを使ったので、戦績には数えません。';
  for (const mMode of [0, 1]) {
    for (const undone of [false, true]) {
      const page = new Page({ mMode, mType: 1 });
      for (let n = 0; !page.ended(); n++) {
        assert.ok(n < 40);
        const { y, x } = page.legal(0);
        page.move(y, x);
        if (undone && n === 1) page.undo();
      }
      const [winner, player, level] = page.last('GameResult');
      const [title, text] = page.last('ViewMsgDlg');
      assert.match(winner, /^[012]$/);
      assert.equal(title, 'ゲーム終了');
      assert.match(text, /^プレイヤー1 = \d+ プレイヤー2 = \d+\n(引き分け|あなたの(勝|負)ち?け?|プレイヤー[12]の勝ち)です。/);
      const counts = mMode === 0 && !undone;
      assert.deepEqual([player, level], counts ? ['1', '1'] : ['0', '0']);
      assert.equal(text.endsWith(`\n${NOT_COUNTED}`), mMode === 0 && undone, text);
      // The next game counts again.
      page.request((play) => play.reset());
      assert.equal(page.play.mUndone, false);
      assert.deepEqual(page.last('Moves').slice(0, 2), ['', '']);
    }
  }
});

test('an undo without a move to take back does not cost the record', () => {
  const page = new Page({ mMode: 0, mPlayer: WHITE });
  page.undo();
  assert.equal(page.play.mUndone, false);
});

test('a game can be built again from its moves', () => {
  for (const changes of [{ mMode: 1 }, { mMode: 0, mPlayer: WHITE }]) {
    const page = new Page(changes);
    for (let n = 0; n < 6; n++) {
      const { y, x } = page.legal(n);
      page.move(y, x);
    }
    const points = [];
    for (let i = 0; i < page.play.mReversi.getHistoryCnt(); i++) points.push(page.play.mReversi.getHistory(i).point);
    for (const undone of [false, true]) {
      const again = ReversiPlay.restore(page.setting, points, undone);
      assert.ok(again instanceof ReversiPlay);
      assert.equal(again.mUndone, undone);
      const other = new Page(changes);
      other.saved = JSON.stringify(again);
      page.request((play) => play.redraw());
      other.request((play) => play.redraw());
      assert.deepEqual(other.funcs, page.funcs);
    }
  }
});

test('moves that cannot happen give no game', () => {
  const setting = (changes) => Object.assign(new ReversiSetting(), { mMode: 1, mMasuCnt: 6 }, changes);
  const at = (...squares) => squares.map(([y, x]) => Object.assign(new ReversiPoint(), { y, x }));
  assert.ok(ReversiPlay.restore(setting(), at([1, 3], [1, 2]), false));
  for (const squares of [[[0, 0]], [[1, 3], [1, 3]], [[1, 3], [2, 2]], [[35, 35]], [[-1, 0]], [[1, 3], [6, 0]]]) {
    assert.equal(ReversiPlay.restore(setting(), at(...squares), false), null, JSON.stringify(squares));
  }
  // It is never the turn of the CPU when a request starts.
  assert.equal(ReversiPlay.restore(setting({ mMode: 0, mPlayer: BLACK }), at([1, 3]), false), null);
  assert.equal(ReversiPlay.restore(setting({ mMode: 0, mPlayer: WHITE }), [], false), null);
  // A finished game cannot go on.
  const end = finished({ mMode: 1 });
  const all = Array.from({ length: end.play.mReversi.getHistoryCnt() }, (_, i) => end.play.mReversi.getHistory(i).point);
  assert.equal(ReversiPlay.restore(end.setting, all, false), null);
  assert.ok(ReversiPlay.restore(end.setting, all.slice(0, 8), false));
});
