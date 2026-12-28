// Checks the page without a browser: its files and the choice of the theme.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PUBLIC = path.join(__dirname, '..', 'public');
const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
const files = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="\.\/([^"]+)"/g)].map((match) => match[1]);
const themes = fs.readdirSync(path.join(PUBLIC, 'css', 'theme'));

function loadPageScript() {
  const jquery = () => ({ ready() {}, load() {} });
  const context = vm.createContext({ localStorage: {}, document: {}, window: {}, console, $: jquery, jQuery: jquery });
  for (const file of ['ReversiSetting.js', 'func.js']) {
    vm.runInContext(fs.readFileSync(path.join(PUBLIC, 'js', file), 'utf8'), context);
  }
  return context;
}

test('every script and stylesheet of the page exists', () => {
  assert.ok(files.length >= 10, `found only ${files.length}`);
  for (const file of files) assert.ok(fs.existsSync(path.join(PUBLIC, file)), file);
});

test('the page loads the readable sources, which are the only copies', () => {
  assert.deepEqual(files.filter((file) => /\/(func|ReversiSetting)/.test(file)), ['js/ReversiSetting.js', 'js/func.js']);
  assert.ok(!fs.existsSync(path.join(PUBLIC, 'js', 'func.min.js')));
  assert.ok(!fs.existsSync(path.join(PUBLIC, 'js', 'ReversiSetting.min.js')));
});

test('every theme that the server has can be chosen', () => {
  const { theme_name } = loadPageScript();
  assert.equal(themes.length, 17);
  for (const theme of themes) assert.equal(theme_name(theme), theme);
});

test('any other theme becomes the default one', () => {
  const { theme_name } = loadPageScript();
  for (const theme of ['"><img src=x onerror=alert(1)>', '../../evil', 'cerulean', '', 'constructor', undefined, null, 1, ['Cosmo']]) {
    assert.equal(theme_name(theme), 'Cerulean', String(theme));
  }
});

test('the settings that the page saves are the ones it loads', () => {
  const context = loadPageScript();
  const stored = new Map();
  context.storage = {
    getItem: (key) => (stored.has(key) ? stored.get(key) : null),
    setItem: (key, value) => stored.set(key, String(value)),
  };
  assert.equal(context.load_setting(), null);
  context.save_setting({ Mode: 1, MasuCnt: 16, Theme: 'Darkly' });
  assert.deepEqual({ ...context.load_setting() }, { Mode: 1, MasuCnt: 16, Theme: 'Darkly' });
  // Browsers that opened the page before keep their settings under this key.
  assert.deepEqual([...stored.keys()], ['appSetting-nodejs']);
});

test('nothing goes around the two functions that load and save', () => {
  const source = fs.readFileSync(path.join(PUBLIC, 'js', 'func.js'), 'utf8');
  assert.equal(source.match(/storage\.getItem\(/g).length, 1);
  assert.equal(source.match(/storage\.setItem\(/g).length, 1);
});
