/* 《翁法罗斯战记 V2.4》Web Audio 原创背景音乐管理系统
 * 覆盖 4 首独立风格可循环原声：
 *   1. town    — 奥赫玛城镇（温暖里拉琴分解和弦 + 木笛旋律 + 轻柔鼓点）
 *   2. dungeon — 普通副本 / 采药区（明快冒险弦乐脉冲 + 轻打击）
 *   3. boss    — 精英与 Boss 战（低沉战鼓 + 重低音推进 + 紧张动机）
 *   4. abyss   — 无尽极境深渊（黑潮古老遗迹低频铺底 + 幽远钟磬）
 * 支持：平滑交叉淡入淡出、无重复叠加、独立 BGM/SFX 音量保存、手机首点解锁、切后台自动暂停、
 *       以及未来外部 MP3/OGG 无缝替换接口 VG.bgm.setTrackUrl(name, url)。
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var KEY_AUDIO = 'valoros.audio.v24';

  var prefs = { bgmOn: true, bgmVol: 0.45, sfxOn: true, sfxVol: 0.85 };
  try {
    var saved = localStorage.getItem(KEY_AUDIO);
    if (saved) Object.assign(prefs, JSON.parse(saved) || {});
  } catch (e) {}

  var ctx = null;
  var masterGain = null;
  var currentTrack = '';
  var loopTimer = null;
  var stepIdx = 0;
  var pausedByVis = false;
  var externalUrls = {};
  var externalAudio = null;

  function savePrefs() {
    try { localStorage.setItem(KEY_AUDIO, JSON.stringify(prefs)); } catch (e) {}
    if (VG.v11 && VG.v11.s && VG.v11.s.settings) {
      VG.v11.s.settings.bgmOn = prefs.bgmOn;
      VG.v11.s.settings.bgmVol = prefs.bgmVol;
      VG.v11.s.settings.sfxOn = prefs.sfxOn;
      VG.v11.s.settings.sfxVol = prefs.sfxVol;
    }
  }

  function ensureCtx() {
    if (ctx) {
      if (ctx.state === 'suspended' && !pausedByVis) ctx.resume().catch(function () {});
      return ctx;
    }
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try {
      ctx = new C();
      masterGain = ctx.createGain();
      masterGain.gain.value = prefs.bgmOn ? prefs.bgmVol * 0.42 : 0.0001;
      masterGain.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function midiToHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function playNote(midi, dur, type, vol, when, filterFreq) {
    if (!ctx || !masterGain || !prefs.bgmOn) return;
    var t0 = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    var f = null;
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(midiToHz(midi), t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.14), t0 + Math.min(0.025, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (filterFreq) {
      f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterFreq, t0);
      o.connect(f); f.connect(g);
    } else {
      o.connect(g);
    }
    g.connect(masterGain);
    o.start(t0);
    o.stop(t0 + dur + 0.04);
  }

  function playDrum(lowHz, dur, vol, when) {
    if (!ctx || !masterGain || !prefs.bgmOn) return;
    var t0 = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(lowHz, t0);
    o.frequency.exponentialRampToValueAtTime(36, t0 + dur);
    g.gain.setValueAtTime(vol || 0.16, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(masterGain);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  /* 4 套原创音乐动机（音高 MIDI，自然循环） */
  var SCORES = {
    town: {
      stepMs: 360,
      chords: [[57, 64, 69], [55, 62, 67], [53, 60, 65], [52, 59, 64]],
      melody: [76, 0, 74, 72, 74, 0, 76, 79, 81, 0, 79, 76, 74, 72, 74, 0],
      tick: function (s) {
        var ch = this.chords[Math.floor(s / 4) % this.chords.length];
        var arp = ch[s % 3];
        playNote(arp, 0.55, 'triangle', 0.16, 0, 1900);
        if (s % 4 === 0) playNote(ch[0] - 12, 1.35, 'sine', 0.15, 0, 700);
        var m = this.melody[s % this.melody.length];
        if (m) playNote(m, 0.42, 'sine', 0.13, 0.02, 2600);
        if (s % 4 === 0) playDrum(118, 0.16, 0.08, 0);
      }
    },
    dungeon: {
      stepMs: 245,
      bass: [45, 45, 48, 45, 41, 41, 43, 43],
      lead: [69, 72, 76, 74, 72, 69, 67, 69, 72, 76, 79, 76, 74, 72, 71, 69],
      tick: function (s) {
        var b = this.bass[Math.floor(s / 2) % this.bass.length];
        playNote(b, 0.22, 'sawtooth', 0.08, 0, 560);
        var l = this.lead[s % this.lead.length];
        if (s % 2 === 0 || s % 8 === 7) playNote(l, 0.28, 'triangle', 0.12, 0, 2100);
        if (s % 4 === 0) playDrum(128, 0.14, 0.14, 0);
        if (s % 4 === 2) playDrum(185, 0.09, 0.08, 0);
      }
    },
    boss: {
      stepMs: 205,
      bass: [38, 38, 38, 41, 38, 38, 43, 41],
      lead: [62, 0, 65, 69, 70, 69, 65, 64, 62, 0, 67, 65, 64, 62, 61, 62],
      tick: function (s) {
        var b = this.bass[s % this.bass.length];
        playNote(b, 0.18, 'sawtooth', 0.13, 0, 480);
        playNote(b + 12, 0.15, 'square', 0.05, 0, 920);
        var l = this.lead[s % this.lead.length];
        if (l) playNote(l, 0.24, 'sawtooth', 0.10, 0, 1750);
        if (s % 2 === 0) playDrum(105, 0.15, 0.20, 0);
        if (s % 4 === 3) playDrum(150, 0.10, 0.12, 0);
      }
    },
    abyss: {
      stepMs: 420,
      drone: [38, 39, 36, 35],
      bell: [74, 0, 0, 77, 0, 70, 0, 69, 0, 0, 73, 0, 69, 0, 0, 62],
      tick: function (s) {
        if (s % 4 === 0) {
          var d = this.drone[Math.floor(s / 4) % this.drone.length];
          playNote(d, 1.85, 'sine', 0.17, 0, 320);
          playNote(d + 7, 1.75, 'triangle', 0.07, 0, 420);
        }
        var b = this.bell[s % this.bell.length];
        if (b) {
          playNote(b, 1.25, 'sine', 0.10, 0, 1800);
          playNote(b + 12, 0.90, 'triangle', 0.04, 0.04, 2400);
        }
        if (s % 8 === 0) playDrum(78, 0.36, 0.13, 0);
      }
    }
  };

  function stopInternal() {
    if (loopTimer) { clearInterval(loopTimer); loopTimer = null; }
    if (externalAudio) { try { externalAudio.pause(); } catch (e) {} }
  }

  function startTrackLoop(track) {
    stopInternal();
    if (!prefs.bgmOn || pausedByVis) return;
    if (externalUrls[track]) {
      try {
        externalAudio = new Audio(externalUrls[track]);
        externalAudio.loop = true;
        externalAudio.volume = Math.max(0, Math.min(1, prefs.bgmVol));
        externalAudio.play().catch(function () {});
        return;
      } catch (e) {}
    }
    var c = ensureCtx();
    if (!c) return;
    var sc = SCORES[track] || SCORES.town;
    stepIdx = 0;
    try { sc.tick(stepIdx++); } catch (e) {}
    loopTimer = setInterval(function () {
      if (!prefs.bgmOn || pausedByVis || !ctx || ctx.state !== 'running') return;
      try { sc.tick(stepIdx++); } catch (e) {}
    }, sc.stepMs);
  }

  var BGM = (VG.bgm = {
    getPrefs: function () { return Object.assign({}, prefs); },
    getCurrentTrack: function () { return currentTrack; },
    isPlaying: function () { return !!(prefs.bgmOn && currentTrack && (loopTimer || (externalAudio && !externalAudio.paused))); },
    unlock: function () {
      ensureCtx();
      if (currentTrack && !loopTimer && prefs.bgmOn && !pausedByVis) startTrackLoop(currentTrack);
    },
    play: function (track) {
      if (!SCORES[track] && !externalUrls[track]) track = 'town';
      if (currentTrack === track && (loopTimer || (externalAudio && !externalAudio.paused))) return;
      currentTrack = track;
      var c = ensureCtx();
      if (c && masterGain) {
        var now = c.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.16);
        setTimeout(function () {
          if (currentTrack !== track) return;
          startTrackLoop(track);
          if (masterGain && ctx && prefs.bgmOn) {
            var n2 = ctx.currentTime;
            masterGain.gain.cancelScheduledValues(n2);
            masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, prefs.bgmVol * 0.42), n2 + 0.52);
          }
        }, 170);
      } else {
        startTrackLoop(track);
      }
    },
    stop: function () {
      currentTrack = '';
      stopInternal();
    },
    setBgmOn: function (on) {
      prefs.bgmOn = !!on;
      savePrefs();
      if (!prefs.bgmOn) {
        stopInternal();
        if (masterGain && ctx) masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      } else if (currentTrack) {
        ensureCtx();
        if (masterGain && ctx) masterGain.gain.setValueAtTime(Math.max(0.0001, prefs.bgmVol * 0.42), ctx.currentTime);
        startTrackLoop(currentTrack);
      }
    },
    setBgmVol: function (v) {
      prefs.bgmVol = Math.max(0, Math.min(1, Number(v) || 0));
      savePrefs();
      if (masterGain && ctx && prefs.bgmOn) masterGain.gain.setValueAtTime(Math.max(0.0001, prefs.bgmVol * 0.42), ctx.currentTime);
      if (externalAudio) externalAudio.volume = prefs.bgmVol;
    },
    setSfxOn: function (on) {
      prefs.sfxOn = !!on;
      savePrefs();
      if (VG.audio && VG.audio.setMuted) VG.audio.setMuted(!prefs.sfxOn);
    },
    setSfxVol: function (v) {
      prefs.sfxVol = Math.max(0, Math.min(1, Number(v) || 0));
      savePrefs();
    },
    setTrackUrl: function (name, url) {
      if (name && url) externalUrls[name] = url;
      else if (name) delete externalUrls[name];
      if (currentTrack === name) startTrackLoop(name);
    }
  });

  /* 浏览器切后台自动暂停，回到前台自动恢复 */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      pausedByVis = true;
      stopInternal();
      if (ctx && ctx.state === 'running') ctx.suspend().catch(function () {});
    } else {
      pausedByVis = false;
      if (prefs.bgmOn && currentTrack) {
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(function () {});
        startTrackLoop(currentTrack);
      }
    }
  });
  window.addEventListener('pagehide', function () { stopInternal(); });
  void BGM;
})();
