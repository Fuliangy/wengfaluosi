/* 2.5D 伪纵深战斗：八方向走位、y 轴遮挡排序、顿帧、闪白、震屏、伤害飘字、粉色光柱掉装 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var C = (VG.combat = {});
  var FX = VG.fx;
  var W = 640, H = 360;

  var BAND_TOP = 226, BAND_BOT = 322;   // 可行走区 y 62%~90%
  var SPEED = 128;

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
    },
    castorice: {
      color: '#B388FF', glow: 'rgba(179,136,255,.92)',
      cd1: 6.0, cd2: 8.0,
      s1Name: '幽冥花海', s2Name: '骸骨龙息'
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
    C.hitCombo = 0;
    C.hitComboT = 0;
    C.victoryT = -1;
    C.ended = false;
    C.projs = [];
    C.telegraph = [];
    C.nodes = [];
    C.allies = [];
    C.npcs = [];
    C.hazards = [];
    C.loots = [];
    C.abyssPillar = null;
    C.roomGate = false;
    C.chainWin = 0;
    C.slowmo = 0;
    C.squadCd = 0;
    C.stageId = (VG.v11 && VG.v11.currentStage) || 'prologue';
    C.stageCfg = (VG.v11 && VG.v11.getStage(C.stageId)) || null;
    C.room = 1;
    C.totalRooms = (C.stageCfg && C.stageCfg.rooms) || 1;
    C.stageReward = { coins: 0, shards: 0, potions: 0, mithril: 0 };
    C.drop = null;
    C.tipT = 2.6;
    C.P = {
      x: 118, y: 300, z: 0, vz: 0,
      vx: 0, vy: 0,
      hp: 120, maxHp: 120, shield: 0, rage: 0,
      facing: 1, cd1: 0, cd2: 0,
      atkCd: 0, combo: 0, comboT: 0, atkAnim: 0,
      hurt: 0, invul: 0, hop: 0, bob: 0,
      stride: 0, lastStrideHalf: 0, stepSquash: 0, landSquash: 0,
      dashing: false, dashHold: 0, moving: false,
      speedBuff: 0, markTarget: null
    };
    C.spawnRoom(1);
  };

  function makeMob(id, x, y, hp, opt) {
    opt = opt || {};
    var maxArmor = opt.isBoss ? 220 : (opt.isElite ? 90 : 0);
    return {
      id: id, isBoss: !!opt.isBoss, isElite: !!opt.isElite,
      archetype: opt.archetype || (opt.isBoss ? 'boss' : 'normal'),
      name: opt.name || '',
      x: x, y: y, z: 0, vz: 0,
      hp: hp, maxHp: hp, hpTrail: hp,
      armor: maxArmor, maxArmor: maxArmor, broken: 0,
      state: 'idle', t: 0, stun: 0, atkIn: (opt.atkIn != null ? opt.atkIn : 1.4 + id * 0.45),
      facing: -1, flash: 0, shake: 0,
      hitSlow: 0, mark: 0, dying: 0, phase2: false,
      wander: Math.random() * 6.28, alive: true
    };
  }

  C.spawnRoom = function (roomNum) {
    C.room = roomNum;
    C.roomGate = false;
    C.kills = 0;
    C.monsters = [];
    C.projs = [];
    C.nodes = [];
    C.allies = [];
    C.npcs = [];
    C.hazards = [];
    C.abyssPillar = null;
    C.P.x = 104;
    C.P.y = 286;

    if (C.stageId === 'okhema_town') {
      // 可自由走动的奥赫玛平安主城 + 5 位原著功能 NPC
      C.npcs = [
        { id: 'npc_anvil', name: '⚒ 奥赫玛铁匠', x: 175, y: 248, color: '#ff9d4d', action: 'anvil', say: '火候差一点，下次一定成！' },
        { id: 'npc_shop', name: '🛒 奇美拉摊主', x: 270, y: 296, color: '#8ef2c4', action: 'shop', say: '蜜麦疲劳药热乎着呢♪' },
        { id: 'npc_gacha', name: '✦ 神兵祭坛', x: 365, y: 244, color: '#ffd97a', action: 'gacha', say: '千分之七，今日必出金！' },
        { id: 'npc_auc', name: '⚖ 迷迷拍卖使', x: 455, y: 300, color: '#ffaad4', action: 'auction', say: '迷~ 跨城交割拒绝霍克！' },
        { id: 'npc_qin', name: '🛡 秦什长', x: 530, y: 252, color: '#7df0ff', action: 'stages', say: '左三右二，随我演兵出征！' }
      ];
      C.roomGate = true; // 右侧直接作为出征传送门
      C.targetKills = 999;
      C.totalHp = 100;
    } else if (C.stageId === 'forest_gather') {
      C.npcs = [
        { id: 'npc_anna', name: '🌿 蒙德安娜', x: 148, y: 256, color: '#ffaad4', action: 'anna_gift', gifted: false, say: '树根石缝常出粉色秘银哦~' }
      ];
      var spots = [
        { x: 225, y: 252, kind: 'herb', hp: 2, label: '止血草丛' },
        { x: 345, y: 308, kind: 'herb', hp: 2, label: '止血草丛' },
        { x: 465, y: 244, kind: 'herb', hp: 2, label: '止血草丛' },
        { x: 558, y: 308, kind: 'herb', hp: 2, label: '止血草丛' },
        { x: 286, y: 238, kind: 'ore', hp: 3, label: '泛银光树根' },
        { x: 425, y: 286, kind: 'ore', hp: 3, label: '泛银光树根' },
        { x: 538, y: 254, kind: 'ore', hp: 3, label: '枯树洞石缝' }
      ];
      for (var ni = 0; ni < spots.length; ni++) {
        C.nodes.push(Object.assign({ id: ni, maxHp: spots[ni].hp, alive: true, flash: 0 }, spots[ni]));
      }
      // 放 1 只温和游荡的黑雾小残渣供练手
      C.monsters.push(makeMob(99, 510, 290, 120, { name: '黑雾小残渣', atkIn: 4.0 }));
      C.targetKills = 999;
      C.totalHp = 100;
    } else if (C.stageId === 'dungeon_abyss') {
      C.abyssPillar = { x: 430, y: 276, hp: 260, maxHp: 260, flash: 0, alive: true };
      C.targetKills = 3;
      C.totalHp = 260;
    } else if (C.stageId === 'boss_armored') {
      var allyDefs = [
        { name: '陈三(剑士)', role: 'tank', x: 196, y: 258, color: '#F5C451', cd: 0.7 },
        { name: '新兵(医师)', role: 'heal', x: 138, y: 294, color: '#F48FB1', cd: 2.2 },
        { name: '新兵(术士)', role: 'dps', x: 162, y: 242, color: '#4DD0E1', cd: 1.1 }
      ];
      for (var ai = 0; ai < allyDefs.length; ai++) C.allies.push(Object.assign({ bob: ai }, allyDefs[ai]));
      if (roomNum === 1) {
        C.monsters.push(
          makeMob(0, 380, 246, 260, { archetype: 'rush', name: '黑潮冲锋兵' }),
          makeMob(1, 465, 286, 290, { isElite: true, archetype: 'rush', name: '重甲先遣兵' }),
          makeMob(2, 540, 250, 230, { archetype: 'caster', name: '蚀雾法师' })
        );
        C.targetKills = 3;
      } else {
        C.monsters.push(makeMob(0, 470, 278, 1750, { isBoss: true, name: '裂甲黑潮重甲头目', atkIn: 1.4 }));
        C.targetKills = 1;
        VG.ui.toast('已踏入深渊祭坛！裂甲黑潮重甲头目（霸体护甲）现身！', 2400, 'pink');
      }
    } else if (C.stageId === 'frontline') {
      if (roomNum === 1) {
        C.monsters.push(
          makeMob(0, 370, 244, 240, { archetype: 'rush', name: '黑潮冲锋兵' }),
          makeMob(1, 460, 290, 240, { archetype: 'rush', name: '黑潮冲锋兵' }),
          makeMob(2, 535, 252, 210, { archetype: 'caster', name: '蚀雾法师' })
        );
      } else if (roomNum === 2) {
        C.monsters.push(
          makeMob(0, 360, 240, 250, { archetype: 'rush', name: '黑潮冲锋兵' }),
          makeMob(1, 450, 266, 310, { isElite: true, archetype: 'rush', name: '裂甲精锐' }),
          makeMob(2, 540, 310, 220, { archetype: 'caster', name: '蚀雾法师' }),
          makeMob(3, 520, 244, 220, { archetype: 'caster', name: '蚀雾法师' })
        );
      } else {
        C.monsters.push(
          makeMob(0, 480, 274, 720, { isBoss: true, name: '前线黑潮百夫长', atkIn: 1.2 }),
          makeMob(1, 385, 244, 250, { archetype: 'rush', name: '黑潮冲锋兵' }),
          makeMob(2, 545, 312, 220, { archetype: 'caster', name: '蚀雾法师' })
        );
      }
      C.targetKills = C.monsters.length;
    } else if (C.stageId === 'dungeon_forest') {
      if (roomNum === 1) {
        C.monsters.push(
          makeMob(0, 385, 246, 200, { archetype: 'rush', name: '黑潮冲锋兵' }),
          makeMob(1, 475, 294, 200),
          makeMob(2, 540, 256, 190, { archetype: 'caster', name: '蚀雾法师' })
        );
      } else {
        C.monsters.push(
          makeMob(0, 465, 274, 420, { isElite: true, archetype: 'rush', name: '密林黑潮巡逻长' }),
          makeMob(1, 385, 246, 210, { archetype: 'rush', name: '黑潮冲锋兵' }),
          makeMob(2, 525, 314, 190, { archetype: 'caster', name: '蚀雾法师' })
        );
      }
      C.targetKills = C.monsters.length;
    } else {
      C.monsters.push(makeMob(0, 392, 236, 210), makeMob(1, 536, 272, 210), makeMob(2, 448, 330, 210));
      C.targetKills = 3;
    }
  };

  /* 四人军阵口令（老秦演兵模式） */
  C.squadCommand = function (cmd) {
    if (!C.active || C.stageId !== 'boss_armored' || C.victoryT >= 0) return;
    if (C.squadCd > 0) { VG.ui.toast('军阵口令调息中（' + C.squadCd.toFixed(1) + 's）', 1000); return; }
    C.squadCd = 4.0;
    var P = C.P;
    if (cmd === 'swap') {
      P.invul = Math.max(P.invul, 1.6);
      P.shield = Math.max(P.shield, 45);
      FX.dmg(P.x, P.y - 98, '左三右二·换防！', '#ffe399');
      VG.audio.skill('gold');
    } else if (cmd === 'heal') {
      var h = Math.round(P.maxHp * 0.45);
      P.hp = Math.min(P.maxHp, P.hp + h);
      P.shield = Math.max(P.shield, 35);
      FX.dmg(P.x, P.y - 98, '补盾 +' + h, '#8ef2c4');
      if (VG.v11 && VG.v11.getEquipped().id === 'w_hyacine') FX.spawnPegasus(P.x, P.y);
      VG.audio.skill('pink');
    } else if (cmd === 'focus') {
      for (var i = 0; i < C.monsters.length; i++) {
        if (C.monsters[i].alive) {
          C.monsters[i].mark = 5.0;
          hitMonster(C.monsters[i], 95, { heavy: true, knock: 4 });
        }
      }
      FX.dmg(P.x, P.y - 98, '全队集火破核！', '#7df0ff');
      VG.audio.skill('cyan');
    }
  };

  /* 战斗中快捷饮用止血红药 */
  C.drinkPotion = function () {
    if (!C.active || !C.P || C.victoryT >= 0) return false;
    if (!VG.v11 || (VG.v11.s.items.red_potion || 0) <= 0) {
      VG.ui.toast('背包里没有止血红药了，去安全林地采集或杂货摊购买！', 1800, 'pink');
      return false;
    }
    var P = C.P;
    if (P.hp >= P.maxHp) {
      VG.ui.toast('当前生命已满，无需喝药', 1200);
      return false;
    }
    VG.v11.s.items.red_potion--;
    VG.v11.save();
    var heal = 55;
    P.hp = Math.min(P.maxHp, P.hp + heal);
    FX.dmg(P.x, P.y - 92, '止血红药 +' + heal, '#8ef2c4');
    FX.burst(P.x, P.y - 40, 14, { color: '#ff8aa8', speedMax: 55 });
    VG.audio.warmScale(3);
    return true;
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
    else if (name === 'ult') C.ultimate();
  };

  /* 极境奥义（必须装备本职业五星专武且满怒气按 O 释放！） */
  C.ultimate = function () {
    var P = C.P;
    if (!P) return;
    var cid = C.cls.id;
    var hasSig = VG.v11 && VG.v11.canUseUltimate ? VG.v11.canUseUltimate(cid) : false;
    if (!hasSig) {
      var sigNm = VG.v11 ? VG.v11.getClassSigName(cid) : '本职业五星专武';
      VG.ui.toast('🔒 需先抽到并装备本职业五星专武【' + sigNm + '】，方可解放极境奥义！', 2600, 'pink');
      VG.audio.cooldown();
      return;
    }
    if ((P.rage || 0) < 100) {
      VG.ui.toast('怒气未满（当前 ' + Math.floor(P.rage || 0) + '%），多打连击攒满 100% 按 O 释放极境奥义！', 1600);
      VG.audio.cooldown();
      return;
    }
    P.rage = 0;
    P.invul = 2.2;
    var ultTitles = {
      phainon: '金色黎明 · 负世断潮',
      hyacine: '彩虹天幕 · 晨昏大愈',
      anaxa: '全境解析 · 魔导星轨阵',
      tribbie: '百界齐开 · 漫天星火',
      castorice: '骸骨巨龙 · 死境收割'
    };
    FX.startUltCutin(cid, ultTitles[cid] || '逐火觉醒', C.kit.color);
    FX.startDemo(cid, 1.8);
    VG.audio.fanfare();
    VG.save && VG.save.unlock('ult_awaken');

    if (cid === 'hyacine') {
      P.hp = P.maxHp;
      P.shield = 60;
      FX.spawnPegasus(P.x, P.y);
      FX.dmg(P.x, P.y - 96, '全队满血 · 虹光护盾!', '#8ef2c4');
    }
    // 命中深渊柱或全屏怪物并浮空击飞
    if (C.abyssPillar && C.abyssPillar.alive) damageAbyssPillar(140);
    for (var i = 0; i < C.monsters.length; i++) {
      var m = C.monsters[i];
      if (m.alive) {
        hitMonster(m, cid === 'hyacine' ? 140 : 210, { heavy: true, launch: 195, knock: 20, forceCrit: true });
      }
    }
  };

  function damageAbyssPillar(dmg) {
    var ap = C.abyssPillar;
    if (!ap || !ap.alive) return;
    ap.hp -= dmg;
    ap.flash = 0.16;
    if (VG.v11 && VG.v11.canUseUltimate(C.cls.id)) {
      C.P.rage = Math.min(100, (C.P.rage || 0) + 12);
    }
    FX.slash(ap.x, ap.y - 54, '#e0b0ff', true);
    FX.dmg(ap.x + (Math.random() - 0.5) * 18, ap.y - 108, dmg, '#f3d0ff');
    FX.shakeScreen(4.5, 0.16);
    VG.audio.hit(true);
    if (ap.hp <= 0) {
      ap.alive = false;
      FX.flashScreen('rgba(205,130,255,.72)', 0.35);
      FX.shakeScreen(8, 0.45);
      FX.startPillar(ap.x, ap.y, 1.4);
      VG.audio.fanfare();
      VG.ui.toast('轰！！深渊恶魔柱碎裂！狂暴深渊守护者与重甲头目涌出！', 2800, 'pink');
      C.monsters.push(
        makeMob(0, 355, 246, 360, { isElite: true, name: '深渊裂隙守卫', atkIn: 1.3 }),
        makeMob(1, 520, 308, 360, { isElite: true, name: '深渊裂隙守卫', atkIn: 1.6 }),
        makeMob(2, 465, 274, 1080, { isBoss: true, name: '深渊裂甲重甲首领', atkIn: 1.5 })
      );
      C.targetKills = 3;
    }
  }

  C.attack = function () {
    var P = C.P;
    if (P.atkCd > 0) return;
    // 平安主城 / 采集区 NPC 对话交互检测
    if (C.npcs && C.npcs.length) {
      for (var nci = 0; nci < C.npcs.length; nci++) {
        var npc = C.npcs[nci];
        if (Math.hypot(npc.x - P.x, npc.y - P.y) < 62) {
          P.atkCd = 0.4;
          VG.audio.confirm();
          if (npc.action === 'anna_gift') {
            if (!npc.gifted) {
              npc.gifted = true;
              VG.v11.s.items.red_potion = (VG.v11.s.items.red_potion || 0) + 1;
              VG.v11.save();
              FX.dmg(npc.x, npc.y - 54, '安娜赠药 +1', '#8ef2c4');
              VG.ui.toast('安娜微笑递来一瓶熬好的【止血红药】：“多留意泛银光的枯树根石缝哦！”', 2800, 'jade');
            } else {
              VG.ui.toast('安娜：“采够了就拿去迷迷拍卖行卖，可别卖给门口的霍克呀！”', 2200);
            }
          } else if (VG.v11ui && VG.v11ui.openHubSection) {
            VG.v11ui.openHubSection(npc.action);
          }
          return;
        }
      }
    }
    if (C.stageId === 'okhema_town') {
      VG.ui.toast('走近广场上的 NPC 按【J】即可交互，或向右走进光门出征！', 1600);
      return;
    }
    // 通用空中技：跳跃中按普攻 = 「空中疾风下劈！」
    if (P.z > 6 && C.stageId !== 'forest_gather') {
      P.atkCd = 0.48;
      P.atkAnim = 0.34;
      P.vz = -280;
      FX.shakeScreen(4, 0.18);
      FX.slash(P.x + P.facing * 24, P.y - 26, C.kit.color, true);
      FX.dmg(P.x, P.y - 90, '✦ 空中下劈！', '#ffe399');
      VG.audio.hit(true);
      for (var aiP = 0; aiP < C.monsters.length; aiP++) {
        var am = C.monsters[aiP];
        if (am.alive && Math.abs(am.x - P.x) < 92 && Math.abs(am.y - P.y) < 58) {
          hitMonster(am, 68, { heavy: true, launch: 165, knock: 12 });
        }
      }
      return;
    }
    // 疾跑前冲斩（前冲中按普攻 = 突进重斩 + 击飞！）
    if (P.dashing && C.stageId !== 'forest_gather' && C.stageId !== 'okhema_town') {
      P.dashing = false;
      P.atkCd = 0.42;
      P.atkAnim = 0.34;
      P.vx = P.facing * 240;
      P.vy = 0;
      FX.burst(P.x - P.facing * 18, P.y - 2, 10, { color: 'rgba(215,205,185,.9)', speedMax: 55, lifeMax: 0.35 });
      FX.slash(P.x + P.facing * 26, P.y - 42, C.kit.color, true);
      FX.dmg(P.x, P.y - 88, '前冲斩！', '#ffe38a');
      VG.audio.swing();
      for (var di = 0; di < C.monsters.length; di++) {
        var dm = C.monsters[di];
        if (dm.alive && Math.abs(dm.x - P.x) < 88 && Math.abs(dm.y - P.y) < 46) {
          hitMonster(dm, 62, { heavy: true, launch: 140, knock: 20 });
        }
      }
      return;
    }
    // 安全林地优先检测采集/挖矿点
    if (C.stageId === 'forest_gather' && C.nodes.length) {
      for (var ni = 0; ni < C.nodes.length; ni++) {
        var nd = C.nodes[ni];
        if (!nd.alive) continue;
        if (Math.hypot(nd.x - P.x, nd.y - P.y) < 58) {
          P.atkCd = 0.34;
          P.atkAnim = 0.28;
          nd.hp--;
          nd.flash = 0.16;
          VG.audio.stick();
          FX.burst(nd.x, nd.y - 16, 10, { color: nd.kind === 'ore' ? '#d8e8ff' : '#8ef2c4', speedMax: 55 });
          if (nd.hp <= 0) {
            nd.alive = false;
            if (nd.kind === 'herb') {
              C.stageReward.potions += 2;
              VG.v11.s.items.red_potion = (VG.v11.s.items.red_potion || 0) + 2;
              FX.dmg(nd.x, nd.y - 44, '+2 止血红药', '#8ef2c4');
            } else {
              var pinkHit = Math.random() < 0.34;
              if (pinkHit) {
                C.stageReward.mithril += 1;
                VG.v11.s.mats.dawn_mithril = (VG.v11.s.mats.dawn_mithril || 0) + 1;
                VG.save.unlock('pink_mithril');
                FX.startPillar(nd.x, nd.y, 1.8);
                FX.dmg(nd.x, nd.y - 58, '✦ 粉色【黎明秘银】×1', '#ffaad4');
                VG.audio.fanfare();
                VG.ui.toast('叮！树根石缝闪出耀眼粉光：获得【黎明秘银】×1！', 2600, 'pink');
              } else {
                C.stageReward.shards += 3;
                C.stageReward.coins += 85;
                VG.v11.s.mats.blacktide_shard = (VG.v11.s.mats.blacktide_shard || 0) + 3;
                VG.v11.s.coins += 85;
                FX.dmg(nd.x, nd.y - 44, '+3 黑潮晶屑 +85币', '#d8c2ff');
              }
            }
            VG.v11.save();
            // 检查是否全部采完
            var leftNodes = C.nodes.filter(function (x) { return x.alive; }).length;
            if (leftNodes === 0) {
              VG.v11.s.stats.gatherRuns++;
              VG.v11.save();
              C.victoryT = 0;
              VG.audio.fanfare();
              VG.ui.toast('安全林地满载而归！红药×' + C.stageReward.potions + ' / 晶屑×' + C.stageReward.shards + ' / 黎明秘银×' + C.stageReward.mithril, 2800, 'jade');
            }
          }
          return;
        }
      }
    }
    // 深渊恶魔柱优先受击检测
    if (C.abyssPillar && C.abyssPillar.alive) {
      if (Math.hypot(C.abyssPillar.x - P.x, C.abyssPillar.y - P.y) < 120) {
        P.atkCd = 0.36;
        P.atkAnim = 0.28;
        damageAbyssPillar(48);
        return;
      }
    }
    var cid = C.cls.id;
    P.facing = faceTargetX();
    if (cid === 'castorice') {
      P.combo = (P.combo + 1) % 3;
      P.comboT = 0.75;
      P.atkCd = P.combo === 2 ? 0.46 : 0.30;
      P.atkAnim = P.combo === 2 ? 0.36 : 0.24;
      // 挥镰前踏步 + 脚底踩实扬尘
      P.vx = P.facing * (P.combo === 2 ? 145 : 85);
      P.vy *= 0.2;
      FX.burst(P.x - P.facing * 6, P.y, 4, { color: 'rgba(200,190,175,.75)', speedMax: 26, lifeMax: 0.28 });
      var cdmg = P.combo === 2 ? 56 : 36;
      var hitC = false;
      for (var ci = 0; ci < C.monsters.length; ci++) {
        var cm = C.monsters[ci];
        if (!cm.alive) continue;
        var cdx = (cm.x - P.x) * P.facing;
        if (cdx > -18 && cdx < 68 && Math.abs(cm.y - P.y) < 40) {
          hitC = true;
          hitMonster(cm, cdmg, P.combo === 2 ? { heavy: true, knock: 12 } : { knock: 4 });
        }
      }
      if (hitC) {
        P.hp = Math.min(P.maxHp, P.hp + 4);
        VG.audio.hit(P.combo === 2);
      } else VG.audio.swing();
      FX.burst(P.x + P.facing * 32, P.y - 36, 10, { color: '#c89bff', angle: P.facing > 0 ? 0 : Math.PI, spread: 0.9, speedMax: 65, lifeMax: 0.45 });
      return;
    }
    if (cid === 'phainon') {
      P.combo = (P.combo + 1) % 3;
      P.comboT = 0.75;
      P.atkCd = P.combo === 2 ? 0.46 : 0.29;
      P.atkAnim = P.combo === 2 ? 0.36 : 0.24;
      // 重剑三段斩前踏步踩实
      P.vx = P.facing * (P.combo === 2 ? 155 : 88);
      P.vy *= 0.2;
      FX.burst(P.x - P.facing * 6, P.y, 4, { color: 'rgba(210,198,178,.75)', speedMax: 26, lifeMax: 0.28 });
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
      P.combo = (P.combo + 1) % 3;
      P.atkCd = 0.44;
      P.atkAnim = 0.28;
      if (P.combo === 2) {
        C.shoot(P.x + P.facing * 18, P.y - 42, P.facing * 225, -18, 40, '#ffd0e8', 'orb');
        C.shoot(P.x + P.facing * 18, P.y - 36, P.facing * 225, 18, 40, '#ffe399', 'orb');
      } else {
        C.shoot(P.x + P.facing * 16, P.y - 40, P.facing * 195, 0, 30, '#F48FB1', 'orb');
      }
      VG.audio.swing();
    } else if (cid === 'anaxa') {
      P.combo = (P.combo + 1) % 3;
      P.atkCd = 0.36;
      P.atkAnim = 0.24;
      if (P.combo === 2) {
        C.shoot(P.x + P.facing * 18, P.y - 40, P.facing * 330, 0, 44, '#88f4ff', 'bolt', false, { pierce: 2, bounce: 1 });
      } else {
        C.shoot(P.x + P.facing * 18, P.y - 40, P.facing * 300, 0, 26, '#4DD0E1', 'bolt');
      }
      VG.audio.skill('cyan');
    } else {
      P.combo = (P.combo + 1) % 3;
      P.atkCd = 0.5;
      P.atkAnim = 0.3;
      var cnt = P.combo === 2 ? 4 : 3;
      for (var k = 0; k < cnt; k++) {
        var ang = -0.45 + k * (0.9 / Math.max(1, cnt - 1));
        C.shoot(P.x + P.facing * 18, P.y - 44, P.facing * 165, ang * 65, P.combo === 2 ? 26 : 22, '#FFB27A', 'star', true);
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
    if (C.abyssPillar && C.abyssPillar.alive) damageAbyssPillar(78);
    var cid = C.cls.id;
    P.cd1 = C.kit.cd1;
    C.chainWin = 2.6; // 开启 2.6 秒【U→I 组合技】连携窗口！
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
      if (VG.v11 && VG.v11.getEquipped().id === 'w_hyacine') FX.spawnPegasus(P.x, P.y);
      VG.audio.skill('pink');
    } else if (cid === 'castorice') {
      // 幽冥花海：范围收割 + 减速
      FX.startRipple(P.x, P.y - 24, 1.1);
      FX.burst(P.x, P.y - 24, 28, { color: '#b388ff', speedMax: 110, lifeMax: 0.7 });
      for (var ci2 = 0; ci2 < C.monsters.length; ci2++) {
        var mm2 = C.monsters[ci2];
        if (mm2.alive && Math.abs(mm2.x - P.x) < 130 && Math.abs(mm2.y - P.y) < 76) {
          mm2.hitSlow = 3.5;
          hitMonster(mm2, 74, { heavy: true, knock: 10 });
        }
      }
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
    if (C.abyssPillar && C.abyssPillar.alive) damageAbyssPillar(96);
    var cid = C.cls.id;
    P.cd2 = C.kit.cd2;
    P.facing = faceTargetX();
    var isChain = C.chainWin > 0;
    if (isChain) {
      C.chainWin = 0;
      if (VG.v11 && VG.v11.canUseUltimate(cid)) P.rage = Math.min(100, (P.rage || 0) + 18);
      VG.save && VG.save.unlock('chain_master');
      var chainNames = {
        phainon: '组合技 · 黎明裂空双斩！',
        hyacine: '组合技 · 小伊卡七彩圣雨！',
        anaxa: '组合技 · 真理超载弹幕！',
        tribbie: '组合技 · 双门星爆齐发！',
        castorice: '组合技 · 死境龙焰收割！'
      };
      FX.dmg(P.x, P.y - 108, '✦ ' + (chainNames[cid] || '逐火组合技！'), '#ffd97a');
      FX.flashScreen('rgba(255,220,145,.38)', 0.22);
      FX.shakeScreen(5.5, 0.28);
      VG.audio.fanfare();
    }
    if (cid === 'phainon') {
      C.shoot(P.x + P.facing * 22, P.y - 42, P.facing * 265, 0, isChain ? 96 : 60, '#FFE7A6', 'wave', false, { pierce: 9, wide: isChain ? 64 : 46 });
      if (isChain) {
        C.shoot(P.x + P.facing * 14, P.y - 54, P.facing * 240, 22, 82, '#FFD26A', 'wave', false, { pierce: 9, wide: 56 });
      }
      VG.audio.skill('gold');
      FX.shakeScreen(isChain ? 5 : 2.5, 0.18);
    } else if (cid === 'hyacine') {
      C.rain = { t: 0, dur: isChain ? 5.6 : 4.2, tick: 0, chain: isChain };
      if (isChain || (VG.v11 && VG.v11.getEquipped().id === 'w_hyacine')) FX.spawnPegasus(P.x, P.y);
      if (isChain) P.hp = Math.min(P.maxHp, P.hp + 25);
      VG.audio.skill('pink');
    } else if (cid === 'castorice') {
      C.shoot(P.x + P.facing * 24, P.y - 44, P.facing * 255, 0, isChain ? 132 : 86, '#C49BFF', 'wave', false, { pierce: 9, wide: isChain ? 74 : 58 });
      if (isChain) {
        P.hp = Math.min(P.maxHp, P.hp + 20);
        FX.startRipple(P.x + P.facing * 60, P.y - 30, 1.0);
      }
      FX.burst(P.x + P.facing * 30, P.y - 44, isChain ? 36 : 24, { color: '#9c5cff', speedMax: 130, lifeMax: 0.65 });
      FX.shakeScreen(isChain ? 6 : 4.5, 0.28);
      VG.audio.skill('pink');
    } else if (cid === 'anaxa') {
      var bc = isChain ? 8 : 5;
      for (var i = 0; i < bc; i++) {
        C.shoot(P.x + P.facing * 16, P.y - 44, P.facing * 250, (i - (bc - 1) / 2) * 34, isChain ? 38 : 26, '#66E8FF', 'bolt', false, { bounce: isChain ? 5 : 3 });
      }
      VG.audio.skill('cyan');
    } else {
      C.gate = { t: 0, dur: isChain ? 4.4 : 3.0, tick: 0, x: P.x, y: P.y - 40, chain: isChain };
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

  function spawnLoot(x, y, kind, label, color) {
    C.loots.push({
      x: x, y: y, z: 12,
      vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 35,
      vz: 130 + Math.random() * 60,
      kind: kind, label: label, color: color, life: 12, t: 0
    });
  }

  function hitMonster(m, dmg, o) {
    o = o || {};
    if (!m.alive) return;
    C.hitCombo = (C.hitCombo || 0) + 1;
    C.hitComboT = 2.8;
    if (VG.v11 && VG.v11.canUseUltimate(C.cls.id)) {
      C.P.rage = Math.min(100, (C.P.rage || 0) + (o.heavy ? 11 : 6));
    }
    var bonus = (VG.v11 && C.stageId !== 'prologue') ? VG.v11.getCombatBonus() : { dmgMul: 1, critRate: 0.16 };
    var mul = bonus.dmgMul + Math.min(0.15, C.hitCombo * 0.01);
    if (m.mark > 0) mul += 0.5;
    if (m.z > 6) mul += 0.15; // 浮空追击增伤！

    // 破招 COUNTER!（击中攻击前摇，1.35× 伤害并打断蓄力）
    var isCounter = false;
    if (m.state === 'wind') {
      isCounter = true;
      mul *= 1.35;
      m.state = 'idle';
      m.atkIn = m.isBoss ? 1.5 : 2.0;
      VG.save && VG.save.unlock('counter_master');
      FX.dmg(m.x, m.y - 134 - (m.z || 0), '破招 COUNTER!', '#7df0ff');
    }

    // 暴击 CRIT!
    var isCrit = !!o.forceCrit || Math.random() < (bonus.critRate || 0.16);
    if (isCrit) mul *= 1.6;

    dmg = Math.round(dmg * mul);
    // 五大专武局内专属光效
    var eqId = VG.v11 ? VG.v11.getEquipped().id : '';
    if (eqId === 'w_phainon' && (o.heavy || isCrit)) {
      FX.burst(m.x, m.y - 52, 16, { color: '#ffe38a', speedMax: 100, lifeMax: 0.55 });
    } else if (eqId === 'w_anaxa' && m.mark > 0) {
      FX.burst(m.x, m.y - 54, 12, { color: '#66e8ff', speedMax: 85, lifeMax: 0.45 });
    } else if (eqId === 'w_tribbie' && C.hitCombo % 3 === 0) {
      FX.burst(m.x, m.y - 50, 12, { color: '#ff9d66', speedMax: 90, lifeMax: 0.45 });
    } else if (eqId === 'w_castorice' && (o.heavy || isCrit)) {
      FX.burst(m.x, m.y - 54, 18, { color: '#c49bff', speedMax: 110, lifeMax: 0.6 });
    }

    // 霸体破防 BREAK!（重甲 Boss / 精英拥有金色霸体条）
    if (m.broken > 0) mul *= 1.4;
    if (m.armor > 0) {
      var armDmg = (o.heavy || isCounter || isCrit) ? 45 : 18;
      m.armor = Math.max(0, m.armor - armDmg);
      if (m.armor <= 0) {
        m.broken = 4.5;
        m.stun = 0.9;
        m.state = 'idle';
        FX.dmg(m.x, m.y - 146, '⚡ 破防 BREAK! 易伤', '#ffe38a');
        FX.shakeScreen(6, 0.32);
        VG.audio.fanfare();
      }
    }

    m.hp -= dmg;
    m.flash = 0.16;
    m.shake = 0.24;
    if (!m.armor) m.stun = Math.max(m.stun || 0, o.heavy ? 0.32 : 0.16);
    // 浮空击飞（无霸体时重击/技能挑飞，可浮空追击连招！）
    if (!m.isBoss && m.armor <= 0) {
      var launchV = o.launch || (o.heavy ? 145 : (m.z > 4 ? 75 : 0));
      if (launchV > 0) m.vz = Math.max(m.vz || 0, launchV);
    }
    C.hitstop = (isCrit || isCounter) ? 0.085 : (o.heavy ? 0.07 : 0.048);
    FX.shakeScreen((isCrit || isCounter) ? 4.8 : (o.heavy ? 3.2 : 1.8), 0.14);
    FX.slash(m.x, m.y - 52 - (m.z || 0), isCounter ? '#7df0ff' : isCrit ? '#ff7a7a' : C.kit.color, isCrit || isCounter || o.heavy);
    var txt = isCrit ? ('CRIT ' + dmg + '!') : (m.z > 8 ? ('浮空 ' + dmg) : String(dmg));
    var col = isCrit ? '#ff8e72' : isCounter ? '#7df0ff' : (o.heavy ? '#fff0b8' : '#ffe9a8');
    FX.dmg(m.x + (Math.random() - 0.5) * 18, m.y - 108 - (m.z || 0), txt, col);
    FX.burst(m.x, m.y - 60 - (m.z || 0), (isCrit || o.heavy) ? 18 : 9, { color: isCrit ? '#ffd97a' : 'rgba(200,140,235,.95)', speedMax: isCrit ? 110 : 68, lifeMax: 0.55, g: 45 });
    if (o.knock) m.x = Math.max(70, Math.min(W - 44, m.x + (m.x > C.P.x ? 1 : -1) * (m.isBoss ? o.knock * 0.35 : o.knock)));
    if (m.hp <= 0) killMonster(m);
  }

  function killMonster(m) {
    m.alive = false;
    m.dying = 0.7;
    C.kills++;
    for (var i = 0; i < 30; i++) {
      FX.spawn({ x: m.x + (Math.random() - 0.5) * 40, y: m.y - Math.random() * 90, vx: (Math.random() - 0.5) * 90, vy: -Math.random() * 70, g: 60, life: 0.5 + Math.random() * 0.7, size: 2.5, color: i % 3 ? '#8a5ec4' : '#3d2456' });
    }
    // 地面弹跳掉落物演出
    if (C.stageId !== 'prologue') {
      spawnLoot(m.x, m.y, 'coin', '金币', '#ffd97a');
      spawnLoot(m.x, m.y, 'shard', '晶屑', '#c89bff');
      if (m.isBoss || m.isElite) spawnLoot(m.x, m.y, 'pink', '闪光', '#ffaad4');
    }
    FX.shakeScreen(4.5, 0.28);
    VG.audio.hit(true);
    if (C.kills >= (C.targetKills || 3)) {
      // 清图终结慢动作 FINISH!
      C.slowmo = 0.48;
      FX.dmg(m.x, m.y - 126, '✦ FINISH!', '#ffd97a');
      // 多房间地下城：未到最后房间时点亮右侧「GO ➔ 下一房间」传送光门！
      if (C.room < C.totalRooms) {
        C.roomGate = true;
        VG.audio.warmScale(3);
        VG.ui.toast('房间 ' + C.room + '/' + C.totalRooms + ' 已肃清！向右走进【GO ➔ 光门】进入下一房间！', 2800, 'jade');
        return;
      }
      C.victoryT = 0;
      FX.startPillar(m.x, m.y - 40, 2.2);
      VG.audio.fanfare();
      C.drop = { x: m.x, y: m.y, t: 0 };
      FX.flashScreen('rgba(255,190,225,.75)', 0.3);
      if (C.stageId === 'dungeon_forest' && VG.v11) {
        var dfC = 360 + Math.floor(Math.random() * 120);
        var dfT = Math.random() < 0.45 ? 1 : 0;
        VG.v11.s.coins += dfC;
        VG.v11.s.mats.blacktide_shard += 5;
        if (dfT) VG.v11.s.items.abyss_ticket = (VG.v11.s.items.abyss_ticket || 0) + 1;
        VG.v11.save();
        VG.ui.toast('密林地下城通关！+' + dfC + ' 金币 +5 晶屑' + (dfT ? ' + 🎫深渊挑战券×1！' : '！'), 3000, 'jade');
      } else if (C.stageId === 'frontline' && VG.v11) {
        var cGain = 580 + Math.floor(Math.random() * 160);
        VG.v11.s.coins += cGain;
        VG.v11.s.mats.blacktide_shard += 8;
        VG.v11.s.items.abyss_ticket = (VG.v11.s.items.abyss_ticket || 0) + 1;
        VG.v11.save();
        VG.ui.toast('奥赫玛前线 3 房全通！+' + cGain + ' 金币 +8 晶屑 + 🎫深渊挑战券×1！', 3200, 'jade');
      } else if (C.stageId === 'boss_armored' && VG.v11) {
        var bCoins = 1050 + Math.floor(Math.random() * 300);
        var bMithril = Math.random() < 0.55 ? 1 : 0;
        var bPink = Math.random() < 0.45 ? VG.v11.grantRandomPink() : null;
        VG.v11.s.coins += bCoins;
        VG.v11.s.mats.blacktide_shard += 14;
        if (bMithril) VG.v11.s.mats.dawn_mithril += 1;
        VG.v11.s.stats.bossClears++;
        VG.v11.save();
        VG.save.unlock('boss_clear');
        VG.ui.toast('斩破裂甲重甲首领！+' + bCoins + ' 币 +14 晶屑' + (bMithril ? ' + 粉色黎明秘银' : '') + (bPink ? ' + 封装粉装 ' + bPink.name + '！' : '！'), 3600, 'pink');
      } else if (C.stageId === 'dungeon_abyss' && VG.v11) {
        var abCoins = 820 + Math.floor(Math.random() * 280);
        var abPink = Math.random() < 0.78 ? VG.v11.grantRandomPink() : null;
        var abMithril = Math.random() < 0.65 ? 1 : 0;
        VG.v11.s.coins += abCoins;
        VG.v11.s.mats.blacktide_shard += 16;
        if (abMithril) VG.v11.s.mats.dawn_mithril += 1;
        VG.v11.save();
        VG.save.unlock('abyss_clear');
        FX.startPillar(m.x - 45, m.y - 20, 2.4);
        VG.ui.toast('✦ 深渊柱闪光大爆！+' + abCoins + ' 币 +16 晶屑' + (abPink ? ' + ' + abPink.name : '') + (abMithril ? ' + 粉色【黎明秘银】！' : '！'), 3800, 'pink');
      } else {
        VG.ui.toast(VG.game.manifest.scripts.combat_victory_drop, 2600, 'pink');
      }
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
    if (C.slowmo > 0) {
      C.slowmo -= dt;
      dt *= 0.28;
    }
    if (C.chainWin > 0) C.chainWin -= dt;

    var P = C.P;
    var ax = VG.input.axis.x, ay = VG.input.axis.y;

    // 胜利后仍允许走动与特效
    var canAct = C.victoryT < 0 || C.victoryT < 0.6;

    if (canAct) {
      var len = Math.sqrt(ax * ax + ay * ay);
      // 双击左右或摇杆推满持续 0.24s 触发前冲疾跑
      if (VG.input.dashReq) {
        P.dashing = true;
        P.facing = VG.input.dashReq > 0 ? 1 : -1;
        P.vx = P.facing * 195;
        VG.input.dashReq = 0;
        FX.burst(P.x - P.facing * 10, P.y, 7, { color: 'rgba(220,210,190,.88)', speedMax: 46, lifeMax: 0.34 });
        VG.audio.step && VG.audio.step(true);
      }
      var accel = 1450;
      var brake = 1650;
      if (len > 0.08 && P.atkAnim <= 0) {
        var nx = ax / Math.max(1, len), ny = ay / Math.max(1, len);
        if (Math.abs(ax) > 0.85) {
          P.dashHold = (P.dashHold || 0) + dt;
          if (P.dashHold > 0.24 && !P.dashing) {
            P.dashing = true;
            FX.burst(P.x - P.facing * 10, P.y, 6, { color: 'rgba(220,210,190,.82)', speedMax: 40, lifeMax: 0.3 });
          }
        } else {
          P.dashHold = 0;
        }
        var topSp = SPEED * (P.dashing ? 1.54 : 1) * (P.speedBuff > 0 ? 1.24 : 1);
        var tx = nx * topSp, ty = ny * topSp * 0.72;
        var dvx = tx - P.vx, dvy = ty - P.vy;
        var dvLen = Math.hypot(dvx, dvy);
        var stepV = accel * dt;
        if (dvLen <= stepV) { P.vx = tx; P.vy = ty; }
        else { P.vx += (dvx / dvLen) * stepV; P.vy += (dvy / dvLen) * stepV; }
        if (Math.abs(ax) > 0.15) {
          var newF = ax > 0 ? 1 : -1;
          if (newF !== P.facing && P.dashing && P.z <= 0) {
            // 急转身踏地刹车尘
            FX.burst(P.x + P.facing * 6, P.y, 5, { color: 'rgba(215,205,185,.82)', speedMax: 30, lifeMax: 0.26 });
          }
          P.facing = newF;
        }
        P.moving = true;
        P.stride = (P.stride || 0) + dt * (P.dashing ? 15.5 : 10.5);
        // 每次脚步着地（半周期过零）触发实感压缩、扬尘与低沉脚步音！
        var curHalf = Math.floor(P.stride / Math.PI);
        if (curHalf !== P.lastStrideHalf && P.z <= 0) {
          P.lastStrideHalf = curHalf;
          P.stepSquash = P.dashing ? 0.095 : 0.065;
          if (VG.audio.step) VG.audio.step(P.dashing);
          for (var dk = 0; dk < (P.dashing ? 3 : 2); dk++) {
            FX.spawn({
              x: P.x - P.facing * 5 + (Math.random() - 0.5) * 8,
              y: P.y,
              vx: -P.facing * (P.dashing ? 32 : 14) + (Math.random() - 0.5) * 14,
              vy: -12 - Math.random() * 14,
              g: 38, life: 0.28, size: P.dashing ? 2.5 : 1.9,
              color: 'rgba(215,204,182,.78)'
            });
          }
        }
      } else {
        if (P.dashing && P.atkAnim <= 0 && P.z <= 0) {
          FX.burst(P.x + P.facing * 8, P.y, 5, { color: 'rgba(215,205,185,.8)', speedMax: 28, lifeMax: 0.25 });
        }
        P.moving = false;
        P.dashing = false;
        P.dashHold = 0;
        // 强力地面摩擦急停（攻击前踏惯性迅速刹稳，绝不滑冰！）
        var curV = Math.hypot(P.vx || 0, P.vy || 0);
        var brk = brake * dt;
        if (curV <= brk) { P.vx = 0; P.vy = 0; }
        else { P.vx *= (curV - brk) / curV; P.vy *= (curV - brk) / curV; }
        P.bob += dt * 2.2;
      }
      P.x += (P.vx || 0) * dt;
      P.y += (P.vy || 0) * dt;
      P.x = Math.max(52, Math.min(W - 46, P.x));
      P.y = Math.max(BAND_TOP, Math.min(BAND_BOT, P.y));
    }

    // 跳跃 z 轴（着地触发下蹲压缩 + 落地音效 + 双侧扬尘）
    if (P.hop > 0) {
      P.vz -= 540 * dt;
      P.z += P.vz * dt * 0.1;
      if (P.z <= 0) {
        P.z = 0; P.vz = 0; P.hop = 0;
        P.landSquash = 0.13;
        if (VG.audio.land) VG.audio.land();
        FX.burst(P.x - 8, P.y, 5, { color: 'rgba(220,215,198,.85)', speedMax: 42, lifeMax: 0.34 });
        FX.burst(P.x + 8, P.y, 5, { color: 'rgba(220,215,198,.85)', speedMax: 42, lifeMax: 0.34 });
      }
    }
    if (P.stepSquash > 0) P.stepSquash = Math.max(0, P.stepSquash - dt);
    if (P.landSquash > 0) P.landSquash = Math.max(0, P.landSquash - dt);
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
          if (mm.alive && Math.abs(mm.x - P.x) < 105 && Math.abs(mm.y - P.y) < 62) hitMonster(mm, 92, { heavy: true, launch: 165, knock: 16 });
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

    // 怪物 AI + 浮空重力 + 伤害缓降白血条
    for (var i = 0; i < C.monsters.length; i++) {
      var m = C.monsters[i];
      if (m.flash > 0) m.flash -= dt;
      if (m.shake > 0) m.shake -= dt;
      if (m.mark > 0) m.mark -= dt;
      if (m.hitSlow > 0) m.hitSlow -= dt;
      if (m.stun > 0) m.stun -= dt;
      if (m.broken > 0) {
        m.broken -= dt;
        if (m.broken <= 0 && m.maxArmor > 0) m.armor = m.maxArmor;
      }
      if (m.hpTrail > m.hp) m.hpTrail = Math.max(m.hp, m.hpTrail - m.maxHp * 0.75 * dt);
      if (m.z > 0 || (m.vz || 0) > 0) {
        m.vz = (m.vz || 0) - 460 * dt;
        m.z = (m.z || 0) + m.vz * dt * 0.25;
        if (m.z <= 0) { m.z = 0; m.vz = 0; FX.burst(m.x, m.y, 6, { color: 'rgba(200,180,220,.7)', speedMax: 35, lifeMax: 0.28 }); }
      }
      if (!m.alive) { if (m.dying > 0) m.dying -= dt; continue; }
      if (C.victoryT >= 0 || m.z > 4 || m.stun > 0) continue;

      m.t += dt;
      m.wander += dt;
      var dxp = P.x - m.x, dyp = P.y - m.y;
      var dist = Math.sqrt(dxp * dxp + dyp * dyp);

      if (m.state === 'idle') {
        var baseSp = m.archetype === 'rush' ? 46 : m.archetype === 'caster' ? 28 : 34;
        var mv = (m.hitSlow > 0 ? 0.4 : 1) * baseSp * dt;
        var prefDist = m.archetype === 'caster' ? 195 : 76;
        if (dist > prefDist) {
          m.x += (dxp / (dist || 1)) * mv;
          m.y += (dyp / (dist || 1)) * mv * 0.7;
        } else if (m.archetype === 'caster' && dist < 120) {
          m.x -= (dxp / (dist || 1)) * mv * 0.8;
        } else {
          m.x += Math.sin(m.wander * 1.4) * 6 * dt;
        }
        m.facing = dxp >= 0 ? 1 : -1;
        m.atkIn -= dt;
        var atkRange = m.archetype === 'caster' ? 290 : (m.archetype === 'rush' ? 160 : 120);
        if (m.atkIn <= 0 && dist < atkRange) {
          m.state = 'wind';
          m.t = 0;
        }
      } else if (m.state === 'wind') {
        if (m.isBoss && !m.phase2 && m.hp < m.maxHp * 0.5) {
          m.phase2 = true;
          FX.shakeScreen(6, 0.38);
          FX.flashScreen('rgba(255,60,90,.42)', 0.25);
          FX.dmg(m.x, m.y - 124, '黑雾狂暴！二段变招', '#ff708d');
          VG.ui.toast('秦什长怒喝：“头目狂暴了！盯住右肩，喊【换防】吃刀、远程打断！”', 3000, 'pink');
          VG.audio.hit(true);
        }
        if (m.t > (m.phase2 ? 0.44 : 0.56)) {
          m.state = 'swing';
          m.t = 0;
          if (m.archetype === 'caster') {
            // 蚀雾法师：在玩家脚下生成紫黑红圈预警 → 延迟爆发黑雾柱！
            C.hazards.push({ x: P.x, y: P.y, r: 40, t: 0, dur: 0.88, dmg: 16 });
            VG.audio.skill('pink');
          } else if (m.archetype === 'rush') {
            // 冲锋兵：高速突进扑击！
            var rx = dxp / (dist || 1), ry = dyp / (dist || 1);
            m.x = Math.max(60, Math.min(W - 44, m.x + rx * 68));
            m.y = Math.max(BAND_TOP, Math.min(BAND_BOT, m.y + ry * 36));
            FX.burst(m.x, m.y - 34, 10, { color: '#ff8a70', speedMax: 75, lifeMax: 0.35 });
            if (Math.hypot(P.x - m.x, P.y - m.y) < 48) hurtPlayer(13);
            VG.audio.swing();
          } else {
            // 常规怪 & 重甲 Boss（Boss 同步落红圈 + 三向黑雾）
            var ang2 = Math.atan2(dyp - 40, dxp);
            var spread = m.phase2 ? [-0.28, 0, 0.28] : [0];
            for (var spI = 0; spI < spread.length; spI++) {
              var aS = ang2 + spread[spI];
              C.projs.push({
                x: m.x + m.facing * 16, y: m.y - 56,
                vx: Math.cos(aS) * (m.phase2 ? 175 : 150),
                vy: Math.sin(aS) * (m.phase2 ? 175 : 150),
                dmg: m.isBoss ? 16 : 12, color: m.phase2 ? '#ff4d88' : '#8a5ec4',
                type: 'dark', life: 1.5, homing: false, pierce: 0, bounce: 0, wide: 0, hitList: [], dead: false, t: 0
              });
            }
            if (m.isBoss && Math.random() < 0.6) {
              C.hazards.push({ x: P.x, y: P.y, r: 46, t: 0, dur: 0.92, dmg: 20 });
            }
            VG.audio.swing();
          }
        }
      } else if (m.state === 'swing') {
        if (m.t > 0.48) { m.state = 'idle'; m.atkIn = (m.archetype === 'caster' ? 2.2 : 1.7) + Math.random() * 1.1; }
      }
      m.y = Math.max(BAND_TOP - 6, Math.min(BAND_BOT, m.y));
    }

    // 地面预警红圈爆发（蚀雾法师 / Boss 落雷黑雾柱）
    for (var hi = C.hazards.length - 1; hi >= 0; hi--) {
      var hz = C.hazards[hi];
      hz.t += dt;
      if (hz.t >= hz.dur) {
        FX.burst(hz.x, hz.y - 16, 22, { color: '#d470ff', speedMax: 110, lifeMax: 0.5 });
        FX.shakeScreen(3.5, 0.16);
        VG.audio.hit(false);
        if (Math.hypot(P.x - hz.x, P.y - hz.y) < hz.r) hurtPlayer(hz.dmg);
        C.hazards.splice(hi, 1);
      }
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

    if (C.squadCd > 0) C.squadCd -= dt;
    if (C.hitComboT > 0) {
      C.hitComboT -= dt;
      if (C.hitComboT <= 0) C.hitCombo = 0;
    }
    // AI 军阵队友更新
    if (C.allies.length && C.victoryT < 0) {
      var bossTgt = nearestMonster(P);
      for (var ai2 = 0; ai2 < C.allies.length; ai2++) {
        var al = C.allies[ai2];
        al.bob += dt * 4;
        al.cd -= dt;
        if (bossTgt && al.cd <= 0) {
          if (al.role === 'tank') {
            al.cd = 1.6;
            hitMonster(bossTgt, 26, { knock: 2 });
            FX.burst(bossTgt.x - 24, bossTgt.y - 40, 6, { color: '#F5C451', speedMax: 45 });
          } else if (al.role === 'heal') {
            al.cd = 4.2;
            if (P.hp < P.maxHp) {
              P.hp = Math.min(P.maxHp, P.hp + 16);
              FX.dmg(P.x, P.y - 84, '+16', '#8ef2c4');
            }
          } else {
            al.cd = 1.5;
            C.shoot(al.x + 14, al.y - 36, 260, (bossTgt.y - al.y) * 0.6, 22, '#4DD0E1', 'bolt');
          }
        }
      }
    }

    if (C.abyssPillar && C.abyssPillar.flash > 0) C.abyssPillar.flash -= dt;
    // 右侧切房传送光门检测（GO ➔ 下一房间 / 平安主城出征门）
    if (C.roomGate && P.x > W - 88) {
      if (C.stageId === 'okhema_town' && VG.v11ui && VG.v11ui.openHubSection) {
        VG.v11ui.openHubSection('stages');
        return;
      }
      P.hp = Math.min(P.maxHp, P.hp + 25);
      FX.flashScreen('rgba(140,255,220,.45)', 0.24);
      VG.audio.confirm();
      C.spawnRoom(C.room + 1);
      return;
    }
    // 地面弹跳掉落物物理 & 磁吸拾取
    for (var li = C.loots.length - 1; li >= 0; li--) {
      var lt = C.loots[li];
      lt.t += dt; lt.life -= dt;
      if (lt.z > 0 || lt.vz > 0) {
        lt.vz -= 420 * dt;
        lt.z += lt.vz * dt * 0.28;
        lt.x += lt.vx * dt; lt.y += lt.vy * dt;
        if (lt.z <= 0) { lt.z = 0; lt.vz = 0; lt.vx *= 0.2; lt.vy *= 0.2; }
      } else if (lt.t > 0.35) {
        var dlx = P.x - lt.x, dly = P.y - lt.y;
        var ld = Math.hypot(dlx, dly);
        if (ld < 130 || C.roomGate || C.victoryT >= 0) {
          lt.x += (dlx / (ld || 1)) * 280 * dt;
          lt.y += (dly / (ld || 1)) * 280 * dt;
        }
        if (ld < 24) {
          FX.burst(P.x, P.y - 36, 6, { color: lt.color, speedMax: 45, lifeMax: 0.3 });
          C.loots.splice(li, 1);
          continue;
        }
      }
      if (lt.life <= 0) C.loots.splice(li, 1);
    }

    // 死亡：若带逐火复活币或序章则满血再起
    if (P.hp <= 0) {
      if (C.stageId !== 'prologue' && VG.v11 && VG.v11.s.items.revive_coin > 0) {
        VG.v11.s.items.revive_coin--;
        VG.v11.save();
        VG.ui.toast('🪙 消耗 1 枚逐火复活币，满血再起！（剩余 ' + VG.v11.s.items.revive_coin + '）', 2000, 'jade');
      } else {
        VG.ui.toast('逐火微光再度点燃 · 你重新站了起来', 1600, 'pink');
      }
      P.hp = P.maxHp;
      P.invul = 1.4;
      FX.flashScreen('rgba(255,120,150,.55)', 0.4);
      FX.startRipple(P.x, P.y - 40, 1.0);
      VG.audio.ripple();
    }

    // 胜利流程
    if (C.victoryT >= 0) {
      C.victoryT += dt;
      if (C.drop) C.drop.t += dt;
      if (C.victoryT > 2.1 && !C.ended) {
        C.ended = true;
        VG.save.recordClear(C.t, C.cls.id);
        var oldBar = document.getElementById('squadBar');
        if (oldBar) oldBar.remove();
        if (C.stageId === 'prologue') {
          VG.game.enter('treehouse');
        } else {
          VG.game.enter('okhema', { lineIndex: 99 });
        }
      }
    }
  };

  function hurtPlayer(dmg) {
    var P = C.P;
    if (P.invul > 0) {
      // 跳跃无敌帧擦弹触发【极限闪避 DODGE!】
      if (P.hop > 0) {
        if (VG.v11 && VG.v11.canUseUltimate(C.cls.id)) P.rage = Math.min(100, (P.rage || 0) + 15);
        FX.dmg(P.x, P.y - 96, '极限闪避 DODGE!', '#8ef2c4');
        VG.save && VG.save.unlock('dodge_master');
        VG.audio.warmScale(3);
      }
      return;
    }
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
  function drawShadow(ctx, x, y, w) {
    if (VG.game && typeof VG.game.shadow === 'function') {
      VG.game.shadow(ctx, x, y, w);
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = '#04070a';
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  C.draw = function (ctx) {
    if (!C.P) return;
    var P = C.P;
    var bgKey = 'bg:forest';
    if (C.stageId === 'okhema_town') bgKey = 'bg:okhema';
    else if (C.stageId === 'forest_gather') bgKey = 'bg:safe_camp';
    else if (C.stageId === 'frontline') bgKey = 'bg:frontline';
    else if (C.stageId === 'dungeon_abyss') bgKey = 'bg:abyss';
    else if (C.stageId === 'boss_armored') bgKey = C.room >= 2 ? 'bg:abyss' : 'bg:frontline';
    var bgImg = VG.assets.img[bgKey] || VG.assets.img['bg:forest'];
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

    // 地面预警红圈绘制（蚀雾法师 / Boss 落雷）
    for (var hi2 = 0; hi2 < C.hazards.length; hi2++) {
      var hz2 = C.hazards[hi2];
      var hp2 = Math.min(1, hz2.t / hz2.dur);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 80, 140, .92)';
      ctx.fillStyle = 'rgba(200, 40, 120, ' + (0.15 + hp2 * 0.25) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(hz2.x, hz2.y, hz2.r, hz2.r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(hz2.x, hz2.y, hz2.r * hp2, hz2.r * 0.42 * hp2, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd0e8'; ctx.stroke();
      ctx.restore();
    }

    // ---- 按 y 排序绘制实体 ----
    var items = [];
    // 平安主城 / 采集区可交互像素 NPC
    for (var nci2 = 0; nci2 < C.npcs.length; nci2++) {
      (function (npc) {
        items.push({ y: npc.y, fn: function () {
          drawShadow(ctx, npc.x, npc.y, 14);
          var near = Math.hypot(npc.x - P.x, npc.y - P.y) < 62;
          var nb = Math.sin(C.t * 3 + nci2) * 1.4;
          ctx.save();
          ctx.fillStyle = npc.color;
          ctx.fillRect(npc.x - 9, npc.y - 38 + nb, 18, 24);
          ctx.fillStyle = '#ffe9d6';
          ctx.fillRect(npc.x - 7, npc.y - 49 + nb, 14, 11);
          ctx.fillStyle = near ? '#ffe38a' : '#eafff6';
          ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(npc.name, npc.x, npc.y - 55);
          if (near) {
            ctx.fillStyle = 'rgba(8,24,20,.88)';
            ctx.fillRect(npc.x - 66, npc.y - 82, 132, 20);
            ctx.strokeStyle = '#ffd97a'; ctx.strokeRect(npc.x - 66, npc.y - 82, 132, 20);
            ctx.fillStyle = '#fff2c2';
            ctx.font = '9px "Microsoft YaHei", sans-serif';
            ctx.fillText('[按 J 交互] ' + npc.say.slice(0, 12), npc.x, npc.y - 69);
          }
          ctx.restore();
        } });
      })(C.npcs[nci2]);
    }
    // 安全林地采集点
    for (var ni2 = 0; ni2 < C.nodes.length; ni2++) {
      (function (nd) {
        if (!nd.alive) return;
        items.push({ y: nd.y, fn: function () {
          ctx.save();
          ctx.translate(nd.x, nd.y);
          var glowCol = nd.kind === 'ore' ? 'rgba(255,180,230,.55)' : 'rgba(120,255,190,.45)';
          var ng = ctx.createRadialGradient(0, -10, 2, 0, -10, 24);
          ng.addColorStop(0, glowCol); ng.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = ng; ctx.fillRect(-24, -34, 48, 48);
          if (nd.kind === 'herb') {
            ctx.fillStyle = '#4ad991'; ctx.fillRect(-7, -14, 4, 14); ctx.fillRect(2, -16, 4, 16);
            ctx.fillStyle = '#ff7096'; ctx.fillRect(-8, -18, 6, 5); ctx.fillRect(2, -20, 6, 5);
          } else {
            ctx.fillStyle = '#5c4b40'; ctx.fillRect(-14, -14, 28, 14);
            ctx.fillStyle = '#e5f2ff'; ctx.fillRect(-6, -12, 12, 6);
            ctx.fillStyle = '#ffaad4'; ctx.fillRect(-2, -11, 4, 4);
          }
          ctx.fillStyle = '#eafff6'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(nd.label, 0, -24);
          ctx.restore();
        } });
      })(C.nodes[ni2]);
    }
    // AI 军阵队友
    for (var ai3 = 0; ai3 < C.allies.length; ai3++) {
      (function (al) {
        items.push({ y: al.y, fn: function () {
          drawShadow(ctx, al.x, al.y, 13);
          var by = al.y + Math.sin(al.bob) * 1.5;
          ctx.save();
          ctx.fillStyle = al.color;
          ctx.fillRect(al.x - 8, by - 36, 16, 22);
          ctx.fillStyle = '#f5e6d8';
          ctx.fillRect(al.x - 6, by - 46, 12, 10);
          ctx.fillStyle = '#fff';
          ctx.font = '9px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(al.name, al.x, by - 50);
          ctx.restore();
        } });
      })(C.allies[ai3]);
    }
    // 深渊恶魔柱绘制
    if (C.abyssPillar && C.abyssPillar.alive) {
      items.push({ y: C.abyssPillar.y, fn: function () {
        var ap = C.abyssPillar;
        ctx.save();
        ctx.translate(ap.x, ap.y);
        var ag = ctx.createRadialGradient(0, -56, 8, 0, -56, 62);
        ag.addColorStop(0, 'rgba(215,130,255,.75)');
        ag.addColorStop(1, 'rgba(110,30,180,0)');
        ctx.fillStyle = ag; ctx.fillRect(-62, -118, 124, 124);
        ctx.fillStyle = ap.flash > 0 ? '#ffffff' : '#2f164a';
        ctx.fillRect(-20, -114, 40, 114);
        ctx.strokeStyle = '#e0aaff'; ctx.lineWidth = 2;
        ctx.strokeRect(-20, -114, 40, 114);
        ctx.fillStyle = '#ff6ec7';
        ctx.fillRect(-5, -96, 10, 76);
        // 柱血条
        ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(-34, -128, 68, 6);
        ctx.fillStyle = '#d980ff'; ctx.fillRect(-34, -128, 68 * Math.max(0, ap.hp / ap.maxHp), 6);
        ctx.fillStyle = '#ffe6ff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('深渊恶魔柱（攻破爆装！）', 0, -134);
        ctx.restore();
      } });
    }
    // 地面弹跳掉落物绘制
    for (var li2 = 0; li2 < C.loots.length; li2++) {
      (function (lt) {
        items.push({ y: lt.y, fn: function () {
          ctx.save();
          ctx.translate(lt.x, lt.y - lt.z);
          ctx.fillStyle = lt.color;
          ctx.fillRect(-4, -8, 8, 8);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-2, -6, 3, 3);
          ctx.restore();
        } });
      })(C.loots[li2]);
    }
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

    // 右侧切房传送光门（GO ➔）
    if (C.roomGate) {
      ctx.save();
      var pulse = 0.65 + 0.35 * Math.sin(C.t * 7);
      var gx = W - 44, gy = 278;
      var gr = ctx.createRadialGradient(gx, gy - 26, 6, gx, gy - 26, 48);
      gr.addColorStop(0, 'rgba(130,255,215,' + (0.85 * pulse) + ')');
      gr.addColorStop(1, 'rgba(60,200,160,0)');
      ctx.fillStyle = gr; ctx.fillRect(gx - 48, gy - 74, 96, 96);
      ctx.fillStyle = '#fff5cc';
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GO ➔', gx + Math.sin(C.t * 8) * 5, gy - 54);
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(C.stageId === 'okhema_town' ? '出征地下城' : '下一房间', gx, gy - 38);
      ctx.restore();
    }

    FX.drawWorld(ctx);

    drawHud(ctx);

    // 右上角实时连击 COMBO 计数
    if (C.hitCombo >= 2) {
      ctx.save();
      var scC = C.hitComboT > 2.6 ? 1.18 : 1.0;
      ctx.translate(W - 76, 46);
      ctx.scale(scC, scC);
      ctx.textAlign = 'center';
      ctx.font = 'italic bold 22px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(20, 10, 26, .88)';
      ctx.strokeText(C.hitCombo + ' HIT!', 0, 0);
      ctx.fillStyle = C.hitCombo >= 10 ? '#ffd97a' : '#9af0cf';
      ctx.fillText(C.hitCombo + ' HIT!', 0, 0);
      ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = 'rgba(255,235,200,.85)';
      ctx.fillText('连击增伤 +' + Math.min(15, C.hitCombo) + '%', 0, 13);
      ctx.restore();
    }

    // 1.2 统一顶栏：Boss 巨型血条 / 深渊柱进度 / 安全林地进度
    var activeBoss = null;
    for (var bi = 0; bi < C.monsters.length; bi++) if (C.monsters[bi].alive && C.monsters[bi].isBoss) activeBoss = C.monsters[bi];
    if (activeBoss) {
      var bm = activeBoss;
      var bw = 260, bx = (W - bw) / 2, by = 12;
      ctx.save();
      ctx.fillStyle = 'rgba(12, 8, 18, .82)';
      ctx.fillRect(bx - 4, by - 4, bw + 8, 24);
      ctx.strokeStyle = bm.phase2 ? 'rgba(255, 70, 120, .95)' : 'rgba(255, 110, 130, .75)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bx - 4, by - 4, bw + 8, 24);
      ctx.fillStyle = '#3a1420';
      ctx.fillRect(bx, by + 9, bw, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx, by + 9, bw * Math.max(0, (bm.hpTrail || bm.hp) / bm.maxHp), 8);
      ctx.fillStyle = bm.phase2 ? '#ff2a6d' : '#ff4d6d';
      ctx.fillRect(bx, by + 9, bw * Math.max(0, bm.hp / bm.maxHp), 8);
      ctx.fillStyle = '#ffe5ea';
      ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText((bm.name || '裂甲黑潮重甲头目') + (bm.phase2 ? ' [狂暴]' : '') + '  ' + Math.max(0, Math.ceil(bm.hp)) + ' / ' + bm.maxHp, W / 2, by + 6);
      ctx.restore();
    } else if (C.stageId === 'forest_gather') {
      var rem = C.nodes.filter(function (x) { return x.alive; }).length;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 26, 20, .82)';
      ctx.fillRect(W / 2 - 102, 10, 204, 20);
      ctx.strokeStyle = 'rgba(130, 255, 210, .55)';
      ctx.strokeRect(W / 2 - 102, 10, 204, 20);
      ctx.fillStyle = '#d8fff0';
      ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🌿 平安林地 · 剩余采集点 ' + rem + ' / ' + C.nodes.length, W / 2, 23);
      ctx.restore();
    }
  };

  function drawPlayer(ctx, P) {
    var spr = VG.save.gender === 'female' ? VG.assets.sprite.travelerFemale : VG.assets.sprite.travelerMale;
    // 紧贴脚底的扎实阴影（跳跃时缩小，增强接地实感）
    var shW = Math.max(9, 18 - P.z * 0.14);
    ctx.save();
    ctx.globalAlpha = Math.max(0.24, 0.62 - P.z * 0.008);
    ctx.fillStyle = '#020508';
    ctx.beginPath();
    ctx.ellipse(P.x, P.y + 1, shW, shW * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (!spr) return;
    ctx.save();
    if (P.invul > 0 && Math.floor(C.t * 20) % 2 === 0) ctx.globalAlpha = 0.6;

    // 落地与每步踩实的形变压缩（告别僵硬纸片平移！）
    var sq = (P.landSquash > 0 ? (P.landSquash / 0.13) * 0.14 : 0) + (P.stepSquash > 0 ? (P.stepSquash / 0.095) * 0.06 : 0);
    var sx = 1 + sq * 0.9, sy = 1 - sq;
    if (P.z > 4) { sx = 0.95; sy = 1.05; }
    var lean = P.atkAnim > 0 ? (0.11 * P.facing) : P.dashing ? (0.14 * P.facing) : P.moving ? (0.05 * P.facing) : 0;
    var stepLift = (P.moving && P.z <= 0) ? -Math.abs(Math.sin(P.stride || 0)) * (P.dashing ? 3.2 : 1.8) : 0;

    var cw = spr.w, ch = spr.h;
    var legY = Math.round(ch * 0.72), legH = ch - legY, halfW = Math.round(cw * 0.5);

    ctx.translate(P.x, P.y - P.z * 0.35);
    ctx.scale((P.facing < 0 ? -1 : 1) * sx, sy);

    // 1. 先绘制交替迈步的双腿（下半身 28% 分片摆动，真正迈开步子！）
    var swing = (P.moving && P.z <= 0) ? Math.sin(P.stride || 0) : (P.z > 4 ? 0.55 : 0);
    var ampX = P.dashing ? 6.5 : 4.2;
    var ampY = P.dashing ? 4.2 : 2.6;
    var lDx = swing * ampX, lDy = (P.moving && P.z <= 0) ? -Math.max(0, Math.cos(P.stride || 0)) * ampY : 0;
    var rDx = -swing * ampX, rDy = (P.moving && P.z <= 0) ? -Math.max(0, -Math.cos(P.stride || 0)) * ampY : 0;
    ctx.drawImage(spr.canvas, 0, legY, halfW, legH, -cw / 2 + lDx, -legH + lDy, halfW, legH);
    ctx.drawImage(spr.canvas, halfW, legY, cw - halfW, legH, -cw / 2 + halfW + rDx, -legH + rDy, cw - halfW, legH);

    // 2. 再绘制上半身躯干与斗篷（带前倾冲刺与落地压缩）
    ctx.save();
    ctx.translate(0, -legH + stepLift);
    if (lean) ctx.rotate(lean * (P.facing < 0 ? -1 : 1));
    ctx.drawImage(spr.canvas, 0, 0, cw, legY + 2, -cw / 2, -legY, cw, legY + 2);
    ctx.restore();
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
    } else if (cid === 'castorice') {
      // 冥镰使：紫黑发光巨镰
      ang = swing >= 0 ? (-1.0 + swing * 2.1) * P.facing : 0.48 * P.facing;
      ctx.save();
      ctx.translate(P.x + P.facing * 10, P.y - 42 - P.z * 0.35);
      ctx.rotate(ang);
      ctx.fillStyle = '#4e3b6b';
      ctx.fillRect(-1.4, -30, 2.8, 44);
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(18 * P.facing, -34, 24 * P.facing, -12);
      ctx.quadraticCurveTo(13 * P.facing, -22, 0, -22);
      ctx.closePath();
      ctx.fillStyle = '#d3b2ff';
      ctx.fill();
      ctx.strokeStyle = '#7c4dff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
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
    var airZ = m.z || 0;
    drawShadow(ctx, m.x, m.y, Math.max(10, (m.isBoss ? 32 : 24) - airZ * 0.2));
    var flash = m.flash > 0;
    ctx.save();
    if (!m.alive) ctx.globalAlpha = Math.max(0, m.dying / 0.7);
    var shake = m.shake > 0 ? Math.sin(C.t * 80) * 3 : 0;
    var baseSpr = (m.isBoss && VG.assets.sprite.bossAxe) ? VG.assets.sprite.bossAxe : VG.assets.sprite.monster;
    var spr = flash ? baseSpr.white : baseSpr.canvas;
    var scale = (m.isBoss ? (VG.assets.sprite.bossAxe ? 1.05 : 1.46) : (m.isElite ? 1.12 : 0.96)) + (m.state === 'wind' ? Math.sin(m.t * 22) * 0.05 : 0);
    if (m.isBoss && m.state === 'wind') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,80,95,.85)';
      ctx.fillStyle = 'rgba(255,60,80,.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y - 4, 88, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    var bob = airZ > 0 ? 0 : Math.sin(m.wander * 2) * 1.6;
    var w = spr.width * scale, h = spr.height * scale;
    ctx.save();
    ctx.translate(m.x + shake, m.y + bob - airZ);
    // bossAxe 原图朝左，因此面向左(-1)时不翻转
    var flipX = (m.isBoss && VG.assets.sprite.bossAxe) ? -m.facing : m.facing;
    ctx.scale(flipX, 1);
    ctx.drawImage(spr, -w / 2, -h, w, h);
    ctx.restore();
    ctx.restore();

    // 弱点标记
    if (m.mark > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(120,240,255,.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(m.x, m.y - 56 - airZ, 30 + Math.sin(C.t * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 小血条（带伤害延迟白条）
    if (m.alive && !m.isBoss) {
      var bw = m.isElite ? 56 : 46, bh = 3.8;
      var bx = m.x - bw / 2, by = m.y - 122 - airZ;
      ctx.fillStyle = 'rgba(6,4,12,.78)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#4a203e';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx, by, bw * Math.max(0, (m.hpTrail || m.hp) / m.maxHp), bh);
      ctx.fillStyle = m.mark > 0 ? '#7df0ff' : (m.isElite ? '#ffaa4d' : '#e0779f');
      ctx.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), bh);
    }

    // 霸体金条（Boss / 精英专属）
    if (m.alive && m.maxArmor > 0) {
      var abw = m.isBoss ? 72 : 52, abx = m.x - abw / 2, aby = m.y - (m.isBoss ? 148 : 130) - airZ;
      ctx.fillStyle = 'rgba(0,0,0,.65)';
      ctx.fillRect(abx - 1, aby - 1, abw + 2, 4);
      ctx.fillStyle = m.broken > 0 ? '#7df0ff' : '#ffd97a';
      ctx.fillRect(abx, aby, abw * Math.max(0, m.armor / m.maxArmor), 2.5);
    }
    // 怪物类型徽标（冲锋兵 / 蚀雾法师）
    if (m.alive && !m.isBoss && m.name) {
      ctx.fillStyle = m.archetype === 'caster' ? '#e5b8ff' : m.archetype === 'rush' ? '#ffb399' : '#d8f5ea';
      ctx.font = '8px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.name, m.x, m.y - 126 - airZ);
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
    // 怒气/觉醒槽（仅装备本职业五星专武后解锁！）
    var ultOk = VG.v11 && VG.v11.canUseUltimate(C.cls.id);
    ctx.fillStyle = 'rgba(10,6,18,.75)';
    ctx.fillRect(bx, by + bh + 3, bw, 4);
    if (ultOk) {
      var rPct = Math.max(0, Math.min(1, (P.rage || 0) / 100));
      ctx.fillStyle = rPct >= 1 ? '#ffd97a' : '#c084fc';
      ctx.fillRect(bx, by + bh + 3, bw * rPct, 4);
      ctx.fillStyle = rPct >= 1 ? '#ffe699' : '#d9fff0';
      ctx.font = '9px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(C.cls.name + (rPct >= 1 ? ' · [按 O 放极境奥义!]' : ' · 专武怒气 ' + Math.floor(P.rage || 0) + '%'), bx, by + bh + 18);
    } else {
      ctx.fillStyle = 'rgba(160,175,180,.55)';
      ctx.font = '9px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(C.cls.name + ' · 🔒装备本职专武开奥义', bx, by + bh + 18);
    }
    ctx.restore();

    // 连携窗口高亮提示（放完 U 后 2.6 秒内提示接 I 触发组合技！）
    if (C.chainWin > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 36, 10, .86)';
      ctx.fillRect(W / 2 - 92, H - 56, 184, 20);
      ctx.strokeStyle = '#ffd97a';
      ctx.strokeRect(W / 2 - 92, H - 56, 184, 20);
      ctx.fillStyle = '#fff0b3';
      ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦ 立刻按 [I] 触发专属组合技！(' + C.chainWin.toFixed(1) + 's)', W / 2, H - 43);
      ctx.restore();
    }

    // 房间 / 击杀计数（非 Boss / 非平安采集时显示）
    var hasLiveBoss = C.monsters.some(function (x) { return x.alive && x.isBoss; });
    if (!hasLiveBoss && C.stageId !== 'forest_gather') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = 'rgba(240,255,248,.92)';
      ctx.strokeStyle = 'rgba(0,0,0,.65)';
      ctx.lineWidth = 3;
      var roomTag = C.totalRooms > 1 ? ('房间 ' + C.room + '/' + C.totalRooms + ' · ') : '';
      var txt = C.stageId === 'okhema_town'
        ? '🏛 奥赫玛平安主城 · 走近 NPC 按 [J] 交互'
        : (C.abyssPillar && C.abyssPillar.alive)
        ? '🌀 黑潮深渊裂隙 · 轰碎深渊恶魔柱！'
        : (roomTag + '黑潮清剿  ' + Math.min(C.targetKills || 3, C.kills) + ' / ' + (C.targetKills || 3));
      ctx.strokeText(txt, W / 2, 22);
      ctx.fillText(txt, W / 2, 22);
      ctx.restore();
    }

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
