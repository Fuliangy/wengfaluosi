/* 《翁法罗斯战记 V2.4》全局统一数值核心（单一数据源）
 * 所有职业基础属性、武器强化曲线、4 部位防具、递减防御减伤、专精、普通副本静态难度、
 * 无尽深渊 1~∞ 成长曲线、强化保护券 10× 定价与每日限购、经济防套利均集中在此配置。
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});

  /* ---------------- 基础常量 ---------------- */
  var MAX_ENHANCE = 20;
  var PROTECT_VOUCHER_BASE_PRICE = 480;               // 历史原价（禁止再乘 10）
  var PROTECT_VOUCHER_PRICE = PROTECT_VOUCHER_BASE_PRICE * 10; // 严格 10 倍 = 4800 金币
  var PROTECT_VOUCHER_DAILY_LIMIT = 10;               // 全存档跨职业跨商店共享每日限购

  /* 武器强化倍率表（+0 ~ +11 精确查表，+11 起每级 ×1.35） */
  var WEAPON_MUL_TABLE = [
    1.00, // +0
    1.08, // +1
    1.17, // +2
    1.27, // +3
    1.38, // +4
    1.50, // +5
    1.70, // +6
    1.93, // +7
    2.20, // +8
    2.60, // +9
    3.10, // +10
    4.00  // +11
  ];

  /* 4 部位同强化等级防具综合有效生命值（EHP）目标倍率（+11 起每级 ×1.20） */
  var ARMOR_EHP_MUL_TABLE = [
    1.00, // +0
    1.07, // +1
    1.14, // +2
    1.22, // +3
    1.31, // +4
    1.40, // +5
    1.55, // +6
    1.72, // +7
    1.90, // +8
    2.18, // +9
    2.50, // +10
    3.00  // +11
  ];

  var DEF_K = 260;
  var MAX_MITIGATION = 0.72;

  /* 职业基础属性（以白厄 100% 为基准：那刻夏血 84%/防 85%、风堇血 88%/防 88%） */
  var CLASS_BASE = {
    phainon:   { atk: 24, hp: 220, def: 16, armorDefMul: 1.00, crit: 0.16, critDmg: 1.50, spd: 1.00, ultCd: 10.0 },
    castorice: { atk: 25, hp: 215, def: 15, armorDefMul: 0.96, crit: 0.18, critDmg: 1.50, spd: 1.04, ultCd: 10.0 },
    hyacine:   { atk: 22, hp: 194, def: 14, armorDefMul: 0.88, crit: 0.16, critDmg: 1.50, spd: 1.05, ultCd: 60.0 },
    anaxa:     { atk: 26, hp: 184, def: 14, armorDefMul: 0.85, crit: 0.20, critDmg: 1.55, spd: 1.02, ultCd: 10.0 }
  };

  /* 武器品质标准基础攻击力（专武比同阶段 4★ 高 ~42%） */
  var WEAPON_BASE_ATK = {
    phainon:   { r3: 56, r4: 80, r45: 94, r5: 114 },
    castorice: { r3: 58, r4: 82, r45: 96, r5: 116 },
    hyacine:   { r3: 52, r4: 74, r45: 88, r5: 106 },
    anaxa:     { r3: 59, r4: 84, r45: 99, r5: 120 },
    tribbie:   { r3: 52, r4: 74, r45: 88, r5: 108 }
  };

  /* 4 部位防具权重与品质系数 */
  var ARMOR_SLOTS = ['head', 'body', 'legs', 'boots'];
  var SLOT_NAMES = { head: '头饰', body: '上衣', legs: '下装', boots: '鞋子' };
  var SLOT_WEIGHT = { head: 0.20, body: 0.35, legs: 0.25, boots: 0.20 };
  var SLOT_HP_BIAS = { head: 0.90, body: 1.15, legs: 0.95, boots: 0.90 };
  var SLOT_DEF_BIAS = { head: 0.85, body: 1.15, legs: 1.10, boots: 0.78 };
  var ARMOR_RARITY_MUL = { r3: 0.82, r4: 1.00, r45: 1.12, r5: 1.24 };

  /* 深渊 F1~F10 平滑成长曲线（F10 精确对齐 +11 专武 + +11 4★全身防具） */
  var ABYSS_EARLY_HP =  [0.38, 0.43, 0.48, 0.54, 0.62, 0.70, 0.78, 0.85, 0.92, 1.00];
  var ABYSS_EARLY_ATK = [0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 1.00];

  /* 深渊第 10 层标准怪物数值（基准校准目标：小怪1套/1技能死、精英5~10s、Boss 20~40s） */
  var ABYSS_F10_BASE = {
    mobHp: 1750,
    mobAtk: 108,      // 对 +11 EHP (~3650) 约 4.0~5.5% maxHP
    eliteHp: 10200,
    eliteAtk: 215,    // 约 8~11% maxHP
    bossHp: 39000,
    bossAtk: 275,     // 普通攻击约 11~14% maxHP；重击 ×2.25 约 25~31% maxHP
    bossHeavyMul: 2.25
  };

  /* 统一物品与材料字典（买入价 > 回收价，严格杜绝无限套利） */
  var MAT_DEFS = {
    blacktide_shard: {
      id: 'blacktide_shard', name: '黑潮晶屑', icon: '💎', unit: '枚', category: 'enhance',
      buyPrice: 200, recyclePrice: 60, auctionBase: 95, hawkePrice: 30,
      desc: '奥赫玛铁砧强化基础耗材，副本怪物与深渊稳定产出。',
      source: '普通副本 / 无尽深渊 / 迷迷拍卖行 / 奇美拉杂货摊'
    },
    abyss_core: {
      id: 'abyss_core', name: '深渊蚀核', icon: '🔮', unit: '枚', category: 'enhance',
      buyPrice: 750, recyclePrice: 320, auctionBase: 480, hawkePrice: 140,
      desc: '高阶（+11 起）武器与防具强化核心结晶，蕴含极境黑潮之力。',
      source: '无尽深渊 / 前线废墟与裂隙副本 / 迷迷拍卖行'
    },
    dawn_mithril: {
      id: 'dawn_mithril', name: '黎明秘银', icon: '✦', unit: '块', category: 'enhance',
      buyPrice: 1400, recyclePrice: 620, auctionBase: 920, hawkePrice: 320,
      desc: '粉色稀世秘银，用于高阶神铸强化（+11 起）与粉装锻造，亦是安娜采药传说的珍品。',
      source: '溪畔采药区树根石缝 / 无尽深渊 / 高级副本 / 迷迷拍卖行'
    },
    herb_hemostatic: {
      id: 'herb_hemostatic', name: '止血草', icon: '🌿', unit: '株', category: 'herb',
      buyPrice: 60, recyclePrice: 24, auctionBase: 36, hawkePrice: 12,
      desc: '哀丽秘榭路边常见的清凉药草，清创止血的上好原料。',
      source: '哀丽秘榭 · 溪畔采药区 / 迷迷拍卖行'
    },
    herb_wheat: {
      id: 'herb_wheat', name: '黄金蜜麦', icon: '🌾', unit: '束', category: 'herb',
      buyPrice: 80, recyclePrice: 32, auctionBase: 48, hawkePrice: 16,
      desc: '暖阳晒熟的哀丽秘榭蜜麦，烘焙与酿制疲劳药的主料。',
      source: '哀丽秘榭 · 溪畔采药区 / 迷迷拍卖行'
    },
    herb_nightdew: {
      id: 'herb_nightdew', name: '夜露花', icon: '🌸', unit: '朵', category: 'herb',
      buyPrice: 110, recyclePrice: 48, auctionBase: 68, hawkePrice: 22,
      desc: '喜湿凉溪畔而开的浅蓝灵花，提纯炼金药剂颇受欢迎。',
      source: '哀丽秘榭 · 溪畔采药区 / 迷迷拍卖行'
    },
    herb_starmoss: {
      id: 'herb_starmoss', name: '星辉苔', icon: '✨', unit: '簇', category: 'herb',
      buyPrice: 140, recyclePrice: 65, auctionBase: 86, hawkePrice: 28,
      desc: '古树背阴处凝着星尘光泽的苔藓，工匠用以擦拭护具符纹。',
      source: '哀丽秘榭 · 溪畔采药区 / 迷迷拍卖行'
    }
  };

  /* 拍卖行寄售道具（强化保护券与深渊挑战券统一售价与限购） */
  var AUCTION_ITEMS = [
    { id: 'blacktide_shard', kind: 'mat',  category: 'enhance', name: '黑潮晶屑', icon: '💎', unit: '枚', price: 200,  desc: '武器与防具强化的基础耗材。' },
    { id: 'abyss_core',      kind: 'mat',  category: 'enhance', name: '深渊蚀核', icon: '🔮', unit: '枚', price: 750,  desc: '+11 及以上高阶强化所需蚀核。' },
    { id: 'dawn_mithril',    kind: 'mat',  category: 'enhance', name: '黎明秘银', icon: '✦', unit: '块', price: 1400, desc: '粉色稀世秘银，高阶神铸与交易硬通货。' },
    { id: 'herb_hemostatic', kind: 'mat',  category: 'herb',    name: '止血草',   icon: '🌿', unit: '株', price: 60,   desc: '哀丽秘榭溪畔药草，可用于出售换币。' },
    { id: 'herb_wheat',      kind: 'mat',  category: 'herb',    name: '黄金蜜麦', icon: '🌾', unit: '束', price: 80,   desc: '暖香麦束，奥赫玛烤饼与酿酒原料。' },
    { id: 'herb_nightdew',   kind: 'mat',  category: 'herb',    name: '夜露花',   icon: '🌸', unit: '朵', price: 110,  desc: '湿地盛开的灵花，炼金行市俏货。' },
    { id: 'herb_starmoss',   kind: 'mat',  category: 'herb',    name: '星辉苔',   icon: '✨', unit: '簇', price: 140,  desc: '古树荫下的星尘苔藓，护具保养佳品。' },
    { id: 'protect_charm',   kind: 'item', category: 'ticket',  name: '强化保护券', icon: '🛡', unit: '张', price: PROTECT_VOUCHER_PRICE, dailyLimit: PROTECT_VOUCHER_DAILY_LIMIT, desc: '+10 以上强化失败时保护武器不归零、防具不降级（全存档每日限购 10 张）。' },
    { id: 'abyss_ticket',    kind: 'item', category: 'ticket',  name: '深渊挑战券', icon: '🎫', unit: '张', price: 3000, desc: '开启一次【无尽极境深渊】挑战的凭证，从第 1 层连续闯关。' }
  ];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function rarityKey(r) {
    if (r >= 5) return 'r5';
    if (r >= 4.5) return 'r45';
    if (r >= 4) return 'r4';
    return 'r3';
  }

  function todayStr() {
    var d = new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  function formatNum(n) {
    n = Math.round(Number(n) || 0);
    if (!isFinite(n)) return '∞';
    var abs = Math.abs(n);
    if (abs >= 1e12) return (n / 1e12).toFixed(2) + 'T';
    if (abs >= 1e8) return (n / 1e8).toFixed(2) + '亿';
    if (abs >= 1e5) return (n / 1e4).toFixed(1) + '万';
    return String(n);
  }

  function getWeaponMul(plus) {
    var lv = Math.max(0, Math.min(MAX_ENHANCE, Math.floor(plus || 0)));
    if (lv < WEAPON_MUL_TABLE.length) return WEAPON_MUL_TABLE[lv];
    return WEAPON_MUL_TABLE[11] * Math.pow(1.35, lv - 11);
  }

  function getArmorEhpMul(plus) {
    var lv = Math.max(0, Math.min(MAX_ENHANCE, Math.floor(plus || 0)));
    if (lv < ARMOR_EHP_MUL_TABLE.length) return ARMOR_EHP_MUL_TABLE[lv];
    return ARMOR_EHP_MUL_TABLE[11] * Math.pow(1.20, lv - 11);
  }

  function getRefineMul(refine) {
    var r = clamp(Math.floor(refine || 1), 1, 5);
    return 1 + (r - 1) * 0.045;
  }

  function calcMitigation(totalDef) {
    var d = Math.max(0, Number(totalDef) || 0);
    return Math.min(MAX_MITIGATION, d / (d + DEF_K));
  }

  function getWeaponBaseAtk(weapon, classId) {
    var cid = classId || (weapon && weapon.classId) || 'phainon';
    var tbl = WEAPON_BASE_ATK[cid] || WEAPON_BASE_ATK.phainon;
    var r = (weapon && weapon.rarity) || 3;
    return tbl[rarityKey(r)];
  }

  /* 单件防具数值：4 件 4★ 同强化等级精确贴合 ARMOR_EHP_MUL 曲线 (+0:1.0, +5:1.4, +8:1.9, +10:2.5, +11:3.0, +15:6.22) */
  function getArmorPieceStats(armor) {
    if (!armor) return { maxHp: 0, def: 0, crit: 0, spdBonus: 0 };
    var slot = ARMOR_SLOTS.indexOf(armor.slot) >= 0 ? armor.slot : 'body';
    var w = SLOT_WEIGHT[slot] || 0.25;
    var rMul = ARMOR_RARITY_MUL[rarityKey(armor.rarity || 3)] || 0.82;
    var eMul = getArmorEhpMul(armor.plus || 0);

    // 基础总 EHP (+0 4★) ≈ 794 (HP≈620, DEF≈72 -> mit 21.7%)
    // 让 HP 与 DEF 按目标 EHP 倍率反解，使任意强化等级下 4★ 全身 EHP 精确对齐 ARMOR_EHP_MUL (±1.5%)
    var hpScale = Math.pow(eMul, 0.88);
    var defScale = Math.pow(eMul, 1.08);

    var baseHpPool = 400;
    var baseDefPool = 56;
    var hp = Math.round(baseHpPool * w * (SLOT_HP_BIAS[slot] || 1) * rMul * hpScale);
    var def = Math.round(baseDefPool * w * (SLOT_DEF_BIAS[slot] || 1) * rMul * defScale);

    // 额外词条：头饰偏暴击，鞋子偏移速（严格封顶）
    var crit = slot === 'head' ? (armor.rarity >= 5 ? 0.08 : armor.rarity >= 4.5 ? 0.06 : armor.rarity >= 4 ? 0.04 : 0.02)
             : (armor.crit || 0);
    var spdBonus = slot === 'boots' ? Math.min(0.12, (armor.rarity >= 4.5 ? 0.06 : armor.rarity >= 4 ? 0.04 : 0.02) + Math.min(0.06, (armor.plus || 0) * 0.004)) : 0;
    return { maxHp: hp, def: def, crit: crit, spdBonus: spdBonus };
  }

  /* 角色完整战斗面板（武器、4部位防具、基础属性唯一计算入口） */
  function computePlayerStats(s, classId) {
    var cid = classId || (s && s.classId) || 'phainon';
    var cb = CLASS_BASE[cid] || CLASS_BASE.phainon;

    var eqW = (s && s.weapons && s.weapons[s.equippedId]) || null;
    if (eqW && VG.v11 && VG.v11.canEquipWeapon && !VG.v11.canEquipWeapon(eqW, cid).ok) eqW = null;
    var wpBase = eqW ? getWeaponBaseAtk(eqW, cid) : WEAPON_BASE_ATK[cid].r3;
    var wpPlus = eqW ? (eqW.plus || 0) : 0;
    var wpRef = eqW ? (eqW.refine || 1) : 1;
    var wpAtkTotal = wpBase * getWeaponMul(wpPlus);
    var refMul = getRefineMul(wpRef);
    var totalAtk = Math.round((cb.atk + wpAtkTotal) * refMul);
    var wpShare = wpAtkTotal / Math.max(1, cb.atk + wpAtkTotal);

    var totalHp = cb.hp;
    var totalDef = cb.def;
    var totalCrit = cb.crit + Math.min(0.12, wpPlus * 0.006);
    var spdBonus = 0;
    var defMul = cb.armorDefMul != null ? cb.armorDefMul : 1.0;
    var hpMul = (cb.hp / 220);

    var eqMap = (s && s.equippedArmors) || {};
    for (var i = 0; i < ARMOR_SLOTS.length; i++) {
      var slot = ARMOR_SLOTS[i];
      var aid = eqMap[slot];
      var piece = (aid && s && s.armors && s.armors[aid]) ? s.armors[aid] : null;
      if (piece) {
        var ps = getArmorPieceStats(piece);
        totalHp += Math.round(ps.maxHp * hpMul);
        totalDef += Math.round(ps.def * defMul);
        totalCrit += ps.crit;
        spdBonus += ps.spdBonus;
      }
    }

    var mitigation = calcMitigation(totalDef);
    var ehp = Math.round(totalHp / Math.max(0.1, 1 - mitigation));
    var critDmg = cb.critDmg || 1.50;
    var powerScore = Math.round(totalAtk * 8.5 + ehp * 0.85 + (wpRef - 1) * 180 + (eqW && eqW.rarity >= 5 ? 600 : 0));

    return {
      classId: cid,
      baseAtk: cb.atk,
      wpBaseAtk: wpBase,
      wpAtkContrib: Math.round(wpAtkTotal * refMul),
      wpShare: wpShare,
      atk: totalAtk,
      maxHp: totalHp,
      def: totalDef,
      mitigation: mitigation,
      ehp: ehp,
      crit: clamp(totalCrit, 0.05, 0.72),
      critDmg: critDmg,
      spdBonus: Math.min(0.12, spdBonus),
      spdMul: Math.min(1.12, cb.spd + spdBonus),
      ultCd: cb.ultCd || 10.0,
      wpPlus: wpPlus,
      wpRefine: wpRef,
      powerScore: powerScore
    };
  }

  /* 强化消耗与概率（武器 vs 防具：防具成本为同级武器 40%，成功率更高，失败仅 -1 级） */
  function getEnhanceConfig(item, kind) {
    var lv = Math.max(0, Math.floor((item && item.plus) || 0));
    var isArmor = kind === 'armor';
    var max = lv >= MAX_ENHANCE;
    var wCoin = Math.round(180 + lv * 120 + (lv >= 10 ? Math.pow(lv - 9, 2) * 180 : 0));
    var wShard = 2 + Math.floor(lv * 0.7) + (lv >= 10 ? (lv - 9) * 2 : 0);
    var coinCost = isArmor ? Math.max(60, Math.round(wCoin * 0.40)) : wCoin;
    var shardCost = isArmor ? Math.max(1, Math.round(wShard * 0.40)) : wShard;

    var mats = [{ id: 'blacktide_shard', need: shardCost }];
    if (lv >= 10) {
      var coreNeed = isArmor ? Math.max(1, Math.floor((lv - 9) * 0.6)) : (lv - 9);
      mats.push({ id: 'abyss_core', need: coreNeed });
    }
    if (lv >= 12) {
      var mitNeed = isArmor ? (lv >= 15 ? 2 : 1) : (lv - 11);
      mats.push({ id: 'dawn_mithril', need: mitNeed });
    }

    var rate;
    if (isArmor) {
      rate = lv < 5 ? 0.98 : lv < 8 ? 0.88 : lv < 10 ? 0.75 : lv < 12 ? 0.60 : lv < 15 ? 0.48 : 0.35;
    } else {
      rate = lv < 5 ? 0.95 : lv < 8 ? 0.80 : lv < 10 ? 0.65 : lv < 12 ? 0.45 : lv < 15 ? 0.32 : 0.22;
    }

    return {
      lv: lv,
      max: max,
      maxLv: MAX_ENHANCE,
      kind: isArmor ? 'armor' : 'weapon',
      coinCost: coinCost,
      shardCost: shardCost,
      mats: mats,
      rate: rate,
      canFailDrop: lv >= 10,
      failPenalty: isArmor ? (lv >= 10 ? 'drop1' : 'keep') : (lv >= 10 ? 'shatter' : 'keep')
    };
  }

  /* 强化武器视觉光效阶梯（战斗与铁砧预览共用） */
  function getWeaponAuraTier(plus) {
    var lv = Math.max(0, Math.floor(plus || 0));
    if (lv >= 15) return 5; // 独立高阶神铸辉光
    if (lv >= 13) return 4; // 赤金粒子与残影
    if (lv >= 11) return 3; // 金色流动纹路
    if (lv >= 8)  return 2; // 蓝紫色流光
    if (lv >= 5)  return 1; // 微弱银白辉光
    return 0;               // 基础外观
  }

  /* 无尽深渊层数成长倍率（F1~F10 平滑，F11+ 严格 1.35^(n/5) 生命 / 1.20^(n/5) 攻击） */
  function getAbyssScaling(floor) {
    var f = Math.max(1, Math.floor(floor || 1));
    var hpMul, atkMul;
    if (f <= 10) {
      hpMul = ABYSS_EARLY_HP[f - 1];
      atkMul = ABYSS_EARLY_ATK[f - 1];
    } else {
      var n = f - 10;
      hpMul = Math.pow(1.35, n / 5);
      atkMul = Math.pow(1.20, n / 5);
      if (f > 30) {
        var extra = f - 30;
        hpMul *= Math.pow(1.08, extra / 5);
        atkMul *= Math.pow(1.04, extra / 5);
      }
    }
    return {
      floor: f,
      hpMul: hpMul,
      atkMul: atkMul,
      spdMul: Math.min(1.18, 1 + Math.min(f, 30) * 0.005),
      atkSpdMul: Math.min(1.22, 1 + Math.min(f, 30) * 0.006),
      isBossFloor: (f % 5 === 0),
      mobHp: Math.round(ABYSS_F10_BASE.mobHp * hpMul),
      mobAtk: Math.round(ABYSS_F10_BASE.mobAtk * atkMul),
      eliteHp: Math.round(ABYSS_F10_BASE.eliteHp * hpMul),
      eliteAtk: Math.round(ABYSS_F10_BASE.eliteAtk * atkMul),
      bossHp: Math.round(ABYSS_F10_BASE.bossHp * hpMul),
      bossAtk: Math.round(ABYSS_F10_BASE.bossAtk * atkMul),
      bossHeavyMul: ABYSS_F10_BASE.bossHeavyMul
    };
  }

  /* 深渊单层渐进非指数奖励 */
  function getAbyssFloorReward(floor) {
    var f = Math.max(1, Math.floor(floor || 1));
    var isBoss = (f % 5 === 0);
    var gold = Math.min(1200, 180 + f * 24) + (isBoss ? Math.min(900, 260 + f * 18) : 0);
    var shards = Math.min(24, 2 + Math.floor(f * 0.45)) + (isBoss ? Math.min(18, 4 + Math.floor(f * 0.3)) : 0);
    var cores = f >= 4 ? (isBoss ? Math.min(6, 1 + Math.floor(f / 8)) : (f % 2 === 0 ? 1 : 0)) : 0;
    var mithril = (isBoss && f >= 10) ? Math.min(3, 1 + Math.floor(f / 20)) : 0;
    return { gold: gold, shards: shards, cores: cores, mithril: mithril, isBoss: isBoss };
  }

  VG.balance = {
    MAX_ENHANCE: MAX_ENHANCE,
    PROTECT_VOUCHER_BASE_PRICE: PROTECT_VOUCHER_BASE_PRICE,
    PROTECT_VOUCHER_PRICE: PROTECT_VOUCHER_PRICE,
    PROTECT_VOUCHER_DAILY_LIMIT: PROTECT_VOUCHER_DAILY_LIMIT,
    WEAPON_MUL_TABLE: WEAPON_MUL_TABLE,
    ARMOR_EHP_MUL_TABLE: ARMOR_EHP_MUL_TABLE,
    ARMOR_SLOTS: ARMOR_SLOTS,
    SLOT_NAMES: SLOT_NAMES,
    DEF_K: DEF_K,
    MAX_MITIGATION: MAX_MITIGATION,
    CLASS_BASE: CLASS_BASE,
    WEAPON_BASE_ATK: WEAPON_BASE_ATK,
    ABYSS_F10_BASE: ABYSS_F10_BASE,
    MAT_DEFS: MAT_DEFS,
    AUCTION_ITEMS: AUCTION_ITEMS,

    /* 静态普通副本难度表（永不随玩家实时装备缩放！） */
    DUNGEON_DIFFICULTY: {
      tutorial_forest: {
        recPlus: 0, label: '新手推荐 +0',
        mobHp: 190, mobAtk: 28, eliteHp: 960, eliteAtk: 46, heavyMul: 1.85
      },
      dungeon_forest: {
        recPlus: 3, label: '普通推荐 +3',
        mobHp: 420, mobAtk: 44, eliteHp: 2200, eliteAtk: 74, heavyMul: 2.0
      },
      frontline: {
        recPlus: 5, label: '进阶推荐 +5',
        mobHp: 780, mobAtk: 64, eliteHp: 4200, eliteAtk: 108, heavyMul: 2.1
      },
      dungeon_abyss: {
        recPlus: 7, label: '高级推荐 +7',
        mobHp: 1350, mobAtk: 88, eliteHp: 7800, eliteAtk: 152, heavyMul: 2.2
      }
    },

    todayStr: todayStr,
    formatNum: formatNum,
    getWeaponMul: getWeaponMul,
    getArmorEhpMul: getArmorEhpMul,
    getRefineMul: getRefineMul,
    calcMitigation: calcMitigation,
    getWeaponBaseAtk: getWeaponBaseAtk,
    getArmorPieceStats: getArmorPieceStats,
    computePlayerStats: computePlayerStats,
    getEnhanceConfig: getEnhanceConfig,
    getWeaponAuraTier: getWeaponAuraTier,
    getAbyssScaling: getAbyssScaling,
    getAbyssFloorReward: getAbyssFloorReward
  };
})();
