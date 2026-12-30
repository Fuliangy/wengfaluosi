/* 《翁法罗斯战记 2.0》强化街机打击音效（原生 Web Audio API 0KB 合成） */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var A = (VG.audio = VG.audio || {});

  function acCtx() {
    if (A.isMuted && A.isMuted()) return null;
    if (VG.bgm && VG.bgm.getPrefs && !VG.bgm.getPrefs().sfxOn) return null;
    if (A._ctx2) {
      if (A._ctx2.state === 'suspended') A._ctx2.resume();
      return A._ctx2;
    }
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { A._ctx2 = new C(); } catch (e) { A._ctx2 = null; }
    return A._ctx2;
  }

  function sfxScale() {
    return (VG.bgm && VG.bgm.getPrefs) ? Math.max(0, Math.min(1, VG.bgm.getPrefs().sfxVol)) : 0.85;
  }

  function tone(f0, f1, dur, type, vol, delay) {
    var c = acCtx(); if (!c) return;
    var sv = sfxScale(); if (sv <= 0.001) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sawtooth';
    o.frequency.setValueAtTime(f0, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime((vol || 0.14) * sv, t0 + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function burst(dur, freq, q, vol, delay) {
    var c = acCtx(); if (!c) return;
    var sv = sfxScale(); if (sv <= 0.001) return;
    var len = Math.max(256, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var flt = c.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = freq || 1200; flt.Q.value = q || 0.8;
    var g = c.createGain();
    var t0 = c.currentTime + (delay || 0);
    g.gain.setValueAtTime((vol || 0.18) * sv, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  function logSfx(name, arg) {
    if (VG.recordSfx && VG.sfxLog) {
      VG.sfxLog.push({ t: (performance.now() - (VG.sfxLogT0 || 0)) / 1000, k: name, a: arg || 0 });
    }
  }

  var SFX = (VG.sfx = {
    unlock: function () { acCtx(); if (A.unlock) A.unlock(); if (VG.bgm && VG.bgm.unlock) VG.bgm.unlock(); },
    step: function (run) {
      logSfx('step', run ? 1 : 0);
      burst(run ? 0.045 : 0.032, run ? 420 : 300, 1.2, run ? 0.04 : 0.022);
    },
    swingHeavy: function (pitch) {
      pitch = pitch || 1;
      logSfx('swing', pitch);
      burst(0.13, 950 * pitch, 0.7, 0.12);
      tone(220 * pitch, 95 * pitch, 0.11, 'triangle', 0.06);
    },
    hitSlash: function (tier) {
      logSfx('hit', tier || 1);
      // tier: 1轻 2中 3重挑 4暴击/破招
      var heavy = tier >= 3;
      burst(heavy ? 0.15 : 0.085, heavy ? 780 : 1450, 0.8, heavy ? 0.22 : 0.14);
      tone(heavy ? 165 : 230, heavy ? 46 : 78, heavy ? 0.14 : 0.08, 'square', heavy ? 0.14 : 0.09);
      if (tier >= 4) {
        tone(680, 1180, 0.09, 'triangle', 0.09, 0.015);
      }
      if (A.vibrate) A.vibrate(heavy ? 24 : 10);
    },
    armorClang: function () {
      logSfx('clang', 0);
      tone(980, 620, 0.11, 'square', 0.09);
      tone(1420, 880, 0.09, 'triangle', 0.07, 0.01);
    },
    armorBreak: function () {
      logSfx('break', 0);
      burst(0.26, 1100, 0.6, 0.24);
      tone(420, 85, 0.28, 'sawtooth', 0.16);
      tone(1240, 1860, 0.18, 'triangle', 0.11, 0.04);
      if (A.vibrate) A.vibrate([0, 35, 30, 35]);
    },
    slam: function () {
      logSfx('slam', 0);
      burst(0.26, 360, 0.6, 0.26);
      tone(130, 36, 0.26, 'sine', 0.22);
      tone(180, 52, 0.22, 'sawtooth', 0.12);
    },
    wave: function () {
      logSfx('wave', 0);
      tone(340, 820, 0.22, 'sawtooth', 0.11);
      tone(680, 1320, 0.26, 'triangle', 0.08, 0.04);
      burst(0.18, 2100, 0.9, 0.08);
    },
    jump: function () { logSfx('jump', 0); tone(260, 580, 0.11, 'triangle', 0.07); },
    land: function () { logSfx('land', 0); burst(0.06, 260, 0.9, 0.065); },
    dash: function () { logSfx('dash', 0); burst(0.12, 1800, 0.8, 0.09); tone(460, 180, 0.1, 'triangle', 0.05); },
    hurt: function () {
      logSfx('hurt', 0);
      burst(0.11, 480, 0.8, 0.16);
      tone(190, 80, 0.14, 'sawtooth', 0.12);
      if (A.vibrate) A.vibrate(20);
    },
    enemyDie: function () {
      logSfx('die', 0);
      burst(0.18, 620, 0.7, 0.14);
      tone(280, 72, 0.2, 'triangle', 0.09);
    },
    portal: function () {
      logSfx('portal', 0);
      tone(440, 880, 0.24, 'sine', 0.09);
      tone(660, 1320, 0.3, 'triangle', 0.08, 0.07);
    },
    clear: function () {
      logSfx('clear', 0);
      var seq = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < seq.length; i++) {
        tone(seq[i], seq[i] * 1.01, 0.28, 'triangle', 0.12, i * 0.11);
      }
    },
    loot: function () { logSfx('loot', 0); tone(980, 1560, 0.1, 'sine', 0.07); },
    ult: function () {
      logSfx('ult', 0);
      burst(0.45, 760, 0.5, 0.24);
      tone(220, 880, 0.38, 'sawtooth', 0.16);
      tone(440, 1320, 0.45, 'triangle', 0.14, 0.08);
      tone(110, 42, 0.48, 'sine', 0.22, 0.22);
    }
  });
  void SFX;
})();
