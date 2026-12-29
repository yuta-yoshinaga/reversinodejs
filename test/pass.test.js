// After a pass the same player goes on, so the page has to show the legal squares again.
const test = require('node:test');
const assert = require('node:assert/strict');
const ReversiPlay = require('../dist/ReversiPlay');
const ReversiSetting = require('../dist/ReversiSetting');
const CallbacksJson = require('../dist/CallbacksJson');
const ReversiPlayDelegate = require('../dist/ReversiPlayDelegate');
const ReversiPlayInterfaceImpl = require('../dist/ReversiPlayInterfaceImpl');

const SIZE = 6;
// Black has no move after the last of these, so White moves twice.
const MOVES = ['31', '43', '54', '53', '44', '45', '24', '55'];

// Plays the moves as one page would, and returns the squares it marks and the messages of the last reply.
function playToPass(changes) {
  const play = new ReversiPlay();
  play.setmDelegate(new ReversiPlayDelegate(new ReversiPlayInterfaceImpl()));
  play.setSetting(Object.assign(new ReversiSetting(), { mMode: 1, mMasuCnt: SIZE }, changes));
  const marks = new Map();
  let messages;
  const read = (run) => {
    const callbacks = new CallbacksJson();
    play.setmCallbacks(callbacks);
    run();
    for (const call of callbacks.Funcs) {
      if (call.Function === 'DrawSingle') marks.set(call.Param1 + call.Param2, [call.Param4, call.Param5]);
    }
    messages = callbacks.Funcs.filter((call) => call.Function === 'ViewMsgDlg').map((call) => call.Param2);
  };
  read(() => play.reset());
  for (const [y, x] of MOVES) read(() => play.reversiPlay(Number(y), Number(x)));
  const legal = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) if (play.mReversi.getMasuStsEna(play.mCurColor, y, x) !== 0) legal.push(`${y}${x}`);
  }
  const shown = [...marks].filter(([, [background, text]]) => Number(background) > 0 || Number(text) > 0).map(([square]) => square);
  return { shown: shown.sort(), numbers: shown.map((square) => marks.get(square)[1]), legal, messages, color: play.mCurColor };
}

test('two players: the player after a pass sees the legal squares', () => {
  const { shown, numbers, legal, messages, color } = playToPass({ mAssist: 1 });
  assert.deepEqual(messages, ['プレイヤー1はパスです。']);
  assert.equal(color, 2);
  assert.deepEqual(legal, ['11', '13', '21']);
  assert.deepEqual(shown, legal);
  for (const number of numbers) assert.ok(Number(number) > 0, `number of stones: ${number}`);
});

test('two players: without the assist mode nothing is marked after a pass', () => {
  const { shown, legal, messages } = playToPass({ mAssist: 0 });
  assert.deepEqual(messages, ['プレイヤー1はパスです。']);
  assert.deepEqual(legal, ['11', '13', '21']);
  assert.deepEqual(shown, []);
});
