/* 《翁法罗斯战记 V2.5》星穹祈愿祭坛（四职业定轨 75% · 流星抽卡演出 · 1%专武 · 80抽保底 · 严格职业校验装备） */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var GC = (VG.gachaScene = {
    open: false,
    phase: 'idle', // idle | anim | result
    results: [],
    animT: 0,
    maxRarity: 3,
    meteors: [],
    stars: [],
    raf: 0,
    canvas: null,
    ctx: null,
    onEquipChange: null
  });

  function $(id) { return document.getElementById(id); }

  function ensureStars(w, h) {
    if (GC.stars.length) return;
    for (var i = 0; i < 65; i++) {
      GC.stars.push({ x: Math.random() * w, y: Math.random() * h * 0.78, s: Math.random() < 0.25 ? 2 : 1, ph: Math.random() * 6.28 });
    }
  }

  /* 抽卡概率与保底逻辑：严格遵守 第三阶段 300单/3000十连 + 1%专武基础概率 + 80保底 */
  function rollPull(count) {
    var s = VG.v11.s;
    var cost = count === 10 ? 3000 : 300;
    if ((s.coins || 0) < cost) {
      VG.ui.toast('金币不足！通关任意完整副本即可获得 6000 金币', 2200, 'pink');
      return null;
    }
    s.coins -= cost;
    var D = VG.v11Data;
    var targetId = s.gacha.targetId || 'w_phainon';
    var activeIds = ['w_phainon', 'w_castorice', 'w_hyacine', 'w_anaxa'];
    var pool5 = D.sigWeapons.filter(function (w) { return activeIds.indexOf(w.id) >= 0; });
    var targetObj = pool5.find(function (w) { return w.id === targetId; }) || pool5[0];
    var otherPool = pool5.filter(function (w) { return w.id !== targetObj.id; });

    var out = [];
    for (var i = 0; i < count; i++) {
      s.gacha.pity = (s.gacha.pity || 0) + 1;
      s.gacha.totalPulls = (s.gacha.totalPulls || 0) + 1;

      var got5 = (Math.random() < 0.01) || (s.gacha.pity >= 80);
      if (got5) {
        var winTarget = s.gacha.guaranteed || (Math.random() < 0.75);
        var chosen = winTarget ? targetObj : (otherPool[Math.floor(Math.random() * otherPool.length)] || targetObj);
        s.gacha.pity = 0;
        s.gacha.guaranteed = !winTarget;
        s.gacha.goldCount = (s.gacha.goldCount || 0) + 1;
        var isDup = !!s.weapons[chosen.id];
        var newRef = 1;
        if (isDup) {
          if ((s.weapons[chosen.id].refine || 1) < 5) {
            s.weapons[chosen.id].refine = (s.weapons[chosen.id].refine || 1) + 1;
          }
          newRef = s.weapons[chosen.id].refine;
        } else {
          s.weapons[chosen.id] = VG.v11.normalizeWeapon({
            id: chosen.id, classId: chosen.classId, weaponType: chosen.weaponType,
            allowedClasses: chosen.allowedClasses || [chosen.classId], isSignature: true,
            name: chosen.name, rarity: 5, atk: chosen.atk, plus: 0, refine: 1, theme: chosen.theme
          });
        }
        out.push({ id: chosen.id, name: chosen.name, rarity: 5, isDup: isDup, refine: newRef, classId: chosen.classId, coinsBack: 0 });
        continue;
      }

      if (Math.random() < 0.14) {
        var w4 = D.pool4[Math.floor(Math.random() * D.pool4.length)];
        var dup4 = !!s.weapons[w4.id];
        if (!dup4) {
          s.weapons[w4.id] = VG.v11.normalizeWeapon({
            id: w4.id, name: w4.name, weaponType: w4.weaponType, classId: w4.classId,
            allowedClasses: w4.allowedClasses || [w4.classId], isSignature: false,
            rarity: 4, atk: w4.atk || 76, plus: 0, refine: 1
          });
        } else {
          s.coins += (w4.coinsBack || 120);
        }
        out.push({ id: w4.id, name: w4.name, rarity: 4, isDup: dup4, coinsBack: dup4 ? (w4.coinsBack || 120) : 0 });
      } else {
        var w3 = D.pool3[Math.floor(Math.random() * D.pool3.length)];
        s.coins += 25;
        out.push({ id: w3.id, name: w3.name, rarity: 3, isDup: true, coinsBack: 25 });
      }
    }
    VG.v11.save();
    return out;
  }

  GC.show = function (onEquipChange) {
    GC.onEquipChange = onEquipChange || null;
    GC.open = true;
    GC.phase = 'idle';
    var wrap = $('v3Gacha');
    wrap.classList.add('on');
    GC.canvas = $('gachaCanvas');
    GC.ctx = GC.canvas.getContext('2d');
    GC.syncUI();
    ensureStars(GC.canvas.width, GC.canvas.height);
    if (GC.raf) cancelAnimationFrame(GC.raf);
    var lt = performance.now();
    function tick(ts) {
      if (!GC.open) return;
      var dt = Math.min(0.05, (ts - lt) / 1000);
      lt = ts;
      GC.update(dt);
      GC.draw();
      GC.raf = requestAnimationFrame(tick);
    }
    GC.raf = requestAnimationFrame(tick);
  };

  GC.hide = function () {
    GC.open = false;
    if (GC.raf) cancelAnimationFrame(GC.raf);
    var wrap = $('v3Gacha');
    if (wrap) wrap.classList.remove('on');
  };

  GC.pull = function (n) {
    var res = rollPull(n);
    if (!res) return;
    GC.results = res;
    GC.maxRarity = res.reduce(function (mx, r) { return Math.max(mx, r.rarity); }, 3);
    GC.phase = 'anim';
    GC.animT = 0;
    GC.meteors = [];
    var cw = GC.canvas.width;
    for (var i = 0; i < res.length; i++) {
      var r = res[i];
      GC.meteors.push({
        x: cw * (0.28 + Math.random() * 0.55),
        y: -40 - i * 28,
        vx: -260 - Math.random() * 60,
        vy: 330 + Math.random() * 60,
        rarity: r.rarity,
        delay: i * 0.08
      });
    }
    if (VG.sfx) {
      if (GC.maxRarity >= 5) VG.sfx.ult();
      else VG.sfx.wave();
    }
    GC.syncUI();
  };

  GC.skipAnim = function () {
    if (GC.phase === 'anim') {
      GC.phase = 'result';
      GC.syncUI();
    }
  };

  GC.update = function (dt) {
    if (GC.phase === 'anim') {
      GC.animT += dt;
      for (var i = 0; i < GC.meteors.length; i++) {
        var m = GC.meteors[i];
        if (GC.animT < m.delay) continue;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
      }
      if (GC.animT >= (GC.maxRarity >= 5 ? 1.85 : 1.35)) {
        GC.phase = 'result';
        GC.syncUI();
        if (GC.maxRarity >= 5 && VG.sfx) VG.sfx.clear();
      }
    }
  };

  GC.draw = function () {
    var ctx = GC.ctx;
    var w = GC.canvas.width, h = GC.canvas.height;
    var t = performance.now() / 1000;

    // 深邃星空祭坛底色（古典暗翡翠-靛夜金辉）
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#091020');
    g.addColorStop(0.62, '#10242c');
    g.addColorStop(1, '#1d2d26');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 闪烁星点
    for (var i = 0; i < GC.stars.length; i++) {
      var st = GC.stars[i];
      ctx.globalAlpha = 0.35 + 0.55 * Math.sin(t * 2.2 + st.ph);
      ctx.fillStyle = i % 5 === 0 ? '#ffeaa8' : '#d8f4ff';
      ctx.fillRect(Math.round(st.x), Math.round(st.y), st.s, st.s);
    }
    ctx.globalAlpha = 1;

    // 祭坛剪影与光环
    var cx = w * 0.5, cy = h * 0.78;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var haloCol = GC.maxRarity >= 5 && GC.phase !== 'idle' ? 'rgba(255,212,96,0.34)' : 'rgba(110,224,186,0.18)';
    var rg = ctx.createRadialGradient(cx, cy - 30, 8, cx, cy - 30, 150);
    rg.addColorStop(0, haloCol);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(cx - 160, cy - 180, 320, 220);
    ctx.restore();

    // 地面石台剪影
    ctx.fillStyle = '#0d1917';
    ctx.fillRect(0, h - 52, w, 52);
    ctx.fillStyle = '#2c3d35';
    ctx.fillRect(cx - 90, h - 66, 180, 16);
    ctx.fillStyle = '#c4a262';
    ctx.fillRect(cx - 92, h - 68, 184, 2);

    // 流星雨动画演出
    if (GC.phase === 'anim') {
      for (var mi = 0; mi < GC.meteors.length; mi++) {
        var m = GC.meteors[mi];
        if (GC.animT < m.delay) continue;
        var col = m.rarity >= 5 ? '#ffd452' : (m.rarity >= 4 ? '#c97cff' : '#6cc8ff');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = col;
        ctx.lineWidth = m.rarity >= 5 ? 9 : 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - m.vx * 0.24, m.y - m.vy * 0.24);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(m.x, m.y, m.rarity >= 5 ? 7 : 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // 五星出金裂空震闪！
      if (GC.maxRarity >= 5 && GC.animT > 1.25) {
        var fl = Math.max(0, 1 - Math.abs(GC.animT - 1.5) * 3.5);
        ctx.fillStyle = 'rgba(255,232,148,' + (fl * 0.72) + ')';
        ctx.fillRect(0, 0, w, h);
      }
    }
  };

  GC.syncUI = function () {
    var s = VG.v11.s;
    $('gcCoins').textContent = s.coins || 0;
    $('gcPity').textContent = (s.gacha.pity || 0) + ' / 80' + (s.gacha.guaranteed ? '（下次出金必中定轨）' : '');
    var tid = s.gacha.targetId || 'w_phainon';
    var tMap = { w_phainon: 'gcTargetPh', w_castorice: 'gcTargetCa', w_hyacine: 'gcTargetHy', w_anaxa: 'gcTargetAn' };
    for (var key in tMap) {
      var btn = $(tMap[key]);
      if (btn) btn.classList.toggle('active', tid === key);
    }

    $('gcIdlePanel').style.display = GC.phase === 'idle' ? 'flex' : 'none';
    $('gcSkipBtn').style.display = GC.phase === 'anim' ? 'inline-block' : 'none';
    var resWrap = $('gcResultWrap');
    resWrap.style.display = GC.phase === 'result' ? 'flex' : 'none';

    if (GC.phase === 'result') {
      var grid = $('gcResultGrid');
      grid.innerHTML = '';
      GC.results.forEach(function (r) {
        var card = document.createElement('div');
        card.className = 'gc-card r' + r.rarity;
        var tag = r.rarity === 5 ? ('★5 专武 · 专精' + r.refine) : (r.rarity === 4 ? '★4 精良' : '★3 凡铁');
        var sub = r.coinsBack ? ('重复折算 +' + r.coinsBack + ' 金币') : (r.rarity >= 4 ? '可装备' : '');
        card.innerHTML = '<div class="gc-r">' + tag + '</div><div class="gc-n">' + r.name + '</div><div class="gc-s">' + sub + '</div>';
        if (r.rarity >= 4 && VG.v11.s.weapons[r.id]) {
          var curCid = (VG.v2 && VG.v2.classId) || VG.v11.s.classId || 'phainon';
          var chk = VG.v11.canEquipWeapon(r.id, curCid);
          var eq = document.createElement('button');
          if (!chk.ok) {
            eq.className = 'myth-btn small ghost';
            eq.disabled = true;
            eq.textContent = '适用：' + chk.reqClassName;
          } else if (VG.v11.s.equippedId === r.id) {
            eq.className = 'myth-btn small ghost';
            eq.disabled = true;
            eq.textContent = '已装备';
          } else {
            eq.className = 'myth-btn small ' + (r.rarity === 5 ? 'primary' : '');
            eq.textContent = '立即装备';
            eq.onclick = function () {
              var resEq = VG.v11.equipWeapon(r.id);
              if (!resEq.ok) { VG.ui.toast(resEq.msg, 2200, 'pink'); return; }
              VG.ui.toast(resEq.msg, 2400, 'jade');
              if (GC.onEquipChange) GC.onEquipChange();
              GC.syncUI();
            };
          }
          card.appendChild(eq);
        }
        grid.appendChild(card);
      });
    }
  };
})();
