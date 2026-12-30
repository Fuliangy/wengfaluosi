/* 《翁法罗斯战记 1.1 · 三国首更》核心数值与系统逻辑 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var KEY_V11 = 'valoros.save.v11';

  var EXTRA_BADGES = [
    { id: 'castorice_trial', name: '冥龙初鸣 · 遐蝶' },
    { id: 'pink_mithril', name: '林地粉光 · 黎明秘银' },
    { id: 'boss_clear', name: '军阵破敌 · 重甲头目' },
    { id: 'first_gold', name: '千分之七 · 神兵出金' },
    { id: 'anvil_shatter', name: '火候差一点 · 碎武之痛' },
    { id: 'border_warn', name: '三国边界 · 暂不支持' },
    { id: 'forum_post', name: '梦叶手绘 · 论坛留墨' },
    { id: 'tea_treat', name: '雨前石茶 · 替客结账' },
    { id: 'hawke_busted', name: '酒馆擒奸 · 霍克落荒' },
    { id: 'leaf_mint', name: '三千摩拉 · 击穿倒爷' },
    { id: 'abyss_clear', name: '深渊闪光 · 砸柱爆装' },
    { id: 'counter_master', name: '盯抬手破招 · 破甲熟手' },
    { id: 'ult_awaken', name: '极境奥义 · 黄金觉醒' },
    { id: 'pink_gear', name: '封装粉装 · 欧气爆棚' },
    { id: 'chain_master', name: '逐火连携 · 组合技破敌' },
    { id: 'dodge_master', name: '极限闪避 · 绝境反击' },
    { id: 'town_stroll', name: '奥赫玛漫步 · 平安烟火' }
  ];

    var DEFAULT_STATE = function () {
    return {
      seenNotice: false,
      onboarded: false,       // 完成开场剧情->选职->新手副本->树屋 后设为 true
      playerName: '旅人',
      gender: 'male',         // male | female
      classId: 'phainon',     // phainon | castorice
      reviveCoins: 10,        // 每份新存档唯一发放 10 枚，暂无其他获取途径
      reviveSeeded: true,     // 防止刷新/重入重复发放复活币
      photo: 100,
      fatigue: 100,
      coins: 1200,            // 初始少量盘缠，通关新手本立即奖 6000 金币（=20抽）
      mats: {
        blacktide_shard: 12,
        abyss_core: 0,
        dawn_mithril: 0,
        herb_hemostatic: 0,
        herb_wheat: 0,
        herb_nightdew: 0,
        herb_starmoss: 0
      },
      items: {
        red_potion: 3,
        honey_fatigue: 2,
        revive_coin: 0,       // 旧字段停用，统一走 reviveCoins
        protect_charm: 1,     // 强化保护券（全存档保留，每日跨商店限购 10 张）
        abyss_ticket: 2
      },
      /* 全存档共享每日限购记录（跨职业、跨奇美拉/拍卖行共享） */
      dailyLimits: {
        date: (VG.balance && VG.balance.todayStr ? VG.balance.todayStr() : ''),
        protectVoucherBought: 0
      },
      /* 无尽深渊各职业最高纪录 */
      abyssRecords: {
        phainon: null,
        castorice: null,
        hyacine: null,
        anaxa: null
      },
      /* 各职业独立配装记忆（仅存实体ID，不复制道具）与一次性初始武器发放标记 */
      classLoadouts: {},
      classStarterGranted: {
        phainon: true,
        castorice: true
      },
      /* 音乐、音效与特效画质偏好 */
      settings: {
        bgmOn: true,
        bgmVol: 0.55,
        sfxOn: true,
        sfxVol: 0.85,
        vfxQuality: 'high',
        showDmgNums: true
      },
      /* 未解封的封装粉装（可挂拍卖行高价出售，或滴血绑定装备） */
      sealedPinks: [],
      /* 武器强化与专武库（严格标注 weaponType / classId / allowedClasses / isSignature） */
      weapons: {
        starter: { id: 'starter', name: '新手铁制重剑', weaponType: 'sword', classId: 'phainon', allowedClasses: ['phainon'], isSignature: false, rarity: 3, plus: 0, refine: 1, atk: 56 },
        starter_cas: { id: 'starter_cas', name: '新手幽冥短镰', weaponType: 'scythe', classId: 'castorice', allowedClasses: ['castorice'], isSignature: false, rarity: 3, plus: 0, refine: 1, atk: 58 }
      },
      equippedId: 'starter',
      /* 回收保护锁与通关待确认快照（防刷新/误关软锁） */
      lockedItems: {},
      pendingClear: null,
      /* 4 部位防具库（头饰/上衣/下装/鞋子，掉落可装备强化） */
      armors: {
        arm_head_init:  { id: 'arm_head_init',  slot: 'head',  name: '初行灰布帽',   rarity: 3, plus: 0, desc: '哀丽秘榭旅人的遮风布帽。' },
        arm_cloth:      { id: 'arm_cloth',      slot: 'body',  name: '初行灰布斗篷', rarity: 3, plus: 0, desc: '哀丽秘榭旅人的随身斗篷，虽简陋却能挡风。' },
        arm_legs_init:  { id: 'arm_legs_init',  slot: 'legs',  name: '树屋织纹护腿', rarity: 3, plus: 0, desc: '结实耐穿的粗麻行旅护腿。' },
        arm_boots_init: { id: 'arm_boots_init', slot: 'boots', name: '哀丽秘榭行旅靴', rarity: 3, plus: 0, desc: '轻便的旧皮靴，适合长途林地奔走。' }
      },
      equippedArmorId: 'arm_cloth',
      equippedArmors: {
        head: 'arm_head_init',
        body: 'arm_cloth',
        legs: 'arm_legs_init',
        boots: 'arm_boots_init'
      },
      /* 神兵祈愿保底状态 */
      gacha: {
        targetId: 'w_phainon',
        pity: 0,
        guaranteed: false,
        totalPulls: 0,
        goldCount: 0
      },
      /* 论坛自定义帖子与点赞 */
      userPosts: [],
      likedIds: {},
      stats: {
        shatters: 0,
        bossClears: 0,
        gatherRuns: 0,
        auctionEarned: 0,
        mintedLeaves: 0,
        teaVisits: 0
      }
    };
  };

  var SYS = (VG.v11 = {
    s: DEFAULT_STATE(),
    lastBlacksmithMsg: '“把武器放上铁砧吧，+10 以内稳当得很，+10 以上嘛……嘿嘿。”',
    currentStage: 'prologue', // prologue | forest_gather | frontline | boss_armored

    init: function () {
      // 注册 1.1 扩展徽章
      if (VG.BADGES) {
        var existing = {};
        for (var i = 0; i < VG.BADGES.length; i++) existing[VG.BADGES[i].id] = true;
        for (var j = 0; j < EXTRA_BADGES.length; j++) {
          if (!existing[EXTRA_BADGES[j].id]) VG.BADGES.push(EXTRA_BADGES[j]);
        }
      }
      SYS.load();
      SYS.bindTopGauges();
      SYS.syncGauges();
    },

    load: function () {
      try {
        var raw = localStorage.getItem(KEY_V11);
        if (raw) {
          var o = JSON.parse(raw);
          if (o && typeof o === 'object') {
            var base = DEFAULT_STATE();
            SYS.s = Object.assign(base, o);
            SYS.s.mats = Object.assign(base.mats, o.mats || {});
            SYS.s.items = Object.assign(base.items, o.items || {});
            SYS.s.gacha = Object.assign(base.gacha, o.gacha || {});
            SYS.s.stats = Object.assign(base.stats, o.stats || {});
            SYS.s.weapons = Object.assign(base.weapons, o.weapons || {});
            SYS.s.armors = Object.assign(base.armors, o.armors || {});
            SYS.s.dailyLimits = Object.assign(base.dailyLimits, o.dailyLimits || {});
            SYS.s.abyssRecords = Object.assign(base.abyssRecords, o.abyssRecords || {});
            SYS.s.settings = Object.assign(base.settings, o.settings || {});
            SYS.s.equippedArmors = Object.assign(base.equippedArmors, o.equippedArmors || {});
            SYS.s.classLoadouts = (o.classLoadouts && typeof o.classLoadouts === 'object') ? o.classLoadouts : {};
            SYS.s.classStarterGranted = Object.assign(base.classStarterGranted, o.classStarterGranted || {});
            if (!Array.isArray(SYS.s.userPosts)) SYS.s.userPosts = [];
            if (!Array.isArray(SYS.s.sealedPinks)) SYS.s.sealedPinks = [];
            if (SYS.s.items.abyss_ticket == null) SYS.s.items.abyss_ticket = 2;
            if (!SYS.s.likedIds) SYS.s.likedIds = {};
            if (!SYS.s.lockedItems) SYS.s.lockedItems = {};
            if (SYS.s.pendingClear === undefined) SYS.s.pendingClear = null;
            // 归一化全部历史武器字段（不删除任何道具、不丢失 +plus/refine！）
            for (var wk in SYS.s.weapons) {
              SYS.s.weapons[wk] = SYS.normalizeWeapon(SYS.s.weapons[wk]);
            }
            // 旧防具无损迁移至 4 部位槽位（head/body/legs/boots）
            SYS.migrateArmors(o);
            // 刷新每日限购日期校验
            SYS.syncDailyLimits();
            // 一次性旧存档迁移：复活币严格只发一次（若旧档已有 reviveSeeded 则保留剩余数量！）
            if (!o.reviveSeeded) {
              SYS.s.reviveCoins = 10;
              SYS.s.reviveSeeded = true;
            }
            // 老玩家若已通关过 Boss 或已持有高价值道具，视为已完成新手流程，无需重看开场
            if (o.onboarded == null) {
              var veteran = ((o.stats && o.stats.bossClears > 0) || (o.gacha && o.gacha.totalPulls > 0));
              SYS.s.onboarded = !!veteran;
            }
            // 安全校验当前装备武器是否适配当前职业（不适配时安全卸下留在背包！）
            SYS.sanitizeEquippedWeapon(SYS.s.classId || 'phainon');
          }
        }
      } catch (e) { /* ignore */ }
    },

    save: function () {
      try { localStorage.setItem(KEY_V11, JSON.stringify(SYS.s)); } catch (e) { /* ignore */ }
      SYS.syncGauges();
    },

    bindTopGauges: function () {
      var gp = document.getElementById('gaugePhoto');
      var gf = document.getElementById('gaugeFatigue');
      if (gp && !gp._v11Bound) {
        gp._v11Bound = true;
        gp.addEventListener('pointerdown', function (ev) {
          ev.stopPropagation();
          VG.audio && VG.audio.unlock();
          if (SYS.s.photo >= 100) {
            VG.ui && VG.ui.toast('☀ 浮梦叶已晒满日光，元素力充盈（100%）', 1800, 'jade');
            return;
          }
          SYS.s.photo = Math.min(100, SYS.s.photo + 25);
          SYS.save();
          VG.audio && VG.audio.warmScale(2);
          VG.ui && VG.ui.toast('☀ 挂在腰间晒了会儿太阳，光合蓄能 +25%！', 1800, 'jade');
        });
      }
      if (gf && !gf._v11Bound) {
        gf._v11Bound = true;
        gf.addEventListener('pointerdown', function (ev) {
          ev.stopPropagation();
          VG.audio && VG.audio.unlock();
          if (SYS.s.fatigue < 100 && SYS.s.items.honey_fatigue > 0) {
            SYS.useItem('honey_fatigue');
          } else {
            VG.ui && VG.ui.toast('✧ 当前每日疲劳 ' + SYS.s.fatigue + '%（可在奇美拉杂货摊买蜜麦疲劳药恢复）', 2200);
          }
        });
      }
    },

    syncGauges: function () {
      var pb = document.getElementById('photoBar'), pt = document.getElementById('photoTxt');
      var fb = document.getElementById('fatigueBar'), ft = document.getElementById('fatigueTxt');
      if (pb) pb.style.width = Math.max(0, Math.min(100, SYS.s.photo)) + '%';
      if (pt) pt.textContent = '光合 ' + Math.round(SYS.s.photo) + '%';
      if (fb) fb.style.width = Math.max(0, Math.min(100, SYS.s.fatigue)) + '%';
      if (ft) ft.textContent = '疲劳 ' + Math.round(SYS.s.fatigue) + '%';
    },

    /* ---------------- 职业武器类型统一规范与校验 ---------------- */
    CLASS_NAMES: {
      phainon: '负世剑士',
      castorice: '冥镰使',
      hyacine: '晨昏医师',
      anaxa: '理性术士',
      tribbie: '门径祭司'
    },
    TYPE_NAMES: {
      sword: '剑类',
      scythe: '镰刀类',
      staff: '法杖类',
      gun: '魔导铳类',
      chime: '门铃类'
    },
    TYPE_TO_CLASS: {
      sword: 'phainon',
      scythe: 'castorice',
      staff: 'hyacine',
      gun: 'anaxa',
      chime: 'tribbie'
    },

    /* 将旧存档/抽卡/掉落武器补齐为完整规范结构（不丢失任何字段） */
    normalizeWeapon: function (w) {
      if (!w || !w.id) return w;
      var meta = null;
      if (VG.v11Data) {
        var lists = [VG.v11Data.sigWeapons || [], VG.v11Data.pool4 || [], VG.v11Data.pinkWeapons || []];
        for (var li = 0; li < lists.length && !meta; li++) {
          for (var j = 0; j < lists[li].length; j++) {
            if (lists[li][j].id === w.id) { meta = lists[li][j]; break; }
          }
        }
      }
      var wt = w.weaponType || (meta && meta.weaponType);
      var cid = w.classId || (meta && meta.classId);
      if (!wt) {
        var nm = String(w.name || '');
        if (/镰/.test(nm) || /cas|scythe/i.test(w.id)) wt = 'scythe';
        else if (/杖/.test(nm) || /staff|hyacine|rainbow/i.test(w.id)) wt = 'staff';
        else if (/铳|枪/.test(nm) || /gun|anaxa|rifle/i.test(w.id)) wt = 'gun';
        else if (/铃/.test(nm) || /tribbie|chime/i.test(w.id)) wt = 'chime';
        else wt = 'sword';
      }
      if (!cid) cid = SYS.TYPE_TO_CLASS[wt] || 'phainon';
      w.weaponType = wt;
      w.classId = cid;
      w.allowedClasses = Array.isArray(w.allowedClasses) && w.allowedClasses.length
        ? w.allowedClasses.slice()
        : ((meta && meta.allowedClasses) ? meta.allowedClasses.slice() : [cid]);
      w.isSignature = w.isSignature != null ? !!w.isSignature : ((meta && meta.isSignature != null) ? !!meta.isSignature : (w.rarity >= 5));
      if (!w.ultEffect && meta && meta.ultEffect) w.ultEffect = meta.ultEffect;
      return w;
    },

    /* 统一校验：指定职业是否可以装备该武器（底层强制拦截！） */
    canEquipWeapon: function (weaponOrId, classId) {
      var w = typeof weaponOrId === 'string' ? SYS.s.weapons[weaponOrId] : weaponOrId;
      if (!w) return { ok: false, reason: '行囊中未找到该武器', reqClassId: '', reqClassName: '未知', weaponTypeName: '未知' };
      w = SYS.normalizeWeapon(w);
      var cid = classId || SYS.s.classId || 'phainon';
      var reqCid = w.classId || (w.allowedClasses && w.allowedClasses[0]) || 'phainon';
      var reqName = SYS.CLASS_NAMES[reqCid] || reqCid;
      var wtName = SYS.TYPE_NAMES[w.weaponType] || w.weaponType;
      var ok = w.allowedClasses.indexOf(cid) >= 0;
      return {
        ok: ok,
        reqClassId: reqCid,
        reqClassName: reqName,
        weaponTypeName: wtName,
        reason: ok ? '' : ('当前职业无法装备（适用职业：' + reqName + '）')
      };
    },

    STARTER_DEFS: {
      phainon:   { id: 'starter',     name: '新手铁制重剑', weaponType: 'sword',  classId: 'phainon',   allowedClasses: ['phainon'],   isSignature: false, rarity: 3, plus: 0, refine: 1, atk: 56 },
      castorice: { id: 'starter_cas', name: '新手幽冥短镰', weaponType: 'scythe', classId: 'castorice', allowedClasses: ['castorice'], isSignature: false, rarity: 3, plus: 0, refine: 1, atk: 58 },
      hyacine:   { id: 'starter_hya', name: '新手晨露短杖', weaponType: 'staff',  classId: 'hyacine',   allowedClasses: ['hyacine'],   isSignature: false, rarity: 3, plus: 0, refine: 1, atk: 52 },
      anaxa:     { id: 'starter_ana', name: '新手黄铜魔铳', weaponType: 'gun',    classId: 'anaxa',     allowedClasses: ['anaxa'],     isSignature: false, rarity: 3, plus: 0, refine: 1, atk: 59 }
    },

    /* 一次性发放某职业初始武器（不重复发放、不覆盖已有强化等级） */
    ensureClassStarter: function (classId) {
      var cid = SYS.STARTER_DEFS[classId] ? classId : 'phainon';
      if (!SYS.s.classStarterGranted) SYS.s.classStarterGranted = {};
      var def = SYS.STARTER_DEFS[cid];
      var hasValid = false;
      for (var k in SYS.s.weapons) {
        if (SYS.canEquipWeapon(SYS.s.weapons[k], cid).ok) { hasValid = true; break; }
      }
      if (!SYS.s.weapons[def.id] && (!SYS.s.classStarterGranted[cid] || !hasValid)) {
        SYS.s.weapons[def.id] = SYS.normalizeWeapon(Object.assign({}, def, { allowedClasses: def.allowedClasses.slice() }));
        SYS.s.classStarterGranted[cid] = true;
        return true;
      }
      SYS.s.classStarterGranted[cid] = true;
      return false;
    },

    /* 保存指定职业当前合法配装 ID（绝不复制实体装备） */
    saveClassLoadout: function (classId) {
      var cid = SYS.STARTER_DEFS[classId] ? classId : (SYS.s.classId || 'phainon');
      if (!SYS.s.classLoadouts) SYS.s.classLoadouts = {};
      var eqW = SYS.s.weapons[SYS.s.equippedId];
      var validWId = (eqW && SYS.canEquipWeapon(eqW, cid).ok) ? SYS.s.equippedId : null;
      var eqA = SYS.s.equippedArmors || {};
      SYS.s.classLoadouts[cid] = {
        equippedId: validWId,
        equippedArmors: {
          head: eqA.head || 'arm_head_init',
          body: eqA.body || 'arm_cloth',
          legs: eqA.legs || 'arm_legs_init',
          boots: eqA.boots || 'arm_boots_init'
        }
      };
    },

    /* 恢复指定职业上次合法配装（缺失实体自动兜底，不复制、不叠加属性） */
    restoreClassLoadout: function (classId) {
      var cid = SYS.STARTER_DEFS[classId] ? classId : 'phainon';
      SYS.ensureClassStarter(cid);
      var mem = (SYS.s.classLoadouts && SYS.s.classLoadouts[cid]) || null;
      if (mem) {
        if (mem.equippedId && SYS.s.weapons[mem.equippedId] && SYS.canEquipWeapon(SYS.s.weapons[mem.equippedId], cid).ok) {
          SYS.s.equippedId = mem.equippedId;
        }
        if (mem.equippedArmors && typeof mem.equippedArmors === 'object') {
          var slots = ['head', 'body', 'legs', 'boots'];
          for (var i = 0; i < slots.length; i++) {
            var sl = slots[i];
            var aid = mem.equippedArmors[sl];
            if (aid && SYS.s.armors && SYS.s.armors[aid]) {
              SYS.s.equippedArmors[sl] = aid;
            }
          }
          SYS.s.equippedArmorId = SYS.s.equippedArmors.body;
        }
      }
      return SYS.sanitizeEquippedWeapon(cid);
    },

    /* 旧存档/切职安全兜底：不兼容武器绝不删除，只安全卸下留在背包并换上本职最强合法武器 */
    sanitizeEquippedWeapon: function (classId) {
      var cid = SYS.STARTER_DEFS[classId] ? classId : (SYS.s.classId || 'phainon');
      var cur = SYS.s.weapons[SYS.s.equippedId];
      if (cur && SYS.canEquipWeapon(cur, cid).ok) return { fixed: false };
      var oldName = cur ? cur.name : '';
      SYS.ensureClassStarter(cid);
      var stId = (SYS.STARTER_DEFS[cid] || SYS.STARTER_DEFS.phainon).id;
      var bestId = stId, bestScore = -1;
      for (var k in SYS.s.weapons) {
        var wp = SYS.normalizeWeapon(SYS.s.weapons[k]);
        if (!SYS.canEquipWeapon(wp, cid).ok) continue;
        var sc = (wp.rarity || 3) * 100 + (wp.atk || 10) + (wp.plus || 0) * 3;
        if (sc > bestScore) { bestScore = sc; bestId = k; }
      }
      SYS.s.equippedId = bestId;
      return { fixed: !!oldName, removedName: oldName, newName: SYS.s.weapons[bestId] ? SYS.s.weapons[bestId].name : '' };
    },

    /* 获取当前装备武器与战力加成（双重职业校验） */
    getEquipped: function () {
      var cid = SYS.s.classId || 'phainon';
      SYS.sanitizeEquippedWeapon(cid);
      return SYS.s.weapons[SYS.s.equippedId];
    },

    /* 检查当前是否已装备本职业五星专武（奥义冷却循环唯一条件） */
    canUseUltimate: function (classId) {
      var cid = classId || SYS.s.classId || 'phainon';
      var w = SYS.s.weapons[SYS.s.equippedId];
      if (!w) return false;
      w = SYS.normalizeWeapon(w);
      return !!(w.rarity >= 5 && w.isSignature && w.classId === cid && SYS.canEquipWeapon(w, cid).ok);
    },

    getClassSigName: function (classId) {
      var cid = classId || SYS.s.classId || 'phainon';
      var sigs = VG.v11Data ? VG.v11Data.sigWeapons : [];
      for (var i = 0; i < sigs.length; i++) if (sigs[i].classId === cid) return sigs[i].name;
      return '本职业五星专武';
    },

    equipWeapon: function (weaponId) {
      var w = SYS.s.weapons[weaponId];
      if (!w) return { ok: false, msg: '行囊中未找到该武器' };
      var cid = SYS.s.classId || 'phainon';
      var chk = SYS.canEquipWeapon(w, cid);
      if (!chk.ok) {
        VG.audio && VG.audio.back();
        return { ok: false, msg: chk.reason };
      }
      SYS.s.equippedId = weaponId;
      SYS.save();
      VG.audio && VG.audio.confirm();
      var ultTip = (w.rarity >= 5 && w.isSignature && w.classId === cid) ? '（✦ 已解锁极境奥义冷却循环！）' : '';
      return { ok: true, msg: '已装备：' + w.name + (w.plus ? ' +' + w.plus : '') + ultTip };
    },

    getCombatBonus: function () {
      var cid = SYS.s.classId || 'phainon';
      var w = SYS.getEquipped();
      if (VG.balance && VG.balance.computePlayerStats) {
        var st = VG.balance.computePlayerStats(SYS.s, cid);
        return {
          weapon: w,
          dmgMul: st.atk / 60,
          critRate: st.crit,
          powerScore: st.powerScore
        };
      }
      var refMul = 1 + (Math.max(1, Math.min(5, w.refine || 1)) - 1) * 0.045;
      var plusMul = 1 + (w.plus || 0) * 0.06;
      return { weapon: w, dmgMul: refMul * plusMul, critRate: 0.16, powerScore: 5200 };
    },

    refineText: function (r) {
      return ['专精一', '专精二', '专精三', '专精四', '专精五'][Math.max(0, Math.min(4, (r || 1) - 1))];
    },

    /* 消耗疲劳与光合出征 */
    canEnterStage: function (stageId) {
      var st = SYS.getStage(stageId);
      if (!st) return { ok: true };
      if (st.ticketCost && (SYS.s.items.abyss_ticket || 0) < st.ticketCost) {
        return { ok: false, msg: '需要 ' + st.ticketCost + ' 张【深渊挑战券】！（可刷困难前线掉落或在杂货摊购买）' };
      }
      if (SYS.s.fatigue < st.fatigueCost) {
        return { ok: false, msg: '今日疲劳不足（需 ' + st.fatigueCost + '%），喝瓶蜜麦疲劳药或去层岩茶棚歇脚吧！' };
      }
      if (SYS.s.photo < st.photoCost) {
        return { ok: false, msg: '叶片光合不足（需 ' + st.photoCost + '%），点顶栏「☀ 光合」晒晒太阳！' };
      }
      return { ok: true, stage: st };
    },

    consumeStageCost: function (stageId) {
      var st = SYS.getStage(stageId);
      if (!st) return;
      if (st.ticketCost) SYS.s.items.abyss_ticket = Math.max(0, (SYS.s.items.abyss_ticket || 0) - st.ticketCost);
      SYS.s.fatigue = Math.max(0, SYS.s.fatigue - st.fatigueCost);
      SYS.s.photo = Math.max(0, SYS.s.photo - st.photoCost);
      SYS.save();
    },

    /* 掉落封装粉装 / 滴血解封 / 拍卖行变现 */
    grantRandomPink: function () {
      var pool = VG.v11Data.pinkWeapons;
      var pick = pool[Math.floor(Math.random() * pool.length)];
      var item = Object.assign({ uid: 'pk_' + Date.now() + '_' + Math.floor(Math.random() * 999) }, pick);
      SYS.s.sealedPinks.unshift(item);
      VG.save && VG.save.unlock('pink_gear');
      SYS.save();
      return item;
    },

    unsealPink: function (uid) {
      var idx = -1;
      for (var i = 0; i < SYS.s.sealedPinks.length; i++) if (SYS.s.sealedPinks[i].uid === uid) idx = i;
      if (idx < 0) return { ok: false, msg: '未找到该封装粉装' };
      var it = SYS.s.sealedPinks.splice(idx, 1)[0];
      var nw = SYS.normalizeWeapon({
        id: it.id, name: it.name, rarity: 4.5, plus: 0, refine: 1, atk: it.atk, theme: it.theme,
        weaponType: it.weaponType, classId: it.classId, allowedClasses: it.allowedClasses, isSignature: false
      });
      SYS.s.weapons[it.id] = nw;
      var chk = SYS.canEquipWeapon(nw, SYS.s.classId || 'phainon');
      if (chk.ok) SYS.s.equippedId = it.id;
      SYS.save();
      VG.audio && VG.audio.fanfare();
      return {
        ok: true,
        equipped: chk.ok,
        msg: chk.ok
          ? ('已解封并装备：' + it.name + '（可前往铁砧强化！）')
          : ('已解封存入行囊：' + it.name + '（当前职业无法装备，适用职业：' + chk.reqClassName + '）')
      };
    },

    sellSealedPink: function (uid) {
      var idx = -1;
      for (var i = 0; i < SYS.s.sealedPinks.length; i++) if (SYS.s.sealedPinks[i].uid === uid) idx = i;
      if (idx < 0) return { ok: false, msg: '未找到该封装粉装' };
      var it = SYS.s.sealedPinks.splice(idx, 1)[0];
      var gross = 1680, tax = Math.ceil(gross * 0.05), net = gross - tax;
      SYS.s.coins += net;
      SYS.s.stats.auctionEarned += net;
      SYS.save();
      VG.audio && VG.audio.confirm();
      return { ok: true, msg: '封装粉装 ' + it.name + ' 被豪客秒拍！售 ' + gross + ' 金币（扣5%税 ' + tax + '），实收 ' + net + ' 金币！' };
    },

    getStage: function (stageId) {
      var arr = VG.v11Data.stages;
      for (var i = 0; i < arr.length; i++) if (arr[i].id === stageId) return arr[i];
      return null;
    },

    /* 商店购买与使用道具（统一强化保护券 4800 金币与每日共享限购 10 张） */
    syncDailyLimits: function () {
      var today = (VG.balance && VG.balance.todayStr) ? VG.balance.todayStr() : (new Date().toISOString().slice(0, 10));
      if (!SYS.s.dailyLimits) SYS.s.dailyLimits = { date: today, protectVoucherBought: 0 };
      if (SYS.s.dailyLimits.date !== today) {
        SYS.s.dailyLimits.date = today;
        SYS.s.dailyLimits.protectVoucherBought = 0;
      }
      return SYS.s.dailyLimits;
    },

    getProtectVoucherLeft: function () {
      var dl = SYS.syncDailyLimits();
      var lim = (VG.balance && VG.balance.PROTECT_VOUCHER_DAILY_LIMIT) || 10;
      return Math.max(0, lim - (dl.protectVoucherBought || 0));
    },

    buyProtectVoucher: function (qty) {
      qty = Math.max(1, Math.floor(qty || 1));
      var dl = SYS.syncDailyLimits();
      var lim = (VG.balance && VG.balance.PROTECT_VOUCHER_DAILY_LIMIT) || 10;
      var unit = (VG.balance && VG.balance.PROTECT_VOUCHER_PRICE) || 4800;
      var left = Math.max(0, lim - (dl.protectVoucherBought || 0));
      if (left <= 0) return { ok: false, msg: '今日【强化保护券】已达限购上限（' + lim + '/' + lim + '），明日重置。' };
      if (qty > left) return { ok: false, msg: '今日【强化保护券】仅剩 ' + left + ' 张可购。' };
      var cost = unit * qty;
      if ((SYS.s.coins || 0) < cost) return { ok: false, msg: '奥赫玛金币不足（需 ' + cost + ' 金币）' };
      SYS.s.coins -= cost;
      SYS.s.items.protect_charm = (SYS.s.items.protect_charm || 0) + qty;
      dl.protectVoucherBought = (dl.protectVoucherBought || 0) + qty;
      SYS.save();
      VG.audio && VG.audio.confirm();
      return { ok: true, msg: '已购得【强化保护券】×' + qty + '（今日剩余限购 ' + Math.max(0, lim - dl.protectVoucherBought) + '/' + lim + ' 张）' };
    },

    buyAuctionItem: function (itemId, qty) {
      qty = Math.max(1, Math.floor(qty || 1));
      if (itemId === 'protect_charm') return SYS.buyProtectVoucher(qty);
      var list = (VG.balance && VG.balance.AUCTION_ITEMS) || [];
      var it = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === itemId) it = list[i];
      if (!it) return { ok: false, msg: '寄售商品不存在' };
      var cost = it.price * qty;
      if ((SYS.s.coins || 0) < cost) return { ok: false, msg: '奥赫玛金币不足（需 ' + cost + ' 金币）' };
      SYS.s.coins -= cost;
      if (it.kind === 'mat') SYS.s.mats[it.id] = (SYS.s.mats[it.id] || 0) + qty;
      else SYS.s.items[it.id] = (SYS.s.items[it.id] || 0) + qty;
      SYS.save();
      VG.audio && VG.audio.confirm();
      return { ok: true, msg: '迷迷交割完成：购得 ' + it.name + ' ×' + qty + '（消耗 ' + cost + ' 金币）' };
    },

    /* 4 部位防具无损迁移与穿戴 */
    inferArmorSlot: function (a) {
      if (a && a.slot && ['head', 'body', 'legs', 'boots'].indexOf(a.slot) >= 0) return a.slot;
      var nm = String((a && a.name) || '');
      if (/帽|冠|盔|饰|环/.test(nm)) return 'head';
      if (/腿|胫|裙|裤/.test(nm)) return 'legs';
      if (/靴|鞋|履/.test(nm)) return 'boots';
      return 'body';
    },

    migrateArmors: function (rawSave) {
      var slots = ['head', 'body', 'legs', 'boots'];
      var defaults = {
        head:  { id: 'arm_head_init',  slot: 'head',  name: '初行灰布帽',   rarity: 3, plus: 0, desc: '哀丽秘榭旅人的遮风布帽。' },
        body:  { id: 'arm_cloth',      slot: 'body',  name: '初行灰布斗篷', rarity: 3, plus: 0, desc: '哀丽秘榭旅人的随身斗篷，虽简陋却能挡风。' },
        legs:  { id: 'arm_legs_init',  slot: 'legs',  name: '树屋织纹护腿', rarity: 3, plus: 0, desc: '结实耐穿的粗麻行旅护腿。' },
        boots: { id: 'arm_boots_init', slot: 'boots', name: '哀丽秘榭行旅靴', rarity: 3, plus: 0, desc: '轻便的旧皮靴，适合长途林地奔走。' }
      };
      if (!SYS.s.armors) SYS.s.armors = {};
      for (var k in SYS.s.armors) {
        var ar = SYS.s.armors[k];
        if (!ar) continue;
        ar.id = ar.id || k;
        ar.slot = SYS.inferArmorSlot(ar);
        if (ar.plus == null) ar.plus = 0;
        if (VG.balance && VG.balance.getArmorPieceStats) {
          var ps = VG.balance.getArmorPieceStats(ar);
          ar.def = ps.def; ar.maxHp = ps.maxHp; ar.crit = ps.crit;
        }
      }
      if (!SYS.s.equippedArmors) SYS.s.equippedArmors = {};
      // 保留老存档原 single equippedArmorId
      if (rawSave && rawSave.equippedArmorId && SYS.s.armors[rawSave.equippedArmorId]) {
        var oldPiece = SYS.s.armors[rawSave.equippedArmorId];
        if (!rawSave.equippedArmors || !rawSave.equippedArmors[oldPiece.slot]) {
          SYS.s.equippedArmors[oldPiece.slot] = oldPiece.id;
        }
      }
      for (var i = 0; i < slots.length; i++) {
        var sl = slots[i];
        var did = defaults[sl].id;
        if (!SYS.s.armors[did]) SYS.s.armors[did] = Object.assign({}, defaults[sl]);
        if (!SYS.s.equippedArmors[sl] || !SYS.s.armors[SYS.s.equippedArmors[sl]]) {
          SYS.s.equippedArmors[sl] = did;
        }
      }
      SYS.s.equippedArmorId = SYS.s.equippedArmors.body;
    },

    equipArmor: function (armorId) {
      var a = SYS.s.armors && SYS.s.armors[armorId];
      if (!a) return { ok: false, msg: '行囊中未找到该防具' };
      a.slot = SYS.inferArmorSlot(a);
      if (!SYS.s.equippedArmors) SYS.s.equippedArmors = {};
      SYS.s.equippedArmors[a.slot] = armorId;
      if (a.slot === 'body') SYS.s.equippedArmorId = armorId;
      SYS.save();
      VG.audio && VG.audio.confirm();
      var sName = (VG.balance && VG.balance.SLOT_NAMES[a.slot]) || a.slot;
      return { ok: true, msg: '已穿戴【' + sName + '】：' + a.name + (a.plus ? ' +' + a.plus : '') };
    },

    isArmorEquipped: function (armorId) {
      var eq = SYS.s.equippedArmors || {};
      for (var sl in eq) if (eq[sl] === armorId) return true;
      return SYS.s.equippedArmorId === armorId;
    },

    buyShopItem: function (itemId) {
      if (itemId === 'protect_charm') return SYS.buyProtectVoucher(1);
      var list = VG.v11Data.shopItems;
      var item = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === itemId) item = list[i];
      if (!item) return { ok: false, msg: '商品不存在' };
      if (SYS.s.coins < item.price) return { ok: false, msg: '奥赫玛金币不足（需 ' + item.price + '）' };
      SYS.s.coins -= item.price;
      if (item.matId) {
        SYS.s.mats[item.matId] = (SYS.s.mats[item.matId] || 0) + (item.qty || 1);
      } else {
        SYS.s.items[item.id] = (SYS.s.items[item.id] || 0) + 1;
      }
      SYS.save();
      VG.audio && VG.audio.confirm();
      return { ok: true, msg: '奇美拉欢快收钱：获得 ' + item.name + '！' };
    },

    useItem: function (itemId) {
      if ((SYS.s.items[itemId] || 0) <= 0) {
        VG.ui && VG.ui.toast('背包里没有该物品了', 1500);
        return false;
      }
      if (itemId === 'honey_fatigue') {
        SYS.s.items.honey_fatigue--;
        SYS.s.fatigue = Math.min(100, SYS.s.fatigue + 35);
        SYS.save();
        VG.audio && VG.audio.warmScale(3);
        VG.ui && VG.ui.toast('🍯 喝下蜜麦疲劳药，每日疲劳 +35%！', 1800, 'jade');
        return true;
      }
      return false;
    },

    /* 奥赫玛工坊铁砧强化（统一调用 VG.balance，支持武器 +0~+20 及 4 部位防具强化） */
    getEnhanceInfo: function (item, kind) {
      kind = kind || 'weapon';
      if (VG.balance && VG.balance.getEnhanceConfig) {
        var cfg = VG.balance.getEnhanceConfig(item, kind);
        return {
          lv: cfg.lv, max: cfg.max, maxLv: cfg.maxLv, kind: cfg.kind,
          coinCost: cfg.coinCost, shardCost: cfg.shardCost, mats: cfg.mats,
          rate: cfg.rate, canShatter: cfg.failPenalty === 'shatter',
          canFailDrop: cfg.canFailDrop, failPenalty: cfg.failPenalty
        };
      }
      var lv = item.plus || 0;
      return { lv: lv, coinCost: 180 + lv * 120, shardCost: 2 + Math.floor(lv * 0.7), mats: [{ id: 'blacktide_shard', need: 2 + Math.floor(lv * 0.7) }], rate: 0.7, canShatter: lv >= 10, canFailDrop: lv >= 10, failPenalty: 'shatter', max: lv >= 20 };
    },

    enhanceItem: function (kind, itemId, useProtect) {
      var isArmor = kind === 'armor';
      var item = isArmor ? (SYS.s.armors && SYS.s.armors[itemId]) : ((itemId && SYS.s.weapons[itemId]) ? SYS.s.weapons[itemId] : SYS.getEquipped());
      if (!item) return { ok: false, msg: '未找到待强化装备' };
      var info = SYS.getEnhanceInfo(item, kind);
      if (info.max) return { ok: false, msg: '已达当前版本强化上限（+' + (info.maxLv || 20) + '）！' };
      if ((SYS.s.coins || 0) < info.coinCost) return { ok: false, msg: '奥赫玛金币不足（需 ' + info.coinCost + '）', missingCoin: info.coinCost - (SYS.s.coins || 0) };

      for (var mi = 0; mi < info.mats.length; mi++) {
        var mc = info.mats[mi];
        var have = (SYS.s.mats && SYS.s.mats[mc.id]) || 0;
        if (have < mc.need) {
          var mName = (VG.balance && VG.balance.MAT_DEFS[mc.id] && VG.balance.MAT_DEFS[mc.id].name) || mc.id;
          return { ok: false, msg: mName + '不足（' + have + '/' + mc.need + '，还缺 ' + (mc.need - have) + '）', missingMatId: mc.id, missingQty: mc.need - have };
        }
      }

      var protectedRun = false;
      if (info.canFailDrop && useProtect) {
        if ((SYS.s.items.protect_charm || 0) <= 0) return { ok: false, msg: '【强化保护券】不足，可前往奇美拉杂货摊或迷迷拍卖行购买（每日限购 10 张）', missingMatId: 'protect_charm', missingQty: 1 };
        SYS.s.items.protect_charm--;
        protectedRun = true;
      }

      SYS.s.coins -= info.coinCost;
      for (var mj = 0; mj < info.mats.length; mj++) {
        var mc2 = info.mats[mj];
        SYS.s.mats[mc2.id] = Math.max(0, (SYS.s.mats[mc2.id] || 0) - mc2.need);
      }

      var roll = Math.random();
      if (roll <= info.rate) {
        item.plus = (item.plus || 0) + 1;
        if (isArmor && VG.balance) {
          var ps = VG.balance.getArmorPieceStats(item);
          item.def = ps.def; item.maxHp = ps.maxHp; item.crit = ps.crit;
        }
        SYS.lastBlacksmithMsg = '“铛！火候正好，' + item.name + ' 晋升至 +' + item.plus + '！”';
        SYS.save();
        VG.audio && VG.audio.fanfare();
        return { ok: true, success: true, newLv: item.plus, msg: '强化成功！' + item.name + ' +' + item.plus };
      }
      if (info.canFailDrop && !protectedRun) {
        if (isArmor) {
          item.plus = Math.max(0, (item.plus || 0) - 1);
          if (VG.balance) {
            var ps2 = VG.balance.getArmorPieceStats(item);
            item.def = ps2.def; item.maxHp = ps2.maxHp; item.crit = ps2.crit;
          }
          SYS.lastBlacksmithMsg = '“差了半分火候，防具退了一级至 +' + item.plus + '，未曾碎裂，再来！”';
          SYS.save();
          VG.audio && VG.audio.back();
          return { ok: true, success: false, dropped: true, newLv: item.plus, msg: '强化失败，防具降至 +' + item.plus + '（使用强化保护券可保级）' };
        }
        item.plus = 0;
        SYS.s.stats.shatters++;
        SYS.lastBlacksmithMsg = '“叮！碎了，火候差一点，下次一定成！”';
        VG.save && VG.save.unlock('anvil_shatter');
        SYS.save();
        VG.audio && VG.audio.hit(true);
        return { ok: true, success: false, shattered: true, newLv: 0, msg: '叮！武器碎裂，强化归零！（使用强化保护券可免碎）' };
      }
      SYS.lastBlacksmithMsg = protectedRun
        ? '“哎呀手滑了！好在【强化保护券】护住了器胚，强化等级完好无损。”'
        : '“火候差了一点，好在 +10 以内稳妥得很，再来！”';
      SYS.save();
      VG.audio && VG.audio.back();
      return { ok: true, success: false, protectedSaved: protectedRun, newLv: item.plus || 0, msg: protectedRun ? '强化失败，强化保护券生效保住了 +' + (item.plus || 0) : '强化失败（+10 以内安全不掉级）' };
    },

    enhanceWeapon: function (useProtect, weaponId) {
      return SYS.enhanceItem('weapon', weaponId, useProtect);
    },

    /* 逐火神兵祈愿（1% 基础专武出率 / 80 保底 / 专精五） */
    pullGacha: function (count) {
      var cost = count * 300;
      if (SYS.s.coins < cost) return { ok: false, msg: '奥赫玛金币不足（需 ' + cost + ' 金币，通关任意完整副本可得 6000 金币）' };
      SYS.s.coins -= cost;

      var results = [];
      var activeIds = ['w_phainon', 'w_castorice', 'w_hyacine', 'w_anaxa'];
      var sigs = VG.v11Data.sigWeapons.filter(function (w) { return activeIds.indexOf(w.id) >= 0; });
      var target = sigs[0];
      for (var t = 0; t < sigs.length; t++) if (sigs[t].id === SYS.s.gacha.targetId) target = sigs[t];

      for (var i = 0; i < count; i++) {
        SYS.s.gacha.pity++;
        SYS.s.gacha.totalPulls++;
        var isGold = SYS.s.gacha.pity >= 80 || Math.random() < 0.01;

        if (isGold) {
          SYS.s.gacha.pity = 0;
          SYS.s.gacha.goldCount++;
          var picked = null;
          if (SYS.s.gacha.guaranteed || Math.random() < 0.75) {
            picked = target;
            SYS.s.gacha.guaranteed = false;
          } else {
            var others = sigs.filter(function (x) { return x.id !== target.id; });
            picked = others[Math.floor(Math.random() * others.length)] || target;
            SYS.s.gacha.guaranteed = true;
          }
          var owned = SYS.s.weapons[picked.id];
          var note = '';
          if (!owned) {
            var nw5 = SYS.normalizeWeapon({
              id: picked.id, classId: picked.classId, weaponType: picked.weaponType,
              allowedClasses: picked.allowedClasses || [picked.classId], isSignature: true,
              name: picked.name, rarity: 5, plus: 0, refine: 1, atk: picked.atk, theme: picked.theme
            });
            SYS.s.weapons[picked.id] = nw5;
            if (SYS.canEquipWeapon(nw5, SYS.s.classId || 'phainon').ok) {
              SYS.s.equippedId = picked.id;
              note = 'NEW · 已自动装备';
            } else {
              note = 'NEW · 已存入行囊（适用：' + (SYS.CLASS_NAMES[picked.classId] || picked.classId) + '）';
            }
          } else if (owned.refine < 5) {
            owned.refine++;
            note = '叠炼至 ' + SYS.refineText(owned.refine);
          } else {
            SYS.s.coins += 600;
            note = '满精溢出 · 返 600 金币';
          }
          VG.save && VG.save.unlock('first_gold');
          results.push({ rarity: 5, name: picked.name, note: note, offBanner: picked.id !== target.id });
        } else if (Math.random() < 0.12) {
          var p4 = VG.v11Data.pool4[Math.floor(Math.random() * VG.v11Data.pool4.length)];
          SYS.s.coins += p4.coinsBack;
          SYS.s.mats.blacktide_shard += 1;
          results.push({ rarity: 4, name: p4.name, note: '分解得晶屑×1+' + p4.coinsBack + '币' });
        } else {
          var p3 = VG.v11Data.pool3[Math.floor(Math.random() * VG.v11Data.pool3.length)];
          SYS.s.coins += p3.coinsBack;
          results.push({ rarity: 3, name: p3.name, note: '+' + p3.coinsBack + '币' });
        }
      }

      SYS.save();
      var hasGold = results.some(function (r) { return r.rarity === 5; });
      if (hasGold) {
        VG.audio && VG.audio.fanfare();
        VG.fx && VG.fx.flashScreen('rgba(255,220,115,.65)', 0.35);
      } else {
        VG.audio && VG.audio.confirm();
      }
      return { ok: true, results: results, hasGold: hasGold };
    },

    /* 拍卖行出售（5% 奇美拉税，全部价位严格低于寄售买入价） */
    sellAuction: function (key, qty, toHawke) {
      var cfg = VG.v11Data.auctionPrices[key];
      if (!cfg) return { ok: false, msg: '无效物品' };
      var isItem = (key === 'red_potion' || key === 'abyss_ticket' || key === 'protect_charm');
      var have = isItem ? (SYS.s.items[key] || 0) : (SYS.s.mats[key] || 0);
      if (have < qty) return { ok: false, msg: '持有数量不足' };

      if (isItem) SYS.s.items[key] -= qty;
      else SYS.s.mats[key] -= qty;

      var gross = (toHawke ? cfg.hawke : cfg.base) * qty;
      var tax = toHawke ? 0 : Math.ceil(gross * 0.05);
      var net = gross - tax;
      SYS.s.coins += net;
      SYS.s.stats.auctionEarned += net;
      SYS.save();
      VG.audio && VG.audio.confirm();
      if (toHawke) {
        return { ok: true, msg: '奸商霍克嘿嘿一笑压价收走，仅到手 ' + net + ' 金币…' };
      }
      return { ok: true, msg: '迷迷空间锚点交割完成！售得 ' + gross + ' 金币（扣 5% 税 ' + tax + '），实收 ' + net + ' 金币！' };
    },

    /* 梦叶论坛发帖与点赞 */
    getAllPosts: function () {
      return SYS.s.userPosts.concat(VG.v11Data.presetPosts);
    },

    addForumPost: function (text, doodleDataUrl) {
      var clean = (text || '').trim().slice(0, 140);
      if (!clean && !doodleDataUrl) return { ok: false, msg: '写点字或画个涂鸦再发帖吧！' };
      var post = {
        id: 'u_' + Date.now(),
        author: (VG.save && VG.save.name) || '无火旅人',
        region: '三国联机',
        time: '刚刚',
        body: clean || '（附手绘一幅）',
        doodleUrl: doodleDataUrl || '',
        likes: 1,
        replies: [
          { author: '爱吃蜜麦面包的桃子♪', text: '前排围观大佬手写新帖，贴贴♪' }
        ]
      };
      SYS.s.userPosts.unshift(post);
      if (SYS.s.userPosts.length > 12) SYS.s.userPosts.pop();
      VG.save && VG.save.unlock('forum_post');
      SYS.save();
      VG.audio && VG.audio.confirm();
      return { ok: true, post: post };
    },

    toggleLike: function (postId) {
      SYS.s.likedIds[postId] = !SYS.s.likedIds[postId];
      SYS.save();
      return !!SYS.s.likedIds[postId];
    },

    /* 层岩茶棚歇脚偶遇（回光合/疲劳 + 随机剧情事件） */
    visitTeaStall: function () {
      var evs = VG.v11Data.teaEvents;
      var idx = SYS.s.stats.teaVisits % evs.length;
      // 第 1 次必遇玄金长袍茶客，之后随机
      var ev = SYS.s.stats.teaVisits === 0 ? evs[0] : evs[Math.floor(Math.random() * evs.length)];
      SYS.s.stats.teaVisits++;
      var d = ev.delta || {};
      if (d.coins) SYS.s.coins = Math.max(0, SYS.s.coins + d.coins);
      if (d.shards) SYS.s.mats.blacktide_shard = (SYS.s.mats.blacktide_shard || 0) + d.shards;
      if (d.potions) SYS.s.items.red_potion = (SYS.s.items.red_potion || 0) + d.potions;
      if (d.photo) SYS.s.photo = Math.min(100, SYS.s.photo + d.photo);
      if (d.fatigue) SYS.s.fatigue = Math.min(100, SYS.s.fatigue + d.fatigue);
      if (ev.badge && VG.save) VG.save.unlock(ev.badge);
      SYS.save();
      VG.audio && VG.audio.warmScale(2);
      return ev;
    },

    /* 拍卖行擒奸事件：试探霍克被西风骑士当场撞破 */
    bustHawke: function () {
      var hasMithril = (SYS.s.mats.dawn_mithril || 0) > 0;
      if (!hasMithril) {
        return { ok: false, msg: '需持有至少 1 块粉色【黎明秘银】才能引霍克上钩！（去安全林地挖树根石缝吧）' };
      }
      SYS.s.mats.dawn_mithril -= 1;
      SYS.s.coins += 2200;
      SYS.s.stats.auctionEarned += 2200;
      VG.save && VG.save.unlock('hawke_busted');
      SYS.save();
      VG.audio && VG.audio.fanfare();
      return {
        ok: true,
        msg: '霍克刚想拿 320 币坑你的【黎明秘银】，西风第三小队推门喝退奸商，当场以 2,200 金币高价包圆！（解锁徽章）'
      };
    },

    /* 3000 摩拉（金币模拟）拓印空白子叶，击穿黑市倒爷 */
    mintNewLeaf: function () {
      if (SYS.s.coins < 300) {
        return { ok: false, msg: '拓印试炼需 300 金币触媒（象征契约 3,000 摩拉），去刷趟图再来吧！' };
      }
      SYS.s.coins -= 300;
      SYS.s.stats.mintedLeaves = (SYS.s.stats.mintedLeaves || 0) + 1;
      SYS.s.mats.blacktide_shard = (SYS.s.mats.blacktide_shard || 0) + 4;
      SYS.s.items.honey_fatigue = (SYS.s.items.honey_fatigue || 0) + 1;
      VG.save && VG.save.unlock('leaf_mint');
      SYS.save();
      VG.audio && VG.audio.confirm();
      return {
        ok: true,
        msg: '纯绿子叶凭空凝成！黑市倒爷屯的货当场砸穿！街坊感激回赠：黑潮晶屑×4 + 蜜麦疲劳药×1！（已拓印 ' + SYS.s.stats.mintedLeaves + ' 枚）'
      };
    }
  });
})();
