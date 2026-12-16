/* 存档、布局、输入、主循环、开机动画 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});

  /* ================= 存档 ================= */
  VG.BADGES = [
    { id: 'flee_end', name: '局外人的安宁' },
    { id: 'stele12', name: '第十二席 · 岁月之谜' },
    { id: 'empty_house', name: '空树屋的微风' },
    { id: 'gift', name: '小树屋的热茶' }
  ];

  var D = { name: '无火旅人', gender: 'male', classId: null, badges: {}, clears: [] };
  var KEY = 'valoros.save.v1';

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* ignore */ }
  }

  var S = {
    data: D,
    load: function () {
      try {
        var raw = localStorage.getItem(KEY);
        if (raw) {
          var o = JSON.parse(raw);
          if (o && typeof o === 'object') {
            if (typeof o.name === 'string' && o.name) D.name = o.name.slice(0, 12);
            if (o.gender === 'female' || o.gender === 'male') D.gender = o.gender;
            if (o.classId) D.classId = o.classId;
            if (o.badges && typeof o.badges === 'object') D.badges = o.badges;
            if (Array.isArray(o.clears)) D.clears = o.clears.slice(-20);
          }
        }
      } catch (e) { /* ignore */ }
      return D;
    },
    setGender: function (g) { D.gender = g; persist(); },
    setName: function (n) { D.name = n; persist(); },
    setClass: function (id) { D.classId = id; persist(); },
    setChoice: function (c) { D.choice = c; persist(); },
    has: function (id) { return !!D.badges[id]; },
    unlock: function (id) {
      if (D.badges[id]) return false;
      D.badges[id] = 1;
      persist();
      return true;
    },
    badgeCount: function () {
      var n = 0;
      for (var i = 0; i < VG.BADGES.length; i++) if (D.badges[VG.BADGES[i].id]) n++;
      return n;
    },
    clearCount: function () { return D.clears.length; },
    lastClear: function () { return D.clears.length ? D.clears[D.clears.length - 1] : null; },
    bestTime: function () {
      var best = 0;
      for (var i = 0; i < D.clears.length; i++) {
        var t = D.clears[i].time;
        if (best === 0 || (t > 0 && t < best)) best = t;
      }
      return best;
    },
    recordClear: function (time, classId) {
      D.clears.push({ time: Math.round(time * 10) / 10, classId: classId, at: Date.now() });
      if (D.clears.length > 20) D.clears.shift();
      persist();
    }
  };
  Object.defineProperty(S, 'name', {
    get: function () { return D.name; },
    set: function (v) { D.name = v; persist(); }
  });
  Object.defineProperty(S, 'gender', {
    get: function () { return D.gender; },
    set: function (v) { D.gender = v; persist(); }
  });
  Object.defineProperty(S, 'classId', {
    get: function () { return D.classId; },
    set: function (v) { D.classId = v; persist(); }
  });
  VG.save = S;

  /* ================= 布局 ================= */
  var L = (VG.layout = { portrait: false, sw: 0, sh: 0, u: 1 });

  L.apply = function () {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var portrait = vh >= vw * 1.02;
    L.portrait = portrait;
    document.documentElement.classList.toggle('orient-portrait', portrait);
    document.documentElement.classList.toggle('orient-landscape', !portrait);

    var shell = document.getElementById('screenShell');
    var canvas = document.getElementById('stage');
    if (!shell || !canvas) return;

    var sw, sh;
    if (portrait) {
      /* 竖屏：画布贴顶满宽（16:9 锁死），手柄区紧随其下铺满剩余空间 */
      L.desktop = false;
      document.documentElement.classList.remove('desktop');
      var maxW = vw * 0.96;
      sw = maxW;
      sh = sw * 9 / 16;
    } else {
      var topBar = 40;
      var desktop = vw >= 1024 && window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches;
      L.desktop = desktop;
      document.documentElement.classList.toggle('desktop', desktop);
      if (desktop) {
        /* 桌面：掌机居中，底部留一条键位带，整机不铺满全屏 */
        var bodyH = vh - 38 - 24;           // 顶栏 38px + 上下边距各 12px
        var strip = 118;                    // 底部键位带
        var availH = bodyH - strip - 14;
        var availW = vw - 48;
        sw = Math.min(availW, availH * 16 / 9, 1240);
        sh = sw * 9 / 16;
        L.deskTop = Math.max(8, Math.round((availH - sh) / 2) + 8);
      } else {
        var padw = Math.min(132, Math.max(84, vw * 0.135));
        var availHl = vh - topBar - 10;
        sw = Math.min(vw - padw * 2 - 8, availHl * 16 / 9);
        sh = sw * 9 / 16;
        L.deskTop = 0;
      }
    }
    sw = Math.floor(sw);
    sh = Math.floor(sh);
    L.sw = sw; L.sh = sh;
    L.u = sw / 640;
    shell.style.width = sw + 'px';
    shell.style.height = sh + 'px';
    shell.style.setProperty('--u', L.u + 'px');

    /* 竖屏：画布与手柄区无缝拼接；横屏：恢复居中 */
    var deck = document.getElementById('deckMid');
    var padL = document.getElementById('padLeft');
    var padR = document.getElementById('padRight');
    var topGap = 8;
    if (portrait) {
      shell.style.marginTop = topGap + 'px';
      if (deck) { deck.style.top = (topGap + sh + 4) + 'px'; deck.style.bottom = '0px'; }
      if (padL) { padL.style.top = 'auto'; padL.style.bottom = '20px'; }
      if (padR) { padR.style.top = 'auto'; padR.style.bottom = '20px'; }
    } else {
      shell.style.marginTop = (L.deskTop || 0) + 'px';
      if (deck) { deck.style.top = ''; deck.style.bottom = ''; }
      if (padL) { padL.style.top = ''; padL.style.bottom = ''; }
      if (padR) { padR.style.top = ''; padR.style.bottom = ''; }
    }

    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.max(1, Math.round(sw * dpr));
    canvas.height = Math.max(1, Math.round(sh * dpr));
    canvas.style.width = sw + 'px';
    canvas.style.height = sh + 'px';
    L.dpr = dpr;
    if (VG.ui && VG.ui.place) VG.ui.place();
  };

  /* ================= 输入 ================= */
  var IN = (VG.input = {
    axis: { x: 0, y: 0 },
    keys: {},
    fire: function (name) {
      VG.audio.unlock();
      if (VG.game.scene === 'combat' && VG.combat && VG.combat.active) {
        VG.combat.action(name);
        return;
      }
      if (name === 'atk') VG.ui.primaryAction();
    }
  });

  var keyMap = {
    'j': 'atk', 'z': 'atk', ' ': 'atk', 'enter': 'atk',
    'k': 'jump', 'x': 'jump',
    'u': 's1', '1': 's1',
    'i': 's2', '2': 's2',
    'o': 'ult', 'l': 'ult', '3': 'ult'
  };
  var dirKeys = {
    'w': [0, -1], 'a': [-1, 0], 's': [0, 1], 'd': [1, 0],
    'arrowup': [0, -1], 'arrowleft': [-1, 0], 'arrowdown': [0, 1], 'arrowright': [1, 0]
  };

  function refreshAxis() {
    var x = 0, y = 0;
    for (var k in dirKeys) {
      if (IN.keys[k]) { x += dirKeys[k][0]; y += dirKeys[k][1]; }
    }
    if (IN.stick) { x += IN.stick.x; y += IN.stick.y; }
    var len = Math.sqrt(x * x + y * y);
    if (len > 1) { x /= len; y /= len; }
    IN.axis.x = x;
    IN.axis.y = y;
  }

  window.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    if (k === 'shift' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (dirKeys[k]) {
      IN.keys[k] = true;
      refreshAxis();
      e.preventDefault();
      return;
    }
    if (keyMap[k]) {
      if (!e.repeat) IN.fire(keyMap[k]);
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', function (e) {
    var k = e.key.toLowerCase();
    if (dirKeys[k]) { IN.keys[k] = false; refreshAxis(); }
  });
  window.addEventListener('blur', function () {
    IN.keys = {};
    IN.stick = null;
    refreshAxis();
  });

  /* 摇杆 */
  var stickId = null;
  function initStick() {
    var pad = document.getElementById('padLeft');
    var base = document.getElementById('stickBase');
    var knob = document.getElementById('stickKnob');
    if (!pad || !base) return;
    var radius = 0;

    function setStick(cx, cy, x, y) {
      var dx = x - cx, dy = y - cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      var k = dist > radius && radius > 0 ? radius / dist : 1;
      knob.style.transform = 'translate(' + (dx * k) + 'px,' + (dy * k) + 'px)';
      IN.stick = { x: dx * k / (radius || 1), y: dy * k / (radius || 1) };
      refreshAxis();
    }

    pad.addEventListener('pointerdown', function (ev) {
      if (stickId !== null) return;
      ev.preventDefault();
      var r = base.getBoundingClientRect();
      radius = r.width / 2;
      stickId = ev.pointerId;
      pad.classList.add('active');
      setStick(r.left + radius, r.top + radius, ev.clientX, ev.clientY);
      try { pad.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      VG.audio.unlock();
    });
    pad.addEventListener('pointermove', function (ev) {
      if (ev.pointerId !== stickId) return;
      ev.preventDefault();
      var r = base.getBoundingClientRect();
      if (!radius) radius = r.width / 2;
      setStick(r.left + radius, r.top + radius, ev.clientX, ev.clientY);
    });
    function endStick(ev) {
      if (ev.pointerId !== stickId) return;
      stickId = null;
      IN.stick = null;
      knob.style.transform = 'translate(0px,0px)';
      pad.classList.remove('active');
      refreshAxis();
    }
    pad.addEventListener('pointerup', endStick);
    pad.addEventListener('pointercancel', endStick);
    pad.addEventListener('lostpointercapture', endStick);
  }

  /* 右侧按键（支持多点同时按住） */
  function initKeys() {
    var wrap = document.getElementById('padRight');
    if (!wrap) return;
    var btns = wrap.querySelectorAll('[data-key]');
    for (var i = 0; i < btns.length; i++) {
      (function (b) {
        var held = false;
        b.addEventListener('pointerdown', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          held = true;
          b.classList.add('down');
          IN.fire(b.getAttribute('data-key'));
          VG.audio.vibrate(15);
          try { b.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        });
        var up = function (ev) {
          if (!held) return;
          held = false;
          b.classList.remove('down');
          if (ev) ev.preventDefault();
        };
        b.addEventListener('pointerup', up);
        b.addEventListener('pointercancel', up);
        b.addEventListener('lostpointercapture', up);
      })(btns[i]);
    }
  }

  /* 画框点击 → 推进叙事 */
  function initCanvasTap() {
    var canvas = document.getElementById('stage');
    if (!canvas) return;
    canvas.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      VG.audio.unlock();
      if (VG.game.scene === 'combat') return;
      VG.ui.canvasTap();
    });
  }

  /* ================= 主循环 ================= */
  var canvas, ctx, last = 0;

  function frame(now) {
    var dt = (now - last) / 1000;
    if (!isFinite(dt) || dt <= 0) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    last = now;

    VG.game.update(dt);

    var sx = canvas.width / 640;
    var sy = canvas.height / 360;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, 640, 360);
    VG.game.draw(ctx);

    if (VG.game.scene === 'combat' && VG.combat && VG.combat.P) {
      updateCdBadges(VG.combat.P, VG.combat.kit);
    }
    requestAnimationFrame(frame);
  }

  function updateCdBadges(P, kit) {
    if (!kit) return;
    var b1 = document.querySelector('[data-key="s1"]');
    var b2 = document.querySelector('[data-key="s2"]');
    var bu = document.querySelector('[data-key="ult"]');
    if (b1) b1.style.setProperty('--cd', (P.cd1 > 0 ? P.cd1 / kit.cd1 : 0).toFixed(3));
    if (b2) b2.style.setProperty('--cd', (P.cd2 > 0 ? P.cd2 / kit.cd2 : 0).toFixed(3));
    if (bu) {
      var r = Math.max(0, Math.min(1, (P.rage || 0) / 100));
      bu.style.setProperty('--cd', (1 - r).toFixed(3));
      bu.classList.toggle('ready', r >= 1);
    }
  }

  /* ================= 开机 ================= */
  var B = (VG.boot = {});
  var bootEl, bootBar, bootHint, ready = false, unfolded = false;

  B.setProgress = function (p) {
    if (bootBar) bootBar.style.width = (p * 100).toFixed(0) + '%';
  };

  function unfold(skip) {
    if (unfolded) return;
    unfolded = true;
    var shell = document.getElementById('screenShell');
    if (shell) {
      shell.classList.add(skip ? 'unfold-skip' : 'unfold');
    }
    if (bootEl) {
      bootEl.classList.add('boot-out');
      setTimeout(function () {
        if (bootEl) bootEl.style.display = 'none';
      }, skip ? 200 : 900);
    }
    VG.audio.unlock();
    VG.audio.confirm();
    setTimeout(function () {
      if (VG.game.scene === 'boot') VG.game.enter('title');
    }, skip ? 120 : 1150);
  }

  B.skip = function () { if (ready) unfold(true); };

  function bootText() {
    if (!bootHint) return;
    var t = (VG.game.manifest && VG.game.manifest.scripts.boot_hint) || '指尖轻抹叶柄，翡翠固光缓缓舒展……';
    bootHint.textContent = ready ? t : '翡翠固光正在汇聚…';
    bootHint.classList.toggle('ready', ready);
  }

  /* ================= 启动 ================= */
  function boot() {
    canvas = document.getElementById('stage');
    ctx = canvas.getContext('2d', { alpha: false });
    bootEl = document.getElementById('boot');
    bootBar = document.getElementById('bootBar');
    bootHint = document.getElementById('bootHint');

    VG.save.load();
    if (VG.v11 && VG.v11.init) VG.v11.init();
    VG.audio.init();
    var muteBtn = document.getElementById('btnMute');
    function syncMute() {
      if (!muteBtn) return;
      muteBtn.textContent = VG.audio.isMuted() ? '✕' : '♪';
      muteBtn.classList.toggle('off', VG.audio.isMuted());
      muteBtn.setAttribute('title', VG.audio.isMuted() ? '音效已关闭' : '8-bit 音效已开启');
    }
    syncMute();
    if (muteBtn) {
      muteBtn.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        VG.audio.unlock();
        VG.audio.toggleMuted();
        syncMute();
        VG.audio.ui();
      });
    }

    var hintBar = document.getElementById('rotateHint');
    var hintClose = document.getElementById('rotateClose');
    if (hintClose) {
      hintClose.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        if (hintBar) hintBar.classList.add('hidden');
      });
    }

    L.apply();
    initStick();
    initKeys();
    initCanvasTap();

    var t0 = 0;
    function onResize() {
      clearTimeout(t0);
      t0 = setTimeout(function () {
        L.apply();
        if (VG.boot && VG.boot.setProgress) VG.boot.setProgress(1);
      }, 60);
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { setTimeout(onResize, 120); });

    document.addEventListener('touchmove', function (e) {
      if (e.touches.length > 1) e.preventDefault();
    }, { passive: false });

    if (bootEl) {
      bootEl.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        VG.audio.unlock();
        B.skip();
      });
    }

    VG.assets.load().then(function (manifest) {
      VG.game.setManifest(manifest);
      VG.assets.prepareSprites();
      VG.ui.init(manifest);
      VG.game.enter('boot');
      VG.ui.enterScene('boot');
      B.setProgress(1);
      ready = true;
      bootText();
      if (VG.assets.errors.length) {
        console.warn('素材加载失败：', VG.assets.errors);
      }
      // 自动展开（随时可点跳过）
      setTimeout(function () { if (!unfolded) unfold(false); }, 900);
      last = performance.now();
      requestAnimationFrame(frame);
      window.__VG_READY__ = true;
      window.__VG_ASSET_ERRORS__ = VG.assets.errors;
    }).catch(function (err) {
      ready = true;
      if (bootHint) bootHint.textContent = '素材加载失败：' + err.message;
      console.error(err);
    });
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(boot, 0);
  } else {
    document.addEventListener('DOMContentLoaded', boot);
  }
})();
