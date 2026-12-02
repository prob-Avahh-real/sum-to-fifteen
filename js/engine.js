/* Pure game rules and AI. No DOM, no storage, no clock. */
(function (root, factory) {
  var DATA = (typeof module === 'object' && module.exports)
    ? require('./data.js')
    : (root.STF && root.STF.DATA);
  if (!DATA) throw new Error('STF.DATA is required before STF.Engine');
  var mod = factory(DATA);
  if (typeof module === 'object' && module.exports) {
    module.exports = mod;
  } else {
    root.STF = root.STF || {};
    root.STF.Engine = mod;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DATA) {
  'use strict';

  var NUMS = DATA.NUMS;

  var TRIPLES = (function () {
    var out = [];
    for (var i = 0; i < NUMS.length; i++) {
      for (var j = i + 1; j < NUMS.length; j++) {
        for (var k = j + 1; k < NUMS.length; k++) {
          if (NUMS[i] + NUMS[j] + NUMS[k] === 15) {
            out.push([NUMS[i], NUMS[j], NUMS[k]]);
          }
        }
      }
    }
    return out;
  })();

  var TRIPLE_MASKS = TRIPLES.map(function (t) {
    return (1 << (t[0] - 1)) | (1 << (t[1] - 1)) | (1 << (t[2] - 1));
  });

  /* Prefer the centre, then the corners of the magic square, then edges.
     This only orders equal-scoring moves, so it never changes the result. */
  var TIE_ORDER = [5, 2, 4, 6, 8, 1, 3, 7, 9];

  var memo = new Map();

  function findTriple(nums) {
    var have = new Set(nums);
    for (var i = 0; i < TRIPLES.length; i++) {
      var t = TRIPLES[i];
      if (have.has(t[0]) && have.has(t[1]) && have.has(t[2])) return t.slice();
    }
    return null;
  }

  function toMask(nums) {
    var mask = 0;
    for (var i = 0; i < nums.length; i++) mask |= 1 << (nums[i] - 1);
    return mask;
  }

  function hasTriple(mask) {
    for (var i = 0; i < TRIPLE_MASKS.length; i++) {
      if ((mask & TRIPLE_MASKS[i]) === TRIPLE_MASKS[i]) return true;
    }
    return false;
  }

  function createGame(starter) {
    return {
      picks: [[], []],
      turn: starter === 1 ? 1 : 0,
      winner: null,
      line: null,
      moves: 0
    };
  }

  function isOver(game) {
    return game.winner !== null || game.moves >= 9;
  }

  function takenNumbers(game) {
    return game.picks[0].concat(game.picks[1]);
  }

  function legalMoves(game) {
    if (isOver(game)) return [];
    var used = new Set(takenNumbers(game));
    return NUMS.filter(function (n) { return !used.has(n); });
  }

  function pick(game, num) {
    if (isOver(game)) throw new Error('game over');
    if (!Number.isInteger(num) || num < 1 || num > 9) throw new Error('bad number: ' + num);
    if (takenNumbers(game).indexOf(num) !== -1) throw new Error('number already taken: ' + num);

    var next = {
      picks: [game.picks[0].slice(), game.picks[1].slice()],
      turn: game.turn,
      winner: null,
      line: null,
      moves: game.moves + 1
    };
    next.picks[next.turn].push(num);
    next.picks[next.turn].sort(function (a, b) { return a - b; });

    var line = findTriple(next.picks[next.turn]);
    if (line) {
      next.winner = next.turn;
      next.line = line;
    } else if (next.moves < 9) {
      next.turn = 1 - next.turn;
    }
    return next;
  }

  /* Negamax from the point of view of the player to move.
     +1 win, 0 draw, -1 loss. Memoised across calls; the whole state
     space is 3^9, so searching from scratch every turn is still cheap. */
  function solve(p0, p1, turn) {
    var key = p0 + '|' + p1 + '|' + turn;
    var cached = memo.get(key);
    if (cached !== undefined) return cached;

    var free = 0;
    var i, bit, np;

    for (i = 0; i < NUMS.length; i++) {
      bit = 1 << (NUMS[i] - 1);
      if ((p0 | p1) & bit) continue;
      free++;
      np = turn === 0 ? (p0 | bit) : (p1 | bit);
      if (hasTriple(np)) {
        memo.set(key, 1);
        return 1;
      }
    }

    if (!free) {
      memo.set(key, 0);
      return 0;
    }

    var best = -2;
    for (i = 0; i < NUMS.length; i++) {
      bit = 1 << (NUMS[i] - 1);
      if ((p0 | p1) & bit) continue;
      np = turn === 0 ? (p0 | bit) : (p1 | bit);
      var value = -solve(turn === 0 ? np : p0, turn === 0 ? p1 : np, turn === 0 ? 1 : 0);
      if (value > best) best = value;
      if (best === 1) break;
    }
    memo.set(key, best);
    return best;
  }

  function valueOfMove(p0, p1, turn, num) {
    var bit = 1 << (num - 1);
    var np = turn === 0 ? (p0 | bit) : (p1 | bit);
    if (hasTriple(np)) return 1;
    return -solve(turn === 0 ? np : p0, turn === 0 ? p1 : np, turn === 0 ? 1 : 0);
  }

  function immediateWin(game, player) {
    var moves = legalMoves(game);
    for (var i = 0; i < moves.length; i++) {
      if (findTriple(game.picks[player].concat([moves[i]]))) return moves[i];
    }
    return null;
  }

  function opponentWinsAfter(game, num) {
    var next = pick(game, num);
    if (isOver(next)) return false;
    return immediateWin(next, next.turn) !== null;
  }

  function bestMoves(game) {
    var p0 = toMask(game.picks[0]);
    var p1 = toMask(game.picks[1]);
    var turn = game.turn;
    var used = p0 | p1;
    var best = -2;
    var out = [];

    for (var i = 0; i < TIE_ORDER.length; i++) {
      var n = TIE_ORDER[i];
      if (used & (1 << (n - 1))) continue;
      var value = valueOfMove(p0, p1, turn, n);
      if (value > best) {
        best = value;
        out = [n];
      } else if (value === best) {
        out.push(n);
      }
    }
    return { value: best, moves: out };
  }

  function pickFrom(list, rng) {
    return list[Math.floor(rng() * list.length)];
  }

  function chooseMove(game, level, rng) {
    var random = typeof rng === 'function' ? rng : Math.random;
    if (isOver(game)) return null;
    var moves = legalMoves(game);
    if (!moves.length) return null;

    var win = immediateWin(game, game.turn);
    var block = immediateWin(game, 1 - game.turn);

    if (level === 'easy') {
      if (win !== null && random() < 0.42) return win;
      if (block !== null && random() < 0.16) return block;
      return pickFrom(moves, random);
    }

    if (win !== null) return win;

    if (level === 'normal') {
      if (block !== null) return block;
      if (random() < 0.74) {
        var best = bestMoves(game);
        return pickFrom(best.moves, random);
      }
      var safe = moves.filter(function (n) { return !opponentWinsAfter(game, n); });
      return pickFrom(safe.length ? safe : moves, random);
    }

    if (block !== null) {
      /* Blocking is not always forced when we have a deeper win, but taking
         the immediate win above already covers that case. Prefer a block
         only when minimax agrees it is optimal. */
      var blocking = bestMoves(game);
      if (blocking.moves.indexOf(block) !== -1) return block;
    }

    var perfect = bestMoves(game);
    return pickFrom(perfect.moves, random);
  }

  function resetSolver() {
    memo.clear();
  }

  return {
    TRIPLES: TRIPLES,
    createGame: createGame,
    isOver: isOver,
    legalMoves: legalMoves,
    takenNumbers: takenNumbers,
    findTriple: findTriple,
    pick: pick,
    chooseMove: chooseMove,
    bestMoves: bestMoves,
    immediateWin: immediateWin,
    resetSolver: resetSolver
  };
});
