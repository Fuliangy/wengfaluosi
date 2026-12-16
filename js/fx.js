/* 粒子、震屏、闪白、涟漪定格、粉光柱、四职业极境演示 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var FX = (VG.fx = {});

  FX.W = 640;
  FX.H = 360;

  FX.parts = [];        // 世界层粒子
  FX.dmgList = [];      // 伤害飘字
  FX.petals = [];       // 树屋落瓣
  FX.demo = null;       // 极境演示
  FX.ripple = null;     // 粉色涟漪定格
  FX.pillar = null;     // 掉装光柱
  FX.shake = { t: 0, amp: 0 };
  FX.flash = { t: 0, dur: 0, color: '#fff' };
  FX.vignette = 0;
  FX._seed = 1;

  function rnd() { FX._seed = (FX._seed * 16807) % 2147483647; return FX._seed / 2147483647; }
  function rr(a, b) { return a + (b - a) * rnd(); }

  FX.reset = function () {
    FX.parts.length = 0;
    FX.dmgList.length = 0;
    FX.petals.length = 0;
    FX.demo = null; FX.ripple = null; FX.pillar = null;
    FX.shake.t = 0; FX.flash.t = 0; FX.flash.dur = 0;
    FX.vignette = 0;
  };

  FX.spawn = function (o) {
    FX.parts.push({
      x: o.x, y: o.y,
      vx: o.vx || 0, vy: o.vy || 0,
      g: o.g == null ? 0 : o.g,
      life: o.life || 0.6, max: o.life || 0.6,
      size: o.size || 2,
      color: o.color || '#fff',
      shape: o.shape || 'px',
      fade: o.fade !== false,
      spin: o.spin || 0,
      rot: o.rot || 0
    });
  };

  FX.burst = function (x, y, n, o) {
    o = o || {};
    for (var i = 0; i < n; i++) {
      var a = o.angle != null ? o.angle + rr(-o.spread || -0.6, o.spread || 0.6) : rr(0, Math.PI * 2);
      var sp = rr(o.speedMin || 20, o.speedMax || 70);
      FX.spawn({
        x: x + rr(-3, 3), y: y + rr(-3, 3),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        g: o.g == null ? 60 : o.g,
        life: rr(o.lifeMin || 0.35, o.lifeMax || 0.8),
        size: o.size || 2,
        color: o.color || '#fff',
        shape: o.shape || 'px'
      });
    }
  };

  FX.dmg = function (x, y, text, color) {
    FX.dmgList.push({ x: x, y: y, text: String(text), color: color || '#ffe9a8', t: 0, life: 0.9, vy: -34 });
  };

  FX.shakeScreen = function (amp, dur) {
    FX.shake.amp = Math.max(FX.shake.amp, amp);
    FX.shake.t = Math.max(FX.shake.t, dur);
  };

  FX.flashScreen = function (color, dur) {
    FX.flash.color = color || '#ffffff';
    FX.flash.t = dur || 0.14;
    FX.flash.dur = dur || 0.14;
  };

  FX.startRipple = function (x, y, dur) {
    FX.ripple = { x: x, y: y, t: 0, dur: dur || 1.6 };
  };

  FX.startPillar = function (x, y, dur) {
    FX.pillar = { x: x, y: y, t: 0, dur: dur || 1.8 };
  };

  /* 极境演示 —— 五职业各 2 秒 */
  FX.startDemo = function (kind, dur) {
    FX.demo = { kind: kind, t: 0, dur: dur || 2.0, tick: 0, nodes: [], bolt: null };
    var col = kind === 'phainon' ? 'rgba(255,214,130,.85)'
      : kind === 'hyacine' ? 'rgba(255,225,240,.8)'
      : kind === 'anaxa' ? 'rgba(150,240,255,.8)'
      : kind === 'castorice' ? 'rgba(186,130,255,.85)'
      : 'rgba(255,190,120,.8)';
    FX.flashScreen(col, 0.14);
  };

  /* 专武特效：晨昏虹光杖召唤像素小飞马虚影 */
  FX.pegasus = null;
  FX.spawnPegasus = function (x, y) {
    FX.pegasus = { x: x, y: y - 54, t: 0, dur: 1.5 };
  };

  /* 极境奥义全屏高清立绘切入（DNF 觉醒演出） */
  FX.ultCutin = null;
  FX.startUltCutin = function (cid, title, color) {
    FX.ultCutin = { cid: cid, title: title, color: color || '#ffd97a', t: 0, dur: 1.35 };
    FX.flashScreen('rgba(255,235,190,.55)', 0.2);
    FX.shakeScreen(6, 0.45);
  };

  /* 暴击/破招十字星斩击光痕 */
  FX.slashes = [];
  FX.slash = function (x, y, color, big) {
    FX.slashes.push({ x: x, y: y, color: color || '#ffe38a', big: !!big, t: 0, dur: big ? 0.28 : 0.2, ang: rr(-0.7, 0.7) });
  };

  /* 落瓣 */
  FX.spawnPetal = function () {
    FX.petals.push({
      x: rr(20, FX.W - 20), y: rr(-20, 40),
      vx: rr(-14, 14), vy: rr(16, 30),
      sway: rr(0, Math.PI * 2), swaySpd: rr(0.6, 1.6),
      size: rr(2, 4), rot: rr(0, 3), spin: rr(-2, 2), life: rr(24, 40)
    });
  };

  FX.update = function (dt) {
    var i, p;

    // 世界粒子
    for (i = FX.parts.length - 1; i >= 0; i--) {
      p = FX.parts[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.g * dt;
      p.rot += p.spin * dt;
      if (p.life <= 0) FX.parts.splice(i, 1);
    }

    // 伤害飘字
    for (i = FX.dmgList.length - 1; i >= 0; i--) {
      var d = FX.dmgList[i];
      d.t += dt;
      d.y += d.vy * dt;
      d.vy *= 0.86;
      if (d.t >= d.life) FX.dmgList.splice(i, 1);
    }

    // 落瓣
    for (i = FX.petals.length - 1; i >= 0; i--) {
      var pe = FX.petals[i];
      pe.life -= dt;
      pe.sway += pe.swaySpd * dt;
      pe.x += (pe.vx + Math.sin(pe.sway) * 18) * dt;
      pe.y += pe.vy * dt;
      pe.rot += pe.spin * dt;
      if (pe.life <= 0 || pe.y > FX.H + 20) FX.petals.splice(i, 1);
    }

    if (FX.shake.t > 0) {
      FX.shake.t -= dt;
      if (FX.shake.t <= 0) FX.shake.amp = 0;
    }
    if (FX.flash.t > 0) FX.flash.t -= dt;

    if (FX.ripple) {
      FX.ripple.t += dt;
      if (FX.ripple.t > FX.ripple.dur) FX.ripple = null;
    }
    if (FX.pillar) {
      FX.pillar.t += dt;
      if (FX.pillar.t > FX.pillar.dur) FX.pillar = null;
    }
    if (FX.demo) {
      FX.demo.t += dt;
      if (FX.demo.t > FX.demo.dur) FX.demo = null;
    }
    if (FX.pegasus) {
      FX.pegasus.t += dt;
      if (FX.pegasus.t > FX.pegasus.dur) FX.pegasus = null;
    }
    if (FX.ultCutin) {
      FX.ultCutin.t += dt;
      if (FX.ultCutin.t > FX.ultCutin.dur) FX.ultCutin = null;
    }
    for (i = FX.slashes.length - 1; i >= 0; i--) {
      FX.slashes[i].t += dt;
      if (FX.slashes[i].t >= FX.slashes[i].dur) FX.slashes.splice(i, 1);
    }
  };

  /* ---------------- 世界层绘制 ---------------- */
  FX.drawWorld = function (ctx) {
    var i, p;

    if (FX.pillar) {
      var pl = FX.pillar;
      var pr = pl.t / pl.dur;
      var w = 46 * (1 - Math.pow(pr, 2)) / 2 + 6;
      var g = ctx.createLinearGradient(pl.x, 0, pl.x, pl.y);
      var a = (1 - pr) * 0.9;
      g.addColorStop(0, 'rgba(255,220,240,' + (a * 0.15) + ')');
      g.addColorStop(0.55, 'rgba(255,170,215,' + (a * 0.55) + ')');
      g.addColorStop(1, 'rgba(255,240,250,' + (a * 0.95) + ')');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(pl.x - w, 0, w * 2, pl.y);
      ctx.fillStyle = 'rgba(255,255,255,' + a + ')';
      ctx.fillRect(pl.x - 2.5, 0, 5, pl.y);
      // 上升粒子
      for (i = 0; i < 26; i++) {
        var py = (pl.t * 160 + i * 24) % Math.max(1, pl.y);
        var px = pl.x + Math.sin(i * 1.7 + pl.t * 3) * w * 0.7;
        ctx.fillStyle = 'rgba(255,' + (170 + (i % 5) * 12) + ',220,' + (0.5 - pr * 0.4) + ')';
        ctx.fillRect(px, pl.y - py, 2, 4);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < FX.parts.length; i++) {
      p = FX.parts[i];
      var al = p.fade ? Math.max(0, p.life / p.max) : 1;
      ctx.globalAlpha = al;
      ctx.fillStyle = p.color;
      if (p.shape === 'dot') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size * 2, p.size * 2);
      }
    }
    ctx.restore();

    // 暴击/破招十字斩击闪光
    for (i = 0; i < FX.slashes.length; i++) {
      var sl = FX.slashes[i];
      var sp = sl.t / sl.dur;
      var lenS = (sl.big ? 58 : 34) * (0.6 + sp * 0.7);
      var alS = 1 - sp;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alS;
      ctx.translate(sl.x, sl.y);
      ctx.rotate(sl.ang);
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = (sl.big ? 5 : 3) * alS;
      ctx.beginPath(); ctx.moveTo(-lenS, 0); ctx.lineTo(lenS, 0); ctx.stroke();
      if (sl.big) {
        ctx.beginPath(); ctx.moveTo(0, -lenS * 0.65); ctx.lineTo(0, lenS * 0.65); ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (sl.big ? 2 : 1.2) * alS;
      ctx.beginPath(); ctx.moveTo(-lenS * 0.85, 0); ctx.lineTo(lenS * 0.85, 0); ctx.stroke();
      ctx.restore();
    }

    // 伤害数字
    for (i = 0; i < FX.dmgList.length; i++) {
      var d = FX.dmgList[i];
      var k = 1 - d.t / d.life;
      var pop = d.t < 0.1 ? 1.5 - d.t * 5 : 1;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.translate(d.x, d.y);
      ctx.scale(pop, pop);
      ctx.font = 'bold 15px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(20,10,24,.85)';
      ctx.strokeText(d.text, 0, 0);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, 0, 0);
      ctx.restore();
    }

    // 粉色像素花瓣
    for (i = 0; i < FX.petals.length; i++) {
      var pe = FX.petals[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, pe.life / 3);
      ctx.translate(pe.x, pe.y);
      ctx.rotate(pe.rot);
      ctx.fillStyle = '#f9b7cf';
      ctx.fillRect(-pe.size, -pe.size * 0.6, pe.size * 2, pe.size * 1.2);
      ctx.fillStyle = '#ffd7e6';
      ctx.fillRect(-pe.size * 0.5, -pe.size * 0.3, pe.size, pe.size * 0.6);
      ctx.restore();
    }

    // 晨昏虹光杖专武特效：圆肚皮像素小飞马「小伊卡」
    if (FX.pegasus) {
      var pg = FX.pegasus;
      var pa = 1 - pg.t / pg.dur;
      var flap = Math.sin(pg.t * 22) * 5;
      var py2 = pg.y - pg.t * 14 + Math.sin(pg.t * 6) * 3;
      ctx.save();
      ctx.globalAlpha = Math.min(1, pa * 1.5);
      ctx.translate(pg.x, py2);
      // 彩虹光晕
      var rg = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      rg.addColorStop(0, 'rgba(255,230,245,.75)');
      rg.addColorStop(0.5, 'rgba(180,235,255,.35)');
      rg.addColorStop(1, 'rgba(255,210,160,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(-26, -26, 52, 52);
      // 像素白糯团子身躯 + 翅膀
      ctx.fillStyle = '#fff7fb';
      ctx.fillRect(-10, -5, 20, 12);
      ctx.fillRect(6, -11, 8, 8);
      ctx.fillStyle = '#ffb8da';
      ctx.fillRect(10, -14, 3, 4);
      ctx.fillStyle = '#d8f5ff';
      ctx.fillRect(-13, -10 + flap * 0.4, 9, 5);
      ctx.fillRect(-3, -12 - flap * 0.4, 8, 5);
      ctx.fillStyle = '#4a304d';
      ctx.fillRect(10, -8, 2, 2);
      ctx.restore();
    }
  };

  /* ---------------- 覆盖层绘制（震屏/涟漪/演示/闪光） ---------------- */
  FX.applyShake = function (ctx) {
    if (FX.shake.t > 0 && FX.shake.amp > 0) {
      ctx.translate(rr(-FX.shake.amp, FX.shake.amp), rr(-FX.shake.amp, FX.shake.amp));
    }
  };

  FX.drawScreen = function (ctx, W, H) {
    var i;

    if (FX.ripple) {
      var rp = FX.ripple;
      var pr = rp.t / rp.dur;
      var rad = pr * 460;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createRadialGradient(rp.x, rp.y, Math.max(1, rad * 0.55), rp.x, rp.y, Math.max(2, rad));
      g.addColorStop(0, 'rgba(255,220,235,0)');
      g.addColorStop(0.72, 'rgba(255,180,215,' + (0.55 * (1 - pr)) + ')');
      g.addColorStop(1, 'rgba(255,150,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, Math.max(2, rad), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // 定格雾气
      ctx.save();
      ctx.globalAlpha = 0.22 * (1 - pr);
      ctx.fillStyle = '#ffd6e8';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    if (FX.demo) FX.drawDemo(ctx, W, H, FX.demo);

    // DNF 觉醒奥义高清立绘横幅切入
    if (FX.ultCutin) {
      var uc = FX.ultCutin;
      var up = uc.t / uc.dur;
      var slide = up < 0.18 ? (up / 0.18) : up > 0.78 ? (1 - (up - 0.78) / 0.22) : 1;
      ctx.save();
      ctx.globalAlpha = 0.88 * slide;
      var bandY = H * 0.22, bandH = 126;
      var ug = ctx.createLinearGradient(0, bandY, W, bandY);
      ug.addColorStop(0, 'rgba(8,6,18,.92)');
      ug.addColorStop(0.55, 'rgba(30,18,46,.82)');
      ug.addColorStop(1, 'rgba(8,6,18,0)');
      ctx.fillStyle = ug;
      ctx.fillRect(0, bandY, W, bandH);
      ctx.fillStyle = uc.color;
      ctx.fillRect(0, bandY, W, 3);
      ctx.fillRect(0, bandY + bandH - 3, W, 3);
      // 速度线
      ctx.strokeStyle = 'rgba(255,255,255,.26)';
      ctx.lineWidth = 1.5;
      for (var ul = 0; ul < 12; ul++) {
        var ly = bandY + 10 + ul * 10;
        var lx = ((uc.t * 900 + ul * 83) % (W + 180)) - 90;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 110, ly); ctx.stroke();
      }
      // 高清立绘切入
      var hdIm = VG.assets && VG.assets.img['clsHd:' + uc.cid];
      if (hdIm) {
        var ix = -30 + slide * 68;
        ctx.drawImage(hdIm, ix, bandY - 24, 108, 174);
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic bold 26px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('✦ 极境奥义 · ' + uc.title, 165, bandY + 62);
      ctx.fillStyle = uc.color;
      ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
      ctx.fillText('AWAKENING OVERDRIVE — 逐火传承全解放', 168, bandY + 90);
      ctx.restore();
    }

    if (FX.flash.t > 0 && FX.flash.dur > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, FX.flash.t / FX.flash.dur) * 0.85;
      ctx.fillStyle = FX.flash.color;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  };

  /* ---------------- 极境觉醒演示 ---------------- */
  FX.drawDemo = function (ctx, W, H, dm) {
    var p = dm.t / dm.dur;
    var cx = W * 0.5, cy = H * 0.52;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (dm.kind === 'phainon') {
      // 金色黎明斜斩
      var sweep = Math.max(0, Math.min(1, (p - 0.12) / 0.28));
      var fade = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45);
      // 黎明底光：左上角金色天光渐亮
      var dg = ctx.createRadialGradient(W * 0.28, H * 0.12, 0, W * 0.28, H * 0.12, H * 1.05);
      dg.addColorStop(0, 'rgba(255,226,150,' + (0.30 * sweep * fade) + ')');
      dg.addColorStop(0.5, 'rgba(255,190,90,' + (0.13 * sweep * fade) + ')');
      dg.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, W, H);
      // 中央擎剑光柱
      var pg2 = ctx.createLinearGradient(0, 0, 0, H);
      pg2.addColorStop(0, 'rgba(255,240,190,' + (0.34 * sweep * fade) + ')');
      pg2.addColorStop(0.6, 'rgba(255,215,120,' + (0.16 * sweep * fade) + ')');
      pg2.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = pg2;
      ctx.fillRect(cx - 26, 0, 52, H);
      for (var s = 0; s < 3; s++) {
        var yy = H * (0.20 + s * 0.24);
        var off = (1 - sweep) * -W * 0.95 + s * 30;
        var th = (13 - s * 3) * sweep;
        var len = W * (0.56 + s * 0.1);
        var hx = -W * 0.35 + off;          // 刀尖
        var tx = hx - len;                 // 刀尾
        ctx.save();
        ctx.translate(W * 0.5, yy);
        ctx.rotate(-0.32);
        var grd = ctx.createLinearGradient(tx, 0, hx, 0);
        grd.addColorStop(0, 'rgba(255,190,90,0)');
        grd.addColorStop(0.55, 'rgba(255,225,150,' + (0.45 * fade) + ')');
        grd.addColorStop(0.92, 'rgba(255,246,205,' + (0.92 * fade) + ')');
        grd.addColorStop(1, 'rgba(255,255,245,' + (0.95 * fade) + ')');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.moveTo(hx, 0);
        ctx.quadraticCurveTo(tx + len * 0.35, -th, tx, 0);
        ctx.quadraticCurveTo(tx + len * 0.35, th, hx, 0);
        ctx.closePath();
        ctx.fill();
        // 刃芯高光
        ctx.strokeStyle = 'rgba(255,255,250,' + (0.9 * fade * sweep) + ')';
        ctx.lineWidth = 1.6 * sweep + 0.4;
        ctx.beginPath();
        ctx.moveTo(hx, 0);
        ctx.quadraticCurveTo(tx + len * 0.35, 0, tx + len * 0.12, 0);
        ctx.stroke();
        ctx.restore();
      }
      // 命中瞬间金光炸裂
      var flash = Math.max(0, 1 - Math.abs(p - 0.46) / 0.3);
      if (flash > 0) {
        var fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.55);
        fg.addColorStop(0, 'rgba(255,248,214,' + (0.42 * flash) + ')');
        fg.addColorStop(0.45, 'rgba(255,215,130,' + (0.16 * flash) + ')');
        fg.addColorStop(1, 'rgba(255,180,80,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, W, H);
      }
      // 金色火花
      if (p > 0.3) {
        while (dm.tick < 90) {
          dm.tick++;
          FX.spawn({
            x: rr(0, W), y: rr(0, H),
            vx: rr(-30, 30), vy: rr(-120, -30),
            g: 40, life: rr(0.5, 1.1), size: rr(1, 2.4),
            color: s % 2 ? '#ffe28a' : '#fff3c4'
          });
        }
      }
      // 中央炫光
      var cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 200);
      cg.addColorStop(0, 'rgba(255,240,200,' + (0.5 * (1 - p)) + ')');
      cg.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, W, H);

    } else if (dm.kind === 'hyacine') {
      // 粉白彩虹光雨
      var cols = ['#ffd7e6', '#ffb6d5', '#d8f5ff', '#ffe9b0', '#e4d6ff'];
      for (var r = 0; r < 120; r++) {
        var x = (r * 53 + dm.t * 12) % W;
        var len = 14 + (r % 5) * 9;
        var y = ((r * 91) % H + p * H * 1.1) % H;
        ctx.fillStyle = cols[r % cols.length];
        ctx.globalAlpha = 0.75;
        ctx.fillRect(x, y, 2, len);
        ctx.fillRect(x + 1, y + len, 1, 3);
      }
      ctx.globalAlpha = 1;
      // 扩散光环
      var ringP = (p * 1.6) % 1;
      ctx.strokeStyle = 'rgba(255,200,230,' + (0.5 * (1 - ringP)) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 40, 40 + ringP * 260, 12 + ringP * 70, 0, 0, Math.PI * 2);
      ctx.stroke();
      // 柔光
      var hg = ctx.createRadialGradient(cx, H * 0.7, 0, cx, H * 0.7, 240);
      hg.addColorStop(0, 'rgba(255,235,245,' + (0.45 * (1 - p)) + ')');
      hg.addColorStop(1, 'rgba(255,210,235,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, W, H);

    } else if (dm.kind === 'anaxa') {
      // 青蓝折线弹幕
      if (!dm.bolt || dm.t > dm.boltNext) {
        dm.bolt = [];
        var bx = W * 0.2, by = rr(H * 0.2, H * 0.8);
        for (var k = 0; k < 7; k++) {
          dm.bolt.push({ x: bx, y: by });
          bx += rr(50, 90);
          by = rr(H * 0.12, H * 0.88);
        }
        dm.boltNext = dm.t + 0.18;
      }
      ctx.strokeStyle = 'rgba(140,240,255,.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (var b = 0; b < dm.bolt.length; b++) {
        var nd = dm.bolt[b];
        if (b === 0) ctx.moveTo(nd.x, nd.y); else ctx.lineTo(nd.x, nd.y);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(230,255,255,.9)';
      ctx.lineWidth = 1;
      ctx.stroke();
      for (var q = 0; q < dm.bolt.length; q++) {
        var n2 = dm.bolt[q];
        ctx.fillStyle = 'rgba(180,250,255,.85)';
        ctx.fillRect(n2.x - 3, n2.y - 3, 6, 6);
      }
      // 扫描线
      var sy = (p * H * 2) % H;
      ctx.fillStyle = 'rgba(120,230,255,.18)';
      ctx.fillRect(0, sy, W, 2);

    } else if (dm.kind === 'castorice') {
      // 冥镰使 · 幽冥花海 + 骸骨巨龙振翅 + 紫黑冥火收割
      var sweepC = Math.min(1, p * 1.5);
      var fadeC = p < 0.6 ? 1 : Math.max(0, 1 - (p - 0.6) / 0.4);
      var bgC = ctx.createRadialGradient(cx, cy, 10, cx, cy, W * 0.62);
      bgC.addColorStop(0, 'rgba(179,136,255,' + (0.42 * fadeC) + ')');
      bgC.addColorStop(0.55, 'rgba(92,40,165,' + (0.24 * fadeC) + ')');
      bgC.addColorStop(1, 'rgba(18,8,34,0)');
      ctx.fillStyle = bgC;
      ctx.fillRect(0, 0, W, H);
      // 骸骨巨龙双翼剪影
      ctx.save();
      ctx.translate(cx, cy - 18);
      ctx.strokeStyle = 'rgba(225,200,255,' + (0.75 * fadeC) + ')';
      ctx.lineWidth = 3;
      for (var side = -1; side <= 1; side += 2) {
        var wingAng = Math.sin(p * 10) * 0.16;
        ctx.save();
        ctx.scale(side, 1);
        ctx.rotate(wingAng);
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(105 * sweepC, -68 * sweepC);
        ctx.lineTo(178 * sweepC, -28 * sweepC);
        ctx.moveTo(64 * sweepC, -40 * sweepC);
        ctx.lineTo(132 * sweepC, 12 * sweepC);
        ctx.moveTo(95 * sweepC, -56 * sweepC);
        ctx.lineTo(154 * sweepC, -4 * sweepC);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      // 巨镰弧形紫光斩击
      ctx.save();
      ctx.strokeStyle = 'rgba(216,178,255,' + (0.95 * fadeC) + ')';
      ctx.lineWidth = 9 * fadeC;
      ctx.beginPath();
      ctx.arc(cx, cy + 40, 165, Math.PI * 1.05, Math.PI * (1.05 + 0.9 * sweepC));
      ctx.stroke();
      ctx.restore();
      // 漫天幽冥花瓣与紫黑冥火
      for (var cf = 0; cf < 55; cf++) {
        var fx2 = (cf * 47 + dm.t * 140) % W;
        var fy2 = H - ((cf * 31 + dm.t * 110) % H);
        ctx.fillStyle = cf % 3 ? 'rgba(188,136,255,' + (0.85 * fadeC) + ')' : 'rgba(255,190,240,' + (0.75 * fadeC) + ')';
        ctx.fillRect(fx2, fy2, 4, 4);
      }

    } else {
      // 门径星门
      var open = Math.min(1, p * 1.4);
      ctx.save();
      ctx.translate(cx, cy);
      for (var g2 = 0; g2 < 3; g2++) {
        var rad = 40 + g2 * 22;
        ctx.strokeStyle = g2 % 2 ? 'rgba(255,170,90,' + (0.8 * open) + ')' : 'rgba(255,90,90,' + (0.55 * open) + ')';
        ctx.lineWidth = 3 - g2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rad * open, rad * 1.35 * open, g2 * 0.4 + p * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      var cg2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 90 * open);
      cg2.addColorStop(0, 'rgba(255,225,180,' + (0.7 * open) + ')');
      cg2.addColorStop(1, 'rgba(255,120,80,0)');
      ctx.fillStyle = cg2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 90 * open, 120 * open, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // 星火雨
      if (p > 0.25) {
        for (var m = 0; m < 40; m++) {
          var ang = (m / 40) * Math.PI * 2;
          var dist = ((dm.t * 220 + m * 13) % 240);
          var mx = cx + Math.cos(ang) * dist * 0.9;
          var my = cy + Math.sin(ang) * dist * 0.9 + dist * 0.4;
          ctx.fillStyle = m % 3 ? 'rgba(255,190,120,.9)' : 'rgba(255,120,90,.9)';
          ctx.fillRect(mx, my, 3, 3);
        }
      }
    }

    ctx.restore();

    // 演示角标
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.lineWidth = 3;
    var tag = '极境传承演示 · 终极觉醒姿态';
    ctx.strokeText(tag, W - 10, 18);
    ctx.fillText(tag, W - 10, 18);
    ctx.restore();
  };
})();
