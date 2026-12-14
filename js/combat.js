/* 2.5D 伪纵深战斗：八方向走位、y 轴遮挡排序、顿帧、闪白、震屏、伤害飘字、粉色光柱掉装 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var C = (VG.combat = {});
  var FX = VG.fx;
  var W = 640, H = 360;

  var BAND_TOP = 226, BAND_BOT = 322;   // 可行走区 y 62%~90%
  var SPEED = 112;

  C.active = false;
  C.t = 0;
  C.kills = 0;
  C.hitstop = 0;
  C.monsters = [];
  C.projs = [];
  C.telegraph = [];
  C.P = null;
  C.kit = null;
  C.victoryT = -1;
  C.started = false;
  C.tipT = 0;
  C.drop = null;
  C.totalHp = 0;

  /* ---------------- 职业战斗套件 ---------------- */
  var KIT = {
    phainon: {
      color: '#F5C451', glow: 'rgba(245,196,81,.9)',
      cd1: 6.5, cd2: 4.0,
      s1Name: '裂地重劈', s2Name: '黎明剑气'
    },
    hyacine: {
      color: '#F48FB1', glow: 'rgba(244,143,177,.9)',
      cd1: 9.0, cd2: 11.0,
      s1Name: '微光愈合', s2Name: '虹光骤雨'
    },
    anaxa: {
      color: '#4DD0E1', glow: 'rgba(77,208,225,.9)',
      cd1: 8.0, cd2: 9.0,
      s1Name: '弱点解析', s2Name: '弹射魔导阵'
    },
    tribbie: {
      color: '#FF7043', glow: 'rgba(255,112,67,.9)',
      cd1: 5.0, cd2: 8.0,
      s1Name: '百界折跃', s2Name: '门扉星火'
    }
  };

  function cls() {
    var m = VG.game.manifest;
    var id = VG.save.classId || 'phainon';
    for (var i = 0; i < m.assets.classes_1_0.length; i++) {
      if (m.assets.classes_1_0[i].id === id) return m.assets.classes_1_0[i];
    }
    return m.assets.classes_1_0[0];
  }

  C.start = function () {
    var c = cls();
    C.kit = KIT[c.id] || KIT.phainon;
    C.cls = c;
    C.active = true;
    C.t = 0;
    C.hitstop = 0;
    C.kills = 0;
    C.victoryT = -1;
    C.projs = [];
    C.telegraph = [];
    C.drop = null;
    C.tipT = 2.6;
    C.P = {
      x: 118, y: 300, z: 0, vz: 0,
      hp: 120, maxHp: 120, shield: 0,
      facing: 1, cd1: 0, cd2: 0,
      atkCd: 0, combo: 0, comboT: 0, atkAnim: 0,
      hurt: 0, invul: 0, hop: 0, bob: 0,
      speedBuff: 0, markTarget: null
    };
    // 3 只黑潮侵蚀怪，扇形包围（拉开间距，避免重叠成一团）
    var spawns = [
      { x: 392, y: 236 },
      { x: 536, y: 272 },
      { x: 448, y: 330 }
    ];
    C.monsters = [];
    for (var i = 0; i < spawns.length; i++) {
      C.monsters.push({
        id: i,
        x: spawns[i].x, y: spawns[i].y,
        hp: 210, maxHp: 210,
        state: 'idle', t: 0, atkIn: 1.6 + i * 0.7,
        facing: -1, flash: 0, shake: 0,
        hitSlow: 0, mark: 0, dying: 0,
        wander: Math.random() * 6.28,
        alive: true
      });
    }
    C.totalHp = 630;
  };

  function anyAlive() {
    for (var i = 0; i < C.monsters.length; i++) if (C.monsters[i].alive) return true;
    return false;
  }

  /* ---------------- 输入动作 ---------------- */
  C.action = function (name) {
    if (!C.active || C.victoryT >= 0) return;
    var P = C.P;
    if (!P) return;
    if (name === 'atk') C.attack();
    else if (name === 'jump') C.hop();
    else if (name === 's1') C.skill1();
    else if (name === 's2') C.skill2();
  };

  C.attack = function () {
    var P = C.P;
    if (P.atkCd > 0) return;
    var cid = C.cls.id;
    P.facing = faceTargetX();
    if (cid === 'phainon') {
      P.combo = (P.combo + 1) % 3;
      P.atkCd = 0.42;
      P.atkAnim = 0.34;
      var dmg = P.combo === 2 ? 52 : 34;
      var reach = 52;
      var hitAny = false;
      for (var i = 0; i < C.monsters.length; i++) {
        var m = C.monsters[i];
        if (!m.alive) continue;
        var dx = (m.x - P.x) * P.facing;
        if (dx > -14 && dx < reach && Math.abs(m.y - P.y) < 34) {
          hitAny = true;
          hitMonster(m, dmg, P.combo === 2 ? { heavy: true, knock: 14 } : { knock: 4 });
        }
      }
      VG.audio.swing();
      if (hitAny) VG.audio.hit(P.combo === 2);
      FX.burst(P.x + P.facing * 26, P.y - 34, 8, { color: '#ffe9b0', angle: P.facing > 0 ? 0 : Math.PI, spread: 0.7, speedMax: 60, lifeMax: 0.4 });
    } else if (cid === 'hyacine') {
      P.atkCd = 0.5;
      P.atkAnim = 0.3;
      C.shoot(P.x + P.facing * 16, P.y - 40, P.facing * 190, 0, 30, '#F48FB1', 'orb');
      VG.audio.swing();
    } else if (cid === 'anaxa') {
      P.atkCd = 0.38;
      P.atkAnim = 0.24;
      C.shoot(P.x + P.facing * 18, P.y - 40, P.facing * 300, 0, 26, '#4DD0E1', 'bolt');
      VG.audio.skill('cyan');
    } else {
      P.atkCd = 0.55;
      P.atkAnim = 0.3;
      for (var k = 0; k < 3; k++) {
        var ang = -0.5 + k * 0.22;
        C.shoot(P.x + P.facing * 18, P.y - 44, P.facing * 150, ang * 60, 22, '#FFB27A', 'star', true);
      }
      VG.audio.warmScale(2);
    }
  };

  C.hop = function () {
    var P = C.P;
    if (P.hop > 0) return;
    P.hop = 1;
    P.vz = 118;
    P.invul = Math.max(P.invul, 0.34);
    VG.audio.jump();
    FX.burst(P.x, P.y, 7, { color: 'rgba(220,235,225,.9)', speedMax: 40, g: 30, lifeMax: 0.35 });
  };

  C.skill1 = function () {
    var P = C.P;
    if (P.cd1 > 0) { VG.audio.cooldown(); return; }
    var cid = C.cls.id;
    P.cd1 = C.kit.cd1;
    P.facing = faceTargetX();
    if (cid === 'phainon') {
      // 裂地重劈：跃起后砸下金色冲击波
      P.vz = 210; P.hop = 1; P.invul = 0.5;
      C.slam = { t: 0, wait: 0.42 };
      VG.audio.skill('gold');
      FX.shakeScreen(3, 0.2);
    } else if (cid === 'hyacine') {
      var heal = Math.round(P.maxHp * 0.35);
      P.hp = Math.min(P.maxHp, P.hp + heal);
      P.shield = 26;
      FX.dmg(P.x, P.y - 96, '+' + heal, '#8ef2c4');
      for (var i = 0; i < 26; i++) {
        FX.spawn({ x: P.x + (Math.random() - 0.5) * 40, y: P.y - Math.random() * 60, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 40, life: 0.6 + Math.random() * 0.6, size: 2, color: '#ffd0e2' });
      }
      FX.startRipple(P.x, P.y - 30, 0.9);
      VG.audio.skill('pink');
    } else if (cid === 'anaxa') {
      var tgt = nearestMonster(P);
      if (tgt) {
        tgt.mark = 5.0;
        tgt.hitSlow = 3.0;
        C.telegraph.push({ x: tgt.x, y: tgt.y, t: 0, kind: 'mark' });
        FX.dmg(tgt.x, tgt.y - 118, '弱点解析', '#7df0ff');
        VG.audio.skill('cyan');
      }
    } else {
      // 百界折跃
      var oldX = P.x, oldY = P.y;
      P.x = Math.max(60, Math.min(W - 60, P.x + P.facing * 96));
      P.y = Math.max(BAND_TOP, Math.min(BAND_BOT, P.y));
      P.speedBuff = 3.0;
      P.invul = 0.4;
      FX.burst(oldX, oldY - 40, 16, { color: '#FF7043', speedMax: 80 });
      FX.burst(P.x, P.y - 40, 16, { color: '#FFB07A', speedMax: 80 });
      for (var q = 0; q < C.monsters.length; q++) {
        var mm = C.monsters[q];
        if (mm.alive && Math.abs(mm.x - P.x) < 70 && Math.abs(mm.y - P.y) < 52) hitMonster(mm, 44, { knock: 8 });
      }
      VG.audio.skill('orange');
    }
    FX.flashScreen('rgba(255,255,255,.22)', 0.1);
  };

  C.skill2 = function () {
    var P = C.P;
    if (P.cd2 > 0) { VG.audio.cooldown(); return; }
    var cid = C.cls.id;
    P.cd2 = C.kit.cd2;
    P.facing = faceTargetX();
    if (cid === 'phainon') {
      C.shoot(P.x + P.facing * 22, P.y - 42, P.facing * 260, 0, 60, '#FFE7A6', 'wave', false, { pierce: 9, wide: 46 });
      VG.audio.skill('gold');
      FX.shakeScreen(2.5, 0.16);
    } else if (cid === 'hyacine') {
      C.rain = { t: 0, dur: 4.2, tick: 0 };
      VG.audio.skill('pink');
    } else if (cid === 'anaxa') {
      for (var i = 0; i < 5; i++) {
        C.shoot(P.x + P.facing * 16, P.y - 44, P.facing * 240, (i - 2) * 45, 26, '#66E8FF', 'bolt', false, { bounce: 3 });
      }
      VG.audio.skill('cyan');
    } else {
      C.gate = { t: 0, dur: 3.0, tick: 0, x: P.x, y: P.y - 40 };
      VG.audio.skill('orange');
    }
    FX.flashScreen('rgba(255,255,255,.25)', 0.12);
  };

  function faceTargetX() {
    var P = C.P;
    var tgt = nearestMonster(P);
    if (tgt) return tgt.x >= P.x ? 1 : -1;
    return P.facing;
  }

  function nearestMonster(P) {
    var best = null, bd = 1e9;
    for (var i = 0; i < C.monsters.length; i++) {
      var m = C.monsters[i];
      if (!m.alive) continue;
      var d = Math.abs(m.x - P.x) + Math.abs(m.y - P.y) * 0.6;
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  C.shoot = function (x, y, vx, vy, dmg, color, type, homing, opt) {
    opt = opt || {};
    C.projs.push({
      x: x, y: y, vx: vx, vy: vy, dmg: dmg, color: color, type: type,
      life: 1.6, homing: !!homing, pierce: opt.pierce || 0, bounce: opt.bounce || 0,
      wide: opt.wide || 0, hitList: [], dead: false, t: 0
    });
  };

  function hitMonster(m, dmg, o) {
    o = o || {};
    if (!m.alive) return;
    var mul = 1;
    if (m.mark > 0) mul += 0.5;
    dmg = Math.round(dmg * mul);
    m.hp -= dmg;
    m.flash = 0.16;
    m.shake = 0.22;
    C.hitstop = o.heavy ? 0.07 : 0.06;
    FX.shakeScreen(o.heavy ? 3.2 : 2.0, 0.12);
    FX.dmg(m.x + (Math.random() - 0.5) * 16, m.y - 108, dmg, o.heavy ? '#fff0b8' : '#ffe9a8');
    FX.burst(m.x, m.y - 62, o.heavy ? 16 : 9, { color: 'rgba(200,140,235,.95)', speedMax: o.heavy ? 90 : 60, lifeMax: 0.55, g: 40 });
    if (o.knock) m.x += (m.x > C.P.x ? 1 : -1) * o.knock;
    if (m.hp <= 0) killMonster(m);
  }

  function killMonster(m) {
    m.alive = false;
    m.dying = 0.7;
    C.kills++;
    for (var i = 0; i < 30; i++) {
      FX.spawn({ x: m.x + (Math.random() - 0.5) * 40, y: m.y - Math.random() * 90, vx: (Math.random() - 0.5) * 90, vy: -Math.random() * 70, g: 60, life: 0.5 + Math.random() * 0.7, size: 2.5, color: i % 3 ? '#8a5ec4' : '#3d2456' });
    }
    FX.shakeScreen(4, 0.26);
    VG.audio.hit(true);
    if (C.kills >= 3) {
      C.victoryT = 0;
      FX.startPillar(m.x, m.y - 40, 2.2);
      VG.audio.fanfare();
      C.drop = { x: m.x, y: m.y, t: 0 };
      FX.flashScreen('rgba(255,190,225,.75)', 0.3);
      VG.ui.toast(VG.game.manifest.scripts.combat_victory_drop, 2600, 'pink');
    }
  }

  /* ---------------- 分支技能计时器 ---------------- */
  C.slam = null;
  C.rain = null;
  C.gate = null;

  /* ---------------- 更新 ---------------- */
  C.update = function (dt) {
    C.t += dt;
    if (C.tipT > 0) C.tipT -= dt;
    if (!C.active) return;

    if (C.hitstop > 0) {
      C.hitstop -= dt;
      FX.update(dt * 0.35);
      return;
    }

    var P = C.P;
    var ax = VG.input.axis.x, ay = VG.input.axis.y;

    // 胜利后仍允许走动与特效
    var canAct = C.victoryT < 0 || C.victoryT < 0.6;

    if (canAct) {
      var len = Math.sqrt(ax * ax + ay * ay);
      if (len > 0.05) {
        var nx = ax / Math.max(1, len), ny = ay / Math.max(1, len);
        var sp = SPEED * (P.speedBuff > 0 ? 1.35 : 1);
        P.x += nx * sp * dt;
        P.y += ny * sp * 0.72 * dt;
        if (Math.abs(ax) > 0.2) P.facing = ax > 0 ? 1 : -1;
        P.bob += dt * 10;
      } else {
        P.bob += dt * 2.2;
      }
      P.x = Math.max(52, Math.min(W - 46, P.x));
      P.y = Math.max(BAND_TOP, Math.min(BAND_BOT, P.y));
    }

    // 跳跃 z 轴
    if (P.hop > 0) {
      P.vz -= 520 * dt;
      P.z += P.vz * dt * 0.1;
      if (P.z <= 0) {
        P.z = 0; P.vz = 0; P.hop = 0;
        FX.burst(P.x, P.y, 5, { color: 'rgba(220,235,225,.7)', speedMax: 30, lifeMax: 0.3 });
      }
    }
    if (P.invul > 0) P.invul -= dt;
    if (P.hurt > 0) P.hurt -= dt;
    if (P.atkAnim > 0) P.atkAnim -= dt;
    if (P.atkCd > 0) P.atkCd -= dt;
    if (P.cd1 > 0) P.cd1 -= dt;
    if (P.cd2 > 0) P.cd2 -= dt;
    if (P.comboT > 0) P.comboT -= dt; else P.combo = 0;
    if (P.speedBuff > 0) P.speedBuff -= dt;

    // 裂地重劈落地
    if (C.slam) {
      C.slam.t += dt;
      if (C.slam.t >= C.slam.wait + 0.16) {
        C.slam = null;
        FX.shakeScreen(6, 0.4);
        FX.flashScreen('rgba(255,214,130,.5)', 0.16);
        for (var s = 0; s < 26; s++) {
          FX.spawn({ x: P.x + (Math.random() - 0.5) * 90, y: P.y, vx: (Math.random() - 0.5) * 260, vy: -30 - Math.random() * 90, g: 260, life: 0.5 + Math.random() * 0.5, size: 3, color: s % 2 ? '#FFD97A' : '#FFEFC0' });
        }
        for (var mi = 0; mi < C.monsters.length; mi++) {
          var mm = C.monsters[mi];
          if (mm.alive && Math.abs(mm.x - P.x) < 105 && Math.abs(mm.y - P.y) < 62) hitMonster(mm, 92, { heavy: true, knock: 16 });
        }
        VG.audio.hit(true);
      }
    }

    // 虹光骤雨
    if (C.rain) {
      C.rain.t += dt;
      C.rain.tick -= dt;
      if (C.rain.tick <= 0) {
        C.rain.tick = 0.45;
        for (var r = 0; r < C.monsters.length; r++) {
          var mr = C.monsters[r];
          if (!mr.alive) continue;
          FX.spawn({ x: mr.x + (Math.random() - 0.5) * 30, y: 90, vx: 0, vy: 260, g: 0, life: 0.9, size: 3, color: ['#ffd7e6', '#ffe9b0', '#d8f5ff', '#e4d6ff'][r % 4] });
          mr.hp -= 16; mr.flash = 0.12;
          if (mr.hp <= 0) killMonster(mr);
          else FX.dmg(mr.x, mr.y - 106, 16, '#ffd7e6');
        }
      }
      if (C.rain.t >= C.rain.dur) C.rain = null;
    }

    // 门扉星火
    if (C.gate) {
      C.gate.t += dt;
      C.gate.tick -= dt;
      if (C.gate.tick <= 0) {
        C.gate.tick = 0.3;
        var tgt = nearestMonster(P) || { x: C.gate.x, y: C.gate.y };
        var ang = Math.atan2((tgt.y - 60) - C.gate.y, tgt.x - C.gate.x);
        C.shoot(C.gate.x, C.gate.y, Math.cos(ang) * 230, Math.sin(ang) * 230, 24, '#FFB27A', 'star');
      }
      if (C.gate.t >= C.gate.dur) C.gate = null;
    }

    // 怪物 AI
    for (var i = 0; i < C.monsters.length; i++) {
      var m = C.monsters[i];
      if (m.flash > 0) m.flash -= dt;
      if (m.shake > 0) m.shake -= dt;
      if (m.mark > 0) m.mark -= dt;
      if (m.hitSlow > 0) m.hitSlow -= dt;
      if (!m.alive) { if (m.dying > 0) m.dying -= dt; continue; }
      if (C.victoryT >= 0) continue;

      m.t += dt;
      m.wander += dt;
      var dxp = P.x - m.x, dyp = P.y - m.y;
      var dist = Math.sqrt(dxp * dxp + dyp * dyp);

      if (m.state === 'idle') {
        var mv = (m.hitSlow > 0 ? 0.4 : 1) * 34 * dt;
        if (dist > 78) {
          m.x += (dxp / (dist || 1)) * mv;
          m.y += (dyp / (dist || 1)) * mv * 0.7;
        } else {
          m.x += Math.sin(m.wander * 1.4) * 6 * dt;
        }
        m.facing = dxp >= 0 ? 1 : -1;
        m.atkIn -= dt;
        if (m.atkIn <= 0 && dist < 110) {
          m.state = 'wind';
          m.t = 0;
        }
      } else if (m.state === 'wind') {
        if (m.t > 0.55) {
          m.state = 'swing';
          m.t = 0;
          // 黑雾气浪
          var ang2 = Math.atan2(dyp - 40, dxp);
          C.projs.push({
            x: m.x + m.facing * 16, y: m.y - 56, vx: Math.cos(ang2) * 150, vy: Math.sin(ang2) * 150,
            dmg: 12, color: '#8a5ec4', type: 'dark', life: 1.4, homing: false, pierce: 0, bounce: 0, wide: 0, hitList: [], dead: false, t: 0
          });
          VG.audio.swing();
        }
      } else if (m.state === 'swing') {
        if (m.t > 0.5) { m.state = 'idle'; m.atkIn = 1.9 + Math.random() * 1.3; }
      }
      m.y = Math.max(BAND_TOP - 6, Math.min(BAND_BOT, m.y));
    
    }

    // 投射物
    for (var p = C.projs.length - 1; p >= 0; p--) {
      var pr = C.projs[p];
      pr.t += dt;
      pr.life -= dt;
      if (pr.homing) {
        var t2 = nearestMonster(P);
        if (t2) {
          var a3 = Math.atan2((t2.y - 50) - pr.y, t2.x - pr.x);
          pr.vx = pr.vx * 0.86 + Math.cos(a3) * 60 * 0.35;
          pr.vy = pr.vy * 0.86 + Math.sin(a3) * 60 * 0.35;
        }
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.type === 'dark') {
        // 打到玩家
        if (Math.abs(pr.x - P.x) < 22 && Math.abs(pr.y - (P.y - 36)) < 34) {
          hurtPlayer(pr.dmg);
          pr.dead = true;
        }
      } else {
        for (var j = 0; j < C.monsters.length; j++) {
          var mj = C.monsters[j];
          if (!mj.alive || pr.dead) continue;
          if (pr.hitList.indexOf(mj.id) >= 0) continue;
          if (Math.abs(pr.x - mj.x) < 26 + (pr.wide || 0) * 0.4 && Math.abs(pr.y - (mj.y - 52)) < 46) {
            pr.hitList.push(mj.id);
            hitMonster(mj, pr.dmg, pr.type === 'wave' ? { heavy: true, knock: 8 } : { knock: 3 });
            if (pr.bounce > 0) {
              pr.bounce--;
              var nt = nearestMonster(P);
              if (nt && nt.id !== mj.id) {
                var a4 = Math.atan2((nt.y - 50) - pr.y, nt.x - pr.x);
                pr.vx = Math.cos(a4) * 240;
                pr.vy = Math.sin(a4) * 240;
                pr.hitList = [mj.id];
              } else pr.dead = true;
            } else if (pr.pierce > 0) pr.pierce--;
            else pr.dead = true;
          }
        }
      }
      if (pr.life <= 0 || pr.x < -20 || pr.x > W + 20 || pr.y < -20 || pr.y > H + 20) pr.dead = true;
      if (pr.dead) C.projs.splice(p, 1);
    }

    // 玩家受击粒子渐变
    if (P.shield > 0 && P.hurt <= 0) { /* 护盾保持 */ }

    // 死亡：不中断体验，重新点燃
    if (P.hp <= 0) {
      P.hp = P.maxHp;
      P.invul = 1.2;
      FX.flashScreen('rgba(255,120,150,.55)', 0.4);
      FX.startRipple(P.x, P.y - 40, 1.0);
      VG.ui.toast('逐火微光再度点燃 · 你重新站了起来', 1600, 'pink');
      VG.audio.ripple();
    }

    // 胜利流程
    if (C.victoryT >= 0) {
      C.victoryT += dt;
      if (C.drop) C.drop.t += dt;
      if (C.victoryT > 2.3 && !C.ended) {
        C.ended = true;
        VG.save.recordClear(C.t, C.cls.id);
        VG.game.enter('treehouse');
      }
    }
  };

  function hurtPlayer(dmg) {
    var P = C.P;
    if (P.invul > 0) return;
    var real = dmg;
    if (P.shield > 0) {
      var absorb = Math.min(P.shield, real);
      P.shield -= absorb;
      real -= absorb;
    }
    P.hp -= real;
    P.hurt = 0.3;
    P.invul = 0.7;
    FX.shakeScreen(3, 0.2);
    FX.flashScreen('rgba(255,80,110,.35)', 0.16);
    FX.burst(P.x, P.y - 40, 10, { color: '#ff8fa8', speedMax: 60 });
    VG.audio.hit(false);
    VG.audio.vibrate(30);
  }

  /* ---------------- 绘制 ---------------- */
  C.draw = function (ctx) {
    if (!C.P) return;
    var P = C.P;
    var bgImg = VG.assets.img['bg:forest'];
    if (bgImg) {
      ctx.imageSmoothingEnabled = true;
      var s = Math.max(W / bgImg.width, H / bgImg.height) * 1.03;
      ctx.drawImage(bgImg, (W - bgImg.width * s) / 2, (H - bgImg.height * s) / 2 + 2, bgImg.width * s, bgImg.height * s);
      ctx.imageSmoothingEnabled = false;
    }

    // 地面雾带
    ctx.save();
    var gb = ctx.createLinearGradient(0, BAND_TOP - 20, 0, H);
    gb.addColorStop(0, 'rgba(40,20,60,0)');
    gb.addColorStop(1, 'rgba(30,12,48,.35)');
    ctx.fillStyle = gb;
    ctx.fillRect(0, BAND_TOP - 20, W, H - BAND_TOP + 20);
    ctx.restore();

    // 黑潮雾气
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 14; i++) {
      var fx = ((i * 79 + C.t * (10 + i % 4 * 6)) % (W + 80)) - 40;
      var fy = 250 + (i % 5) * 18;
      var ga = ctx.createRadialGradient(fx, fy, 0, fx, fy, 46);
      ga.addColorStop(0, 'rgba(120,70,180,.10)');
      ga.addColorStop(1, 'rgba(120,70,180,0)');
      ctx.fillStyle = ga;
      ctx.fillRect(fx - 46, fy - 46, 92, 92);
    }
    ctx.restore();

    // ---- 按 y 排序绘制实体 ----
    var items = [];
    for (var mi = 0; mi < C.monsters.length; mi++) {
      (function (m) {
        items.push({ y: m.y, fn: function () { drawMonster(ctx, m); } });
      })(C.monsters[mi]);
    }
    items.push({ y: P.y, fn: function () { drawPlayer(ctx, P); } });
    items.sort(function (a, b) { return a.y - b.y; });
    for (var k = 0; k < items.length; k++) items[k].fn();

    // 投射物
    for (var p = 0; p < C.projs.length; p++) drawProj(ctx, C.projs[p]);

    // 光柱 / 掉落
    if (C.drop) {
      var dt2 = C.drop;
      var bob = Math.sin(C.t * 3) * 3;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var pg = ctx.createRadialGradient(dt2.x, dt2.y - 10, 0, dt2.x, dt2.y - 10, 40);
      pg.addColorStop(0, 'rgba(255,200,230,.8)');
      pg.addColorStop(1, 'rgba(255,150,200,0)');
      ctx.fillStyle = pg;
      ctx.fillRect(dt2.x - 40, dt2.y - 50, 80, 80);
      ctx.restore();
      // 像素碎片
      ctx.save();
      ctx.translate(dt2.x, dt2.y - 22 + bob);
      ctx.fillStyle = '#ffdfee';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = '#ff9ec8';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    FX.drawWorld(ctx);

    drawHud(ctx);
  };

  function drawPlayer(ctx, P) {
    var spr = VG.save.gender === 'female' ? VG.assets.sprite.travelerFemale : VG.assets.sprite.travelerMale;
    VG.game.shadow(ctx, P.x, P.y, 16);
    ctx.save();
    if (P.invul > 0 && Math.floor(C.t * 20) % 2 === 0) ctx.globalAlpha = 0.6;
    var bob = Math.sin(P.bob) * (P.atkCd > 0 ? 1.2 : 1.8);
    VG.assets.drawAnchor(ctx, spr, P.x, P.y - P.z * 0.35 + bob, P.facing < 0);
    ctx.restore();

    // 护盾
    if (P.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(200,240,255,.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(P.x, P.y - 42, 26, 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawWeapon(ctx, P);

    if (P.hurt > 0) {
      ctx.save();
      ctx.globalAlpha = P.hurt / 0.3 * 0.5;
      ctx.fillStyle = '#ff2e5a';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function drawWeapon(ctx, P) {
    var cid = C.cls.id;
    var swing = P.atkAnim > 0 ? (1 - P.atkAnim / 0.34) : -1;
    var ang = 0.65;
    if (cid === 'phainon') {
      ang = swing >= 0 ? (-0.9 + swing * 1.9) * P.facing : 0.72 * P.facing;
      ctx.save();
      ctx.translate(P.x + P.facing * 9, P.y - 44 - P.z * 0.35);
      ctx.rotate(ang);
      // 剑身：锥形剑尖 + 金属横向渐变（避免看上去像白色木板）
      var bg = ctx.createLinearGradient(-3.4, 0, 3.4, 0);
      bg.addColorStop(0, '#57646e');
      bg.addColorStop(0.18, '#a9bcc8');
      bg.addColorStop(0.5, '#ffffff');
      bg.addColorStop(0.82, '#b5c6d2');
      bg.addColorStop(1, '#414c55');
      ctx.beginPath();
      ctx.moveTo(-2.9, 1);
      ctx.lineTo(-2.2, -28);
      ctx.lineTo(0, -35);
      ctx.lineTo(2.2, -28);
      ctx.lineTo(2.9, 1);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(18,24,30,.85)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // 血槽中线
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.fillRect(-0.35, -27, 0.7, 25);
      // 护手 + 握柄
      ctx.fillStyle = '#8a6a2e';
      ctx.fillRect(-1.5, 2.6, 3, 9);
      ctx.fillStyle = '#c9a24b';
      ctx.fillRect(-5.2, 0.6, 10.4, 2.4);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(-4.6, 1.0, 9.2, 0.7);
      ctx.restore();
      if (swing >= 0 && swing < 0.62) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,226,150,' + (0.85 - swing * 1.2) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(P.x + P.facing * 8, P.y - 40, 34, P.facing > 0 ? -1.1 : Math.PI - 0.5, P.facing > 0 ? 0.9 : Math.PI + 1.1);
        ctx.stroke();
        ctx.restore();
      }
    } else if (cid === 'hyacine') {
      ctx.save();
      ctx.translate(P.x + P.facing * 9, P.y - 38 - P.z * 0.35);
      ctx.rotate(0.24 * P.facing - (swing >= 0 ? swing * 0.7 * P.facing : 0));
      ctx.fillStyle = '#9a6b3f';
      ctx.fillRect(-1.2, -18, 2.4, 34);
      ctx.fillStyle = '#c99a63';
      ctx.fillRect(-1.2, -18, 1, 34);
      ctx.fillStyle = 'rgba(255,200,225,.95)';
      ctx.beginPath();
      ctx.arc(0, -20, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var gg = ctx.createRadialGradient(P.x + P.facing * 11, P.y - 58, 0, P.x + P.facing * 11, P.y - 58, 14);
      gg.addColorStop(0, 'rgba(255,190,225,.5)');
      gg.addColorStop(1, 'rgba(255,150,200,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(P.x - 4 + P.facing * 11, P.y - 72, 30, 30);
      ctx.restore();
    } else if (cid === 'anaxa') {
      ctx.save();
      ctx.translate(P.x + P.facing * 12, P.y - 40 - P.z * 0.35);
      ctx.scale(P.facing, 1);
      ctx.fillStyle = '#3a4a52';
      ctx.fillRect(-8, -2, 18, 4);
      ctx.fillStyle = '#cf9a4b';
      ctx.fillRect(4, -3, 9, 6);
      ctx.fillStyle = '#4DD0E1';
      ctx.fillRect(12, -2, 3, 4);
      ctx.fillStyle = '#7d6330';
      ctx.fillRect(-10, -3, 4, 6);
      ctx.restore();
      if (P.atkAnim > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var mg = ctx.createRadialGradient(P.x + P.facing * 24, P.y - 40, 0, P.x + P.facing * 24, P.y - 40, 16);
        mg.addColorStop(0, 'rgba(150,240,255,.85)');
        mg.addColorStop(1, 'rgba(60,200,255,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(P.x + P.facing * 24 - 16, P.y - 56, 32, 32);
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.translate(P.x + P.facing * 10, P.y - 36 - P.z * 0.35);
      ctx.rotate((swing >= 0 ? Math.sin(swing * 6) * 0.5 : Math.sin(C.t * 2) * 0.12) * P.facing);
      ctx.fillStyle = '#ffd9a0';
      ctx.fillRect(-2.5, -4, 5, 8);
      ctx.fillStyle = '#fff2d0';
      ctx.fillRect(-1.5, -8, 3, 4);
      ctx.restore();
    }
  }

  function drawMonster(ctx, m) {
    if (!m.alive && m.dying <= 0) return;
    VG.game.shadow(ctx, m.x, m.y, 24);
    var flash = m.flash > 0;
    ctx.save();
    if (!m.alive) ctx.globalAlpha = Math.max(0, m.dying / 0.7);
    var shake = m.shake > 0 ? Math.sin(C.t * 80) * 3 : 0;
    var spr = flash ? VG.assets.sprite.monster.white : VG.assets.sprite.monster.canvas;
    var scale = 0.98 + (m.state === 'wind' ? Math.sin(m.t * 22) * 0.04 : 0);
    var bob = Math.sin(m.wander * 2) * 1.6;
    var w = spr.width * scale, h = spr.height * scale;
    ctx.save();
    ctx.translate(m.x + shake, m.y + bob);
    ctx.scale(m.facing, 1);
    ctx.drawImage(spr, -w / 2, -h, w, h);
    ctx.restore();
    ctx.restore();

    // 弱点标记
    if (m.mark > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(120,240,255,.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(m.x, m.y - 56, 30 + Math.sin(C.t * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 小血条
    if (m.alive) {
      var bw = 46, bh = 3.2;
      var bx = m.x - bw / 2, by = m.y - 122;
      ctx.fillStyle = 'rgba(6,4,12,.72)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#7d3f6a';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = m.mark > 0 ? '#7df0ff' : '#e0779f';
      ctx.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), bh);
    }

    if (m.state === 'wind') {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(m.t * 24) * 0.3;
      ctx.fillStyle = '#c07ad8';
      ctx.fillRect(m.x - 11, m.y - 132, 22, 4);
      ctx.restore();
    }
  }

  function drawProj(ctx, p) {
    ctx.save();
    if (p.type === 'wave') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(p.x, p.y);
      var g = ctx.createLinearGradient(-30, 0, 30, 0);
      g.addColorStop(0, 'rgba(255,230,160,0)');
      g.addColorStop(0.5, 'rgba(255,236,170,.95)');
      g.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-30, -24, 60, 48);
      ctx.fillStyle = 'rgba(255,255,240,.85)';
      ctx.fillRect(-2, -24, 4, 48);
    } else if (p.type === 'dark') {
      ctx.globalCompositeOperation = 'lighter';
      var dg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16);
      dg.addColorStop(0, 'rgba(190,140,235,.95)');
      dg.addColorStop(1, 'rgba(90,40,140,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(p.x - 16, p.y - 16, 32, 32);
      ctx.fillStyle = '#5a2a86';
      ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
    } else {
      ctx.globalCompositeOperation = 'lighter';
      var g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 11);
      g2.addColorStop(0, p.color);
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(p.x - 11, p.y - 11, 22, 22);
      ctx.fillStyle = '#fff';
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.restore();
  }

  /* HUD */
  function drawHud(ctx) {
    var P = C.P;
    // 血条
    var bw = 116, bh = 8, bx = 14, by = 14;
    ctx.save();
    ctx.fillStyle = 'rgba(4,12,10,.62)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = '#12362e';
    ctx.fillRect(bx, by, bw, bh);
    var hpW = bw * Math.max(0, P.hp / P.maxHp);
    var hg = ctx.createLinearGradient(bx, by, bx + bw, by);
    hg.addColorStop(0, '#57e39f');
    hg.addColorStop(1, '#a8ffd6');
    ctx.fillStyle = hg;
    ctx.fillRect(bx, by, hpW, bh);
    if (P.shield > 0) {
      ctx.fillStyle = 'rgba(140,220,255,.85)';
      ctx.fillRect(bx, by - 3, bw * Math.min(1, P.shield / 30), 2);
    }
    ctx.fillStyle = '#d9fff0';
    ctx.font = '9px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(C.cls.name + ' · ' + C.kit.s1Name + ' / ' + C.kit.s2Name, bx, by + bh + 11);
    ctx.restore();

    // 击杀计数
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(240,255,248,.92)';
    ctx.strokeStyle = 'rgba(0,0,0,.6)';
    ctx.lineWidth = 3;
    var txt = '黑潮侵蚀怪  ' + Math.min(3, C.kills) + ' / 3';
    ctx.strokeText(txt, W / 2, 22);
    ctx.fillText(txt, W / 2, 22);
    ctx.restore();

    // 技能冷却条（画布右下，与 DOM 同步）
    var cdItems = [
      { k: 'S1', v: P.cd1, max: C.kit.cd1, c: C.kit.color },
      { k: 'S2', v: P.cd2, max: C.kit.cd2, c: C.kit.color }
    ];
    for (var i = 0; i < cdItems.length; i++) {
      var it = cdItems[i];
      var x = W - 96 + i * 48, y = H - 26;
      ctx.save();
      ctx.fillStyle = 'rgba(4,12,10,.55)';
      ctx.fillRect(x, y, 40, 6);
      ctx.fillStyle = it.v > 0 ? 'rgba(255,255,255,.35)' : it.c;
      ctx.fillRect(x, y, 40 * (it.v > 0 ? 1 - it.v / it.max : 1), 6);
      ctx.fillStyle = 'rgba(220,255,240,.8)';
      ctx.font = '8px "Microsoft YaHei", sans-serif';
      ctx.fillText(it.k, x + 2, y - 3);
      ctx.restore();
    }
  }
})();
