// The search of the levels that look ahead, a port of ReversiSearch.go of reversigo.
const test = require('node:test');
const assert = require('node:assert/strict');
const Reversi = require('../dist/Reversi');
const ReversiPoint = require('../dist/ReversiPoint');
const ReversiSearch = require('../dist/ReversiSearch');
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

const legalMoves = (rules, color) => Array.from({ length: rules.getPointCnt(color) }, (_, i) => rules.getPoint(color, i));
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
