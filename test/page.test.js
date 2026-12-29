// Checks what this repository adds to the page of reversigo. scripts/shared-page.sh compares the rest.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, '..', 'public');
const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
const files = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="\.\/([^"]+)"/g)].map((match) => match[1]);

test('every script and stylesheet of the page exists', () => {
  assert.ok(files.length >= 10, `found only ${files.length}`);
  for (const file of files) assert.ok(fs.existsSync(path.join(PUBLIC, file)), file);
});

test('the page starts with the options of this server', () => {
  assert.equal(html.split('Reversi.start(').length, 2);
  assert.ok(html.includes("Reversi.start('#reversi', { storage: 'nodejs', features: ['resume', 'redraw', 'undo', 'changeSettings', 'Moves', 'GameResult', 'Type3'] });"));
});
