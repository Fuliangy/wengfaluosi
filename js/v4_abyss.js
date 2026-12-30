/* 《翁法罗斯战记 V2.4》无尽极境深渊系统（6 种独立地形模板 + 8 怪 + 3 多阶段 Boss + 每 5 层休整 + 个人纪录碑）
 * 严格遵循全局统一数值核心 VG.balance：
 * - 消耗 1 张深渊挑战券从第 1 层连续闯关，整次共享 3 次药水与无专武 1 次奥义试用
 * - 每 5 层迎来 Boss 战与休整营地（+40% 生命恢复，不重置药水与免费奥义，可查看背包或结算退出）
 * - 第 11 层起连续成长：HP 1.35^(n/5)，ATK 1.20^(n/5)；30 层以上温和加压、永不溢出
 * - 破纪录即时庆祝并写入各职业本地纪念碑
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});

  var TEMPLATES = [
    {
      id: 'ruined_okhema', name: '黑潮废墟 · 奥赫玛残廊', bgKey: 'bg_frontline_far',
      tint: 'rgba(26,12,42,0.28)', width: 1560, portalX: 1290,
      platforms: [{ x: 380, y: 220, w: 136, kind: 'stone' }, { x: 820, y: 196, w: 136, kind: 'stone' }, { x: 1120, y: 220, w: 120, kind: 'stone' }],
      props: [{ x: 160, kind: 'pillar', s: 1.05 }, { x: 640, kind: 'pillar', s: 0.9 }, { x: 1050, kind: 'pillar', s: 1.1 }]
    },
    {
      id: 'sunken_temple', name: '沉没神殿 · 冥火祭廊', bgKey: 'bg_abyss_temple',
      tint: 'rgba(18,22,52,0.24)', width: 1600, portalX: 1330,
      platforms: [{ x: 300, y: 226, w: 136, kind: 'stone' }, { x: 660, y: 190, w: 136, kind: 'stone' }, { x: 1020, y: 226, w: 136, kind: 'stone' }],
      props: [{ x: 220, kind: 'lantern', s: 1.0 }, { x: 540, kind: 'pillar', s: 1.12 }, { x: 900, kind: 'pillar', s: 1.12 }, { x: 1220, kind: 'lantern', s: 1.0 }]
    },
    {
      id: 'shattered_ruins', name: '破碎古代遗迹 · 浮石阶', bgKey: 'bg_forest_far',
      tint: 'rgba(28,16,44,0.36)', width: 1620, portalX: 1350,
      platforms: [{ x: 320, y: 214, w: 118, kind: 'log' }, { x: 560, y: 184, w: 118, kind: 'stone' }, { x: 840, y: 212, w: 118, kind: 'log' }, { x: 1090, y: 190, w: 118, kind: 'stone' }],
      props: [{ x: 180, kind: 'tree', s: 0.92 }, { x: 730, kind: 'pillar', s: 0.96 }, { x: 1240, kind: 'tree', s: 0.95 }]
    },
    {
      id: 'violet_cavern', name: '幽紫结晶洞窟 · 窄巷', bgKey: 'bg_abyss_crystal',
      tint: 'rgba(34,10,50,0.20)', width: 1460, portalX: 1190,
      platforms: [{ x: 420, y: 216, w: 132, kind: 'stone' }, { x: 840, y: 216, w: 132, kind: 'stone' }],
      props: [{ x: 140, kind: 'pillar', s: 1.0 }, { x: 640, kind: 'lantern', s: 1.05 }, { x: 1080, kind: 'pillar', s: 1.0 }]
    },
    {
      id: 'void_bridge', name: '虚空断裂石桥 · 疾风道', bgKey: 'bg_abyss_far',
      tint: 'rgba(14,10,32,0.26)', width: 1740, portalX: 1470,
      platforms: [{ x: 420, y: 230, w: 136, kind: 'stone' }, { x: 760, y: 230, w: 136, kind: 'stone' }, { x: 1100, y: 230, w: 136, kind: 'stone' }],
      props: [{ x: 260, kind: 'lantern', s: 0.95 }, { x: 960, kind: 'lantern', s: 0.95 }]
    },
    {
      id: 'abyss_core', name: '极境深渊核心 · 裁决祭坛', bgKey: 'bg_abyss_crystal',
      tint: 'rgba(20,6,34,0.30)', width: 1520, portalX: 1250,
      platforms: [{ x: 340, y: 214, w: 136, kind: 'stone' }, { x: 960, y: 214, w: 136, kind: 'stone' }],
      props: [{ x: 160, kind: 'pillar', s: 1.15 }, { x: 680, kind: 'lantern', s: 1.1 }, { x: 1180, kind: 'pillar', s: 1.15 }]
    }
  ];

  var BOSS_CYCLE = [
    { type: 'boss_warden', name: '黑潮裂甲裁决官' },
    { type: 'boss_archon', name: '蚀星双刃代行者' },
    { type: 'boss_tyrant', name: '虚空冥炎领主' }
  ];

  var AB = (VG.abyss = {
    active: false,
    floor: 1,
    bestAtStart: 0,
    brokeRecord: false,
    settled: false,
    startTime: 0,
    elapsed: 0,
    bag: { gold: 0, shards: 0, cores: 0, mithril: 0, gears: [], clears: 0 },
    TEMPLATES: TEMPLATES,
    BOSS_CYCLE: BOSS_CYCLE
  });

  function pickBoss(floor) {
    var idx = (Math.floor(floor / 5) - 1) % BOSS_CYCLE.length;
    var b = BOSS_CYCLE[Math.max(0, idx)];
    var tier = Math.floor((floor - 1) / 15) + 1;
    return {
      type: b.type,
      name: tier > 1 ? (b.name + ' · 极境' + tier + '阶') : b.name
    };
  }

  AB.getRecord = function (classId) {
    var s = VG.v11 && VG.v11.s;
    if (!s || !s.abyssRecords) return null;
    return s.abyssRecords[classId || s.classId || 'phainon'] || null;
  };

  AB.buildFloorRoom = function (floor) {
    var sc = VG.balance.getAbyssScaling(floor);
    var isBoss = sc.isBossFloor;
    var tpl = isBoss ? TEMPLATES[5] : TEMPLATES[(floor - 1) % 5];

    var waves = [];
    if (isBoss) {
      var b = pickBoss(floor);
      var escort = (floor >= 10) ? [{ type: floor % 2 === 0 ? 'hexer' : 'summoner', x: 1020, hp: Math.round(sc.mobHp * 0.9), atk: sc.mobAtk, spdMul: sc.spdMul, atkSpdMul: sc.atkSpdMul }] : [];
      waves.push({
        triggerX: 160,
        mobs: [{ type: b.type, name: b.name, x: 820, hp: sc.bossHp, atk: sc.bossAtk, heavyMul: sc.bossHeavyMul, spdMul: sc.spdMul, atkSpdMul: sc.atkSpdMul, isAbyssBoss: true }].concat(escort)
      });
    } else {
      // 混合编队（单波控制在 3~5 只，保证手机性能与战斗节奏）
      var poolA = ['rush', 'assassin', 'shield', 'charger'];
      var poolB = ['caster', 'hexer', 'summoner'];
      var m1 = poolA[(floor * 3) % poolA.length];
      var m2 = poolA[(floor * 3 + 1) % poolA.length];
      var r1 = poolB[floor % poolB.length];
      var w1 = [
        { type: m1, x: 560, hp: sc.mobHp, atk: sc.mobAtk, spdMul: sc.spdMul, atkSpdMul: sc.atkSpdMul },
        { type: m2, x: 700, hp: sc.mobHp, atk: sc.mobAtk, spdMul: sc.spdMul, atkSpdMul: sc.atkSpdMul },
        { type: r1, x: 880, hp: Math.round(sc.mobHp * 0.85), atk: sc.mobAtk, spdMul: sc.spdMul, atkSpdMul: sc.atkSpdMul }
      ];
      waves.push({ triggerX: 150, mobs: w1 });

      // 第 4/6/7/8/9 及更高层加精英波次，控制同屏数量
      if (floor >= 4) {
        var elType = floor >= 8 ? 'elite' : 'charger';
        var w2 = [
          { type: elType, name: floor >= 9 ? '黑潮极境先锋' : undefined, x: 980, hp: floor >= 8 ? sc.eliteHp : Math.round(sc.mobHp * 1.8), atk: floor >= 8 ? sc.eliteAtk : Math.round(sc.mobAtk * 1.25), spdMul: sc.spdMul, atkSpdMul: sc.atkSpdMul },
          { type: poolA[(floor + 2) % poolA.length], x: 1120, hp: sc.mobHp, atk: sc.mobAtk, spdMul: sc.spdMul, atkSpdMul: sc.atkSpdMul }
        ];
        if (floor >= 7) {
          w2.push({ type: poolB[(floor + 1) % poolB.length], x: 1190, hp: Math.round(sc.mobHp * 0.88), atk: sc.mobAtk, spdMul: sc.spdMul, atkSpdMul: sc.atkSpdMul });
        }
        waves.push({ triggerX: 480, mobs: w2 });
      }
    }

    return {
      id: floor,
      isAbyss: true,
      isBossRoom: isBoss,
      templateId: tpl.id,
      bgKey: tpl.bgKey,
      tint: tpl.tint,
      title: '极境深渊 · 第 ' + floor + ' 层',
      subTitle: tpl.name,
      quest: isBoss ? '击败本层深渊首领，开启阶段休整营地' : '肃清本层黑潮守卫，迈向更深层',
      width: tpl.width,
      portalX: tpl.portalX,
      platforms: tpl.platforms,
      props: tpl.props,
      waves: waves
    };
  };

  AB.startRun = function () {
    var s = VG.v11 && VG.v11.s;
    if (!s) return { ok: false, msg: '存档未就绪' };
    if ((s.items.abyss_ticket || 0) < 1) {
      return { ok: false, msg: '需要 1 张【深渊挑战券】！可在奇美拉杂货摊、迷迷拍卖行购买，或刷高级副本掉落。' };
    }
    s.items.abyss_ticket -= 1;
    VG.v11.save();

    var cid = s.classId || 'phainon';
    var rec = AB.getRecord(cid);
    AB.active = true;
    AB.floor = 1;
    AB.bestAtStart = rec ? (rec.bestFloor || 0) : 0;
    AB.brokeRecord = false;
    AB.settled = false;
    AB.elapsed = 0;
    AB.startTime = performance.now();
    AB.bag = { gold: 0, shards: 0, cores: 0, mithril: 0, gears: [], clears: 0 };
    return { ok: true };
  };

  /* 每通过 1 层累计奖励 & 检查个人最高纪录 */
  AB.onFloorCleared = function (floor) {
    var rw = VG.balance.getAbyssFloorReward(floor);
    AB.bag.gold += rw.gold;
    AB.bag.shards += rw.shards;
    AB.bag.cores += rw.cores;
    AB.bag.mithril += rw.mithril;
    AB.bag.clears = Math.max(AB.bag.clears, floor);

    // 概率掉落 4★~5★ 防具（实际写入行囊在 settle 时一次性结算，避免重复领取）
    if (rw.isBoss || (floor >= 3 && Math.random() < 0.25)) {
      var pool = (VG.v2data && VG.v2data.armorPool) || [];
      var eligible = pool.filter(function (a) {
        if (floor >= 15) return a.rarity >= 4.5;
        if (floor >= 8) return a.rarity >= 4;
        return a.rarity >= 3 && a.rarity <= 4.5;
      });
      if (eligible.length) {
        var pick = eligible[Math.floor(Math.random() * eligible.length)];
        AB.bag.gears.push(Object.assign({}, pick, { uid: 'ab_' + floor + '_' + Date.now() }));
      }
    }

    var s = VG.v11 && VG.v11.s;
    var cid = (VG.v2 && VG.v2.classId) || (s && s.classId) || 'phainon';
    var rec = AB.getRecord(cid);
    var prevBest = rec ? (rec.bestFloor || 0) : 0;
    var isNewRecord = floor > prevBest;
    if (isNewRecord && s) {
      if (!s.abyssRecords) s.abyssRecords = {};
      var wp = VG.v11.getEquipped ? VG.v11.getEquipped() : null;
      s.abyssRecords[cid] = {
        bestFloor: floor,
        weaponName: wp ? wp.name : '初始武器',
        weaponPlus: wp ? (wp.plus || 0) : 0,
        duration: Math.round(((performance.now() - AB.startTime) / 1000) * 10) / 10,
        playerName: s.playerName || '旅人',
        date: VG.balance.todayStr()
      };
      VG.v11.save();
      if (!AB.brokeRecord || floor > AB.bestAtStart) {
        AB.brokeRecord = true;
        if (VG.ui && VG.ui.toast) VG.ui.toast('★ 突破个人深渊最高纪录！第 ' + floor + ' 层！', 2600, 'jade');
      }
    }
    return { reward: rw, isNewRecord: isNewRecord, isRestCamp: rw.isBoss };
  };

  /* 结算退出（防重复领取！） */
  AB.settle = function () {
    if (AB.settled) return null;
    AB.settled = true;
    AB.active = false;
    var s = VG.v11 && VG.v11.s;
    if (s) {
      s.coins = (s.coins || 0) + AB.bag.gold;
      s.mats.blacktide_shard = (s.mats.blacktide_shard || 0) + AB.bag.shards;
      s.mats.abyss_core = (s.mats.abyss_core || 0) + AB.bag.cores;
      s.mats.dawn_mithril = (s.mats.dawn_mithril || 0) + AB.bag.mithril;
      if (!s.armors) s.armors = {};
      for (var i = 0; i < AB.bag.gears.length; i++) {
        var g = AB.bag.gears[i];
        var gid = g.id || ('arm_ab_' + i);
        if (!s.armors[gid]) s.armors[gid] = Object.assign({ plus: 0 }, g);
      }
      VG.v11.save();
    }
    var out = Object.assign({ elapsed: (performance.now() - AB.startTime) / 1000, brokeRecord: AB.brokeRecord }, AB.bag);
    return out;
  };
})();
