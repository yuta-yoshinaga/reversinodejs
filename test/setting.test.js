// Checks which settings the server accepts from the page.
const test = require('node:test');
const assert = require('node:assert/strict');
const ReversiSetting = require('../dist/ReversiSetting');

// What the page sends, with the values of its first visit.
const PAGE = {
  Mode: 0, Type: 2, Player: 1, Assist: 1, GameSpd: 1, EndAnim: 1, MasuCntMenu: 1, MasuCnt: 8,
  PlayCpuInterVal: 500, PlayDrawInterVal: 50, EndDrawInterVal: 100, EndInterVal: 500, Theme: 'Cerulean',
  PlayerColor1: '#000000', PlayerColor2: '#ffffff', BackGroundColor: '#00ff00', BorderColor: '#000000',
};
const read = (changes) => ReversiSetting.fromPara(JSON.stringify({ ...PAGE, ...changes }));

test('takes every value that the page sends', () => {
  const setting = read({});
  for (const [name, value] of Object.entries(PAGE)) assert.equal(setting[`m${name}`], value, name);
});

const ALLOWED = {
  Mode: [0, 1],
  Type: [0, 1, 2, 3],
  Player: [1, 2],
  Assist: [0, 1],
  GameSpd: [0, 1, 2],
  EndAnim: [0, 1],
  MasuCnt: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
};
for (const [name, allowed] of Object.entries(ALLOWED)) {
  test(`${name} accepts ${allowed[0]} to ${allowed.at(-1)} and nothing else`, () => {
    for (const value of allowed) assert.equal(read({ [name]: value })?.[`m${name}`], value, `${value}`);
    const wrong = [allowed[0] - 1, allowed.at(-1) + 1, allowed[0] + 0.5, String(allowed[0]), 'abc', '', true, [allowed[0]], {}];
    for (const value of wrong) assert.equal(read({ [name]: value }), null, JSON.stringify(value));
  });
}

test('delays are numbers from 0', () => {
  for (const name of ['PlayCpuInterVal', 'PlayDrawInterVal', 'EndDrawInterVal', 'EndInterVal', 'MasuCntMenu']) {
    for (const value of [0, 12.5]) assert.equal(read({ [name]: value })?.[`m${name}`], value, name);
    for (const value of [-1, '100', 'abc', true, [], {}]) assert.equal(read({ [name]: value }), null, `${name} ${JSON.stringify(value)}`);
    // JSON has no infinity, but this number is too large for one.
    assert.equal(ReversiSetting.fromPara(`{"${name}":1e999}`), null, name);
  }
});

test('the theme and the colors are texts of at most 64 bytes', () => {
  for (const name of ['Theme', 'PlayerColor1', 'PlayerColor2', 'BackGroundColor', 'BorderColor']) {
    assert.equal(read({ [name]: 'a'.repeat(64) })?.[`m${name}`], 'a'.repeat(64), name);
    for (const value of ['a'.repeat(65), 'あ'.repeat(22), 1, true, [], {}]) {
      assert.equal(read({ [name]: value }), null, `${name} ${JSON.stringify(value)}`);
    }
  }
});

test('a missing or null field takes its default, and an unknown one is ignored', () => {
  const defaults = new ReversiSetting();
  assert.deepEqual(ReversiSetting.fromPara('{}'), defaults);
  assert.deepEqual(ReversiSetting.fromPara(JSON.stringify(Object.fromEntries(Object.keys(PAGE).map((name) => [name, null])))), defaults);
  assert.deepEqual(ReversiSetting.fromPara('{"Other":1,"mMode":1,"__proto__":{"Mode":1}}'), defaults);
});

test('refuses what is not a JSON object in a string', () => {
  for (const para of [undefined, null, '', '{', 'null', '[]', '1', '"a"', 'true', {}, { Mode: '1' }, ['{}', '{}'], 1]) {
    assert.equal(ReversiSetting.fromPara(para), null, JSON.stringify(para));
  }
});
