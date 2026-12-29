// The search of the levels that look ahead, a port of ReversiSearch.go of reversigo.
const test = require('node:test');
const assert = require('node:assert/strict');
const Reversi = require('../dist/Reversi');
const ReversiPoint = require('../dist/ReversiPoint');
const ReversiSearch = require('../dist/ReversiSearch');
const ReversiPlay = require('../dist/ReversiPlay');
const ReversiSetting = require('../dist/ReversiSetting');
const CallbacksJson = require('../dist/CallbacksJson');
const ReversiPlayDelegate = require('../dist/ReversiPlayDelegate');
const ReversiPlayInterfaceImpl = require('../dist/ReversiPlayInterfaceImpl');
// Written by the search of reversigo v1.8.3: board, color, budget and the best moves, in order.
const recorded = require('./search.json');

const BLACK = 1;
const WHITE = 2;
const other = (color) => 3 - color;
const name = (point) => `${point.y},${point.x}`;

function rulesOf(squares, size) {
  const board = new Reversi(size, 16);
  squares.forEach((stone, i) => {
    board.mMasuSts[Math.floor(i / size)][i % size] = stone;
  });
  for (const color of [BLACK, WHITE]) board.makeMasuSts(color);
  return board;
}

// Copies, because the board uses its points again after a move.
const legalMoves = (rules, color) => Array.from({ length: rules.getPointCnt(color) }, (_, i) => Object.assign(new ReversiPoint(), rules.getPoint(color, i)));
const squaresOf = (rules, size) => Array.from({ length: size * size }, (_, i) => rules.getMasuSts(Math.floor(i / size), i % size));

// Plays a two-player game without random moves and calls visit before each move.
function playOut(size, visit) {
  const rules = new Reversi(size, 16);
  let color = BLACK;
  for (let move = 0; rules.getGameEndSts() === 0; move++) {
    if (rules.getColorEna(color) !== 0) color = other(color);
    visit(squaresOf(rules, size), color, rules);
    const moves = legalMoves(rules, color);
    const { y, x } = moves[(move * 7) % moves.length];
    assert.equal(rules.setMasuSts(color, y, x), 0);
    color = other(color);
  }
}

test('finds the same moves as reversigo', () => {
  assert.ok(recorded.length > 50);
  for (const { size, color, budget, board, best } of recorded) {
    const squares = [...board].map(Number);
    const found = new ReversiSearch(squares, size, budget).best(legalMoves(rulesOf(squares, size), color), color);
    assert.equal(found.map(name).join(' '), best, `size ${size}, color ${color}, budget ${budget}, board ${board}`);
  }
});

test('finds only legal moves, also with the smallest budget', () => {
  for (const size of [6, 7, 8, 16]) {
    playOut(size, (squares, color, rules) => {
      const before = [...squares];
      const legal = legalMoves(rules, color).map(name);
      const found = new ReversiSearch(squares, size, 1).best(legalMoves(rules, color), color).map(name);
      assert.ok(found.length > 0);
      for (const move of found) assert.ok(legal.includes(move), move);
      assert.deepEqual(squares, before, 'the search works on its own board');
    });
  }
});

// The final difference in stones for color when both play perfectly.
function result(rules, size, color) {
  const moves = legalMoves(rules, color).map(({ y, x }) => [y, x]);
  if (moves.length === 0) {
    if (rules.getPointCnt(other(color)) > 0) return -result(rules, size, other(color));
    return rules.getBetCnt(color) - rules.getBetCnt(other(color));
  }
  return Math.max(...moves.map((move) => after(squaresOf(rules, size), size, color, move)));
}

function after(squares, size, color, [y, x]) {
  const rules = rulesOf(squares, size);
  assert.equal(rules.setMasuSts(color, y, x), 0);
  return -result(rules, size, other(color));
}

test('plays the end perfectly', () => {
  let choices = 0;
  for (const size of [6, 8, 10]) {
    playOut(size, (squares, color, rules) => {
      if (squares.filter((stone) => stone === 0).length > 5) return;
      const values = legalMoves(rules, color).map(({ y, x }) => after(squares, size, color, [y, x]));
      if (Math.min(...values) < Math.max(...values)) choices++;
      for (const { y, x } of new ReversiSearch(squares, size, 300000).best(legalMoves(rules, color), color)) {
        assert.equal(after(squares, size, color, [y, x]), Math.max(...values), `size ${size}, move ${y},${x}`);
      }
    });
  }
  assert.ok(choices >= 3, `only ${choices} positions have a wrong move`);
});

test('a later move of one reply gets less, and never the full budget again', () => {
  assert.equal(ReversiSearch.cpuBudget(0), 300000);
  assert.equal(ReversiSearch.cpuBudget(1), 150000);
  let total = 0;
  for (let move = 0; move < 256; move++) {
    assert.ok(Number.isInteger(ReversiSearch.cpuBudget(move)));
    if (move > 0) assert.ok(ReversiSearch.cpuBudget(move) <= ReversiSearch.cpuBudget(move - 1), `move ${move}`);
    total += ReversiSearch.cpuBudget(move);
  }
  // A shift by 32 or more starts again in JavaScript.
  for (const move of [31, 32, 40, 63, 64]) assert.equal(ReversiSearch.cpuBudget(move), 0, `move ${move}`);
  assert.ok(total <= 600000);
});

test('the fairly strong level gets a part that grows with the board', () => {
  for (const [level, size, budget, want] of [[2, 8, 300000, 300000], [3, 6, 300000, 3600], [3, 8, 300000, 6400], [3, 16, 300000, 25600], [3, 16, 1000, 1000]]) {
    assert.equal(ReversiSearch.levelBudget(level, size, budget), want, `level ${level}, size ${size}`);
  }
});

test('the opening has four equal moves', () => {
  const rules = new Reversi(8, 16);
  assert.equal(new ReversiSearch(squaresOf(rules, 8), 8, 100000).best(legalMoves(rules, BLACK), BLACK).length, 4);
});

test('returns points that the caller can keep', () => {
  const rules = new Reversi(8, 16);
  for (const point of new ReversiSearch(squaresOf(rules, 8), 8, 1).best(legalMoves(rules, BLACK), BLACK)) {
    assert.ok(point instanceof ReversiPoint);
  }
});

// Plays a game against the CPU and calls check for each move of the CPU with the board
// before it, the move, and its number in the reply. Returns the searches of each reply.
function playAgainst(t, level, size, check) {
  const searches = [];
  let reply = [];
  const { cpuBudget, levelBudget } = ReversiSearch;
  t.mock.method(ReversiSearch, 'cpuBudget', (move) => {
    reply.push(move);
    return cpuBudget(move);
  });
  t.mock.method(ReversiSearch, 'levelBudget', (...args) => {
    assert.equal(args[2], 300000 >> reply.at(-1), 'the budget of this move');
    return levelBudget(...args);
  });
  let state = 1;
  t.mock.method(Math, 'random', () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  });
  const play = new ReversiPlay();
  play.setmDelegate(new ReversiPlayDelegate(new ReversiPlayInterfaceImpl()));
  play.setmCallbacks(new CallbacksJson());
  play.setSetting(Object.assign(new ReversiSetting(), { mMode: 0, mType: level, mPlayer: BLACK, mMasuCnt: size }));
  play.reset();
  const rules = play.mReversi;
  const { setMasuSts } = rules;
  let number = 0;
  rules.setMasuSts = (color, y, x) => {
    const before = squaresOf(rules, size);
    const legal = legalMoves(rules, color);
    const answer = setMasuSts.call(rules, color, y, x);
    if (color === WHITE) {
      assert.equal(answer, 0, 'the CPU plays a legal move');
      check(before, legal, `${y},${x}`, number++);
    }
    return answer;
  };
  for (let n = 0; play.mGameEndSts === 0; n++) {
    assert.ok(n < size * size * 2);
    number = 0;
    reply = [];
    const moves = legalMoves(rules, BLACK);
    const { y, x } = moves[(n * 5) % moves.length] ?? { y: 0, x: 0 };
    play.reversiPlay(y, x);
    searches.push(reply);
  }
  return searches;
}

for (const [name, level] of [['strong', 2], ['fairly strong', 3]]) {
  test(`the ${name} CPU plays the moves of the search, with less for each further one`, (t) => {
    let further = 0;
    for (const size of [6, 8]) {
      const searches = playAgainst(t, level, size, (before, legal, move, number) => {
        const budget = level === 2 ? 300000 >> number : Math.min(100 * size * size, 300000 >> number);
        assert.ok(new ReversiSearch(before, size, budget).best(legal, WHITE).map((point) => `${point.y},${point.x}`).includes(move), move);
        if (number > 0) further++;
      });
      for (const reply of searches) assert.deepEqual(reply, reply.map((_, i) => i));
      t.mock.restoreAll();
    }
    assert.ok(further > 0, 'no reply has two moves of the CPU');
  });
}

test('the other levels do not search', (t) => {
  t.mock.method(ReversiSearch.prototype, 'best', () => assert.fail('searched'));
  for (const level of [0, 1]) playAgainst(t, level, 6, () => {});
});
