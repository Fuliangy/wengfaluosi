/* 《翁法罗斯战记 V2.3》奥赫玛物资回收处（替换原秦什长）：
 * - 安全回收多余武器、多余防具、多余材料
 * - 穿戴中/初始白板/已锁定物品禁止回收
 * - 高品质装备（4.5★粉装 / 5★专武）默认锁定，需手动解锁并二次确认方可回收
 * - 回收价低于商店售价，杜绝无限刷币循环
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var RC = (VG.recycleUI = {});

  var PROTECTED_WEAPONS = { starter: true, starter_cas: true, starter_hya: true, starter_ana: true };
  var PROTECTED_ARMORS = { arm_head_init: true, arm_cloth: true, arm_legs_init: true, arm_boots_init: true };

  function ensureLocks(s) {
    if (!s.lockedItems) s.lockedItems = {};
    // 高稀有度默认加锁（仅在未曾显式设置过时自动置 true，不覆盖玩家手动解锁！）
    for (var wk in s.weapons) {
      var w = s.weapons[wk];
      if (w.rarity >= 4.5 && s.lockedItems['w:' + wk] === undefined) {
        s.lockedItems['w:' + wk] = true;
      }
    }
    for (var ak in (s.armors || {})) {
      var a = s.armors[ak];
      if (a.rarity >= 4.5 && s.lockedItems['a:' + ak] === undefined) {
        s.lockedItems['a:' + ak] = true;
      }
    }
  }

  function weaponPrice(w) {
    if (!w) return 0;
    var r = w.rarity || 3;
    var base = r >= 5 ? 900 : (r >= 4.5 ? 450 : (r >= 4 ? 180 : 65));
    return base + (w.plus || 0) * 25 + Math.max(0, (w.refine || 1) - 1) * 120;
  }

  function armorPrice(a) {
    if (!a) return 0;
    var r = a.rarity || 3;
    var base = r >= 5 ? 900 : (r >= 4.5 ? 480 : (r >= 4 ? 220 : 80));
    return base + (a.plus || 0) * 18;
  }

  // 材料单价严格低于拍卖行寄售买入价（零套利空间！）
  var MAT_PRICES = [
    { key: 'blacktide_shard', name: '黑潮晶屑', price: 60, unit: '枚' },
    { key: 'abyss_core', name: '深渊蚀核', price: 320, unit: '枚' },
    { key: 'dawn_mithril', name: '黎明秘银', price: 620, unit: '块' },
    { key: 'herb_hemostatic', name: '止血草', price: 24, unit: '株' },
    { key: 'herb_wheat', name: '黄金蜜麦', price: 32, unit: '束' },
    { key: 'herb_nightdew', name: '夜露花', price: 48, unit: '朵' },
    { key: 'herb_starmoss', name: '星辉苔', price: 65, unit: '簇' }
  ];

  RC.render = function (host) {
    var s = VG.v11.s;
    ensureLocks(s);
    host.innerHTML = '';

    var wrap = document.createElement('div');
    wrap.className = 'rc-wrap';

    // 计算一键低阶回收（仅限 ≤4★、未穿戴、非初始、未锁定）
    var bulkW = [], bulkA = [], bulkTotal = 0;
    for (var wk0 in s.weapons) {
      var w0 = s.weapons[wk0];
      if (wk0 === s.equippedId || PROTECTED_WEAPONS[wk0] || s.lockedItems['w:' + wk0]) continue;
      if ((w0.rarity || 3) <= 4) { bulkW.push(wk0); bulkTotal += weaponPrice(w0); }
    }
    for (var ak0 in (s.armors || {})) {
      var a0 = s.armors[ak0];
      if ((VG.v11.isArmorEquipped && VG.v11.isArmorEquipped(ak0)) || ak0 === s.equippedArmorId || PROTECTED_ARMORS[ak0] || s.lockedItems['a:' + ak0]) continue;
      if ((a0.rarity || 3) <= 4) { bulkA.push(ak0); bulkTotal += armorPrice(a0); }
    }

    var head = document.createElement('div');
    head.className = 'v2-status-strip rc-head';
    head.innerHTML = '' +
      '<span>当前金币：<b>' + (s.coins || 0) + '</b></span>' +
      '<span>说明：穿戴中 / 初始装备 / 已锁定物品受保护无法回收；粉装与专武默认锁定。</span>';
    wrap.appendChild(head);

    if (bulkW.length + bulkA.length > 0) {
      var bar = document.createElement('div');
      bar.className = 'rc-bulk';
      bar.innerHTML = '<span>可安全一键回收 <b>' + (bulkW.length + bulkA.length) + '</b> 件未锁定低阶装备（≤4★），预计得 <b>+' + bulkTotal + '</b> 金币</span>';
      var bBtn = document.createElement('button');
      bBtn.type = 'button';
      bBtn.className = 'myth-btn primary small';
      bBtn.textContent = '一键回收低阶';
      bBtn.onclick = function () {
        if (!window.confirm('确认回收 ' + (bulkW.length + bulkA.length) + ' 件未锁定低阶装备，预计获得 ' + bulkTotal + ' 金币？')) return;
        bulkW.forEach(function (id) { delete s.weapons[id]; });
        bulkA.forEach(function (id) { delete s.armors[id]; });
        s.coins = (s.coins || 0) + bulkTotal;
        VG.v11.save();
        if (VG.sfx) VG.sfx.loot();
        VG.ui.toast('回收完成，获得 ' + bulkTotal + ' 金币！', 2200, 'jade');
        RC.render(host);
      };
      bar.appendChild(bBtn);
      wrap.appendChild(bar);
    }

    // 1. 多余武器回收
    var secW = document.createElement('div');
    secW.className = 'bag-sec';
    secW.textContent = '武器回收';
    wrap.appendChild(secW);
    var gridW = document.createElement('div');
    gridW.className = 'bag-grid';
    Object.keys(s.weapons).forEach(function (k) {
      var w = VG.v11.normalizeWeapon(s.weapons[k]);
      var isEq = s.equippedId === k;
      var isProt = !!PROTECTED_WEAPONS[k];
      var locked = !!s.lockedItems['w:' + k];
      var price = weaponPrice(w);
      var clsName = VG.v11.CLASS_NAMES[w.classId] || w.classId;
      var card = document.createElement('div');
      card.className = 'bag-item rc-item' + (w.rarity >= 4.5 ? ' r5' : (w.rarity >= 4 ? ' r4' : ''));
      card.innerHTML = '<div><b>' + w.name + (w.plus ? ' +' + w.plus : '') + '</b>' +
        '<span>' + clsName + ' · 回收价 <b>' + price + '</b> 币' + (isEq ? ' · 穿戴中' : isProt ? ' · 初始保留' : locked ? ' · 已锁定' : '') + '</span></div>';
      var acts = document.createElement('div');
      acts.className = 'rc-acts';
      if (!isEq && !isProt) {
        var lk = document.createElement('button');
        lk.type = 'button';
        lk.className = 'myth-btn ghost small';
        lk.textContent = locked ? '解锁' : '锁定';
        lk.onclick = function () {
          s.lockedItems['w:' + k] = !locked;
          VG.v11.save();
          RC.render(host);
        };
        acts.appendChild(lk);

        var sell = document.createElement('button');
        sell.type = 'button';
        sell.className = 'myth-btn small' + (locked ? ' ghost' : ' primary');
        sell.disabled = locked;
        sell.textContent = '回收 +' + price;
        sell.onclick = function () {
          if (s.equippedId === k || PROTECTED_WEAPONS[k] || s.lockedItems['w:' + k]) return;
          if ((w.rarity || 3) >= 4.5 && !window.confirm('【高稀有度二次确认】\n确定永久回收「' + w.name + '」以换取 ' + price + ' 金币吗？')) return;
          delete s.weapons[k];
          s.coins = (s.coins || 0) + price;
          VG.v11.save();
          if (VG.sfx) VG.sfx.loot();
          VG.ui.toast('已回收 ' + w.name + '，获得 ' + price + ' 金币', 2000, 'jade');
          RC.render(host);
        };
        acts.appendChild(sell);
      } else {
        var tag = document.createElement('span');
        tag.className = 'rc-prot';
        tag.textContent = isEq ? '不可回收' : '默认保留';
        acts.appendChild(tag);
      }
      card.appendChild(acts);
      gridW.appendChild(card);
    });
    wrap.appendChild(gridW);

    // 2. 多余防具回收
    var secA = document.createElement('div');
    secA.className = 'bag-sec';
    secA.textContent = '防具回收';
    wrap.appendChild(secA);
    var gridA = document.createElement('div');
    gridA.className = 'bag-grid';
    Object.keys(s.armors || {}).forEach(function (k) {
      var a = s.armors[k];
      var isEq = (VG.v11.isArmorEquipped && VG.v11.isArmorEquipped(k)) || s.equippedArmorId === k;
      var isProt = !!PROTECTED_ARMORS[k];
      var locked = !!s.lockedItems['a:' + k];
      var price = armorPrice(a);
      var slotTag = (VG.balance && VG.balance.SLOT_NAMES[a.slot]) || '防具';
      var card = document.createElement('div');
      card.className = 'bag-item rc-item' + (a.rarity >= 4.5 ? ' r5' : (a.rarity >= 4 ? ' r4' : ''));
      card.innerHTML = '<div><b>' + a.name + (a.plus ? ' +' + a.plus : '') + '</b><span>' + slotTag + ' · 防+' + (a.def || 0) + ' · 回收价 <b>' + price + '</b> 币' + (isEq ? ' · 穿戴中' : isProt ? ' · 初始保留' : locked ? ' · 已锁定' : '') + '</span></div>';
      var acts = document.createElement('div');
      acts.className = 'rc-acts';
      if (!isEq && !isProt) {
        var lk = document.createElement('button');
        lk.type = 'button';
        lk.className = 'myth-btn ghost small';
        lk.textContent = locked ? '解锁' : '锁定';
        lk.onclick = function () {
          s.lockedItems['a:' + k] = !locked;
          VG.v11.save();
          RC.render(host);
        };
        acts.appendChild(lk);
        var sell = document.createElement('button');
        sell.type = 'button';
        sell.className = 'myth-btn small' + (locked ? ' ghost' : ' primary');
        sell.disabled = locked;
        sell.textContent = '回收 +' + price;
        sell.onclick = function () {
          if ((VG.v11.isArmorEquipped && VG.v11.isArmorEquipped(k)) || s.equippedArmorId === k || PROTECTED_ARMORS[k] || s.lockedItems['a:' + k]) return;
          if ((a.rarity || 3) >= 4.5 && !window.confirm('【高稀有度二次确认】\n确定永久回收「' + a.name + '」以换取 ' + price + ' 金币吗？')) return;
          delete s.armors[k];
          s.coins = (s.coins || 0) + price;
          VG.v11.save();
          if (VG.sfx) VG.sfx.loot();
          VG.ui.toast('已回收 ' + a.name + '，获得 ' + price + ' 金币', 2000, 'jade');
          RC.render(host);
        };
        acts.appendChild(sell);
      } else {
        var tag = document.createElement('span');
        tag.className = 'rc-prot';
        tag.textContent = isEq ? '不可回收' : '默认保留';
        acts.appendChild(tag);
      }
      card.appendChild(acts);
      gridA.appendChild(card);
    });
    wrap.appendChild(gridA);

    // 3. 多余材料折算
    var secM = document.createElement('div');
    secM.className = 'bag-sec';
    secM.textContent = '材料收购';
    wrap.appendChild(secM);
    var gridM = document.createElement('div');
    gridM.className = 'bag-grid';
    MAT_PRICES.forEach(function (mp) {
      var have = (s.mats && s.mats[mp.key]) || 0;
      var card = document.createElement('div');
      card.className = 'bag-item rc-item';
      card.innerHTML = '<div><b>' + mp.name + '（持有 ' + have + ' ' + mp.unit + '）</b><span>收购单价：<b>' + mp.price + '</b> 金币/' + mp.unit + '</span></div>';
      var acts = document.createElement('div');
      acts.className = 'rc-acts';
      var b1 = document.createElement('button');
      b1.type = 'button'; b1.className = 'myth-btn small primary'; b1.disabled = have < 1; b1.textContent = '卖1';
      b1.onclick = function () {
        if ((s.mats[mp.key] || 0) < 1) return;
        s.mats[mp.key] -= 1;
        s.coins = (s.coins || 0) + mp.price;
        VG.v11.save();
        VG.ui.toast('已售出 1 ' + mp.unit + mp.name + '，+' + mp.price + ' 金币', 1800, 'jade');
        RC.render(host);
      };
      acts.appendChild(b1);
      if (have >= 5) {
        var b5 = document.createElement('button');
        b5.type = 'button'; b5.className = 'myth-btn small ghost'; b5.textContent = '卖5';
        b5.onclick = function () {
          if ((s.mats[mp.key] || 0) < 5) return;
          s.mats[mp.key] -= 5;
          s.coins = (s.coins || 0) + mp.price * 5;
          VG.v11.save();
          VG.ui.toast('已售出 5 ' + mp.unit + mp.name + '，+' + (mp.price * 5) + ' 金币', 1800, 'jade');
          RC.render(host);
        };
        acts.appendChild(b5);
      }
      card.appendChild(acts);
      gridM.appendChild(card);
    });
    wrap.appendChild(gridM);

    host.appendChild(wrap);
  };
})();
