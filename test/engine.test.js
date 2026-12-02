const test = require('node:test');
const assert = require('node:assert/strict');
const DATA = require('../js/data.js');
const E = require('../js/engine.js');

function key(triple) {
  return triple.slice().sort((a, b) => a - b).join(',');
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simulate(level0, level1, seed, starter) {
  const rng = mulberry32(seed);
  let game = E.createGame(starter);
  let guard = 0;
  while (!E.isOver(game)) {
    const level = game.turn === 0 ? level0 : level1;
    const move = E.chooseMove(game, level, rng);
    assert.ok(Number.isInteger(move), 'AI returned a legal move');
    game = E.pick(game, move);
    guard++;
    assert.ok(guard <= 9, 'game must end within nine moves');
  }
  return game;
}

test('there are exactly eight triples summing to 15', () => {
  const expected = [
    '1,5,9', '1,6,8', '2,4,9', '2,5,8',
    '2,6,7', '3,4,8', '3,5,7', '4,5,6'
  ];
  assert.deepEqual(new Set(E.TRIPLES.map(key)), new Set(expected));
  assert.equal(E.TRIPLES.length, 8);
});

test('magic square: every row, column and diagonal sums to 15', () => {
  const rows = DATA.MAGIC_ROWS;
  const lines = rows.slice();
  for (let c = 0; c < 3; c++) lines.push(rows.map((row) => row[c]));
  lines.push([8, 5, 2], [6, 5, 4]);

  assert.equal(lines.length, 8);
  lines.forEach((line) => {
    assert.equal(line[0] + line[1] + line[2], 15, line.join('+'));
  });
});

test('the eight 15-triples are exactly the eight magic-square lines', () => {
  const rows = DATA.MAGIC_ROWS;
  const lines = rows.slice();
  for (let c = 0; c < 3; c++) lines.push(rows.map((row) => row[c]));
  lines.push([8, 5, 2], [6, 5, 4]);

  assert.deepEqual(
    new Set(E.TRIPLES.map(key)),
    new Set(lines.map(key))
  );
  lines.forEach((line) => {
    assert.ok(E.TRIPLES.some((t) => key(t) === key(line)), line.join(','));
  });
});

test('magic positions are a complete 1–9 permutation', () => {
  let seen = [];
  DATA.MAGIC_ROWS.forEach((row) => { seen = seen.concat(row); });
  assert.deepEqual(seen.slice().sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9]);

  for (let n = 1; n <= 9; n++) {
    const pos = DATA.MAGIC_POS[n];
    assert.ok(pos && Number.isInteger(pos.r) && Number.isInteger(pos.c));
    assert.equal(DATA.MAGIC_ROWS[pos.r][pos.c], n);
  }
});

test('pick alternates turns, removes numbers and never mutates the old state', () => {
  const game = E.createGame(0);
  const snapshot = JSON.stringify(game);

  const next = E.pick(game, 5);
  assert.equal(JSON.stringify(game), snapshot, 'old state untouched');
  assert.deepEqual(next.picks[0], [5]);
  assert.equal(next.turn, 1);
  assert.equal(next.moves, 1);

  assert.throws(() => E.pick(next, 5), /already taken/);
  assert.throws(() => E.pick(next, 10), /bad number/);
  assert.throws(() => E.pick(next, 0), /bad number/);
});

test('a winning three ends the game and records the line', () => {
  let game = E.createGame(0);
  [8, 1, 5, 3, 2].forEach((n) => { game = E.pick(game, n); });

  assert.equal(game.winner, 0);
  assert.deepEqual(game.line, [2, 5, 8]);
  assert.equal(E.isOver(game), true);
  assert.throws(() => E.pick(game, 4), /game over/);
});

test('a full board without a 15-triple is a draw', () => {
  let game = E.createGame(0);
  [8, 1, 6, 5, 3, 7, 9, 4, 2].forEach((n) => { game = E.pick(game, n); });

  assert.equal(game.moves, 9);
  assert.equal(game.winner, null);
  assert.equal(game.line, null);
  assert.equal(E.isOver(game), true);
  assert.deepEqual(E.legalMoves(game), []);
});

test('legalMoves only returns unused numbers', () => {
  let game = E.createGame(0);
  game = E.pick(game, 9);
  game = E.pick(game, 5);
  assert.deepEqual(E.legalMoves(game), [1, 2, 3, 4, 6, 7, 8]);
});

test('perfect AI takes an immediate win', () => {
  const game = E.createGame(0);
  game.picks = [[1, 5], [2, 3]];
  game.moves = 4;
  assert.equal(E.immediateWin(game, 0), 9);
  assert.equal(E.chooseMove(game, 'perfect', mulberry32(1)), 9);
});

test('normal and perfect AI block an immediate loss', () => {
  const game = E.createGame(0);
  game.picks = [[1, 5], [2, 3]];
  game.turn = 1;
  game.moves = 4;
  assert.equal(E.immediateWin(game, 0), 9);
  assert.equal(E.chooseMove(game, 'normal', mulberry32(2)), 9);
  assert.equal(E.chooseMove(game, 'perfect', mulberry32(2)), 9);
});

test('AI never mutates the state it is thinking about', () => {
  let game = E.createGame(0);
  [2, 7, 5].forEach((n) => { game = E.pick(game, n); });
  const snapshot = JSON.stringify(game);
  ['easy', 'normal', 'perfect'].forEach((level) => {
    E.chooseMove(game, level, mulberry32(3));
    assert.equal(JSON.stringify(game), snapshot, level);
  });
});

test('perfect AI never loses to the easy AI (both seats, 120 games)', () => {
  E.resetSolver();
  for (let seed = 1; seed <= 60; seed++) {
    const asFirst = simulate('perfect', 'easy', seed, 0);
    assert.notEqual(asFirst.winner, 1, 'perfect as player 0, seed ' + seed);

    const asSecond = simulate('easy', 'perfect', seed, 1);
    assert.notEqual(asSecond.winner, 0, 'perfect as player 1, seed ' + seed);
  }
});

test('perfect vs perfect is always a draw (both seats, 60 games)', () => {
  E.resetSolver();
  for (let seed = 1; seed <= 30; seed++) {
    const first = simulate('perfect', 'perfect', seed * 3 + 1, 0);
    assert.equal(first.winner, null, 'starter 0, seed ' + seed);

    const second = simulate('perfect', 'perfect', seed * 3 + 2, 1);
    assert.equal(second.winner, null, 'starter 1, seed ' + seed);
  }
});

test('every difficulty returns only legal moves from random positions', () => {
  const levels = ['easy', 'normal', 'perfect'];
  for (let seed = 1; seed <= 40; seed++) {
    const rng = mulberry32(seed);
    let game = E.createGame(seed % 2);
    let guard = 0;
    while (!E.isOver(game) && guard < 9) {
      const level = levels[Math.floor(rng() * levels.length)];
      const move = E.chooseMove(game, level, rng);
      assert.ok(E.legalMoves(game).includes(move), 'legal move from ' + level);
      game = E.pick(game, move);
      guard++;
    }
  }
});
