/* 《翁法罗斯战记 V2.4》三栏横屏铁砧强化工坊（武器 + 4 部位防具强化）
 * - 左栏：装备列表（品质边框、类型、+plus、已装备标记、当前职业筛选）
 * - 中栏：炉火与铁砧氛围、装备大展示（带强化阶梯光效）、快速铁锤动画（<=0.38s，支持连续强化）
 * - 右栏：属性对比、成功率、金币/材料需求、缺料直跳拍卖行（保留全部选中状态）、保护券开关
 * - 独立分离“上次强化结果”与“下一级材料是否不足”提示，绝不混淆！
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var AN = (VG.anvilUI = {
    state: {
      tab: 'weapon',       // weapon | armor
      itemId: null,
      filterClass: true,
      useProtect: false,
      lastResult: null,    // { ok, success, shattered, dropped, protectedSaved, msg }
      animating: false
    }
  });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function auraClass(plus) {
    var t = (VG.balance && VG.balance.getWeaponAuraTier) ? VG.balance.getWeaponAuraTier(plus) : 0;
    return 'aura-t' + t;
  }

  function auraLabel(plus) {
    var t = (VG.balance && VG.balance.getWeaponAuraTier) ? VG.balance.getWeaponAuraTier(plus) : 0;
    return ['基础外观', '银白微光', '蓝紫流光', '金色纹路', '赤金残影', '极境神铸'][t] || '基础外观';
  }

  function rarityBadge(r) {
    if (r >= 5) return { cls: 'r5', text: '5★ 极境/专武' };
    if (r >= 4.5) return { cls: 'r45', text: '4.5★ 粉装' };
    if (r >= 4) return { cls: 'r4', text: '4★ 精良' };
    return { cls: 'r3', text: '3★ 制式' };
  }

  function weaponIconSvg(wt, color) {
    if (wt === 'scythe') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M16 54L46 14" stroke="#b9a892" stroke-width="5" stroke-linecap="round"/><path d="M46 14C26 6 12 18 14 34c8-10 20-12 34-6z" fill="' + color + '" stroke="#3b1d52" stroke-width="2.5"/></svg>';
    }
    if (wt === 'staff') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M16 54L42 18" stroke="#c8b49a" stroke-width="4.5" stroke-linecap="round"/><circle cx="44" cy="16" r="9" fill="' + color + '" stroke="#6b3450" stroke-width="2"/><path d="M36 22l-6 10" stroke="#ffeef6" stroke-width="2.5" stroke-linecap="round"/></svg>';
    }
    if (wt === 'gun') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 34h36l6-6v12l-6-2H26l-6 14h-8l4-14h-6z" fill="' + color + '" stroke="#174446" stroke-width="2.2"/><circle cx="38" cy="32" r="4" fill="#d8ffff"/></svg>';
    }
    return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M16 50L48 12l6 6-32 38z" fill="' + color + '" stroke="#5c3e12" stroke-width="2.2"/><path d="M14 40l14 14" stroke="#d8ae58" stroke-width="5" stroke-linecap="round"/><path d="M12 52l6-6" stroke="#6f4d1d" stroke-width="5" stroke-linecap="round"/></svg>';
  }

  function armorIconSvg(slot, color) {
    if (slot === 'head') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 36c0-14 8-22 18-22s18 8 18 22v8H14z" fill="' + color + '" stroke="#4a3818" stroke-width="2.5"/><path d="M22 44l10-12 10 12" fill="none" stroke="#fff3c4" stroke-width="2.5"/></svg>';
    }
    if (slot === 'legs') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 12h28l4 40H36l-4-22-4 22H14z" fill="' + color + '" stroke="#4a3818" stroke-width="2.5"/></svg>';
    }
    if (slot === 'boots') {
      return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 14h16v24l16 6v10H14V40l4-4z" fill="' + color + '" stroke="#4a3818" stroke-width="2.5"/></svg>';
    }
    return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 14l14 6 14-6 8 12-8 6v20H18V32l-8-6z" fill="' + color + '" stroke="#4a3818" stroke-width="2.5"/></svg>';
  }

  function itemColor(it) {
    if (!it) return '#d8be7c';
    if (it.rarity >= 5) return '#f5c85c';
    if (it.rarity >= 4.5) return '#ff9ad0';
    if (it.rarity >= 4) return '#9bc4ff';
    return '#b9c6be';
  }

  function listItems(st) {
    var s = VG.v11.s;
    var cid = (VG.v2 && VG.v2.classId) || s.classId || 'phainon';
    var out = [];
    if (st.tab === 'weapon') {
      Object.keys(s.weapons || {}).forEach(function (id) {
        var w = VG.v11.normalizeWeapon(s.weapons[id]);
        var ok = VG.v11.canEquipWeapon(w, cid).ok;
        if (st.filterClass && !ok) return;
        out.push({ id: id, obj: w, eq: s.equippedId === id, ok: ok, kind: 'weapon' });
      });
    } else {
      Object.keys(s.armors || {}).forEach(function (id) {
        var a = s.armors[id];
        a.slot = VG.v11.inferArmorSlot ? VG.v11.inferArmorSlot(a) : (a.slot || 'body');
        out.push({ id: id, obj: a, eq: VG.v11.isArmorEquipped ? VG.v11.isArmorEquipped(id) : (s.equippedArmorId === id), ok: true, kind: 'armor' });
      });
    }
    out.sort(function (a, b) {
      if (a.eq !== b.eq) return a.eq ? -1 : 1;
      if ((b.obj.rarity || 0) !== (a.obj.rarity || 0)) return (b.obj.rarity || 0) - (a.obj.rarity || 0);
      return (b.obj.plus || 0) - (a.obj.plus || 0);
    });
    return out;
  }

  AN.restoreState = function (saved) {
    if (!saved) { AN.state.returnToChar = false; return; }
    AN.state.tab = saved.tab || AN.state.tab;
    AN.state.itemId = saved.itemId || AN.state.itemId;
    if (saved.filterClass != null) AN.state.filterClass = !!saved.filterClass;
    if (saved.useProtect != null) AN.state.useProtect = !!saved.useProtect;
    AN.state.returnToChar = (saved.returnTo === 'charpanel' || !!saved.returnToChar);
  };

  AN.render = function (host, opts) {
    if (opts && ('restore' in opts)) AN.restoreState(opts.restore);
    var s = VG.v11.s;
    var B = VG.balance;
    var st = AN.state;
    var items = listItems(st);
    if (!items.length && st.filterClass) {
      st.filterClass = false;
      items = listItems(st);
    }
    var cur = null;
    for (var i = 0; i < items.length; i++) if (items[i].id === st.itemId) cur = items[i];
    if (!cur && items.length) { cur = items[0]; st.itemId = cur.id; }
    if (!cur) { host.innerHTML = '<div class="v11-muted">行囊中暂无可强化装备。</div>'; return; }

    var obj = cur.obj;
    var info = VG.v11.getEnhanceInfo(obj, st.tab);
    var rMeta = rarityBadge(obj.rarity || 3);
    var col = itemColor(obj);
    var vouchers = (s.items && s.items.protect_charm) || 0;
    var vLeft = VG.v11.getProtectVoucherLeft ? VG.v11.getProtectVoucherLeft() : 10;

    // 下一级属性对比
    var statDiffHtml = '';
    if (st.tab === 'weapon') {
      var wb = B.getWeaponBaseAtk(obj, obj.classId);
      var atkNow = Math.round(wb * B.getWeaponMul(info.lv));
      var atkNxt = info.max ? atkNow : Math.round(wb * B.getWeaponMul(info.lv + 1));
      var share = Math.round(B.computePlayerStats(s, (VG.v2 && VG.v2.classId) || s.classId).wpShare * 100);
      statDiffHtml = '' +
        '<div class="an-stat-row"><span>武器攻击</span><b>' + B.formatNum(atkNow) + '</b><em>' + (info.max ? 'MAX' : ('→ ' + B.formatNum(atkNxt) + ' (+' + B.formatNum(atkNxt - atkNow) + ')')) + '</em></div>' +
        '<div class="an-stat-row"><span>面板占比</span><b>' + share + '%</b><em>倍率 ×' + B.getWeaponMul(info.lv).toFixed(2) + (info.max ? '' : (' → ×' + B.getWeaponMul(info.lv + 1).toFixed(2))) + '</em></div>';
    } else {
      var nowS = B.getArmorPieceStats(obj);
      var nxtObj = Object.assign({}, obj, { plus: info.lv + 1 });
      var nxtS = info.max ? nowS : B.getArmorPieceStats(nxtObj);
      statDiffHtml = '' +
        '<div class="an-stat-row"><span>部位生命</span><b>+' + B.formatNum(nowS.maxHp) + '</b><em>' + (info.max ? 'MAX' : ('→ +' + B.formatNum(nxtS.maxHp) + ' (+' + B.formatNum(nxtS.maxHp - nowS.maxHp) + ')')) + '</em></div>' +
        '<div class="an-stat-row"><span>部位防御</span><b>+' + B.formatNum(nowS.def) + '</b><em>' + (info.max ? 'MAX' : ('→ +' + B.formatNum(nxtS.def) + ' (+' + B.formatNum(nxtS.def - nowS.def) + ')')) + '</em></div>';
    }

    // 材料检查（明确列出 X/Y · 还缺 Z + 【前往购买】 + 【获取途径】）
    var canAffordAll = (s.coins || 0) >= info.coinCost;
    var matsHtml = info.mats.map(function (mc) {
      var md = B.MAT_DEFS[mc.id] || { name: mc.id, icon: '◆', unit: '个', source: '奥赫玛/副本' };
      var have = (s.mats && s.mats[mc.id]) || 0;
      var miss = Math.max(0, mc.need - have);
      if (miss > 0) canAffordAll = false;
      return '<div class="an-mat' + (miss > 0 ? ' lack' : '') + '">' +
        '<span class="an-mat-name">' + md.icon + ' ' + md.name + ' <b>' + have + '/' + mc.need + '</b>' + (miss > 0 ? ' <em>还缺 ' + miss + ' ' + md.unit + '</em>' : '') + '</span>' +
        (miss > 0
          ? '<span class="an-mat-acts"><button type="button" class="myth-btn primary tiny" data-gobuy="' + mc.id + '" data-miss="' + miss + '">前往购买</button><button type="button" class="myth-btn ghost tiny" data-src="' + esc(md.source) + '" data-sname="' + esc(md.name) + '">途径</button></span>'
          : '<span class="an-ok-tag">充足</span>') +
      '</div>';
    }).join('');

    var protectBlock = '';
    if (info.canFailDrop && !info.max) {
      protectBlock = '<div class="an-protect">' +
        '<label class="an-chk"><input type="checkbox" id="anUseProt"' + (st.useProtect ? ' checked' : '') + '> 启用【强化保护券】（持有 <b>' + vouchers + '</b> 张）</label>' +
        (vouchers <= 0 && st.useProtect
          ? '<button type="button" class="myth-btn primary tiny" data-gobuy="protect_charm" data-miss="1">购买保护券 (今日剩' + vLeft + '/10)</button>'
          : '') +
      '</div>';
    }

    var penaltyTxt = info.max ? '已达当前强化上限' :
      !info.canFailDrop ? '+10 以内安全，失败不碎不掉级' :
      (st.tab === 'weapon' ? '⚠ 武器 +10 起失败归零（勾选保护券免碎）' : '⚠ 防具 +10 起失败降 1 级（勾选保护券保级）');

    var resHtml = '';
    if (st.lastResult) {
      var lr = st.lastResult;
      resHtml = '<div class="an-res ' + (lr.success ? 'ok' : (lr.shattered ? 'bad' : 'warn')) + '">' + esc(lr.msg) + '</div>';
    }

    var listHtml = items.map(function (it) {
      var rm = rarityBadge(it.obj.rarity || 3);
      var sub = it.kind === 'weapon' ? ((VG.v11.TYPE_NAMES[it.obj.weaponType] || '武器') + (it.ok ? '' : ' · 跨职')) : (B.SLOT_NAMES[it.obj.slot] || '防具');
      return '<button type="button" class="an-item ' + rm.cls + (it.id === cur.id ? ' on' : '') + '" data-anid="' + it.id + '">' +
        '<span class="an-item-ico">' + (it.kind === 'weapon' ? weaponIconSvg(it.obj.weaponType, itemColor(it.obj)) : armorIconSvg(it.obj.slot, itemColor(it.obj))) + '</span>' +
        '<span class="an-item-txt"><b>' + esc(it.obj.name) + '</b><em>' + sub + ' · +' + (it.obj.plus || 0) + (it.eq ? ' · 已装' : '') + '</em></span>' +
      '</button>';
    }).join('');

    host.innerHTML = '' +
      '<div class="an-shell">' +
        '<div class="an-tabs">' +
          (st.returnToChar ? '<button type="button" class="myth-btn small ghost" id="anBackChar">← 返回人物面板</button>' : '') +
          '<button type="button" class="myth-btn small ' + (st.tab === 'weapon' ? 'primary' : 'ghost') + '" data-antab="weapon">⚔ 武器强化</button>' +
          '<button type="button" class="myth-btn small ' + (st.tab === 'armor' ? 'primary' : 'ghost') + '" data-antab="armor">🛡 防具强化</button>' +
          (st.tab === 'weapon' ? '<label class="an-filter"><input type="checkbox" id="anFilterCls"' + (st.filterClass ? ' checked' : '') + '> 仅看本职业</label>' : '<span class="an-filter">防具成本为武器 40% · 失败仅 -1 级</span>') +
          '<span class="an-coins">💰 金币：<b>' + B.formatNum(s.coins || 0) + '</b></span>' +
        '</div>' +
        '<div class="an-cols">' +
          '<div class="an-col-left">' + listHtml + '</div>' +
          '<div class="an-col-mid" id="anForgeStage">' +
            '<div class="an-forge-glow"></div>' +
            '<div class="an-hammer" id="anHammer">⚒</div>' +
            '<div class="an-preview ' + auraClass(info.lv) + ' ' + rMeta.cls + '">' +
              (st.tab === 'weapon' ? weaponIconSvg(obj.weaponType, col) : armorIconSvg(obj.slot, col)) +
            '</div>' +
            '<div class="an-plus-badge">+' + info.lv + '</div>' +
            '<div class="an-item-title ' + rMeta.cls + '">' + esc(obj.name) + '</div>' +
            '<div class="an-aura-tag">' + rMeta.text + (st.tab === 'weapon' ? (' · 光效：' + auraLabel(info.lv)) : (' · ' + B.SLOT_NAMES[obj.slot])) + '</div>' +
            '<div class="an-sparks" id="anSparks"></div>' +
            resHtml +
          '</div>' +
          '<div class="an-col-right">' +
            '<div class="an-sec">属性变化</div>' + statDiffHtml +
            '<div class="an-sec">强化条件</div>' +
            '<div class="an-stat-row"><span>成功率</span><b class="an-rate">' + Math.round(info.rate * 100) + '%</b><em>' + (info.max ? '已满级' : ('目标 +' + (info.lv + 1))) + '</em></div>' +
            '<div class="an-stat-row' + ((s.coins || 0) < info.coinCost ? ' lack' : '') + '"><span>所需金币</span><b>' + B.formatNum(info.coinCost) + '</b><em>持有 ' + B.formatNum(s.coins || 0) + '</em></div>' +
            matsHtml +
            '<div class="an-pen">' + penaltyTxt + '</div>' +
            protectBlock +
          '</div>' +
        '</div>' +
        '<div class="an-foot">' +
          '<button type="button" class="myth-btn primary an-go" id="anGoBtn"' + (info.max ? ' disabled' : '') + '>' +
            (info.max ? '已达巅峰 +' + info.maxLv : (!canAffordAll ? '查看缺失材料 / 尝试强化' : ('立即强化至 +' + (info.lv + 1)))) +
          '</button>' +
        '</div>' +
      '</div>';

    // 绑定事件
    if ($('anBackChar')) {
      $('anBackChar').onclick = function () {
        st.returnToChar = false;
        if (VG.charPanel) VG.charPanel.open();
      };
    }
    var tabs = host.querySelectorAll('[data-antab]');
    for (var ti = 0; ti < tabs.length; ti++) {
      tabs[ti].onclick = function () {
        st.tab = this.getAttribute('data-antab');
        st.itemId = null;
        st.lastResult = null;
        AN.render(host);
      };
    }
    if ($('anFilterCls')) {
      $('anFilterCls').onchange = function () { st.filterClass = this.checked; AN.render(host); };
    }
    var picks = host.querySelectorAll('[data-anid]');
    for (var pi = 0; pi < picks.length; pi++) {
      picks[pi].onclick = function () {
        st.itemId = this.getAttribute('data-anid');
        st.lastResult = null;
        AN.render(host);
      };
    }
    if ($('anUseProt')) {
      $('anUseProt').onchange = function () { st.useProtect = this.checked; AN.render(host); };
    }
    var goBuys = host.querySelectorAll('[data-gobuy]');
    for (var bi = 0; bi < goBuys.length; bi++) {
      goBuys[bi].onclick = function () {
        var matId = this.getAttribute('data-gobuy');
        var miss = parseInt(this.getAttribute('data-miss') || '1', 10) || 1;
        var ctx = { returnTo: 'anvil', returnToChar: !!st.returnToChar, tab: st.tab, itemId: st.itemId, filterClass: st.filterClass, useProtect: st.useProtect };
        if (VG.openAuctionForMaterial) VG.openAuctionForMaterial(matId, miss, ctx);
        else if (VG.auctionUI) VG.auctionUI.openForMaterial(host, matId, miss, ctx);
      };
    }
    var srcs = host.querySelectorAll('[data-src]');
    for (var si = 0; si < srcs.length; si++) {
      srcs[si].onclick = function () {
        VG.ui && VG.ui.toast('【' + this.getAttribute('data-sname') + '】获取途径：' + this.getAttribute('data-src'), 3200, 'jade');
      };
    }
    var goBtn = $('anGoBtn');
    if (goBtn) {
      goBtn.onclick = function () {
        if (info.max || st.animating) return;
        var r = VG.v11.enhanceItem(st.tab, cur.id, st.useProtect);
        if (!r.ok) {
          VG.ui && VG.ui.toast(r.msg, 2200, 'pink');
          st.lastResult = null; // 不与“上次强化结果”混淆！
          AN.render(host);
          return;
        }
        st.animating = true;
        var stage = $('anForgeStage');
        if (stage) {
          stage.classList.add('striking', r.success ? 'hit-ok' : (r.shattered ? 'hit-bad' : 'hit-warn'));
        }
        if (VG.sfx) { if (r.success) VG.sfx.armorBreak(); else VG.sfx.armorClang(); }
        setTimeout(function () {
          st.animating = false;
          st.lastResult = r;
          AN.render(host);
        }, 280);
      };
    }

    function $(id) { return document.getElementById(id); }
  };
})();
