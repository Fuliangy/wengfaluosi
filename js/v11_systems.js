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
    { id: 'counter_master', name: '盯抬手破招 · 老秦真传' },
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
        dawn_mithril: 0
      },
      items: {
        red_potion: 3,
        honey_fatigue: 2,
        revive_coin: 0,       // 旧字段停用，统一走 reviveCoins
        protect_charm: 1,
        abyss_ticket: 2
      },
      /* 未解封的封装粉装（可挂拍卖行高价出售，或滴血绑定装备） */
      sealedPinks: [],
      /* 武器强化与专武库 */
      weapons: {
        starter: { id: 'starter', name: '新手铁制重剑', rarity: 3, plus: 0, refine: 1, atk: 12, classId: 'phainon' },
        starter_cas: { id: 'starter_cas', name: '新手幽冥短镰', rarity: 3, plus: 0, refine: 1, atk: 13, classId: 'castorice' }
      },
      equippedId: 'starter',
      /* 防具与饰品库（掉落可真实装备影响属性） */
      armors: {
        arm_cloth: { id: 'arm_cloth', name: '初行灰布斗篷', rarity: 3, def: 4, maxHp: 20, crit: 0, desc: '哀丽秘榭旅人的随身斗篷，虽简陋却能挡风。' }
      },
      equippedArmorId: 'arm_cloth',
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
            if (!Array.isArray(SYS.s.userPosts)) SYS.s.userPosts = [];
            if (!Array.isArray(SYS.s.sealedPinks)) SYS.s.sealedPinks = [];
            if (SYS.s.items.abyss_ticket == null) SYS.s.items.abyss_ticket = 2;
            if (!SYS.s.likedIds) SYS.s.likedIds = {};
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

    /* 获取当前装备武器与战力加成 */
    getEquipped: function () {
      var w = SYS.s.weapons[SYS.s.equippedId];
      if (!w) {
        SYS.s.equippedId = SYS.s.classId === 'castorice' && SYS.s.weapons.starter_cas ? 'starter_cas' : 'starter';
        w = SYS.s.weapons[SYS.s.equippedId];
      }
      return w;
    },

    /* 检查当前是否已装备本职业五星专武（奥义解锁唯一条件） */
    canUseUltimate: function (classId) {
      var w = SYS.getEquipped();
      var cid = classId || (VG.save && VG.save.classId) || 'phainon';
      return !!(w && w.rarity === 5 && w.classId === cid);
    },

    getClassSigName: function (classId) {
      var cid = classId || (VG.save && VG.save.classId) || 'phainon';
      var sigs = VG.v11Data ? VG.v11Data.sigWeapons : [];
      for (var i = 0; i < sigs.length; i++) if (sigs[i].classId === cid) return sigs[i].name;
      return '本职业五星专武';
    },

    equipWeapon: function (weaponId, switchClass) {
      var w = SYS.s.weapons[weaponId];
      if (!w) return { ok: false, msg: '背包中未找到该武器' };
      SYS.s.equippedId = weaponId;
      if (switchClass && w.classId && VG.save) {
        VG.save.setClass(w.classId);
      }
      SYS.save();
      VG.audio && VG.audio.confirm();
      var cid = (VG.save && VG.save.classId) || 'phainon';
      var ultTip = (w.rarity === 5 && w.classId === cid) ? '（✦ 已激活极境奥义 O 键！）' : '';
      return { ok: true, msg: '已装备：' + w.name + (w.plus ? ' +' + w.plus : '') + ultTip };
    },

    getCombatBonus: function () {
      var w = SYS.getEquipped();
      // 专精五较专精一提升不足两成：R1=1.00, R2=1.045, R3=1.09, R4=1.135, R5=1.18
      var refMul = 1 + (Math.max(1, Math.min(5, w.refine || 1)) - 1) * 0.045;
      var plusMul = 1 + (w.plus || 0) * 0.06;
      var baseMul = w.rarity === 5 ? 1.28 : w.rarity >= 4.5 ? 1.16 : 1.0;
      var critRate = 0.16 + (w.plus || 0) * 0.012 + (w.rarity >= 4.5 ? 0.06 : 0);
      return {
        weapon: w,
        dmgMul: baseMul * refMul * plusMul,
        critRate: Math.min(0.65, critRate),
        powerScore: Math.round(5200 + (w.atk || 10) * 95 * refMul * plusMul + (SYS.s.gacha.goldCount * 120) + (SYS.s.stats.bossClears * 240))
      };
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
      SYS.s.weapons[it.id] = { id: it.id, name: it.name, rarity: 4.5, plus: 0, refine: 1, atk: it.atk, theme: it.theme };
      SYS.s.equippedId = it.id;
      SYS.save();
      VG.audio && VG.audio.fanfare();
      return { ok: true, msg: '滴血解封并已装备：' + it.name + '（已绑定，可前往铁砧强化！）' };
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

    /* 商店购买与使用道具 */
    buyShopItem: function (itemId) {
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

    /* 奥赫玛工坊铁砧强化 */
    getEnhanceInfo: function (w) {
      var lv = w.plus || 0;
      var coinCost = 100 + lv * 75;
      var shardCost = 2 + Math.floor(lv / 2);
      var rate = lv < 5 ? 0.95 : lv < 8 ? 0.80 : lv < 10 ? 0.65 : lv < 12 ? 0.45 : 0.30;
      var canShatter = lv >= 10;
      return { lv: lv, coinCost: coinCost, shardCost: shardCost, rate: rate, canShatter: canShatter, max: lv >= 15 };
    },

    enhanceWeapon: function (useProtect) {
      var w = SYS.getEquipped();
      var info = SYS.getEnhanceInfo(w);
      if (info.max) return { ok: false, msg: '已达当前版本强化上限（+15）！' };
      if (SYS.s.coins < info.coinCost) return { ok: false, msg: '奥赫玛金币不足（需 ' + info.coinCost + '）' };
      if ((SYS.s.mats.blacktide_shard || 0) < info.shardCost) return { ok: false, msg: '黑潮晶屑不足（需 ' + info.shardCost + ' 枚）' };

      var protectedRun = false;
      if (info.canShatter && useProtect) {
        if ((SYS.s.items.protect_charm || 0) <= 0) return { ok: false, msg: '强化保护符不足，请去奇美拉杂货摊购买' };
        SYS.s.items.protect_charm--;
        protectedRun = true;
      }

      SYS.s.coins -= info.coinCost;
      SYS.s.mats.blacktide_shard -= info.shardCost;

      var roll = Math.random();
      if (roll <= info.rate) {
        w.plus = (w.plus || 0) + 1;
        SYS.lastBlacksmithMsg = '“铛！火候正好，' + w.name + ' 晋升至 +' + w.plus + '！”';
        SYS.save();
        VG.audio && VG.audio.fanfare();
        VG.fx && VG.fx.flashScreen('rgba(255,220,130,.55)', 0.2);
        return { ok: true, success: true, msg: '强化成功！' + w.name + ' +' + w.plus };
      } else {
        if (info.canShatter && !protectedRun) {
          w.plus = 0;
          SYS.s.stats.shatters++;
          SYS.lastBlacksmithMsg = '“叮！碎了，火候差一点，下次一定成！”';
          VG.save && VG.save.unlock('anvil_shatter');
          SYS.save();
          VG.audio && VG.audio.hit(true);
          VG.fx && VG.fx.shakeScreen(7, 0.38);
          VG.fx && VG.fx.flashScreen('rgba(255,80,80,.45)', 0.24);
          return { ok: true, success: false, shattered: true, msg: '叮！碎了！强化归零（解锁徽章：火候差一点）' };
        } else {
          SYS.lastBlacksmithMsg = protectedRun
            ? '“哎呀手滑了！好在强化保护符护住了器胚，强化等级保住了。”'
            : '“火候差了一点，好在 +10 以内不会碎，再来！”';
          SYS.save();
          VG.audio && VG.audio.back();
          return { ok: true, success: false, shattered: false, msg: protectedRun ? '强化失败，保护符生效保住了 +' + w.plus : '强化失败（+10 以内安全不碎）' };
        }
      }
    },

    /* 逐火神兵祈愿（1% 基础专武出率 / 80 保底 / 专精五） */
    pullGacha: function (count) {
      var cost = count * 300;
      if (SYS.s.coins < cost) return { ok: false, msg: '奥赫玛金币不足（需 ' + cost + ' 金币，通关任意完整副本可得 6000 金币）' };
      SYS.s.coins -= cost;

      var results = [];
      var sigs = VG.v11Data.sigWeapons;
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
          if (SYS.s.gacha.guaranteed || Math.random() < 0.5) {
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
            SYS.s.weapons[picked.id] = {
              id: picked.id, classId: picked.classId, name: picked.name,
              rarity: 5, plus: 0, refine: 1, atk: picked.atk, theme: picked.theme
            };
            SYS.s.equippedId = picked.id;
            note = 'NEW · 已自动装备';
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

    /* 拍卖行出售（5% 奇美拉税） */
    sellAuction: function (key, qty, toHawke) {
      var cfg = VG.v11Data.auctionPrices[key];
      if (!cfg) return { ok: false, msg: '无效物品' };
      var isMat = key !== 'red_potion' && key !== 'abyss_ticket';
      var have = isMat ? (SYS.s.mats[key] || 0) : (SYS.s.items[key] || 0);
      if (have < qty) return { ok: false, msg: '持有数量不足' };

      if (isMat) SYS.s.mats[key] -= qty;
      else SYS.s.items[key] -= qty;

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
