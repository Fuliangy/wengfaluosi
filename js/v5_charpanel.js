/* 《翁法罗斯战记 V2.5》古典神话三栏人物属性与装备面板
 * - 左栏：当前职业完整 Q 版形象（呼吸待机+武器强化光效）、昵称、职业、专武状态、切换职业（副本中禁用）
 * - 中栏：5 真实部位槽位（武器/头饰/上衣/下装/鞋子），首次点击展开候选列表并支持绿↑/红↓属性对比与换装；
 *         再次点击已选中当前穿戴部位时弹出确认直跳铁砧强化（亦保留显式强化按钮）
 * - 右栏：仅展示真实生效属性（最大生命/攻击/防御/减伤/暴击率/暴击伤害/移速加成/EHP/综合战力）
 * - 底栏：金币、剩余复活币、本职业深渊最高纪录、专武解锁状态
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var VER = '?v=2.5.0';

  var CP = (VG.charPanel = {
    selectedSlot: 'weapon',
    previewId: null,
    returnModalFn: null
  });

  var SLOT_LIST = [
    { key: 'weapon', label: '武器' },
    { key: 'head',   label: '头饰' },
    { key: 'body',   label: '上衣' },
    { key: 'legs',   label: '下装' },
    { key: 'boots',  label: '鞋子' }
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function itemColor(it) {
    if (!it) return '#c8bea6';
    if (it.rarity >= 5) return '#f5c85c';
    if (it.rarity >= 4.5) return '#ff9ad0';
    if (it.rarity >= 4) return '#88bfff';
    return '#b9c6be';
  }

  function rarityCls(r) {
    if (r >= 5) return 'r5';
    if (r >= 4.5) return 'r45';
    if (r >= 4) return 'r4';
    return 'r3';
  }

  function slotSvg(slot, wt, color) {
    if (slot === 'weapon') {
      if (wt === 'scythe') {
        return '<svg viewBox="0 0 64 64"><path d="M16 54L46 14" stroke="#b9a892" stroke-width="5" stroke-linecap="round"/><path d="M46 14C26 6 12 18 14 34c8-10 20-12 34-6z" fill="' + color + '" stroke="#3b1d52" stroke-width="2.5"/></svg>';
      }
      if (wt === 'staff') {
        return '<svg viewBox="0 0 64 64"><path d="M16 54L42 18" stroke="#c8b49a" stroke-width="4.5" stroke-linecap="round"/><circle cx="44" cy="16" r="9" fill="' + color + '" stroke="#6b3450" stroke-width="2"/><path d="M36 22l-6 10" stroke="#ffeef6" stroke-width="2.5" stroke-linecap="round"/></svg>';
      }
      if (wt === 'gun') {
        return '<svg viewBox="0 0 64 64"><path d="M10 34h36l6-6v12l-6-2H26l-6 14h-8l4-14h-6z" fill="' + color + '" stroke="#174446" stroke-width="2.2"/><circle cx="38" cy="32" r="4" fill="#d8ffff"/></svg>';
      }
      return '<svg viewBox="0 0 64 64"><path d="M16 50L48 12l6 6-32 38z" fill="' + color + '" stroke="#5c3e12" stroke-width="2.2"/><path d="M14 40l14 14" stroke="#d8ae58" stroke-width="5" stroke-linecap="round"/></svg>';
    }
    if (slot === 'head') return '<svg viewBox="0 0 64 64"><path d="M14 38c0-14 8-22 18-22s18 8 18 22v8H14z" fill="' + color + '" stroke="#4a3818" stroke-width="2.5"/></svg>';
    if (slot === 'legs') return '<svg viewBox="0 0 64 64"><path d="M18 12h28l4 40H36l-4-22-4 22H14z" fill="' + color + '" stroke="#4a3818" stroke-width="2.5"/></svg>';
    if (slot === 'boots') return '<svg viewBox="0 0 64 64"><path d="M18 14h16v24l16 6v10H14V40l4-4z" fill="' + color + '" stroke="#4a3818" stroke-width="2.5"/></svg>';
    return '<svg viewBox="0 0 64 64"><path d="M18 14l14 6 14-6 8 12-8 6v20H18V32l-8-6z" fill="' + color + '" stroke="#4a3818" stroke-width="2.5"/></svg>';
  }

  function diffTag(delta, suffix) {
    if (!delta) return '<em class="cp-eq">—</em>';
    var pos = delta > 0;
    return '<em class="' + (pos ? 'cp-up' : 'cp-dn') + '">' + (pos ? '↑+' : '↓') + delta + (suffix || '') + '</em>';
  }

  function inRestrictedRun() {
    var E = VG.v2;
    return !!(E && (E.mode === 'dungeon' || E.mode === 'dead' || E.mode === 'clear' || E.mode === 'abyss_rest'));
  }

  function jumpToEnhance(slot, itemId) {
    if (inRestrictedRun()) {
      VG.ui && VG.ui.toast('副本挑战中无法前往铁砧强化，请先返回奥赫玛。', 2000, 'pink');
      return;
    }
    var isW = slot === 'weapon';
    if (VG.openAnvilWithState) {
      VG.openAnvilWithState({ tab: isW ? 'weapon' : 'armor', itemId: itemId, filterClass: true, returnTo: 'charpanel' });
    }
  }

  CP.open = function (slot) {
    if (slot) CP.selectedSlot = slot;
    CP.previewId = null;
    if (VG.openCharPanelModal) VG.openCharPanelModal();
  };

  CP.render = function (host) {
    var s = VG.v11.s;
    var E = VG.v2;
    var D = VG.v2data;
    var B = VG.balance;
    var cid = (E && E.classId) || s.classId || 'phainon';
    var cls = D.classes[cid] || D.classes.phainon;
    VG.v11.sanitizeEquippedWeapon(cid);
    if (VG.v11.migrateArmors) VG.v11.migrateArmors(s);
    if (!s.lockedItems) s.lockedItems = {};

    var restricted = inRestrictedRun();
    var st = B.computePlayerStats(s, cid);
    var eqW = s.weapons[s.equippedId] || null;
    var eqA = s.equippedArmors || {};
    var sigOk = E && E.hasSigEquipped ? E.hasSigEquipped() : false;
    var auraT = B.getWeaponAuraTier ? B.getWeaponAuraTier(eqW ? (eqW.plus || 0) : 0) : 0;
    var rec = (s.abyssRecords && s.abyssRecords[cid]) || null;

    var curSlot = CP.selectedSlot || 'weapon';
    var curEqId = curSlot === 'weapon' ? s.equippedId : eqA[curSlot];
    var curEqObj = curSlot === 'weapon' ? eqW : (curEqId ? s.armors[curEqId] : null);

    // 构建 5 槽位卡片
    var slotsHtml = SLOT_LIST.map(function (sl) {
      var id = sl.key === 'weapon' ? s.equippedId : eqA[sl.key];
      var obj = sl.key === 'weapon' ? (id ? s.weapons[id] : null) : (id ? s.armors[id] : null);
      var lkKey = (sl.key === 'weapon' ? 'w:' : 'a:') + id;
      var locked = !!(id && s.lockedItems[lkKey]);
      var rc = obj ? rarityCls(obj.rarity || 3) : 'empty';
      var active = curSlot === sl.key ? ' on' : '';
      return '<button type="button" class="cp-slot ' + rc + active + '" data-cpslot="' + sl.key + '" title="' + sl.label + (obj ? ('：' + obj.name) : '：空') + '">' +
        '<span class="cp-slot-ico">' + slotSvg(sl.key, obj && obj.weaponType, obj ? itemColor(obj) : 'rgba(200,190,166,0.22)') + '</span>' +
        '<span class="cp-slot-lbl">' + sl.label + (obj && obj.plus ? (' <b>+' + obj.plus + '</b>') : '') + '</span>' +
        (locked ? '<i class="cp-lock">锁</i>' : '') +
      '</button>';
    }).join('');

    // 构建当前选中槽位的候选列表与绿/红对比
    var candList = [];
    if (curSlot === 'weapon') {
      Object.keys(s.weapons || {}).forEach(function (k) {
        var w = VG.v11.normalizeWeapon(s.weapons[k]);
        var chk = VG.v11.canEquipWeapon(w, cid);
        candList.push({ id: k, obj: w, eq: k === s.equippedId, canEq: chk.ok, reqName: chk.reqClassName, isW: true });
      });
    } else {
      Object.keys(s.armors || {}).forEach(function (k) {
        var a = s.armors[k];
        if ((VG.v11.inferArmorSlot ? VG.v11.inferArmorSlot(a) : a.slot) !== curSlot) return;
        candList.push({ id: k, obj: a, eq: eqA[curSlot] === k, canEq: true, isW: false });
      });
    }
    candList.sort(function (a, b) {
      if (a.eq !== b.eq) return a.eq ? -1 : 1;
      if (a.canEq !== b.canEq) return a.canEq ? -1 : 1;
      return ((b.obj.rarity || 0) - (a.obj.rarity || 0)) || ((b.obj.plus || 0) - (a.obj.plus || 0));
    });

    var previewObj = null, previewEntry = null;
    if (CP.previewId) {
      for (var ci = 0; ci < candList.length; ci++) {
        if (candList[ci].id === CP.previewId) { previewEntry = candList[ci]; previewObj = candList[ci].obj; break; }
      }
    }
    var diffHtml = '';
    if (previewEntry && !previewEntry.eq && previewEntry.canEq) {
      var fakeS = Object.assign({}, s, {
        equippedId: curSlot === 'weapon' ? previewEntry.id : s.equippedId,
        equippedArmors: Object.assign({}, eqA, curSlot === 'weapon' ? {} : (function () { var o = {}; o[curSlot] = previewEntry.id; return o; })())
      });
      var stN = B.computePlayerStats(fakeS, cid);
      diffHtml = '<div class="cp-diff">' +
        '<span>对比：<b>' + esc(previewObj.name) + (previewObj.plus ? (' +' + previewObj.plus) : '') + '</b></span>' +
        '<div class="cp-diff-grid">' +
          '<span>攻 ' + diffTag(stN.atk - st.atk) + '</span>' +
          '<span>血 ' + diffTag(stN.maxHp - st.maxHp) + '</span>' +
          '<span>防 ' + diffTag(stN.def - st.def) + '</span>' +
          '<span>暴 ' + diffTag(Math.round((stN.crit - st.crit) * 100), '%') + '</span>' +
        '</div>' +
        '<button type="button" class="myth-btn primary tiny" id="cpConfirmEq">确认换装</button>' +
      '</div>';
    }

    var candHtml = candList.map(function (it) {
      var lkKey = (it.isW ? 'w:' : 'a:') + it.id;
      var locked = !!s.lockedItems[lkKey];
      var sub = '';
      if (it.isW) {
        var wa = Math.round(B.getWeaponBaseAtk(it.obj, it.obj.classId) * B.getWeaponMul(it.obj.plus || 0));
        sub = '攻' + B.formatNum(wa) + ' · 精' + (it.obj.refine || 1) + (!it.canEq ? (' · 限' + it.reqName) : '');
      } else {
        var ps = B.getArmorPieceStats(it.obj);
        sub = '血+' + ps.maxHp + ' 防+' + ps.def + (ps.crit ? (' 暴+' + Math.round(ps.crit * 100) + '%') : '');
      }
      var sel = CP.previewId === it.id ? ' sel' : '';
      return '<div class="cp-cand ' + rarityCls(it.obj.rarity || 3) + (it.eq ? ' eq' : '') + (!it.canEq ? ' lock-cls' : '') + sel + '" data-cpcand="' + it.id + '">' +
        '<div class="cp-cand-main">' +
          '<b>' + esc(it.obj.name) + (it.obj.plus ? (' +' + it.obj.plus) : '') + (it.eq ? ' <i>[已装]</i>' : '') + '</b>' +
          '<span>' + sub + '</span>' +
        '</div>' +
        '<div class="cp-cand-acts">' +
          '<button type="button" class="myth-btn ghost tiny" data-cplock="' + lkKey + '">' + (locked ? '解锁' : '锁') + '</button>' +
          (it.eq ? ('<button type="button" class="myth-btn primary tiny" data-cpgoenh="' + it.id + '"' + (restricted ? ' disabled' : '') + '>强化</button>') : '') +
        '</div>' +
      '</div>';
    }).join('');

    host.innerHTML = '' +
      '<div class="cp-shell">' +
        '<div class="cp-cols">' +
          '<div class="cp-left">' +
            '<div class="cp-stage aura-t' + auraT + '">' +
              '<img class="cp-chibi" src="' + cls.chibiBase + VER + '" alt="' + esc(cls.name) + '">' +
            '</div>' +
            '<div class="cp-id"><b>' + esc(s.playerName || '旅人') + '</b> · ' + esc(cls.name) + '</div>' +
            '<div class="cp-wp-name">' + (eqW ? (esc(eqW.name) + (eqW.plus ? ' +' + eqW.plus : '')) : '未装备武器') + '</div>' +
            '<button type="button" class="myth-btn small' + (restricted ? ' ghost' : ' primary') + '" id="cpSwitchCls"' + (restricted ? ' disabled title="副本内无法切换职业"' : '') + '>⇄ 切换职业</button>' +
            (restricted ? '<div class="cp-warn-mini">副本挑战中禁用切职与强化</div>' : '') +
          '</div>' +
          '<div class="cp-mid">' +
            '<div class="cp-slots">' + slotsHtml + '</div>' +
            diffHtml +
            '<div class="cp-cand-head">' +
              '<span>' + (curSlot === 'weapon' ? '武器库' : B.SLOT_NAMES[curSlot]) + '（再点已装部位强化）</span>' +
              (curEqObj ? '<button type="button" class="myth-btn tiny primary" id="cpEnhCur"' + (restricted ? ' disabled' : '') + '>⚒ 强化</button>' : '') +
            '</div>' +
            '<div class="cp-cands">' + candHtml + '</div>' +
          '</div>' +
          '<div class="cp-right">' +
            '<div class="cp-sec">真实战斗属性</div>' +
            '<div class="cp-st"><span>最大生命</span><b>' + B.formatNum(st.maxHp) + '</b></div>' +
            '<div class="cp-st"><span>攻击力</span><b>' + B.formatNum(st.atk) + '</b></div>' +
            '<div class="cp-st"><span>防御力</span><b>' + st.def + '</b></div>' +
            '<div class="cp-st"><span>伤害减免</span><b>' + Math.round((st.mitigation || 0) * 100) + '%</b></div>' +
            '<div class="cp-st"><span>暴击率</span><b>' + Math.round((st.crit || 0) * 100) + '%</b></div>' +
            '<div class="cp-st"><span>暴击伤害</span><b>' + Math.round((st.critDmg || 1.5) * 100) + '%</b></div>' +
            '<div class="cp-st"><span>移速加成</span><b>+' + Math.round((st.spdBonus || 0) * 100) + '%</b></div>' +
            '<div class="cp-st"><span>有效生命</span><b>' + B.formatNum(st.ehp) + '</b></div>' +
            '<div class="cp-st power"><span>综合战力</span><b>' + B.formatNum(st.powerScore) + '</b></div>' +
            '<div class="cp-note">' + (sigOk ? '✦ 专武已装备：奥义冷却循环生效' : '※ 未装备本职专武（每副本试用1次）') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="cp-foot">' +
          '<span>💰 金币 <b>' + B.formatNum(s.coins || 0) + '</b></span>' +
          '<span>💠 复活币 <b>' + (s.reviveCoins || 0) + '</b></span>' +
          '<span>🌀 深渊纪录 <b>' + (rec ? ('第 ' + rec.bestFloor + ' 层') : '暂无') + '</b></span>' +
          '<span>✦ 专武 <b>' + (sigOk ? '已解锁' : '未解锁') + '</b></span>' +
        '</div>' +
      '</div>';

    // 事件绑定
    var slBtns = host.querySelectorAll('[data-cpslot]');
    for (var i = 0; i < slBtns.length; i++) {
      slBtns[i].onclick = function () {
        var sk = this.getAttribute('data-cpslot');
        if (sk === CP.selectedSlot) {
          var targetId = sk === 'weapon' ? s.equippedId : eqA[sk];
          if (targetId && !restricted && window.confirm('【是否前往铁匠铺强化该装备？】')) {
            jumpToEnhance(sk, targetId);
          }
          return;
        }
        CP.selectedSlot = sk;
        CP.previewId = null;
        CP.render(host);
      };
    }
    var cands = host.querySelectorAll('[data-cpcand]');
    for (var j = 0; j < cands.length; j++) {
      cands[j].onclick = function (ev) {
        if (ev.target && ev.target.closest('button')) return;
        var id = this.getAttribute('data-cpcand');
        if (curSlot === 'weapon' && !VG.v11.canEquipWeapon(id, cid).ok) {
          VG.ui && VG.ui.toast(VG.v11.canEquipWeapon(id, cid).reason, 2000, 'pink');
          return;
        }
        if (id === curEqId && !restricted) {
          if (window.confirm('【是否前往铁匠铺强化该装备？】')) jumpToEnhance(curSlot, id);
          return;
        }
        CP.previewId = id;
        CP.render(host);
      };
    }
    var lks = host.querySelectorAll('[data-cplock]');
    for (var k = 0; k < lks.length; k++) {
      lks[k].onclick = function (ev) {
        ev.stopPropagation();
        var key = this.getAttribute('data-cplock');
        s.lockedItems[key] = !s.lockedItems[key];
        VG.v11.save();
        CP.render(host);
      };
    }
    var goes = host.querySelectorAll('[data-cpgoenh]');
    for (var g = 0; g < goes.length; g++) {
      goes[g].onclick = function (ev) {
        ev.stopPropagation();
        jumpToEnhance(curSlot, this.getAttribute('data-cpgoenh'));
      };
    }
    var btnConfirm = document.getElementById('cpConfirmEq');
    if (btnConfirm && previewEntry) {
      btnConfirm.onclick = function () {
        var res = curSlot === 'weapon' ? VG.v11.equipWeapon(previewEntry.id) : VG.v11.equipArmor(previewEntry.id);
        VG.ui && VG.ui.toast(res.msg, 1800, res.ok ? 'jade' : 'pink');
        CP.previewId = null;
        if (VG.syncClassHud) VG.syncClassHud();
        CP.render(host);
      };
    }
    var btnEnhCur = document.getElementById('cpEnhCur');
    if (btnEnhCur && curEqId) {
      btnEnhCur.onclick = function () { jumpToEnhance(curSlot, curEqId); };
    }
    var btnSw = document.getElementById('cpSwitchCls');
    if (btnSw && !restricted) {
      btnSw.onclick = function () {
        if (VG.closeModalForce) VG.closeModalForce();
        if (VG.story && VG.story.showClassSelect) VG.story.showClassSelect(true);
      };
    }
  };
})();
