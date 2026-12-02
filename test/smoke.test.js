const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

test('critical source files exist', () => {
  [
    'index.html',
    'css/main.css',
    'js/data.js',
    'js/engine.js',
    'js/ui.js',
    'js/main.js'
  ].forEach((rel) => {
    assert.ok(fs.existsSync(path.join(root, rel)), 'missing ' + rel);
  });
});

test('index.html loads the four layers in dependency order', () => {
  const html = read('index.html');
  const order = [
    'js/data.js',
    'js/engine.js',
    'js/ui.js',
    'js/main.js'
  ].map((src) => html.indexOf(src));
  order.forEach((at, i) => assert.ok(at !== -1, 'missing script ' + i));
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1]);
});

test('the page is fully offline: no http(s) assets or imports', () => {
  const files = [
    'index.html',
    'css/main.css',
    'js/data.js',
    'js/engine.js',
    'js/ui.js',
    'js/main.js'
  ];
  files.forEach((rel) => {
    assert.equal(/https?:\/\//.test(read(rel)), false, 'external URL in ' + rel);
  });
});

test('package and capacitor config carry this project identity', () => {
  const pkg = JSON.parse(read('package.json'));
  const cap = JSON.parse(read('capacitor.config.json'));
  assert.equal(pkg.name, 'sum-to-fifteen');
  assert.equal(cap.appId, 'com.skat.sum15');
  assert.equal(cap.appName, '抢15');
  assert.equal(cap.webDir, 'www');
});

test('committed build output is byte-identical to source', () => {
  const targets = ['www'];
  if (fs.existsSync(path.join(root, 'android'))) {
    targets.push('android/app/src/main/assets/public');
  }
  const files = [
    'index.html',
    'css/main.css',
    'js/data.js',
    'js/engine.js',
    'js/ui.js',
    'js/main.js'
  ];
  targets.forEach((target) => {
    files.forEach((rel) => {
      const out = path.join(root, target, rel);
      assert.ok(fs.existsSync(out), 'missing build output ' + path.join(target, rel));
      assert.equal(
        fs.readFileSync(out, 'utf8'),
        read(rel),
        'stale build output ' + path.join(target, rel)
      );
    });
  });
});
