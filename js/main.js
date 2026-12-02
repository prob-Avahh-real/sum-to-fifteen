/* Assembly: storage, clock, audio and the turn loop. */
(function (root) {
  'use strict';

  var DATA = root.STF.DATA;
  var Engine = root.STF.Engine;
  var UI = root.STF.UI;
  var STORE_KEY = DATA.STORAGE_KEY;

  function defaults() {
    return {
      score: {
        ai: { you: 0, draws: 0, ai: 0 },
        pvp: { red: 0, draws: 0, blue: 0 }
      },
      mode: 'ai',
      level: 'normal',
      magic: false,
      sound: true
    };
  }

  function safeInt(value) {
    return typeof value === 'number' && isFinite(value) && value >= 0
      ? Math.floor(value)
      : 0;
  }

  function load() {
    var d = defaults();
    var raw;
    try {
      raw = JSON.parse(root.localStorage.getItem(STORE_KEY) || 'null');
    } catch (e) {
      return d;
    }
    if (!raw || typeof raw !== 'object') return d;

    try {
      if (raw.score && raw.score.ai) {
        d.score.ai.you = safeInt(raw.score.ai.you);
        d.score.ai.draws = safeInt(raw.score.ai.draws);
        d.score.ai.ai = safeInt(raw.score.ai.ai);
      }
      if (raw.score && raw.score.pvp) {
        d.score.pvp.red = safeInt(raw.score.pvp.red);
        d.score.pvp.draws = safeInt(raw.score.pvp.draws);
        d.score.pvp.blue = safeInt(raw.score.pvp.blue);
      }
      if (raw.mode === 'ai' || raw.mode === 'pvp') d.mode = raw.mode;
      if (DATA.LEVELS[raw.level]) d.level = raw.level;
      if (raw.magic === true) d.magic = true;
      if (raw.sound === false) d.sound = false;
    } catch (e) {
      return d;
    }
    return d;
  }

  var saved = load();

  var app = {
    score: saved.score,
    mode: saved.mode,
    level: saved.level,
    magic: saved.magic,
    sound: saved.sound,
    game: null,
    phase: 'human',
    starter: 0,
    lastMove: null
  };

  var aiTimer = null;
  var resultTimer = null;
  var roundToken = 0;
  var finished = false;

  function bucket() {
    return app.mode === 'ai' ? app.score.ai : app.score.pvp;
  }

  function save() {
    try {
      root.localStorage.setItem(STORE_KEY, JSON.stringify({
        score: app.score,
        mode: app.mode,
        level: app.level,
        magic: app.magic,
        sound: app.sound
      }));
    } catch (e) { /* private mode / full storage: the game still plays */ }
  }

  var audio = (function () {
    var ctx = null;

    function ctxNow() {
      if (!ctx) {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        try {
          ctx = new AC();
        } catch (e) {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) { /* ignore */ }
      }
      return ctx;
    }

    function tone(freq, offset, dur, type, level) {
      if (!app.sound) return;
      var c = ctxNow();
      if (!c) return;
      var t0 = c.currentTime + offset;
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(level || 0.03, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    return {
      unlock: ctxNow,
      pick: function (player) {
        if (player === 0) {
          tone(700, 0, 0.07, 'triangle', 0.028);
          tone(940, 0.028, 0.05, 'sine', 0.016);
        } else {
          tone(470, 0, 0.07, 'triangle', 0.024);
        }
      },
      result: function (winner) {
        if (winner === null) {
          tone(392, 0, 0.18, 'sine', 0.03);
          tone(330, 0.16, 0.22, 'sine', 0.026);
        } else {
          [523.25, 659.25, 783.99].forEach(function (f, i) {
            tone(f, i * 0.075, 0.32, 'sine', 0.028);
          });
        }
      },
      tick: function () {
        tone(660, 0, 0.05, 'triangle', 0.02);
      }
    };
  })();

  function vibrate(pattern) {
    try {
      if (root.navigator && typeof root.navigator.vibrate === 'function') {
        root.navigator.vibrate(pattern);
      }
    } catch (e) { /* ignore */ }
  }

  function view() {
    return {
      game: app.game,
      mode: app.mode,
      level: app.level,
      score: bucket(),
      magic: app.magic,
      sound: app.sound,
      phase: app.phase,
      lastMove: app.lastMove
    };
  }

  var ui = UI.createUI({
    onPick: handlePick,
    onRestart: restart,
    onMode: setMode,
    onLevel: setLevel,
    onMagic: toggleMagic,
    onSoundToggle: toggleSound
  });

  function syncPhase() {
    if (Engine.isOver(app.game)) {
      app.phase = 'over';
    } else if (app.mode === 'ai' && app.game.turn === 1) {
      app.phase = 'ai';
    } else {
      app.phase = 'human';
    }
  }

  function render() {
    ui.render(view());
  }

  function newRound(starter) {
    roundToken++;
    finished = false;
    if (aiTimer) {
      root.clearTimeout(aiTimer);
      aiTimer = null;
    }
    if (resultTimer) {
      root.clearTimeout(resultTimer);
      resultTimer = null;
    }

    app.starter = starter === 1 ? 1 : 0;
    app.game = Engine.createGame(app.starter);
    app.lastMove = null;
    syncPhase();

    ui.hideResult();
    render();
    ui.deal();

    if (app.phase === 'ai') scheduleAI();
  }

  function handlePick(num) {
    if (app.phase !== 'human' || Engine.isOver(app.game)) return;
    if (Engine.legalMoves(app.game).indexOf(num) === -1) return;

    var mover = app.game.turn;
    app.game = Engine.pick(app.game, num);
    app.lastMove = num;
    audio.pick(mover);
    vibrate(8);
    syncPhase();
    render();

    if (Engine.isOver(app.game)) {
      finishRound();
      return;
    }
    if (app.mode === 'ai' && app.game.turn === 1) scheduleAI();
  }

  function scheduleAI() {
    app.phase = 'ai';
    render();

    var token = roundToken;
    var delay = DATA.TIMING.aiThinkMin + Math.random() * DATA.TIMING.aiThinkJitter;

    aiTimer = root.setTimeout(function () {
      if (token !== roundToken) return;
      if (app.mode !== 'ai' || app.phase !== 'ai') return;
      if (Engine.isOver(app.game) || app.game.turn !== 1) return;

      var move = Engine.chooseMove(app.game, app.level, Math.random);
      if (move === null) return;

      app.game = Engine.pick(app.game, move);
      app.lastMove = move;
      audio.pick(1);
      syncPhase();
      render();

      if (Engine.isOver(app.game)) finishRound();
    }, delay);
  }

  function finishRound() {
    if (finished) return;
    finished = true;

    var b = bucket();
    if (app.game.winner === null) {
      b.draws += 1;
    } else if (app.mode === 'ai') {
      if (app.game.winner === 0) b.you += 1;
      else b.ai += 1;
    } else {
      if (app.game.winner === 0) b.red += 1;
      else b.blue += 1;
    }

    save();
    render();
    audio.result(app.game.winner);
    vibrate(app.game.winner === null ? 12 : [18, 40, 18]);

    var token = roundToken;
    resultTimer = root.setTimeout(function () {
      if (token !== roundToken) return;
      if (!Engine.isOver(app.game)) return;
      ui.showResult(view());
      resultTimer = null;
    }, DATA.TIMING.winPause);
  }

  function restart() {
    newRound(app.starter === 0 ? 1 : 0);
  }

  function setMode(mode) {
    if (mode !== 'ai' && mode !== 'pvp') return;
    if (mode === app.mode) return;
    app.mode = mode;
    save();
    newRound(0);
  }

  function setLevel(level) {
    if (!DATA.LEVELS[level] || level === app.level) return;
    app.level = level;
    save();
    render();
  }

  function toggleMagic() {
    app.magic = !app.magic;
    save();
    render();
  }

  function toggleSound() {
    app.sound = !app.sound;
    save();
    if (app.sound) audio.tick();
    render();
  }

  function fitBoard() {
    var wrap = document.querySelector('.board-wrap');
    var board = document.querySelector('#board');
    if (!wrap || !board) return;
    var rect = wrap.getBoundingClientRect();
    var width = rect.width || 280;
    var height = rect.height || 280;
    var size = Math.min(width, height, 430);
    if (!isFinite(size) || size < 80) size = Math.min(width, 280);
    size = Math.max(140, Math.floor(size));
    board.style.width = size + 'px';
    board.style.height = size + 'px';
    board.style.setProperty('--board', size + 'px');
  }

  var fitQueued = false;
  function queueFit() {
    if (fitQueued) return;
    fitQueued = true;
    root.requestAnimationFrame(function () {
      fitQueued = false;
      fitBoard();
    });
  }

  if (typeof root.ResizeObserver === 'function') {
    var ro = new root.ResizeObserver(queueFit);
    ro.observe(document.querySelector('.board-wrap'));
    ro.observe(document.querySelector('.app'));
  }
  root.addEventListener('resize', queueFit);
  root.addEventListener('orientationchange', queueFit);
  if (root.visualViewport) {
    root.visualViewport.addEventListener('resize', queueFit);
  }
  document.addEventListener('pointerdown', audio.unlock, { once: true });

  fitBoard();
  newRound(0);
})(typeof globalThis !== 'undefined' ? globalThis : this);
