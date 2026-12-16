/* 0KB 复古音效：全部由原生 Web Audio API 合成，无任何音频文件 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var A = (VG.audio = {});

  var ac = null;
  var master = null;
  var muted = false;
  var noiseBuf = null;
  var lowTimer = null;
  var started = false;

  try { muted = localStorage.getItem('vg.mute') === '1'; } catch (e) { /* ignore */ }

  function ensure() {
    if (ac) return ac;
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try {
      ac = new C();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.32;
      master.connect(ac.destination);
    } catch (e) {
      ac = null;
    }
    return ac;
  }

  // 一次性创建噪声缓冲，用于打击/风声质感
  function noise() {
    if (!ac) return null;
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(ac.sampleRate * 0.4);
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    return noiseBuf;
  }

  A.init = function () { ensure(); };
  A.unlock = function () {
    var a = ensure();
    if (!a) return;
    if (a.state === 'suspended') a.resume();
    started = true;
  };
  A.isMuted = function () { return muted; };
  A.setMuted = function (m) {
    muted = !!m;
    try { localStorage.setItem('vg.mute', muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.value = muted ? 0 : 0.32;
    if (muted) A.loopLow(false);
  };
  A.toggleMuted = function () { A.setMuted(!muted); return muted; };

  /** 单个音符 */
  function note(opt) {
    var a = ensure();
    if (!a || muted) return;
    var t0 = a.currentTime + (opt.delay || 0);
    var dur = opt.dur || 0.12;
    var osc = a.createOscillator();
    var g = a.createGain();
    osc.type = opt.type || 'square';
    var f0 = opt.f || 440;
    osc.frequency.setValueAtTime(f0, t0);
    if (opt.to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, opt.to), t0 + dur);
    var vol = (opt.gain == null ? 0.5 : opt.gain);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
    osc.onended = function () {
      try { osc.disconnect(); g.disconnect(); } catch (e) { /* ignore */ }
    };
  }

  function hiss(dur, gain, filterFreq, delay) {
    var a = ensure();
    if (!a || muted) return;
    var buf = noise();
    if (!buf) return;
    var src = a.createBufferSource();
    src.buffer = buf;
    var g = a.createGain();
    var t0 = a.currentTime + (delay || 0);
    g.gain.setValueAtTime(gain || 0.25, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    var f = a.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq || 1800;
    f.Q.value = 0.9;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    src.onended = function () { try { src.disconnect(); g.disconnect(); f.disconnect(); } catch (e) { /* ignore */ } };
  }

  function vibrate(ms) {
    /* 用户尚未产生真实手势时浏览器会拦截并打印告警，这里提前跳过，避免刷控制台 */
    if (!navigator.vibrate) return;
    if (navigator.userActivation && navigator.userActivation.hasBeenActive === false) return;
    try { navigator.vibrate(ms); } catch (e) { /* ignore */ }
  }
  A.vibrate = vibrate;

  /* ---------- 具体音效 ---------- */
  A.ui = function () { note({ f: 880, to: 1180, dur: 0.07, type: 'square', gain: 0.28 }); };
  A.confirm = function () {
    note({ f: 660, dur: 0.08, type: 'square', gain: 0.3 });
    note({ f: 990, dur: 0.1, type: 'square', gain: 0.26, delay: 0.08 });
    note({ f: 1320, dur: 0.14, type: 'triangle', gain: 0.2, delay: 0.16 });
  };
  A.back = function () { note({ f: 520, to: 330, dur: 0.14, type: 'square', gain: 0.22 }); };

  // 木棍刮痧「叮！」
  A.stick = function () {
    note({ f: 1560, to: 1240, dur: 0.1, type: 'triangle', gain: 0.42 });
    note({ f: 2340, dur: 0.06, type: 'square', gain: 0.16, delay: 0.01 });
    hiss(0.05, 0.12, 3200);
    vibrate(18);
  };
  A.hit = function (heavy) {
    hiss(heavy ? 0.14 : 0.09, heavy ? 0.3 : 0.2, heavy ? 900 : 1500);
    note({ f: heavy ? 150 : 220, to: heavy ? 80 : 140, dur: heavy ? 0.14 : 0.08, type: 'square', gain: 0.34 });
    vibrate(heavy ? 26 : 12);
  };
  A.swing = function () { hiss(0.1, 0.12, 2600); };
  A.jump = function () { note({ f: 320, to: 760, dur: 0.14, type: 'triangle', gain: 0.2 }); };
  A.skill = function (color) {
    var base = color === 'pink' ? 720 : color === 'gold' ? 520 : color === 'cyan' ? 660 : 480;
    note({ f: base, to: base * 1.6, dur: 0.2, type: 'sawtooth', gain: 0.24 });
    note({ f: base * 1.5, to: base * 2.2, dur: 0.24, type: 'triangle', gain: 0.16, delay: 0.05 });
    vibrate(22);
  };
  A.cooldown = function () { note({ f: 300, to: 220, dur: 0.06, type: 'square', gain: 0.14 }); };

  // 粉色光柱掉装和弦
  A.fanfare = function () {
    var seq = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < seq.length; i++) {
      note({ f: seq[i], dur: 0.24, type: 'triangle', gain: 0.3, delay: i * 0.11 });
      note({ f: seq[i] * 2, dur: 0.2, type: 'square', gain: 0.1, delay: i * 0.11 });
    }
    note({ f: 1568, dur: 0.5, type: 'sine', gain: 0.4, delay: 0.5 });
    vibrate([0, 30, 40, 30]);
  };

  // 树屋温暖音阶
  A.warmScale = function (step) {
    var sc = [523.25, 587.33, 659.25, 783.99, 880];
    var f = sc[(step || 0) % sc.length];
    note({ f: f, dur: 0.3, type: 'triangle', gain: 0.22 });
    note({ f: f * 2, dur: 0.26, type: 'sine', gain: 0.09, delay: 0.04 });
  };

  // 选项二低沉单音循环
  A.loopLow = function (on) {
    if (lowTimer) { clearInterval(lowTimer); lowTimer = null; }
    if (!on) return;
    var play = function () {
      note({ f: 110, dur: 1.6, type: 'sine', gain: 0.14 });
      note({ f: 164.8, dur: 1.4, type: 'triangle', gain: 0.06, delay: 0.2 });
    };
    play();
    lowTimer = setInterval(play, 2200);
  };

  // 油灯熄灭
  A.lampOut = function () {
    note({ f: 220, to: 90, dur: 1.8, type: 'sine', gain: 0.16 });
    hiss(0.9, 0.06, 700);
  };

  // 涟漪定格
  A.ripple = function () {
    note({ f: 1320, to: 660, dur: 0.5, type: 'sine', gain: 0.24 });
    note({ f: 1980, to: 990, dur: 0.42, type: 'triangle', gain: 0.1, delay: 0.06 });
    vibrate(60);
  };

  A.petal = function () { note({ f: 1046, dur: 0.08, type: 'sine', gain: 0.07 }); };
  A.step = function (dash) { note({ f: dash ? 118 : 96, to: 48, dur: 0.036, type: 'triangle', gain: dash ? 0.11 : 0.065 }); };
  A.land = function () { note({ f: 112, to: 40, dur: 0.07, type: 'triangle', gain: 0.16 }); };
})();
