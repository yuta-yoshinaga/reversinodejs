// The end of a game is reported once, with the values that the page counts for its record.
const test = require('node:test');
const assert = require('node:assert/strict');
const ReversiPlay = require('../dist/ReversiPlay');
const ReversiSetting = require('../dist/ReversiSetting');
const CallbacksJson = require('../dist/CallbacksJson');
const ReversiPlayDelegate = require('../dist/ReversiPlayDelegate');
const ReversiPlayInterfaceImpl = require('../dist/ReversiPlayInterfaceImpl');

const _ = 0;
const B = 1;
const W = 2;

// Black plays the last square, 0,0. It turns the first row up to the next black disc.
function endOfGame(changes, top) {
  const play = new ReversiPlay();
  play.setmDelegate(new ReversiPlayDelegate(new ReversiPlayInterfaceImpl()));
  play.setSetting(Object.assign(new ReversiSetting(), { mMasuCnt: 6, mEndAnim: 0, mGameSpd: 0 }, changes));
  play.setmCallbacks(new CallbacksJson());
  play.reset();
  const board = [top, ...[1, 2, 3, 4, 5].map((row) => Array(6).fill(row < 3 ? B : W))];
  for (const [y, row] of board.entries()) for (const [x, sts] of row.entries()) play.mReversi.setMasuStsForcibly(sts, y, x);
  for (const color of [B, W]) play.mReversi.makeMasuSts(color);
  play.mCurColor = B;
  const callbacks = new CallbacksJson();
  play.setmCallbacks(callbacks);
  play.reversiPlay(0, 0);
  return callbacks.Funcs;
}

function results(funcs) {
  return funcs.filter((call) => call.Function === 'GameResult').map((call) => [call.Param1, call.Param2, call.Param3, call.Param4, call.Param5]);
}

const DRAW = [_, W, W, W, W, B]; // 18 to 18
const WHITE = [_, W, B, W, W, W]; // 15 to 21

test('a game against the CPU names the winner, the player and the level', () => {
  for (const mType of [0, 1, 2, 3]) {
    assert.deepEqual(results(endOfGame({ mMode: 0, mPlayer: 1, mType }, DRAW)), [['0', '1', String(mType), '', '']]);
    assert.deepEqual(results(endOfGame({ mMode: 0, mPlayer: 1, mType }, WHITE)), [['2', '1', String(mType), '', '']]);
  }
});

test('a game of two players does not count for the record', () => {
  assert.deepEqual(results(endOfGame({ mMode: 1, mPlayer: 1, mType: 2 }, WHITE)), [['2', '0', '0', '', '']]);
});

test('the result comes just before the message about the end', () => {
  const names = endOfGame({ mMode: 1 }, WHITE).map((call) => call.Function);
  assert.ok(names.includes('GameResult'));
  assert.equal(names[names.indexOf('GameResult') + 1], 'ViewMsgDlg');
});
