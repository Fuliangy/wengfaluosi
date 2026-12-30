/* 《翁法罗斯战记 1.1 · 三国首更》奥赫玛主城与扩展交互界面 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var UI11 = (VG.v11ui = {});

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  function btn(label, onClick, cls, icon) {
    var b = el('button', 'btn ' + (cls || ''));
    if (icon) b.appendChild(el('span', 'btn-ico', icon));
    b.appendChild(el('span', 'btn-label', label));
    b.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      ev.preventDefault();
      VG.audio && VG.audio.unlock();
      VG.audio && VG.audio.ui();
      if (onClick) onClick(ev);
      VG.audio && VG.audio.vibrate(15);
    });
    b.addEventListener('click', function (ev) { ev.preventDefault(); });
    return b;
  }

  /* ---------------- 1.1 更新接引告示 ---------------- */
  UI11.showUpdateNotice = function (force) {
    if (!force && VG.v11.s.seenNotice) return;
    VG.v11.s.seenNotice = true;
    VG.v11.save();

    var old = document.querySelector('.v11-modal');
    if (old) old.remove();

    var modal = el('div', 'v11-modal');
    var box = el('div', 'v11-modal-box');
    box.appendChild(el('div', 'scene-tag gold', '三国浅脉接引完毕 · 1.1 更新告示'));
    box.appendChild(el('h3', 'sub-title', '《翁法罗斯战记》1.1「三国首更」已实装'));
    var list = el('div', 'sub-scroll');
    list.style.maxHeight = '260px';
    VG.v11Data.updateNotes.forEach(function (note) {
      list.appendChild(el('div', 'v11-card', note));
    });
    box.appendChild(list);
    var act = el('div', 'panel-actions');
    act.style.marginTop = '10px';
    act.appendChild(btn('收下 3600 开荒金币 · 进入奥赫玛', function () {
      modal.remove();
      VG.audio && VG.audio.confirm();
    }, 'primary big', '✦'));
    box.appendChild(act);
    modal.appendChild(box);
    modal.addEventListener('pointerdown', function (ev) {
      if (ev.target === modal) modal.remove();
    });
    document.body.appendChild(modal);
  };

  /* ---------------- 极境记忆留影（高清立绘鉴赏） ---------------- */
  UI11.showHdPreview = function (classId) {
    var m = VG.game.manifest;
    var c = null;
    for (var i = 0; i < m.assets.classes_1_0.length; i++) {
      if (m.assets.classes_1_0[i].id === classId) c = m.assets.classes_1_0[i];
    }
    if (!c) return;
    var sig = null;
    for (var j = 0; j < VG.v11Data.sigWeapons.length; j++) {
      if (VG.v11Data.sigWeapons[j].classId === classId) sig = VG.v11Data.sigWeapons[j];
    }

    var old = document.querySelector('.v11-modal');
    if (old) old.remove();

    var modal = el('div', 'v11-modal');
    var box = el('div', 'v11-modal-box');
    box.appendChild(el('div', 'scene-tag star', '极境记忆留影 · 高清鉴赏'));

    var grid = el('div', 'hd-preview-grid');
    grid.style.marginTop = '8px';
    var img = el('img', 'hd-preview-img');
    img.src = c.portrait_hd;
    img.alt = c.name;
    grid.appendChild(img);

    var info = el('div', '');
    var h = el('div', 'sub-title', c.name + ' · ' + c.demo_hero);
    h.style.color = c.theme_color;
    info.appendChild(h);
    info.appendChild(el('p', 'v11-muted', c.demo_caption));
    if (sig) {
      var sc = el('div', 'v11-card gold');
      sc.style.marginTop = '8px';
      sc.appendChild(el('div', 'hub-equip-name gold', '★ 专属神兵：' + sig.name));
      sc.appendChild(el('div', 'v11-muted', sig.fxDesc));
      sc.appendChild(el('div', 'v11-muted', '「' + sig.lore + '」'));
      info.appendChild(sc);
    }
    grid.appendChild(info);
    box.appendChild(grid);

    var act = el('div', 'panel-actions');
    act.style.marginTop = '10px';
    act.appendChild(btn('重播极境演示特效', function () {
      modal.remove();
      VG.fx && VG.fx.startDemo(classId, 2.2);
      VG.audio && VG.audio.confirm();
    }, 'primary', '▶'));
    act.appendChild(btn('关闭留影', function () { modal.remove(); }, 'ghost'));
    box.appendChild(act);
    modal.appendChild(box);
    modal.addEventListener('pointerdown', function (ev) { if (ev.target === modal) modal.remove(); });
    document.body.appendChild(modal);
  };

  /* ---------------- 奥赫玛主城 1.1 枢纽 ---------------- */
  UI11.buildOkhemaHub = function (panel) {
    panel.innerHTML = '';
    panel.className = 'panel';
    VG.v11.syncGauges();

    var s = VG.v11.s;
    var bonus = VG.v11.getCombatBonus();
    var eq = bonus.weapon;

    var wrap = el('div', 'hub-wrap');

    // 顶栏资源条
    var header = el('div', 'hub-header');
    var tb = el('div', 'hub-title-box');
    tb.appendChild(el('span', 'sub-title', '前线城邦 · 奥赫玛'));
    tb.appendChild(el('span', 'hub-ver-tag', '1.2.5 逐火完整版'));
    header.appendChild(tb);

    var res = el('div', 'hub-res-bar');
    res.appendChild(el('span', 'res-pill gold', '💰 ' + s.coins + ' 币'));
    res.appendChild(el('span', 'res-pill purple', '💎 晶屑 ' + (s.mats.blacktide_shard || 0)));
    res.appendChild(el('span', 'res-pill pink', '✦ 秘银 ' + (s.mats.dawn_mithril || 0)));
    res.appendChild(el('span', 'res-pill', '🎫 深渊券 ' + (s.items.abyss_ticket || 0)));
    header.appendChild(res);
    wrap.appendChild(header);

    // 当前装备与战力条（点击直接进入🎒装备与行囊换装！）
    var eqBar = el('div', 'hub-equip-strip clickable');
    var eqLeft = el('span', '');
    eqLeft.appendChild(el('span', '', '🎒 当前佩兵：'));
    var eqCls = eq.rarity === 5 ? 'gold' : eq.rarity >= 4.5 ? 'pink' : '';
    var eqNm = el('span', 'hub-equip-name ' + eqCls, eq.name + (eq.plus ? ' +' + eq.plus : '') + (eq.rarity === 5 ? ' [' + VG.v11.refineText(eq.refine) + ']' : ''));
    eqLeft.appendChild(eqNm);
    eqBar.appendChild(eqLeft);
    var ultOn = VG.v11.canUseUltimate(VG.save && VG.save.classId);
    eqBar.appendChild(el('span', '', (ultOn ? '✦奥义已解锁' : '🔒需本职专武开奥义') + ' · 点击换装 ➔'));
    eqBar.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      VG.audio && VG.audio.ui();
      UI11.renderBag(panel);
    });
    wrap.appendChild(eqBar);

    // 八大核心功能网格
    var grid = el('div', 'hub-grid');
    var tiles = [
      { ico: '🗺', name: '世界地图·出征', desc: '平安区搬砖 / 多房危险地下城 / 深渊砸柱爆粉装', cls: 'accent-gold', fn: function () { UI11.renderStages(panel); } },
      { ico: '🎒', name: '装备与行囊', desc: '一键换已抽神兵 / 解封粉装 / 查看专武奥义状态', cls: 'accent-pink', fn: function () { UI11.renderBag(panel); } },
      { ico: '✦', name: '神兵祈愿', desc: '0.7% 五职业专武池 · 80/160 保底 · 装备解锁奥义', cls: 'accent-purple', fn: function () { UI11.renderGacha(panel); } },
      { ico: '⚒', name: '工坊铁砧', desc: '晶屑强化武器 · +10 以上失败碎武！', cls: 'accent-gold', fn: function () { UI11.renderAnvil(panel); } },
      { ico: '🛒', name: '奇美拉杂货', desc: '止血红药 / 蜜麦疲劳药 / 复活币 / 深渊券', cls: '', fn: function () { UI11.renderShop(panel); } },
      { ico: '⚖', name: '迷迷拍卖行', desc: '空间锚点高价变现 · 5% 税 · 试探霍克彩蛋', cls: '', fn: function () { UI11.renderAuction(panel); } },
      { ico: '✎', name: '梦叶论坛', desc: '手写涂鸦发帖 · 围观甘雨双金与风神热帖', cls: '', fn: function () { UI11.renderForum(panel); } },
      { ico: '🏆', name: '榜单与出境', desc: '三国天梯总榜 & 边界断连彩蛋', cls: '', fn: function () { UI11.renderBoard(panel); } }
    ];

    tiles.forEach(function (t) {
      var card = el('button', 'hub-tile ' + t.cls);
      card.type = 'button';
      var top = el('div', 'hub-tile-top');
      top.appendChild(el('span', '', t.name));
      top.appendChild(el('span', 'hub-tile-ico', t.ico));
      card.appendChild(top);
      card.appendChild(el('div', 'hub-tile-desc', t.desc));
      card.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        VG.audio && VG.audio.unlock();
        VG.audio && VG.audio.ui();
        t.fn();
      });
      grid.appendChild(card);
    });
    wrap.appendChild(grid);

    // 底部快捷操作（保留 1.0 空树屋 / 战绩卡 / 重选 + 漫步主城 / 层岩茶棚 / 拓印新叶）
    var foot = el('div', 'hub-foot-actions');
    foot.appendChild(btn('🏛 漫步奥赫玛街市', function () {
      VG.v11.currentStage = 'okhema_town';
      VG.save && VG.save.unlock('town_stroll');
      VG.audio.confirm();
      VG.game.enter('combat');
    }, 'primary small'));
    foot.appendChild(btn('🍵 层岩茶棚', function () { UI11.showTeaEvent(panel); }, 'ghost small'));
    foot.appendChild(btn('🍃 拓印子叶', function () {
      var r = VG.v11.mintNewLeaf();
      VG.ui.toast(r.msg, 2800, r.ok ? 'jade' : 'pink');
      UI11.buildOkhemaHub(panel);
    }, 'ghost small'));
    foot.appendChild(btn('空树屋', function () { VG.audio.back(); VG.game.enter('empty'); }, 'ghost small', '⌂'));
    foot.appendChild(btn('战绩卡', function () { VG.audio.confirm(); VG.game.enter('card'); }, 'ghost small', '▤'));
    foot.appendChild(btn('换职业', function () { VG.game.enter('classes'); }, 'ghost small', '↺'));
    foot.appendChild(btn('告示', function () { UI11.showUpdateNotice(true); }, 'ghost small', '📜'));
    wrap.appendChild(foot);

    panel.appendChild(wrap);
    UI11.showUpdateNotice(false);
  };

  function makeSubHeader(panel, title) {
    panel.innerHTML = '';
    panel.className = 'panel';
    var wrap = el('div', 'sub-wrap');
    var head = el('div', 'sub-head');
    head.appendChild(el('span', 'sub-title', title));
    head.appendChild(btn('返回奥赫玛', function () { UI11.buildOkhemaHub(panel); }, 'ghost small', '←'));
    wrap.appendChild(head);
    panel.appendChild(wrap);
    return wrap;
  }

  /* ---------------- 1. 逐火世界地图（平安地区 × 危险地下城） ---------------- */
  var stageTab = 'all';
  UI11.renderStages = function (panel) {
    var wrap = makeSubHeader(panel, '🗺 逐火世界地图 · 平安地区 × 危险地下城');
    var s = VG.v11.s;
    var topBar = el('div', 'v11-row');
    var tabs = el('div', 'zone-tabs');
    [
      { id: 'all', label: '全部区域' },
      { id: 'safe', label: '🌿 平安地区' },
      { id: 'danger', label: '⚔ 危险地下城' }
    ].forEach(function (tb) {
      var b = btn(tb.label, function () { stageTab = tb.id; UI11.renderStages(panel); }, (stageTab === tb.id ? 'primary' : 'ghost') + ' small');
      tabs.appendChild(b);
    });
    topBar.appendChild(tabs);
    topBar.appendChild(el('span', 'v11-muted', '疲劳 ' + s.fatigue + '% · 光合 ' + s.photo + '% · 深渊券 ' + (s.items.abyss_ticket || 0)));
    wrap.appendChild(topBar);

    var list = el('div', 'sub-scroll');
    // 若在平安区视图，附带快速跳转茶棚与空树屋
    if (stageTab === 'safe') {
      var cTea = el('div', 'v11-card');
      var rT = el('div', 'v11-row');
      rT.appendChild(el('strong', '', '🍵 层岩东口 · 芦席茶棚'));
      rT.appendChild(el('span', 'zone-badge safe', '平安休整区'));
      rT.appendChild(btn('进棚歇脚', function () { UI11.showTeaEvent(panel); }, 'primary small'));
      cTea.appendChild(rT);
      cTea.appendChild(el('div', 'v11-muted', '绝对安全区：喝碗粗茶恢复光合与每日疲劳，偶遇玄金长袍茶客等三国烟火事件。'));
      list.appendChild(cTea);
    }

    VG.v11Data.stages.forEach(function (st) {
      if (stageTab !== 'all' && st.zone !== stageTab) return;
      var isAbyss = st.id === 'dungeon_abyss';
      var isBoss = st.id === 'boss_armored';
      var badgeCls = st.zone === 'safe' ? 'safe' : isAbyss ? 'abyss' : isBoss ? 'boss' : st.id === 'frontline' ? 'hard' : 'normal';
      var card = el('div', 'v11-card ' + (isBoss ? 'gold' : (isAbyss || st.zone === 'safe') ? 'pink' : ''));
      var r1 = el('div', 'v11-row');
      r1.appendChild(el('strong', '', (st.zone === 'safe' ? '🌿 ' : isAbyss ? '🌀 ' : '⚔ ') + st.name));
      r1.appendChild(el('span', 'zone-badge ' + badgeCls, st.danger + (st.rooms > 1 ? ' · ' + st.rooms + ' 房间' : '')));
      card.appendChild(r1);
      card.appendChild(el('div', 'v11-muted', st.desc));
      var r2 = el('div', 'v11-row');
      var costTxt = '疲劳 ' + st.fatigueCost + '% · 光合 ' + st.photoCost + '%' + (st.ticketCost ? ' · 🎫 深渊券×' + st.ticketCost : '');
      r2.appendChild(el('span', 'v11-muted', '消耗：' + costTxt + ' ｜ ' + st.rewards));
      r2.appendChild(btn(st.zone === 'safe' ? '进入平安区' : isAbyss ? '砸柱刷深渊！' : '出征地下城', function () {
        var chk = VG.v11.canEnterStage(st.id);
        if (!chk.ok) { VG.ui.toast(chk.msg, 2400, 'pink'); return; }
        VG.v11.consumeStageCost(st.id);
        VG.v11.currentStage = st.id;
        VG.audio.confirm();
        VG.game.enter('combat');
      }, 'primary small', st.zone === 'safe' ? '🌿' : '⚔'));
      card.appendChild(r2);
      list.appendChild(card);
    });
    wrap.appendChild(list);
  };

  /* ---------------- 2. 奥赫玛工坊铁砧（强化目标与当前穿戴彻底解耦！） ---------------- */
  var useProtectFlag = false;
  var anvilTargetId = null;
  UI11.renderAnvil = function (panel) {
    var wrap = makeSubHeader(panel, '⚒ 奥赫玛工坊铁砧 · 武器强化');
    var s = VG.v11.s;
    if (!anvilTargetId || !s.weapons[anvilTargetId]) anvilTargetId = VG.v11.getEquipped().id;
    var w = VG.v11.normalizeWeapon(s.weapons[anvilTargetId]);
    var info = VG.v11.getEnhanceInfo(w);

    // 切换待强化武器（绝不修改当前装备槽！）
    var wRow = el('div', 'gacha-targets');
    for (var id in s.weapons) {
      (function (wp) {
        wp = VG.v11.normalizeWeapon(wp);
        var clsTxt = VG.v11.CLASS_NAMES[wp.classId] || '';
        var chip = el('button', 'gacha-chip' + (anvilTargetId === wp.id ? ' on' : ''),
          (wp.rarity === 5 ? '★ ' : '') + wp.name + (wp.plus ? ' +' + wp.plus : '') + ' [' + clsTxt + ']' + (wp.rarity === 5 ? ' (' + VG.v11.refineText(wp.refine) + ')' : ''));
        chip.type = 'button';
        chip.addEventListener('pointerdown', function (ev) {
          ev.stopPropagation();
          anvilTargetId = wp.id;
          UI11.renderAnvil(panel);
        });
        wRow.appendChild(chip);
      })(s.weapons[id]);
    }
    wrap.appendChild(wRow);

    var stage = el('div', 'anvil-stage');
    var left = el('div', '');
    left.appendChild(el('div', 'hub-equip-name ' + (w.rarity === 5 ? 'gold' : ''), w.name + (w.rarity === 5 ? ' · ' + VG.v11.refineText(w.refine) : '')));
    left.appendChild(el('div', 'v11-muted', info.max
      ? '已达 +15 巅峰强化！'
      : '成功率 ' + Math.round(info.rate * 100) + '% ｜ 消耗：' + info.coinCost + ' 金币 + ' + info.shardCost + ' 黑潮晶屑（现有 ' + s.coins + ' 币 / ' + (s.mats.blacktide_shard || 0) + ' 晶屑）'));
    if (info.canShatter) {
      var warn = el('div', 'v11-muted', '⚠ 警告：+10 以上失败将直接碎武器归零！（现有强化保护券：' + (s.items.protect_charm || 0) + ' 张）');
      warn.style.color = '#ff9d9d';
      left.appendChild(warn);
    }
    stage.appendChild(left);
    stage.appendChild(el('div', 'anvil-lvl', '+' + (w.plus || 0)));
    wrap.appendChild(stage);

    wrap.appendChild(el('div', 'anvil-quote', '奥赫玛铁匠：' + VG.v11.lastBlacksmithMsg));

    var act = el('div', 'v11-row');
    if (info.canShatter) {
      act.appendChild(btn((useProtectFlag ? '☑ 已启用保护券' : '☐ 使用强化保护券') + ' (' + (s.items.protect_charm || 0) + ')', function () {
        useProtectFlag = !useProtectFlag;
        UI11.renderAnvil(panel);
      }, 'ghost small'));
    }
    act.appendChild(btn(info.max ? '已满级' : '砸向铁砧强化！', function () {
      var res = VG.v11.enhanceWeapon(useProtectFlag, anvilTargetId);
      VG.ui.toast(res.msg, 2200, res.shattered ? 'pink' : res.success ? 'jade' : '');
      UI11.renderAnvil(panel);
    }, 'primary', '⚒'));
    wrap.appendChild(act);
  };

  /* ---------------- 3. 奇美拉杂货摊（统一强化保护券 4800 金币与每日共享限购） ---------------- */
  UI11.renderShop = function (panel) {
    var left = VG.v11.getProtectVoucherLeft ? VG.v11.getProtectVoucherLeft() : 10;
    var wrap = makeSubHeader(panel, '🛒 奇美拉杂货摊（金币 ' + VG.v11.s.coins + '）');
    var tip = el('div', 'v11-muted', '※ 【强化保护券】与迷迷拍卖行共享全存档每日限购：今日剩余 ' + left + ' / 10 张（4800 金币/张）');
    tip.style.marginBottom = '6px';
    wrap.appendChild(tip);
    var list = el('div', 'sub-scroll');
    VG.v11Data.shopItems.forEach(function (it) {
      var card = el('div', 'v11-card');
      var r1 = el('div', 'v11-row');
      var owned = it.matId ? (VG.v11.s.mats[it.matId] || 0) : (VG.v11.s.items[it.id] || 0);
      var limTag = it.id === 'protect_charm' ? ' · 今日剩 ' + left + '/10' : '';
      r1.appendChild(el('strong', '', it.icon + ' ' + it.name + '（持有 ' + owned + limTag + '）'));
      var rBtns = el('div', 'v11-row');
      if (it.id === 'honey_fatigue' && owned > 0) {
        rBtns.appendChild(btn('喝一瓶', function () {
          VG.v11.useItem('honey_fatigue');
          UI11.renderShop(panel);
        }, 'ghost small'));
      }
      var buyB = btn((it.id === 'protect_charm' && left <= 0) ? '今日已售罄' : (it.price + ' 金币购买'), function () {
        var r = VG.v11.buyShopItem(it.id);
        VG.ui.toast(r.msg, 2200, r.ok ? 'jade' : 'pink');
        UI11.renderShop(panel);
      }, (it.id === 'protect_charm' && left <= 0) ? 'ghost small' : 'primary small');
      if (it.id === 'protect_charm' && left <= 0) buyB.disabled = true;
      rBtns.appendChild(buyB);
      r1.appendChild(rBtns);
      card.appendChild(r1);
      card.appendChild(el('div', 'v11-muted', it.desc));
      list.appendChild(card);
    });
    wrap.appendChild(list);
  };

  /* ---------------- 4. 逐火神兵祈愿 ---------------- */
  var lastPullResults = [];
  UI11.renderGacha = function (panel) {
    var wrap = makeSubHeader(panel, '✦ 逐火神兵祈愿（专武池 · 剩余 ' + VG.v11.s.coins + ' 金币）');
    var g = VG.v11.s.gacha;

    var banner = el('div', 'gacha-banner');
    banner.appendChild(el('div', 'v11-muted',
      '不抽角色、只抽职业专武！专属武器基础概率 1% ｜ 80 抽保底出金 ｜ 通关任意完整副本奖 6000 金币。'));
    banner.appendChild(el('div', 'v11-muted',
      '当前水位：' + g.pity + ' / 80 抽 ｜ 大保底状态：' + (g.guaranteed ? '★ 下次出金必中定轨！' : '小保底 50%') + ' ｜ 累计出金：' + g.goldCount));

    var tRow = el('div', 'gacha-targets');
    VG.v11Data.sigWeapons.forEach(function (w) {
      var chip = el('button', 'gacha-chip' + (g.targetId === w.id ? ' on' : ''), '定轨：' + w.name);
      chip.type = 'button';
      chip.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        g.targetId = w.id;
        VG.v11.save();
        UI11.renderGacha(panel);
      });
      tRow.appendChild(chip);
    });
    banner.appendChild(tRow);
    wrap.appendChild(banner);

    var act = el('div', 'v11-row');
    function runPullWithMeteor(n) {
      var r = VG.v11.pullGacha(n);
      if (!r.ok) { VG.ui.toast(r.msg, 2200, 'pink'); return; }
      var hasPurple = r.results.some(function (x) { return x.rarity === 4; });
      var tone = r.hasGold ? 'gold' : hasPurple ? 'purple' : 'blue';
      var ov = el('div', 'meteor-overlay ' + tone);
      ov.appendChild(el('div', 'meteor-streak'));
      document.body.appendChild(ov);
      setTimeout(function () {
        ov.remove();
        lastPullResults = r.results;
        if (r.hasGold) VG.ui.toast('✦ 流星璀璨！获得五星逐火神兵！', 2800, 'jade');
        UI11.renderGacha(panel);
      }, 640);
    }
    act.appendChild(btn('单抽祈愿（300 金币）', function () { runPullWithMeteor(1); }, 'ghost'));
    act.appendChild(btn('十连祈愿（3000 金币）', function () { runPullWithMeteor(10); }, 'primary', '✦'));
    wrap.appendChild(act);

    if (lastPullResults.length) {
      var grid = el('div', 'gacha-results');
      lastPullResults.forEach(function (it, idx) {
        var box = el('div', 'pull-item r' + it.rarity);
        box.style.animationDelay = (idx * 0.04) + 's';
        box.appendChild(el('div', '', (it.rarity === 5 ? '★★★★★ ' : it.rarity === 4 ? '★★★★ ' : '★★★ ') + it.name));
        box.appendChild(el('div', 'v11-muted', it.note + (it.offBanner ? ' (歪了·下次必中)' : '')));
        grid.appendChild(box);
      });
      wrap.appendChild(grid);
      var bagGo = el('div', 'panel-actions');
      bagGo.appendChild(btn('🎒 前往装备与行囊 · 切换神兵武器', function () { UI11.renderBag(panel); }, 'primary small'));
      wrap.appendChild(bagGo);
    }
  };

  /* ---------------- 5. 迷迷拍卖行 ---------------- */
  UI11.renderAuction = function (panel) {
    var wrap = makeSubHeader(panel, '⚖ 拍卖行 · 迷迷空间锚点（5% 虚拟税）');
    wrap.appendChild(el('div', 'v11-muted', '三国跨城明码标价交割，再也不用被酒馆门口的二道贩子霍克拦路压价啦！（当前金币：' + VG.v11.s.coins + '）'));
    var list = el('div', 'sub-scroll');
    // 封装粉装专柜（未解封可卖高价，解封即绑定装备！）
    var pinks = VG.v11.s.sealedPinks || [];
    pinks.forEach(function (pk) {
      var pCard = el('div', 'v11-card pink');
      var pr1 = el('div', 'v11-row');
      pr1.appendChild(el('strong', '', '✦ 未解封 ' + pk.name + '（ATK ' + pk.atk + '）'));
      pr1.appendChild(el('span', 'res-pill pink', '封装粉装 · 1680 币'));
      pCard.appendChild(pr1);
      var pr2 = el('div', 'v11-row');
      pr2.appendChild(el('span', 'v11-muted', '未解封可挂拍卖行卖给富豪，或滴血解封直接装备！'));
      var pb = el('div', 'v11-row');
      pb.appendChild(btn('滴血解封装备', function () {
        var r = VG.v11.unsealPink(pk.uid);
        VG.ui.toast(r.msg, 2600, 'pink');
        UI11.renderAuction(panel);
      }, 'ghost small'));
      pb.appendChild(btn('1680币挂拍（5%税）', function () {
        var r = VG.v11.sellSealedPink(pk.uid);
        VG.ui.toast(r.msg, 2600, 'jade');
        UI11.renderAuction(panel);
      }, 'primary small'));
      pr2.appendChild(pb);
      pCard.appendChild(pr2);
      list.appendChild(pCard);
    });

    var keys = ['dawn_mithril', 'abyss_ticket', 'blacktide_shard', 'red_potion'];
    keys.forEach(function (k) {
      var cfg = VG.v11Data.auctionPrices[k];
      var have = (k === 'red_potion' || k === 'abyss_ticket') ? (VG.v11.s.items[k] || 0) : (VG.v11.s.mats[k] || 0);
      var card = el('div', 'v11-card ' + (k === 'dawn_mithril' ? 'pink' : ''));
      var r1 = el('div', 'v11-row');
      r1.appendChild(el('strong', '', cfg.name + '（持有 ' + have + ' ' + cfg.unit + '）'));
      r1.appendChild(el('span', 'res-pill gold', '拍卖行价 ' + cfg.base + ' 金币'));
      card.appendChild(r1);
      var r2 = el('div', 'v11-row');
      r2.appendChild(el('span', 'v11-muted', '对比：奸商霍克仅收 ' + cfg.hawke + ' 金币/' + cfg.unit));
      var btns = el('div', 'v11-row');
      btns.appendChild(btn('卖 1 ' + cfg.unit + '（扣5%税）', function () {
        var r = VG.v11.sellAuction(k, 1, false);
        VG.ui.toast(r.msg, 2400, r.ok ? 'jade' : 'pink');
        UI11.renderAuction(panel);
      }, 'primary small'));
      if (have > 1) {
        btns.appendChild(btn('全卖（×' + have + '）', function () {
          var r = VG.v11.sellAuction(k, have, false);
          VG.ui.toast(r.msg, 2400, r.ok ? 'jade' : 'pink');
          UI11.renderAuction(panel);
        }, 'ghost small'));
      }
      r2.appendChild(btns);
      card.appendChild(r2);
      list.appendChild(card);
    });
    wrap.appendChild(list);
    var hawkeBar = el('div', 'v11-card gold');
    var hr = el('div', 'v11-row');
    hr.appendChild(el('span', 'v11-muted', '蒙德酒馆彩蛋：带着粉色【黎明秘银】去逗逗压价二道贩子霍克？'));
    hr.appendChild(btn('试探奸商霍克（西风骑士剧情）', function () {
      var r = VG.v11.bustHawke();
      VG.ui.toast(r.msg, 3200, r.ok ? 'jade' : 'pink');
      UI11.renderAuction(panel);
    }, 'primary small', '⚔'));
    hawkeBar.appendChild(hr);
    wrap.appendChild(hawkeBar);
  };

  /* ---------------- 6. 手写涂鸦 · 梦叶论坛 ---------------- */
  function makeStickmanDoodleUrl() {
    var c = document.createElement('canvas');
    c.width = 240; c.height = 76;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#081310';
    ctx.fillRect(0, 0, 240, 76);
    ctx.strokeStyle = '#9af0cf';
    ctx.lineWidth = 2;
    // 愤怒火柴人
    ctx.beginPath(); ctx.arc(54, 22, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(54, 30); ctx.lineTo(54, 52); ctx.moveTo(54, 36); ctx.lineTo(78, 30); ctx.moveTo(54, 52); ctx.lineTo(44, 68); ctx.moveTo(54, 52); ctx.lineTo(66, 68); ctx.stroke();
    // 木棍敲铁匠
    ctx.strokeStyle = '#ffd97a';
    ctx.beginPath(); ctx.moveTo(78, 30); ctx.lineTo(126, 20); ctx.stroke();
    // 铁砧与抱头铁匠
    ctx.fillStyle = '#5f6f78';
    ctx.fillRect(156, 46, 46, 16);
    ctx.strokeStyle = '#ff9898';
    ctx.beginPath(); ctx.arc(140, 28, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(140, 35); ctx.lineTo(140, 56); ctx.stroke();
    ctx.fillStyle = '#ffe399';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('叮！碎了！', 148, 22);
    return c.toDataURL();
  }

  UI11.renderForum = function (panel) {
    var wrap = makeSubHeader(panel, '✎ 梦叶论坛 · 三国手写画板');

    // 发帖 + 涂鸦板
    var composer = el('div', 'v11-card');
    var input = el('input', 'name-input');
    input.placeholder = '写下你的欧气晒金、碎武控诉或攻略吐槽…';
    input.maxLength = 140;
    input.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    composer.appendChild(input);

    var dWrap = el('div', 'draw-pad-wrap');
    var cv = el('canvas', 'draw-canvas');
    cv.width = 360; cv.height = 92;
    var dctx = cv.getContext('2d');
    var drawing = false, hasStroke = false, penColor = '#9af0cf';

    function pt(ev) {
      var r = cv.getBoundingClientRect();
      return { x: (ev.clientX - r.left) * cv.width / r.width, y: (ev.clientY - r.top) * cv.height / r.height };
    }
    cv.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      drawing = true; hasStroke = true;
      var p = pt(ev);
      dctx.strokeStyle = penColor; dctx.lineWidth = 2.4; dctx.lineCap = 'round';
      dctx.beginPath(); dctx.moveTo(p.x, p.y);
      try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!drawing) return;
      ev.stopPropagation();
      var p = pt(ev);
      dctx.lineTo(p.x, p.y); dctx.stroke();
    });
    cv.addEventListener('pointerup', function () { drawing = false; });
    cv.addEventListener('pointercancel', function () { drawing = false; });
    dWrap.appendChild(cv);

    var dTools = el('div', 'v11-row');
    dTools.appendChild(btn('翡翠笔', function () { penColor = '#9af0cf'; }, 'ghost small'));
    dTools.appendChild(btn('金光笔', function () { penColor = '#ffd97a'; }, 'ghost small'));
    dTools.appendChild(btn('樱粉笔', function () { penColor = '#ffaad4'; }, 'ghost small'));
    dTools.appendChild(btn('清空画板', function () { dctx.clearRect(0, 0, cv.width, cv.height); hasStroke = false; }, 'ghost small'));
    dTools.appendChild(btn('发布手写帖', function () {
      var r = VG.v11.addForumPost(input.value, hasStroke ? cv.toDataURL('image/png') : '');
      if (!r.ok) { VG.ui.toast(r.msg, 1800, 'pink'); return; }
      VG.ui.toast('新帖已传遍三国梦叶论坛！（解锁徽章）', 2200, 'jade');
      UI11.renderForum(panel);
    }, 'primary small', '✎'));
    dWrap.appendChild(dTools);
    composer.appendChild(dWrap);
    wrap.appendChild(composer);

    // 帖子列表
    var list = el('div', 'sub-scroll');
    list.style.maxHeight = '145px';
    var stickUrl = makeStickmanDoodleUrl();
    VG.v11.getAllPosts().forEach(function (p) {
      var card = el('div', 'forum-post');
      var top = el('div', 'v11-row');
      top.appendChild(el('span', 'forum-author', p.author + ' · [' + p.region + '] · ' + p.time));
      var liked = !!VG.v11.s.likedIds[p.id];
      top.appendChild(btn((liked ? '♥ ' : '♡ ') + (p.likes + (liked ? 1 : 0)), function () {
        VG.v11.toggleLike(p.id);
        UI11.renderForum(panel);
      }, 'ghost small'));
      card.appendChild(top);
      card.appendChild(el('div', 'forum-body', p.body));
      if (p.doodleUrl || p.doodleKind === 'stickman_anvil') {
        var im = el('img', 'forum-doodle');
        im.src = p.doodleUrl || stickUrl;
        card.appendChild(im);
      }
      if (p.replies) {
        p.replies.forEach(function (rp) {
          card.appendChild(el('div', 'forum-reply', rp.author + '：' + rp.text));
        });
      }
      list.appendChild(card);
    });
    wrap.appendChild(list);
  };

  /* ---------------- 7. 榜单与公会 ---------------- */
  UI11.renderBoard = function (panel) {
    var wrap = makeSubHeader(panel, '🏆 三国天梯总榜 & 公会驻地');
    var bonus = VG.v11.getCombatBonus();
    var myCls = '负世剑士';
    if (VG.game.manifest) {
      VG.game.manifest.assets.classes_1_0.forEach(function (c) { if (c.id === VG.save.classId) myCls = c.name; });
    }
    var rows = VG.v11Data.leaderboard.slice();
    rows.push({ name: (VG.save.name || '无火旅人') + '（你）', cls: myCls, score: bonus.powerScore, tag: '逐火新星', me: true });
    rows.sort(function (a, b) { return b.score - a.score; });

    var list = el('div', 'sub-scroll');
    rows.forEach(function (r, idx) {
      var card = el('div', 'v11-card ' + (r.me ? 'gold' : ''));
      var row = el('div', 'v11-row');
      row.appendChild(el('strong', '', '#' + (idx + 1) + '  ' + r.name + '  [' + r.cls + ']'));
      row.appendChild(el('span', 'res-pill ' + (r.me ? 'gold' : ''), r.tag + ' · 战力 ' + r.score));
      card.appendChild(row);
      list.appendChild(card);
    });
    wrap.appendChild(list);
    var bFoot = el('div', 'panel-actions');
    bFoot.appendChild(btn('🗺 试着跨出三国边界（出境提示彩蛋）', function () { UI11.triggerBorderWarning(); }, 'ghost small'));
    wrap.appendChild(bFoot);
  };

  /* ---------------- 11. 🎒 独立装备与行囊面板（一键换武器 / 解封粉装 / 专武奥义状态） ---------------- */
  UI11.renderBag = function (panel) {
    var wrap = makeSubHeader(panel, '🎒 装备与行囊 · 武器换装');
    var s = VG.v11.s;
    var curClsId = (VG.save && VG.save.classId) || 'phainon';
    var clsMap = { phainon: '负世剑士', hyacine: '晨昏医师', anaxa: '理性术士', tribbie: '门径祭司', castorice: '冥镰使' };
    var ultUnlocked = VG.v11.canUseUltimate(curClsId);

    var banner = el('div', 'v11-card ' + (ultUnlocked ? 'gold' : ''));
    banner.appendChild(el('strong', '', '当前职业：【' + (clsMap[curClsId] || curClsId) + '】 ｜ 奥义状态：' + (ultUnlocked ? '✦ 已装备本职专武，极境奥义 [O] 已解锁！' : '🔒 未装备本职五星专武【' + VG.v11.getClassSigName(curClsId) + '】')));
    banner.appendChild(el('div', 'v11-muted', '提示：剑士仅限剑类武器，冥镰使仅限镰刀类武器；抽到的跨职业武器会安全保存在行囊中。'));
    wrap.appendChild(banner);

    var list = el('div', 'sub-scroll');
    var wIds = Object.keys(s.weapons);
    wIds.sort(function (a, b) { return (s.weapons[b].rarity || 0) - (s.weapons[a].rarity || 0); });
    wIds.forEach(function (id) {
      var wp = VG.v11.normalizeWeapon(s.weapons[id]);
      var isEq = s.equippedId === wp.id;
      var chk = VG.v11.canEquipWeapon(wp, curClsId);
      var card = el('div', 'v11-card ' + (wp.rarity === 5 ? 'gold' : wp.rarity >= 4.5 ? 'pink' : ''));
      var r1 = el('div', 'v11-row');
      var tag = wp.rarity === 5 ? '★★★★★ 专武' : wp.rarity >= 4.5 ? '✦ 绑定粉装' : '制式武器';
      r1.appendChild(el('strong', '', wp.name + (wp.plus ? ' +' + wp.plus : '') + (wp.rarity === 5 ? ' [' + VG.v11.refineText(wp.refine) + ']' : '')));
      r1.appendChild(el('span', 'res-pill ' + (wp.rarity === 5 ? 'gold' : wp.rarity >= 4.5 ? 'pink' : ''), isEq ? '✔ 已装备' : tag));
      card.appendChild(r1);
      var ownerCls = '武器类型：' + chk.weaponTypeName + ' ｜ 适用职业：' + chk.reqClassName;
      card.appendChild(el('div', 'v11-muted', '基础攻击 ' + (wp.atk || 10) + ' ｜ ' + ownerCls));
      if (!chk.ok) {
        var warn = el('div', 'v11-muted', '【当前职业无法装备】【适用职业：' + chk.reqClassName + '】');
        warn.style.color = '#ff9d9d';
        card.appendChild(warn);
      }
      var r2 = el('div', 'v11-row');
      if (!isEq) {
        var eqBtn = btn(chk.ok ? '立刻装备' : '无法装备', function () {
          var r = VG.v11.equipWeapon(wp.id);
          VG.ui.toast(r.msg, 2400, r.ok ? 'jade' : 'pink');
          UI11.renderBag(panel);
        }, chk.ok ? 'primary small' : 'ghost small');
        if (!chk.ok) eqBtn.disabled = true;
        r2.appendChild(eqBtn);
      }
      r2.appendChild(btn('去铁砧强化', function () {
        anvilTargetId = wp.id;
        UI11.renderAnvil(panel);
      }, 'ghost small', '⚒'));
      card.appendChild(r2);
      list.appendChild(card);
    });

    (s.sealedPinks || []).forEach(function (pk) {
      var pCard = el('div', 'v11-card pink');
      var pr1 = el('div', 'v11-row');
      pr1.appendChild(el('strong', '', '📦 未解封 ' + pk.name + '（ATK ' + pk.atk + '）'));
      pr1.appendChild(btn('滴血解封并装备', function () {
        var r = VG.v11.unsealPink(pk.uid);
        VG.ui.toast(r.msg, 2400, 'pink');
        UI11.renderBag(panel);
      }, 'primary small'));
      pCard.appendChild(pr1);
      list.appendChild(pCard);
    });

    var matCard = el('div', 'v11-card');
    matCard.appendChild(el('strong', '', '📦 随身行囊耗材'));
    matCard.appendChild(el('div', 'v11-muted',
      '💰 金币 ' + s.coins + ' ｜ 💎 黑潮晶屑 ' + (s.mats.blacktide_shard || 0) + ' ｜ ✦ 黎明秘银 ' + (s.mats.dawn_mithril || 0) +
      ' ｜ 🧪 红药 ' + (s.items.red_potion || 0) + ' ｜ 🍯 疲劳药 ' + (s.items.honey_fatigue || 0) +
      ' ｜ 🪙 复活币 ' + (s.reviveCoins != null ? s.reviveCoins : 10) + ' ｜ 🛡 强化保护券 ' + (s.items.protect_charm || 0) + ' ｜ 🎫 深渊券 ' + (s.items.abyss_ticket || 0)));
    if ((s.items.honey_fatigue || 0) > 0) {
      matCard.appendChild(btn('🍯 喝一瓶蜜麦疲劳药 (+35% 疲劳)', function () {
        VG.v11.useItem('honey_fatigue');
        UI11.renderBag(panel);
      }, 'ghost small'));
    }
    list.appendChild(matCard);
    wrap.appendChild(list);
  };

  /* ---------------- 8. 离开三国边界彩蛋 ---------------- */
  UI11.triggerBorderWarning = function () {
    VG.save && VG.save.unlock('border_warn');
    VG.audio && VG.audio.back();
    var old = document.querySelector('.v11-modal');
    if (old) old.remove();
    var modal = el('div', 'v11-modal');
    var box = el('div', 'v11-modal-box');
    box.style.textAlign = 'center';
    box.appendChild(el('div', 'scene-tag dim', '浅脉连接中断 · 进度已自动封存'));
    var p = el('p', 'ending-line', VG.v11Data.borderWarning);
    p.style.margin = '14px 0';
    box.appendChild(p);
    box.appendChild(el('div', 'v11-muted', '（稻妻隔着雷暴，纳塔地脉碎裂，枫丹落差太高，至冬太远——当前仅须弥、璃月、蒙德浅脉已通）'));
    var act = el('div', 'panel-actions');
    act.style.marginTop = '12px';
    act.appendChild(btn('返回须弥 / 璃月 / 蒙德境内', function () { modal.remove(); }, 'primary'));
    box.appendChild(act);
    modal.appendChild(box);
    modal.addEventListener('pointerdown', function (ev) { if (ev.target === modal) modal.remove(); });
    document.body.appendChild(modal);
      VG.ui.toast('彩蛋徽章解锁：三国边界 · 暂不支持', 2200, 'pink');
  };

  /* ---------------- 10. 平安主城 NPC 直接打开指定面板 ---------------- */
  UI11.openHubSection = function (section) {
    var oldBar = document.getElementById('squadBar');
    if (oldBar) oldBar.remove();
    VG.game.enter('okhema', { lineIndex: 99 });
    setTimeout(function () {
      var panel = document.getElementById('panel');
      if (!panel) return;
      if (section === 'anvil') UI11.renderAnvil(panel);
      else if (section === 'shop') UI11.renderShop(panel);
      else if (section === 'auction') UI11.renderAuction(panel);
      else if (section === 'gacha') UI11.renderGacha(panel);
      else if (section === 'stages') UI11.renderStages(panel);
      else if (section === 'forum') UI11.renderForum(panel);
      else UI11.buildOkhemaHub(panel);
    }, 30);
  };

  /* ---------------- 9. 层岩茶棚歇脚偶遇弹窗 ---------------- */
  UI11.showTeaEvent = function (panel) {
    var ev = VG.v11.visitTeaStall();
    var old = document.querySelector('.v11-modal');
    if (old) old.remove();
    var modal = el('div', 'v11-modal');
    var box = el('div', 'v11-modal-box');
    box.appendChild(el('div', 'scene-tag gold', '层岩东口 · 芦席茶棚偶遇'));
    box.appendChild(el('h3', 'sub-title', '🍵 ' + ev.title));
    var p = el('p', 'ending-line', ev.text);
    p.style.margin = '10px 0';
    box.appendChild(p);
    box.appendChild(el('div', 'v11-muted', '（已顺带歇脚恢复光合与每日疲劳！）'));
    var act = el('div', 'panel-actions');
    act.style.marginTop = '10px';
    act.appendChild(btn('收好茶资 · 返回奥赫玛', function () {
      modal.remove();
      UI11.buildOkhemaHub(panel);
    }, 'primary'));
    box.appendChild(act);
    modal.appendChild(box);
    modal.addEventListener('pointerdown', function (e2) { if (e2.target === modal) { modal.remove(); UI11.buildOkhemaHub(panel); } });
    document.body.appendChild(modal);
  };
})();
