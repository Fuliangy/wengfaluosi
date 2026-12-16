/* 场景状态机 + Canvas 绘制 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var G = (VG.game = {});
  var FX = VG.fx;

  G.W = 640;
  G.H = 360;
  G.scene = 'boot';
  G.phase = '';
  G.t = 0;
  G.clock = 0;
  G.st = {};
  G.manifest = null;

  G.setManifest = function (m) { G.manifest = m; };

  G.enter = function (name, opt) {
    G.scene = name;
    G.phase = '';
    G.t = 0;
    G.st = opt || {};
    FX.reset();
    if (name === 'combat') {
      VG.combat.start();
    }
    if (name === 'classes') {
      G.st.rippleIn = 1.2;
    }
    if (name === 'forest' || name === 'flee') {
      G.st = {
        phase: 'narr',
        narrIndex: 0,
        fog: makeFog(34),
        player: { x: 112, y: 300, bob: 0 },
        cyrene: { x: 300, y: 302, pop: 0 },
        monsters: [
          { x: 392, y: 266, ph: 0 },
          { x: 432, y: 300, ph: 1.7 },
          { x: 396, y: 332, ph: 3.1 }
        ]
      };
    }
    if (name === 'ending') {
      G.st = { phase: 'lines', lineIndex: 0, fade: 1, dark: 0, zoom: 1, lamp: 1 };
      VG.audio.loopLow(true);
    }
    if (name === 'stick') {
      G.st = { phase: 'dash', t: 0, player: { x: 112, y: 300 }, monster: { x: 392, y: 266 }, cyrene: { x: 300, y: 302, pop: 0 }, hitDone: false, rippleDone: false };
    }
    if (name === 'treehouse') {
      G.st = { phase: 'dialog', lineIndex: 0, breath: 0, cyreneIn: 0 };
      VG.audio.warmScale(0);
    }
    if (name === 'okhema') {
      G.st = { phase: 'arrive', lineIndex: (opt && opt.lineIndex != null ? opt.lineIndex : 0), petals: 0, glow: 0 };
    }
    if (name === 'empty') {
      G.st = { phase: 'lines', lineIndex: 0, petals: 0, t: 0 };
    }
    VG.ui.enterScene(name);
  };

  G.setPhase = function (p, extra) {
    G.phase = p;
    G.st.phase = p;
    if (extra) for (var k in extra) G.st[k] = extra[k];
    VG.ui.onPhase(G.scene, p);
  };

  function makeFog(n) {
    var arr = [];
    for (var i = 0; i < n; i++) {
      arr.push({
        x: Math.random() * G.W,
        y: 90 + Math.random() * 230,
        r: 18 + Math.random() * 44,
        vx: 4 + Math.random() * 14,
        a: 0.08 + Math.random() * 0.14,
        ph: Math.random() * 6.28
      });
    }
    return arr;
  }

  /* ---------------- 更新 ---------------- */
  G.update = function (dt) {
    G.t += dt;
    G.clock += dt;
    FX.update(dt);

    if (G.scene === 'combat' && VG.combat) { VG.combat.update(dt); return; }

    if (G.scene === 'forest') {
      var st = G.st;
      for (var i = 0; i < st.fog.length; i++) {
        var f = st.fog[i];
        f.x += f.vx * dt;
        if (f.x > G.W + f.r) { f.x = -f.r; f.y = 90 + Math.random() * 230; }
      }
      st.player.bob += dt;
      st.cyrene.pop += dt;
      for (var j = 0; j < st.monsters.length; j++) st.monsters[j].ph += dt;
    }

    if (G.scene === 'flee') {
      var p = G.st.player || (G.st.player = { x: 112, y: 300 });
      p.x -= 150 * dt;
      G.st.fade = Math.min(1, (G.t - 0.55) / 0.9);
      if (G.t > 1.7 && G.scene === 'flee') {
        G.enter('ending');
      }
    }

    if (G.scene === 'ending') {
      var e = G.st;
      e.zoom = Math.min(1.06, e.zoom + dt * 0.0035);
      if (e.phase === 'lamp') {
        e.lamp = Math.max(0, e.lamp - dt / 1.5);
        e.dark = Math.min(0.88, e.dark + dt / 1.9);
        if (e.dark >= 0.88) G.setPhase('credits');
      }
    }

    if (G.scene === 'stick') {
      var s = G.st;
      s.t += dt;
      s.cyrene.pop += dt;
      var pl = s.player;
      if (s.t < 0.9) {
        pl.x = 112;
      } else if (s.t < 1.55) {
        pl.x = 112 + (s.t - 0.9) / 0.65 * 250;
      } else if (s.t < 2.35) {
        pl.x = 362;
        if (!s.hitDone) {
          s.hitDone = true;
          VG.audio.stick();
          FX.dmg(s.monster.x + 6, s.monster.y - 118, '叮！-1', '#ffe9a8');
          FX.burst(s.monster.x + 10, s.monster.y - 96, 12, { color: '#ffd66e', speedMax: 50, lifeMin: 0.3, lifeMax: 0.6 });
          FX.shakeScreen(2.5, 0.18);
          VG.audio.vibrate(24);
        }
      } else if (s.t < 3.2) {
        pl.x = 362 - (s.t - 2.35) / 0.85 * 80;
        if (!s.waveDone) {
          s.waveDone = true;
          VG.audio.hit(true);
          FX.flashScreen('rgba(120,70,150,.55)', 0.18);
          FX.shakeScreen(4, 0.3);
          for (var q = 0; q < 18; q++) {
            FX.spawn({ x: s.monster.x, y: s.monster.y - 60, vx: -90 - Math.random() * 60, vy: (Math.random() - 0.5) * 40, g: 10, life: 0.7 + Math.random() * 0.4, size: 2.5, color: '#9d6bd1' });
          }
        }
      } else {
        pl.x = 214;
        if (!s.rippleDone) {
          s.rippleDone = true;
          VG.audio.ripple();
          FX.startRipple(G.st.cyrene ? G.st.cyrene.x : 300, 302, 1.9);
          FX.flashScreen('rgba(255,214,235,.5)', 0.3);
          FX.shakeScreen(2, 0.2);
          for (var w = 0; w < 26; w++) {
            FX.spawn({ x: 300 + (Math.random() - 0.5) * 40, y: 296, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 40, life: 0.9 + Math.random(), size: 2, color: '#ffd0e2' });
          }
        }
        if (s.t > 4.3) {
          G.enter('classes');
        }
      }
    }

    if (G.scene === 'treehouse') {
      G.st.breath += dt;
      G.st.cyreneIn = Math.min(1, (G.st.cyreneIn || 0) + dt * 2.2);
    }

    if (G.scene === 'empty') {
      G.st.t += dt;
      if (G.st.petals < 120 && Math.random() < dt * 14) { FX.spawnPetal(); G.st.petals++; }
      if (Math.random() < dt * 6 && FX.petals.length < 60) FX.spawnPetal();
    }

    if (G.scene === 'okhema') {
      G.st.glow += dt;
      if (Math.random() < dt * 4) FX.spawn({ x: Math.random() * G.W, y: 340, vx: (Math.random() - 0.5) * 12, vy: -14 - Math.random() * 18, life: 3 + Math.random() * 2, size: 1.5, color: 'rgba(255,220,170,.7)' });
    }
  };

  /* ---------------- 绘制工具 ---------------- */
  function shot(ctx, imgKey) { return VG.assets.img[imgKey]; }

  function drawBg(ctx, key, zoom, ox, oy) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    var img = shot(ctx, key);
    if (img) {
      var s = Math.max(G.W / img.width, G.H / img.height) * (zoom || 1);
      var dw = img.width * s, dh = img.height * s;
      ctx.drawImage(img, (G.W - dw) / 2 + (ox || 0), (G.H - dh) / 2 + (oy || 0), dw, dh);
    } else {
      ctx.fillStyle = '#0b1a16';
      ctx.fillRect(0, 0, G.W, G.H);
    }
    ctx.restore();
    ctx.imageSmoothingEnabled = false;
  }

  function drawFogLayer(ctx, fog, t, tint) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < fog.length; i++) {
      var f = fog[i];
      var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
      var a = f.a * (0.65 + 0.35 * Math.sin(t * 0.9 + f.ph));
      g.addColorStop(0, (tint || 'rgba(140,90,190,') + (a) + ')');
      g.addColorStop(1, (tint || 'rgba(120,60,170,') + '0)');
      ctx.fillStyle = g;
      ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    ctx.restore();
  }

  function shadow(ctx, x, y, w) {
    ctx.save();
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = '#04070a';
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  var stars = null;
  function drawStars(ctx, t) {
    if (!stars) {
      stars = [];
      for (var i = 0; i < 150; i++) stars.push({ x: Math.random() * G.W, y: Math.random() * G.H, r: Math.random() < 0.85 ? 1 : 2, p: Math.random() * 6.28, s: 0.5 + Math.random() * 1.6 });
    }
    var g = ctx.createLinearGradient(0, 0, 0, G.H);
    g.addColorStop(0, '#05070f');
    g.addColorStop(0.45, '#0a1024');
    g.addColorStop(1, '#131a33');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, G.W, G.H);

    // 星云
    var neb = [
      { x: 180, y: 120, r: 200, c: 'rgba(90,140,255,.10)' },
      { x: 470, y: 90, r: 230, c: 'rgba(255,120,180,.07)' },
      { x: 330, y: 260, r: 240, c: 'rgba(120,220,200,.05)' }
    ];
    for (var n = 0; n < neb.length; n++) {
      var ng = ctx.createRadialGradient(neb[n].x, neb[n].y, 0, neb[n].x, neb[n].y, neb[n].r);
      ng.addColorStop(0, neb[n].c);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.fillRect(neb[n].x - neb[n].r, neb[n].y - neb[n].r, neb[n].r * 2, neb[n].r * 2);
    }
    for (var k = 0; k < stars.length; k++) {
      var s = stars[k];
      var tw = 0.45 + 0.55 * Math.abs(Math.sin(t * s.s + s.p));
      ctx.globalAlpha = tw;
      ctx.fillStyle = k % 8 === 0 ? '#cfe4ff' : '#ffffff';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------------- 场景绘制 ---------------- */
  G.draw = function (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    FX.applyShake(ctx);
    var scene = G.scene;
    if (scene === 'boot' || scene === 'title' || scene === 'create') drawTitleScape(ctx, scene);
    else if (scene === 'forest' || scene === 'flee') drawForest(ctx, scene);
    else if (scene === 'ending') drawEnding(ctx);
    else if (scene === 'stick') drawStick(ctx);
    else if (scene === 'classes') drawClasses(ctx);
    else if (scene === 'treehouse') drawTreehouse(ctx);
    else if (scene === 'okhema') drawOkhema(ctx);
    else if (scene === 'empty') drawEmpty(ctx);
    else if (scene === 'card') drawOkhema(ctx);
    else if (scene === 'combat' && VG.combat) VG.combat.draw(ctx);
    ctx.restore();
    FX.drawScreen(ctx, G.W, G.H);
  };

  function drawTitleScape(ctx, scene) {
    drawStars(ctx, G.clock * 0.6);
    // 翡翠叶脉光晕
    var cx = G.W * 0.5, cy = G.H * 0.5;
    var g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 280);
    g.addColorStop(0, 'rgba(90,230,180,.12)');
    g.addColorStop(0.6, 'rgba(60,180,140,.05)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, G.W, G.H);

    // 飘浮光点
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 40; i++) {
      var t = G.clock * 0.6 + i;
      var x = ((i * 97 + t * 18) % (G.W + 60)) - 30;
      var y = G.H - ((t * 22 + i * 37) % (G.H + 80));
      var a = 0.25 + 0.3 * Math.sin(t * 1.7);
      ctx.fillStyle = i % 5 === 0 ? 'rgba(255,190,220,' + a + ')' : 'rgba(160,255,220,' + a + ')';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.restore();
  }

  function drawActorSet(ctx, st, playerSpr, playerX, playerY, flip, walkPhase, extra) {
    // 简易 y 排序：先画远的
    var items = [];
    items.push({ y: playerY, draw: function () {
      shadow(ctx, playerX, playerY, 17);
      ctx.save();
      var bob = Math.sin(walkPhase * 8) * 1.4;
      VG.assets.drawAnchor(ctx, playerSpr, playerX, playerY + bob, flip);
      ctx.restore();
      if (extra) extra(ctx);
    } });
    items.sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < items.length; i++) items[i].draw();
  }

  function drawForest(ctx, scene) {
    drawBg(ctx, 'bg:forest', 1.02, 0, 2);
    var st = G.st;
    if (!st || !st.player) return;
    drawFogLayer(ctx, st.fog || [], G.clock, 'rgba(150,90,200,');

    // 排序绘制：怪物/昔涟/主角 按脚底 y
    var list = [];
    var maleOrFemale = (G.st.gender === 'female') ? VG.assets.sprite.travelerFemale : VG.assets.sprite.travelerMale;

    list.push({
      y: st.cyrene.y,
      fn: function () {
        shadow(ctx, st.cyrene.x, st.cyrene.y, 20);
        var s = 0.9 + Math.sin(st.cyrene.pop * 2) * 0.02;
        VG.assets.drawAnchor(ctx, VG.assets.sprite.cyreneScared, st.cyrene.x, st.cyrene.y + Math.sin(st.cyrene.pop * 3) * 1.2, false, s);
        // 求救感叹号
        var ey = st.cyrene.y - 112 + Math.sin(st.cyrene.pop * 6) * 4;
        ctx.save();
        ctx.fillStyle = '#ffd83d';
        ctx.strokeStyle = 'rgba(60,30,0,.85)';
        ctx.lineWidth = 2;
        ctx.fillRect(st.cyrene.x - 4, ey - 16, 8, 11);
        ctx.fillRect(st.cyrene.x - 4, ey - 2, 8, 4);
        ctx.restore();
      }
    });

    for (var i = 0; i < st.monsters.length; i++) {
      (function (m) {
        list.push({
          y: m.y,
          fn: function () {
            shadow(ctx, m.x, m.y, 24);
            var sway = Math.sin(m.ph) * 1.5;
            VG.assets.drawAnchor(ctx, VG.assets.sprite.monster, m.x + sway, m.y, false, 0.92);
          }
        });
      })(st.monsters[i]);
    }

    var px = st.player.x, py = st.player.y;
    if (scene === 'flee') px = (G.st.player && G.st.player.x) || px;
    list.push({
      y: py,
      fn: function () {
        shadow(ctx, px, py, 17);
        var bob = scene === 'flee' ? Math.abs(Math.sin(G.t * 14)) * 3 : Math.sin(G.clock * 2) * 1.2;
        VG.assets.drawAnchor(ctx, maleOrFemale, px, py + bob, scene === 'flee', 1);
      }
    });

    list.sort(function (a, b) { return a.y - b.y; });
    for (var k = 0; k < list.length; k++) list[k].fn();

    // 暗角
    var vg = ctx.createRadialGradient(G.W / 2, G.H / 2, 120, G.W / 2, G.H / 2, 380);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(6,4,14,.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, G.W, G.H);

    if (scene === 'flee') {
      ctx.fillStyle = 'rgba(0,0,0,' + (G.st.fade || 0) + ')';
      ctx.fillRect(0, 0, G.W, G.H);
    }
  }

  function drawEnding(ctx) {
    var st = G.st;
    drawBg(ctx, 'bg:ending_peaceful', st.zoom || 1, 0, 0);
    // 油灯暖光
    FMend(ctx, st);
    if (st.dark > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + st.dark + ')';
      ctx.fillRect(0, 0, G.W, G.H);
    }
    // 柔和暗角
    var vg = ctx.createRadialGradient(G.W / 2, G.H * 0.5, 100, G.W / 2, G.H * 0.5, 400);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(2,3,10,.62)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, G.W, G.H);
  }

  function FMend(ctx, st) {
    var lampX = 132, lampY = 226;
    var flick = 0.82 + Math.sin(G.clock * 11) * 0.05 + Math.sin(G.clock * 3.1) * 0.06;
    var inten = (st.lamp == null ? 1 : st.lamp) * flick;
    var r = 118 * (0.6 + inten * 0.7);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, r);
    g.addColorStop(0, 'rgba(255,206,120,' + (0.36 * inten) + ')');
    g.addColorStop(0.5, 'rgba(255,186,96,' + (0.14 * inten) + ')');
    g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lampX - r, lampY - r, r * 2, r * 2);
    ctx.restore();
    if (inten > 0.02) {
      ctx.fillStyle = 'rgba(255,240,190,' + (0.9 * Math.min(1, inten * 1.6)) + ')';
      ctx.beginPath();
      ctx.ellipse(lampX, lampY - 4, 3 + inten * 2, 6 + inten * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStick(ctx) {
    var st = G.st;
    drawBg(ctx, 'bg:forest', 1.02, 0, 2);
    var fog = st.fog || (st.fog = makeFog(30));
    drawFogLayer(ctx, fog, G.clock, 'rgba(150,90,200,');

    var maleOrFemale = (G.st.gender === 'female') ? VG.assets.sprite.travelerFemale : VG.assets.sprite.travelerMale;
    shadow(ctx, st.monster.x, st.monster.y, 26);
    var shakeX = 0;
    if (st.hitDone && st.t > 1.55 && st.t < 2.1) shakeX = Math.sin(st.t * 60) * 3;
    VG.assets.drawAnchor(ctx, VG.assets.sprite.monster, st.monster.x + shakeX, st.monster.y, false, 0.98);

    // 起跳挥棍的小小弧线
    if (st.t > 1.3 && st.t < 1.65) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,240,190,.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(st.player.x + 26, st.player.y - 46, 34, -1.1 + (st.t - 1.3) * 6, -0.2 + (st.t - 1.3) * 6);
      ctx.stroke();
      ctx.restore();
    }

    var bob = st.t > 0.9 && st.t < 1.6 ? Math.abs(Math.sin(st.t * 18)) * 3 : 0;
    var cy = st.cyrene || (st.cyrene = { x: 300, y: 302, pop: 0 });
    var items = [
      { y: st.player.y, fn: function () {
        shadow(ctx, st.player.x, st.player.y, 17);
        VG.assets.drawAnchor(ctx, maleOrFemale, st.player.x, st.player.y + bob, false, 1);
      } },
      { y: cy.y, fn: function () {
        shadow(ctx, cy.x, cy.y, 20);
        var s2 = 0.9 + Math.sin(cy.pop * 2) * 0.02;
        VG.assets.drawAnchor(ctx, VG.assets.sprite.cyreneScared, cy.x, cy.y + Math.sin(cy.pop * 3) * 1.2, false, s2);
        var ey = cy.y - 112 + Math.sin(cy.pop * 6) * 4;
        ctx.save();
        ctx.fillStyle = '#ffd83d';
        ctx.strokeStyle = 'rgba(60,30,0,.85)';
        ctx.lineWidth = 2;
        ctx.fillRect(cy.x - 4, ey - 16, 8, 11);
        ctx.fillRect(cy.x - 4, ey - 2, 8, 4);
        ctx.restore();
      } }
    ];
    items.sort(function (a, b) { return a.y - b.y; });
    for (var i3 = 0; i3 < items.length; i3++) items[i3].fn();

    // 淡粉涟漪定格
    if (st.rippleDone) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.35, (st.t - 3.2) * 0.6);
      ctx.fillStyle = '#1a1030';
      ctx.fillRect(0, 0, G.W, G.H);
      ctx.restore();
    }

    var vg = ctx.createRadialGradient(G.W / 2, G.H / 2, 120, G.W / 2, G.H / 2, 380);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(6,4,14,.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, G.W, G.H);
  }

  function drawClasses(ctx) {
    drawStars(ctx, G.clock * 0.8);
    // 星桥地面
    ctx.save();
    var g = ctx.createLinearGradient(0, G.H * 0.72, 0, G.H);
    g.addColorStop(0, 'rgba(40,80,120,0)');
    g.addColorStop(1, 'rgba(20,40,70,.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, G.H * 0.72, G.W, G.H * 0.28);
    ctx.restore();

    // 五道传承光柱（装饰）
    var cols = ['#F5C451', '#F48FB1', '#4DD0E1', '#FF7043', '#B388FF'];
    for (var i = 0; i < 5; i++) {
      var x = 64 + i * 128;
      var a = 0.05 + 0.04 * Math.sin(G.clock * 1.4 + i);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var lg = ctx.createLinearGradient(x, G.H * 0.32, x, G.H);
      lg.addColorStop(0, 'rgba(0,0,0,0)');
      lg.addColorStop(0.55, hexA(cols[i], a * 2.4));
      lg.addColorStop(1, hexA(cols[i], 0));
      ctx.fillStyle = lg;
      ctx.fillRect(x - 20, G.H * 0.32, 40, G.H * 0.68);
      ctx.restore();
    }

    // 竖屏上屏清晰展示当前选中职业的高清极境立绘与名号（零遮挡！）
    var selId = VG.save && VG.save.classId;
    var selObj = null;
    if (selId && G.manifest && G.manifest.assets && G.manifest.assets.classes_1_0) {
      for (var ci = 0; ci < G.manifest.assets.classes_1_0.length; ci++) {
        if (G.manifest.assets.classes_1_0[ci].id === selId) selObj = G.manifest.assets.classes_1_0[ci];
      }
    }
    if (selObj) {
      var hd = VG.assets.img['clsHd:' + selId] || VG.assets.img['clsPixel:' + selId];
      if (hd) {
        var breathe = Math.sin(G.clock * 2) * 3;
        var ih = 290, iw = Math.round(ih * (hd.width / Math.max(1, hd.height)));
        var px = 148 - iw / 2, py = 36 + breathe;
        ctx.save();
        var glow = ctx.createRadialGradient(148, 185, 16, 148, 185, 150);
        glow.addColorStop(0, hexA(selObj.theme_color || '#8dffd4', 0.34));
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 320, G.H);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(hd, px, py, iw, ih);
        ctx.imageSmoothingEnabled = false;
        // 右侧展示职业名、极境原型与定位
        ctx.textAlign = 'left';
        ctx.fillStyle = selObj.theme_color || '#eafff6';
        ctx.font = 'bold 30px "Microsoft YaHei", sans-serif';
        ctx.fillText(selObj.name, 268, 122);
        ctx.fillStyle = 'rgba(235,255,248,.9)';
        ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
        ctx.fillText('极境原型 · ' + selObj.demo_hero + '  ｜  ' + selObj.role, 270, 154);
        ctx.fillStyle = 'rgba(210,240,232,.78)';
        ctx.font = '13px "Microsoft YaHei", sans-serif';
        ctx.fillText('主武器：' + selObj.weapon, 270, 184);
        ctx.fillStyle = '#ffe399';
        ctx.font = '12px "Microsoft YaHei", sans-serif';
        ctx.fillText('★ 装备对应五星专武解锁【O 极境奥义】', 270, 214);
        ctx.fillStyle = 'rgba(180,235,220,.65)';
        ctx.fillText('提示：下方滑动切换职业，点击确认踏入逐火', 270, 246);
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eafff6';
      ctx.font = 'bold 24px "Microsoft YaHei", sans-serif';
      ctx.fillText('逐火传承 · 请在下方选择一道职业', G.W / 2, G.H * 0.48);
      ctx.fillStyle = 'rgba(190,245,225,.72)';
      ctx.font = '13px "Microsoft YaHei", sans-serif';
      ctx.fillText('点选任意职业卡片即可在此预览高清极境立绘与大招演出', G.W / 2, G.H * 0.58);
      ctx.restore();
    }

    var vg = ctx.createRadialGradient(G.W / 2, G.H / 2, 140, G.W / 2, G.H / 2, 400);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(2,4,12,.6)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, G.W, G.H);
  }

  function hexA(hex, a) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  function drawTreehouse(ctx) {
    var st = G.st;
    drawBg(ctx, 'bg:treehouse', 1.0, 0, 0);
    // 阳光
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(430, 150, 0, 430, 150, 190);
    g.addColorStop(0, 'rgba(255,232,170,.16)');
    g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, G.W, G.H);
    ctx.restore();

    if (st.cyreneIn > 0) {
      var spr = VG.assets.sprite.cyrenePortrait;
      if (spr) {
        var breathe = Math.sin(G.clock * 1.6) * 2.5;
        ctx.save();
        ctx.globalAlpha = st.cyreneIn;
        // 立绘柔光
        var pg = ctx.createRadialGradient(520, 205, 10, 520, 205, 120);
        pg.addColorStop(0, 'rgba(255,200,225,.18)');
        pg.addColorStop(1, 'rgba(255,180,215,0)');
        ctx.fillStyle = pg;
        ctx.fillRect(400, 90, 240, 240);
        VG.assets.drawAnchor(ctx, spr, 520, 292 + breathe, false, 1.0);
        ctx.restore();
      }
    }

    // 暖色暗角
    var vg = ctx.createRadialGradient(G.W / 2, G.H / 2, 140, G.W / 2, G.H / 2, 420);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(40,20,4,.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, G.W, G.H);
  }

  function drawOkhema(ctx) {
    var st = G.st || {};
    drawBg(ctx, 'bg:okhema', 1.03, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(380, 120, 0, 380, 120, 300);
    g.addColorStop(0, 'rgba(255,214,150,.12)');
    g.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, G.W, G.H);
    ctx.restore();

    var vg = ctx.createRadialGradient(G.W / 2, G.H * 0.55, 160, G.W / 2, G.H * 0.55, 440);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(40,16,4,.4)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, G.W, G.H);
  }

  function drawEmpty(ctx) {
    drawBg(ctx, 'bg:treehouse', 1.0, 0, 0);
    // 空屋：更冷一点的光
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#2a2233';
    ctx.fillRect(0, 0, G.W, G.H);
    ctx.restore();
    var vg = ctx.createRadialGradient(G.W / 2, G.H / 2, 120, G.W / 2, G.H / 2, 420);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(10,6,16,.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, G.W, G.H);
  }

  G.drawActorSet = drawActorSet;
  G.drawBg = drawBg;
  G.shadow = shadow;
  G.hexA = hexA;
})();
