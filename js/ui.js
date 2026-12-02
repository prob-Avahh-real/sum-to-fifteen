/* Rendering and interaction only. No game rules live here. */
(function (root) {
  'use strict';

  var DATA = root.STF.DATA;
  var Engine = root.STF.Engine;

  function $(sel, scope) {
    return (scope || document).querySelector(sel);
  }

  function buildMini(container, rows, hitLine) {
    container.innerHTML = '';
    rows.forEach(function (row) {
      row.forEach(function (n) {
        var cell = document.createElement('span');
        cell.textContent = String(n);
        if (hitLine && hitLine.indexOf(n) !== -1) cell.classList.add('hit');
        container.appendChild(cell);
      });
    });
  }

  function createUI(handlers) {
    var els = {
      app: $('#app'),
      board: $('#board'),
      seats: Array.prototype.slice.call(document.querySelectorAll('.seat')),
      draws: $('[data-draws]'),
      statusMain: $('[data-status-main]'),
      statusSub: $('[data-status-sub]'),
      modeBtns: Array.prototype.slice.call(document.querySelectorAll('[data-mode]')),
      levelBtns: Array.prototype.slice.call(document.querySelectorAll('[data-level]')),
      levelRow: $('[data-level-row]'),
      magicBtn: $('#magic-btn'),
      restartBtn: $('#restart-btn'),
      soundBtn: $('#sound-btn'),
      helpBtn: $('#help-btn'),
      resultLayer: $('#result-layer'),
      resultSheet: $('#result-layer .sheet'),
      resultKicker: $('#result-kicker'),
      resultTitle: $('#result-title'),
      resultReason: $('#result-reason'),
      resultGrid: $('#result-grid'),
      resultNote: $('#result-note'),
      resultAgain: $('#result-again'),
      resultClose: $('#result-close'),
      aboutLayer: $('#about-layer'),
      aboutSheet: $('#about-layer .sheet'),
      aboutGrid: $('#about-grid'),
      aboutClose: $('#about-close')
    };

    var tiles = [];
    var tileByNum = {};
    var current = null;
    var lastFocused = null;
    var keyboardMode = false;

    DATA.NUMS.forEach(function (n, index) {
      var tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile';
      tile.dataset.num = String(n);
      tile.style.setProperty('--i', String(index));
      tile.innerHTML = '<span class="tile-num">' + n + '</span>';
      tile.addEventListener('click', function () { handlers.onPick(n); });
      els.board.appendChild(tile);
      tiles.push(tile);
      tileByNum[n] = tile;
    });

    buildMini(els.aboutGrid, DATA.MAGIC_ROWS, null);

    function layoutPos(num) {
      var map = current && current.magic ? DATA.MAGIC_POS : DATA.NATURAL_POS;
      return map[num];
    }

    function openLayer(layer, sheet) {
      lastFocused = document.activeElement;
      layer.hidden = false;
      document.body.classList.add('sheet-open');
      sheet.focus({ preventScroll: true });
    }

    function closeLayer(layer) {
      if (layer.hidden) return;
      layer.hidden = true;
      if (els.resultLayer.hidden && els.aboutLayer.hidden) {
        document.body.classList.remove('sheet-open');
      }
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus({ preventScroll: true });
      }
    }

    function anySheetOpen() {
      return !els.resultLayer.hidden || !els.aboutLayer.hidden;
    }

    function openAbout() {
      if (!els.resultLayer.hidden) return;
      openLayer(els.aboutLayer, els.aboutSheet);
    }

    function hideResult() {
      closeLayer(els.resultLayer);
    }

    function showResult(app) {
      if (!els.aboutLayer.hidden) closeLayer(els.aboutLayer);
      var mode = DATA.MODES[app.mode];
      var level = DATA.LEVELS[app.level];
      var game = app.game;
      var line = game.line;

      els.resultKicker.textContent = app.mode === 'ai'
        ? mode.label + ' · ' + level.label
        : mode.label + ' · 同屏';

      if (game.winner === null) {
        els.resultTitle.textContent = '和棋';
        els.resultReason.textContent = '九个数全部取尽，没有人凑出 15。';
        els.resultNote.textContent = app.mode === 'ai' && app.level === 'perfect'
          ? '完美难度不会失手。双方都下对时，抢 15 只能和棋 —— 井字棋也一样。'
          : '和井字棋一样，双方都不失误时，这盘棋会下成和棋。';
      } else {
        els.resultTitle.textContent = mode.seats[game.winner] + '赢了';
        els.resultReason.textContent = line.join(' + ') + ' = 15';
        els.resultNote.textContent = '在洛书幻方里，这三格正好连成一条线 —— 所以这盘棋，也是一盘井字棋。';
      }

      buildMini(els.resultGrid, DATA.MAGIC_ROWS, line);
      openLayer(els.resultLayer, els.resultSheet);
      els.resultAgain.focus({ preventScroll: true });
    }

    function setPressed(buttons, attr, value) {
      buttons.forEach(function (btn) {
        btn.setAttribute('aria-pressed', btn.dataset[attr] === value ? 'true' : 'false');
      });
    }

    function render(app) {
      current = app;
      var mode = DATA.MODES[app.mode];
      var seats = mode.seats;
      var game = app.game;
      var over = Engine.isOver(game);
      var line = game.line || [];

      document.body.dataset.phase = app.phase;
      els.board.dataset.over = over ? '1' : '0';

      els.seats.forEach(function (seat, i) {
        $('[data-seat-name]', seat).textContent = seats[i];
        var scoreValue = app.mode === 'ai'
          ? (i === 0 ? app.score.you : app.score.ai)
          : (i === 0 ? app.score.red : app.score.blue);
        $('[data-seat-wins]', seat).textContent = String(scoreValue);
        $('[data-seat-picks]', seat).textContent = game.picks[i].length
          ? game.picks[i].join(' · ')
          : '—';
        seat.classList.toggle('active', !over && game.turn === i);
        seat.classList.toggle('thinking', !over && app.phase === 'ai' && i === 1);
      });

      els.draws.textContent = String(app.score.draws);

      tiles.forEach(function (tile) {
        var n = Number(tile.dataset.num);
        var owner = game.picks[0].indexOf(n) !== -1 ? 0
          : (game.picks[1].indexOf(n) !== -1 ? 1 : null);
        var pos = layoutPos(n);
        tile.style.setProperty('--r', String(pos.r));
        tile.style.setProperty('--c', String(pos.c));

        if (owner === null) {
          tile.removeAttribute('data-owner');
        } else {
          tile.dataset.owner = String(owner);
        }

        var locked = over || owner !== null || app.phase !== 'human';
        tile.disabled = locked;
        tile.classList.toggle('win', line.indexOf(n) !== -1);

        if (app.lastMove === n) {
          tile.dataset.last = '1';
        } else {
          tile.removeAttribute('data-last');
        }

        var label;
        if (owner !== null) {
          label = '数字 ' + n + '，' + seats[owner] + '已取';
        } else if (app.phase === 'ai') {
          label = '数字 ' + n + '，等待电脑落子';
        } else if (over) {
          label = '数字 ' + n + '，未取';
        } else {
          label = '取数字 ' + n;
        }
        tile.setAttribute('aria-label', label);
      });

      var main;
      var sub;
      if (game.winner !== null) {
        main = seats[game.winner] + '获胜';
        sub = line.join(' + ') + ' = 15';
      } else if (over) {
        main = '和棋';
        sub = '九个数已取尽';
      } else if (app.phase === 'ai') {
        main = '电脑在想';
        sub = '它在找 15 的线';
      } else if (app.mode === 'pvp') {
        main = seats[game.turn] + '落子';
        sub = game.picks[game.turn].length
          ? '已选 ' + game.picks[game.turn].join(' · ')
          : '任取一个数字';
      } else {
        main = '轮到你';
        sub = game.picks[0].length
          ? '已选 ' + game.picks[0].join(' · ')
          : '凑出三个和为 15 的数';
      }
      els.statusMain.textContent = main;
      els.statusSub.textContent = sub;

      setPressed(els.modeBtns, 'mode', app.mode);
      setPressed(els.levelBtns, 'level', app.level);
      els.levelRow.hidden = app.mode !== 'ai';

      els.magicBtn.setAttribute('aria-pressed', app.magic ? 'true' : 'false');
      els.magicBtn.textContent = app.magic ? '顺序' : '洛书';
      els.magicBtn.title = app.magic ? '切回数字顺序' : '切换洛书幻方排列';

      els.soundBtn.classList.toggle('is-muted', !app.sound);
      els.soundBtn.setAttribute('aria-pressed', app.sound ? 'true' : 'false');
      els.soundBtn.setAttribute('aria-label', app.sound ? '关闭音效' : '开启音效');

      if (keyboardMode && !over && app.phase === 'human') {
        var focusedTile = document.activeElement && document.activeElement.classList
          && document.activeElement.classList.contains('tile');
        var focusedUsable = focusedTile && !document.activeElement.disabled;
        if (!focusedUsable) {
          var next = tiles.filter(function (t) { return !t.disabled; })[0];
          if (next) next.focus({ preventScroll: true });
        }
      }
    }

    function deal() {
      els.board.classList.remove('deal');
      void els.board.offsetWidth;
      els.board.classList.add('deal');
      window.setTimeout(function () { els.board.classList.remove('deal'); }, 1000);
    }

    function moveFocus(dx, dy) {
      var available = tiles.filter(function (t) { return !t.disabled; });
      if (!available.length) return;
      var active = document.activeElement;
      if (!active || !active.classList || !active.classList.contains('tile')) {
        available[0].focus();
        return;
      }
      var from = layoutPos(Number(active.dataset.num));
      var best = null;
      var bestScore = Infinity;

      available.forEach(function (tile) {
        if (tile === active) return;
        var pos = layoutPos(Number(tile.dataset.num));
        var dr = pos.r - from.r;
        var dc = pos.c - from.c;
        if (dx === 1 && dc <= 0) return;
        if (dx === -1 && dc >= 0) return;
        if (dy === 1 && dr <= 0) return;
        if (dy === -1 && dr >= 0) return;
        var along = dx ? Math.abs(dc) : Math.abs(dr);
        var off = dx ? Math.abs(dr) : Math.abs(dc);
        var score = along * 2 + off * 3;
        if (score < bestScore) {
          bestScore = score;
          best = tile;
        }
      });

      if (best) best.focus();
    }

    els.modeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () { handlers.onMode(btn.dataset.mode); });
    });
    els.levelBtns.forEach(function (btn) {
      btn.addEventListener('click', function () { handlers.onLevel(btn.dataset.level); });
    });
    els.magicBtn.addEventListener('click', function () { handlers.onMagic(); });
    els.restartBtn.addEventListener('click', function () { handlers.onRestart(); });
    els.soundBtn.addEventListener('click', function () { handlers.onSoundToggle(); });
    els.helpBtn.addEventListener('click', openAbout);

    els.resultAgain.addEventListener('click', function () {
      closeLayer(els.resultLayer);
      handlers.onRestart();
    });
    els.resultClose.addEventListener('click', hideResult);
    els.aboutClose.addEventListener('click', function () { closeLayer(els.aboutLayer); });

    Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (el) {
      el.addEventListener('click', function () {
        var which = el.dataset.close;
        closeLayer(which === 'result' ? els.resultLayer : els.aboutLayer);
      });
    });

    document.addEventListener('pointerdown', function () {
      keyboardMode = false;
    });

    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (anySheetOpen()) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeLayer(!els.resultLayer.hidden ? els.resultLayer : els.aboutLayer);
        }
        return;
      }

      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;

      if (/^[1-9]$/.test(e.key)) {
        e.preventDefault();
        keyboardMode = true;
        handlers.onPick(Number(e.key));
        return;
      }

      var key = e.key.toLowerCase();
      if (key === 'r') {
        e.preventDefault();
        handlers.onRestart();
        return;
      }
      if (key === 'm') {
        e.preventDefault();
        handlers.onMagic();
        return;
      }
      if (key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        openAbout();
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        keyboardMode = true;
        moveFocus(
          e.key === 'ArrowRight' ? 1 : (e.key === 'ArrowLeft' ? -1 : 0),
          e.key === 'ArrowDown' ? 1 : (e.key === 'ArrowUp' ? -1 : 0)
        );
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        var active = document.activeElement;
        if (active && active.classList && active.classList.contains('tile') && !active.disabled) {
          e.preventDefault();
          active.click();
        }
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || !anySheetOpen()) return;
      var layer = !els.resultLayer.hidden ? els.resultLayer : els.aboutLayer;
      var focusable = Array.prototype.filter.call(
        layer.querySelectorAll('button'),
        function (b) { return !b.disabled; }
      );
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    });

    window.requestAnimationFrame(function () {
      els.board.classList.remove('pre');
    });

    return {
      render: render,
      deal: deal,
      showResult: showResult,
      hideResult: hideResult,
      openAbout: openAbout,
      isSheetOpen: anySheetOpen
    };
  }

  root.STF.UI = { createUI: createUI };
})(typeof globalThis !== 'undefined' ? globalThis : this);
