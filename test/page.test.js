// Checks what this repository adds to the page of reversigo. scripts/shared-page.sh compares the rest.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PUBLIC = path.join(__dirname, '..', 'public');
const KEY = 'appSetting-nodejs';
const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
const files = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="\.\/([^"]+)"/g)].map((match) => match[1]);
const themes = fs.readdirSync(path.join(PUBLIC, 'css', 'theme'));

// Runs check-setting.js with one saved value and returns what is saved afterwards.
function check(saved) {
  const stored = new Map(saved === undefined ? [] : [[KEY, saved], ['record-nodejs', 'kept']]);
  const context = vm.createContext({
    localStorage: {
      getItem: (key) => (stored.has(key) ? stored.get(key) : null),
      setItem: (key, value) => stored.set(key, String(value)),
      removeItem: (key) => stored.delete(key),
    },
  });
  for (const file of ['js/ReversiSetting.js', 'js/markup.js', 'check-setting.js']) {
    vm.runInContext(fs.readFileSync(path.join(PUBLIC, file), 'utf8'), context);
  }
  if (saved !== undefined) assert.equal(stored.get('record-nodejs'), 'kept');
  return stored.get(KEY);
}

test('every script and stylesheet of the page exists', () => {
  assert.ok(files.length >= 10, `found only ${files.length}`);
  for (const file of files) assert.ok(fs.existsSync(path.join(PUBLIC, file)), file);
});

test('the saved settings are checked before the page starts', () => {
  const start = "Reversi.start('#reversi', { storage: 'nodejs', features: ['GameResult'] });";
  assert.equal(html.split('Reversi.start(').length, 2);
  assert.ok(html.includes(start));
  assert.equal(files.at(-1), 'check-setting.js');
  assert.ok(html.indexOf('./check-setting.js') < html.indexOf(start));
});

test('settings with a theme of the menu stay as they are', () => {
  assert.equal(themes.length, 17);
  for (const Theme of themes) {
    const saved = JSON.stringify({ Mode: 1, MasuCnt: 16, Theme });
    assert.equal(check(saved), saved);
  }
  assert.equal(check(undefined), undefined);
});

test('any other theme becomes the default one, and the other settings stay', () => {
  for (const Theme of ['"><img src=x onerror=alert(1)>', '"]', '../../evil', 'cerulean', 'Ceru', '', 'submit', '0', '16', null, 1, ['Cosmo'], {}]) {
    assert.deepEqual(JSON.parse(check(JSON.stringify({ Mode: 1, MasuCnt: 16, Theme }))), { Mode: 1, MasuCnt: 16, Theme: 'Cerulean' }, String(Theme));
  }
  assert.deepEqual(JSON.parse(check('{"Mode":1}')), { Mode: 1, Theme: 'Cerulean' });
});

test('settings that cannot be read are removed, so the page starts with the defaults', () => {
  for (const saved of ['{broken', '', 'null', '1', '"text"', '[]']) assert.equal(check(saved), undefined, saved);
});
