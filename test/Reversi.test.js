const test = require('node:test');
const assert = require('node:assert/strict');
const Reversi = require('../dist/Reversi');

const BLACK = 1;
const WHITE = 2;
const ILLEGAL = -1;
const DONE = 0;

// The class can hold a board of 16 x 16 and uses the top left part of it.
function boardOf(size = 8) {
  return new Reversi(size, 16);
}

function rows(board, size = 8) {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => board.getMasuSts(y, x)).join('')
  );
}

function legalMoves(board, color, size = 8) {
  const moves = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (board.getMasuStsEna(color, y, x) !== 0) moves.push(`${y},${x}`);
    }
  }
  return moves;
}

test('a new board has the four center discs', () => {
  assert.deepEqual(rows(boardOf()), [
    '00000000',
    '00000000',
    '00000000',
    '00012000',
    '00021000',
    '00000000',
    '00000000',
    '00000000',
  ]);
});

test('each color starts with four legal moves', () => {
  const board = boardOf();
  assert.deepEqual(legalMoves(board, BLACK), ['2,4', '3,5', '4,2', '5,3']);
  assert.deepEqual(legalMoves(board, WHITE), ['2,3', '3,2', '4,5', '5,4']);
});

test('a legal move places a disc, turns the enclosed one and is recorded', () => {
  const board = boardOf();
  assert.equal(board.setMasuSts(BLACK, 2, 4), DONE);
  assert.deepEqual(rows(board).slice(2, 5), ['00001000', '00011000', '00021000']);
  assert.equal(board.getBetCnt(BLACK), 4);
  assert.equal(board.getBetCnt(WHITE), 1);
  assert.equal(board.getHistoryCnt(), 1);
  const { color, point } = board.getHistory(0);
  assert.deepEqual([color, point.y, point.x], [BLACK, 2, 4]);
});

test('an illegal move changes nothing', () => {
  for (const [y, x] of [[2, 3], [3, 3], [0, 0], [-1, 0], [8, 8]]) {
    const board = boardOf();
    const before = rows(board);
    assert.equal(board.setMasuSts(BLACK, y, x), ILLEGAL, `${y},${x}`);
    assert.deepEqual(rows(board), before);
    assert.equal(board.getHistoryCnt(), 0);
  }
});

// Black encloses one white disc in each of the eight directions around 3,3.
test('a move turns discs in all eight directions', () => {
  const board = boardOf();
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) board.setMasuStsForcibly(0, y, x);
  }
  for (const dy of [-1, 0, 1]) {
    for (const dx of [-1, 0, 1]) {
      if (dy === 0 && dx === 0) continue;
      board.setMasuStsForcibly(WHITE, 3 + dy, 3 + dx);
      board.setMasuStsForcibly(BLACK, 3 + 2 * dy, 3 + 2 * dx);
    }
  }
  // setMasuStsForcibly does not search for the legal moves again.
  board.makeMasuSts(BLACK);
  assert.equal(board.setMasuSts(BLACK, 3, 3), DONE);
  assert.deepEqual(rows(board), [
    '00000000',
    '01010100',
    '00111000',
    '01111100',
    '00111000',
    '01010100',
    '00000000',
    '00000000',
  ]);
});

test('changing the size starts a new board of that size', () => {
  const board = boardOf();
  board.setMasuSts(BLACK, 2, 4);
  assert.equal(board.setMasuCnt(6), DONE);
  assert.deepEqual(rows(board, 6), ['000000', '000000', '001200', '002100', '000000', '000000']);
  assert.equal(board.getHistoryCnt(), 0);
});

test('the game ends only when neither color can move', () => {
  const board = boardOf();
  assert.equal(board.getGameEndSts(), 0);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) board.setMasuStsForcibly(BLACK, y, x);
  }
  board.makeMasuSts(BLACK);
  board.makeMasuSts(WHITE);
  assert.equal(board.getGameEndSts(), 1);
  assert.equal(board.getBetCnt(BLACK), 64);
});

// The arrays hold 16 x 16 squares, so only the largest board reaches their end.
test('a square outside the board is refused on every size', () => {
  for (const size of [6, 8, 16]) {
    for (const [y, x] of [[size, 0], [0, size], [size, size], [-1, 0], [0, -1], [1.5, 0], [0, 1.5], [NaN, 0], [Infinity, 0]]) {
      const board = boardOf(size);
      const before = rows(board, size);
      const name = `${size}x${size} at ${y},${x}`;
      assert.equal(board.getMasuStsEna(BLACK, y, x), 0, name);
      assert.equal(board.setMasuSts(BLACK, y, x), ILLEGAL, name);
      assert.deepEqual(rows(board, size), before, name);
      assert.equal(board.getHistoryCnt(), 0, name);
    }
  }
});

test('the getters answer outside the board as documented', () => {
  const board = boardOf(16);
  for (const [y, x] of [[16, 0], [0, 16]]) {
    assert.equal(board.getMasuSts(y, x), -1);
    assert.equal(board.getMasuStsOld(y, x), -1);
    assert.equal(board.getMasuStsCnt(BLACK, y, x), -1);
    assert.equal(board.getPassEna(BLACK, y, x), 0);
    assert.equal(board.getPointAnz(BLACK, y, x), null);
  }
  assert.equal(board.getHistory(256), null);
  assert.equal(board.getPoint(BLACK, 256), null);
});

test('the last square and the largest size are still inside', () => {
  const board = boardOf();
  assert.equal(board.setMasuCnt(16), DONE);
  assert.equal(board.setMasuCnt(17), ILLEGAL);
  assert.equal(board.getMasuSts(15, 15), 0);
  assert.notEqual(board.getHistory(255), null);
  assert.deepEqual(legalMoves(board, BLACK, 16), ['6,8', '7,9', '8,6', '9,7']);
});

function emptyBoard(size) {
  const board = boardOf(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) board.setMasuStsForcibly(0, y, x);
  }
  return board;
}

test('the corner check sees the last square in every direction', () => {
  for (const size of [6, 8]) {
    const last = size - 1;
    for (const [cornerY, cornerX] of [[0, 0], [0, last], [last, 0], [last, last]]) {
      const down = cornerY === 0 ? 1 : -1;
      const right = cornerX === 0 ? 1 : -1;
      for (const [stepY, stepX] of [[0, right], [down, 0], [down, right]]) {
        const at = (n) => [cornerY + n * stepY, cornerX + n * stepX];
        for (const [beforeEnd, end, safe] of [[0, BLACK, 1], [BLACK, WHITE, 0]]) {
          const board = emptyBoard(size);
          board.setMasuStsForcibly(end, ...at(last));
          board.setMasuStsForcibly(beforeEnd, ...at(last - 1));
          assert.equal(board.checkEdge(BLACK, ...at(1)), safe, `size ${size}, square ${at(1)}, end ${end}`);
        }
      }
    }
  }
});

test('the corner check gives mirrored boards the same answer', () => {
  let state = 1;
  const random = (n) => {
    state = (state * 48271) % 2147483647;
    return state % n;
  };
  const size = 8;
  const mirrors = [
    (y, x) => [y, x],
    (y, x) => [size - 1 - y, x],
    (y, x) => [y, size - 1 - x],
    (y, x) => [size - 1 - y, size - 1 - x],
  ];
  const different = [];
  let safe = 0;
  for (let n = 0; n < 200; n++) {
    const boards = mirrors.map(() => emptyBoard(size));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const color = random(3);
        mirrors.forEach((mirror, i) => {
          boards[i].setMasuStsForcibly(color, ...mirror(y, x));
        });
      }
    }
    for (const [y, x] of [[0, 1], [1, 0], [1, 1]]) {
      for (const color of [BLACK, WHITE]) {
        const answers = mirrors.map((mirror, i) => boards[i].checkEdge(color, ...mirror(y, x)));
        safe += answers[0];
        if (new Set(answers).size !== 1) different.push(`board ${n}, color ${color}, ${y},${x}: ${answers}`);
      }
    }
  }
  assert.deepEqual(different, []);
  assert.ok(safe > 100 && safe < 1100, `both answers must occur: ${safe} of 1200`);
});
