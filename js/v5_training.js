/* 《翁法罗斯战记 V2.5》奥赫玛演武训练场
 * 零消耗、零奖励、零存档污染：
 * - 不消耗药水/疲劳/复活币/奥义试用次数
 * - 不掉落金币/材料/装备、不写入深渊纪录
 * - 实时统计当前伤害、累计伤害、命中次数、最近 10 秒平均每秒伤害（DPS）
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});

  var TR = (VG.training = {
    active: false,
    DUMMY_MAX_HP: 999999,
    DUMMY_X: 470,
    hits: [],
    totalDmg: 0,
    lastDmg: 0,
    hitCount: 0,
    _uiTimer: 0,
    _clock: 0
  });

  TR.start = function () {
    TR.active = true;
    TR.hits = [];
    TR.totalDmg = 0;
    TR.lastDmg = 0;
    TR.hitCount = 0;
    TR._clock = 0;
    TR._uiTimer = 0;
    TR.syncUI();
  };

  TR.stop = function () {
    TR.active = false;
    TR.hits = [];
  };

  TR.tick = function (dt) {
    if (!TR.active) return;
    TR._clock += dt;
    var cutoff = TR._clock - 10.0;
    while (TR.hits.length && TR.hits[0].t < cutoff) TR.hits.shift();
    TR._uiTimer += dt;
    if (TR._uiTimer >= 0.14) {
      TR._uiTimer = 0;
      TR.syncUI();
    }
  };

  TR.recordHit = function (dmg) {
    if (!TR.active || !dmg || dmg <= 0) return;
    var d = Math.round(dmg);
    TR.lastDmg = d;
    TR.totalDmg += d;
    TR.hitCount += 1;
    TR.hits.push({ t: TR._clock, dmg: d });
    var cutoff = TR._clock - 10.0;
    while (TR.hits.length && TR.hits[0].t < cutoff) TR.hits.shift();
    TR.syncUI();
  };

  TR.getStats = function () {
    var cutoff = TR._clock - 10.0;
    var sum = 0;
    for (var i = 0; i < TR.hits.length; i++) {
      if (TR.hits[i].t >= cutoff) sum += TR.hits[i].dmg;
    }
    return {
      lastDmg: TR.lastDmg,
      totalDmg: TR.totalDmg,
      hitCount: TR.hitCount,
      windowDmg: sum,
      dps10: Math.round(sum / 10.0)
    };
  };

  TR.resetStats = function () {
    TR.hits = [];
    TR.totalDmg = 0;
    TR.lastDmg = 0;
    TR.hitCount = 0;
    TR.syncUI();
    if (VG.ui) VG.ui.toast('已清空伤害统计', 1200, 'jade');
  };

  TR.resetDummy = function () {
    var E = VG.v2;
    if (!E || E.mode !== 'training') return;
    var d = E.mobs && E.mobs[0];
    if (d) {
      d.hp = d.maxHp;
      d.hpTrail = d.maxHp;
      d.x = TR.DUMMY_X;
      d.y = VG.v2data.GROUND_Y;
      d.vx = 0;
      d.vy = 0;
      d.grounded = true;
      d.alive = true;
      d.state = 'idle';
      d.stateT = 0;
      d.weakStacks = 0;
      d.weakT = 0;
      d.slowT = 0;
      d.armor = d.maxArmor || 0;
      d.brokenT = 0;
    }
    if (E.P) {
      E.P.hp = E.P.maxHp;
    }
    E.combo = 0;
    E.comboT = 0;
    if (VG.ui) VG.ui.toast('演武木桩已复位', 1200, 'jade');
  };

  TR.maxRageAndResetCd = function () {
    var E = VG.v2;
    if (!E || E.mode !== 'training' || !E.P) return;
    E.P.rage = 100;
    E.P.cd1 = 0;
    E.P.cd2 = 0;
    E.P.cdDash = 0;
    E.P.ultCd = 0;
    E.P.hp = E.P.maxHp;
    if (VG.sfx) VG.sfx.loot();
    if (VG.ui) VG.ui.toast('演武模式：怒气已满、技能冷却已重置', 1400, 'jade');
  };

  TR.syncUI = function () {
    var fmt = (VG.balance && VG.balance.formatNum) ? VG.balance.formatNum : function (n) { return String(Math.round(n || 0)); };
    var st = TR.getStats();
    var elL = document.getElementById('trLast');
    var elT = document.getElementById('trTotal');
    var elD = document.getElementById('trDps');
    var elH = document.getElementById('trHits');
    if (elL) elL.textContent = fmt(st.lastDmg);
    if (elT) elT.textContent = fmt(st.totalDmg);
    if (elD) elD.textContent = fmt(st.dps10);
    if (elH) elH.textContent = String(st.hitCount);
  };
})();
