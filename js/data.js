/* Tables and configuration. Content lives here and only here. */
(function (root) {
  'use strict';

  var NUMS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  /* Lo Shu magic square: every row, column and diagonal sums to 15. */
  var MAGIC_ROWS = [
    [8, 1, 6],
    [3, 5, 7],
    [4, 9, 2]
  ];

  var MAGIC_POS = {};
  var NATURAL_POS = {};
  MAGIC_ROWS.forEach(function (row, r) {
    row.forEach(function (n, c) { MAGIC_POS[n] = { r: r, c: c }; });
  });
  NUMS.forEach(function (n) {
    NATURAL_POS[n] = { r: Math.floor((n - 1) / 3), c: (n - 1) % 3 };
  });

  var LEVELS = {
    easy: {
      label: '入门',
      note: '它会看漏机会，也会失手'
    },
    normal: {
      label: '进阶',
      note: '它会抓住机会，偶尔犯错'
    },
    perfect: {
      label: '完美',
      note: '它不会失手，只能下成和棋'
    }
  };

  var DATA = {
    NUMS: NUMS,
    MAGIC_ROWS: MAGIC_ROWS,
    MAGIC_POS: MAGIC_POS,
    NATURAL_POS: NATURAL_POS,
    LEVELS: LEVELS,
    MODES: {
      ai: { label: '人机', seats: ['你', '电脑'] },
      pvp: { label: '双人', seats: ['红方', '蓝方'] }
    },
    TIMING: {
      aiThinkMin: 430,
      aiThinkJitter: 360,
      winPause: 620
    },
    STORAGE_KEY: 'sum15.v1'
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = DATA;
  } else {
    root.STF = root.STF || {};
    root.STF.DATA = DATA;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
