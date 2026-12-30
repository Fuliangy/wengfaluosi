/* 《翁法罗斯战记 V2.4》迷迷拍卖行（系统寄售采购 + 出售变现 + 封装粉装 + 缺料快捷跳转返航）
 * 无任何虚构联网玩家；所有寄售商品价格均严格高于回收/出售价（杜绝套利）；
 * 强化保护券统一 4800 金币，全存档跨职业跨商店每日限购 10 张；
 * 绝不未经玩家确认自动扣款或自动强化。
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var AU = (VG.auctionUI = {
    tab: 'buy',        // buy | sell | pink
    cat: 'all',        // all | enhance | herb | ticket
    focusId: null,
    qtyMap: {},
    returnCtx: null
  });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  AU.openForMaterial = function (host, matId, missingQty, returnCtx) {
    AU.tab = 'buy';
    AU.cat = 'all';
    AU.focusId = matId;
    AU.qtyMap[matId] = Math.max(1, Math.floor(missingQty || 1));
    AU.returnCtx = returnCtx || null;
    AU.render(host);
  };

  AU.render = function (host) {
    var s = VG.v11.s;
    var B = VG.balance;
    var vLeft = VG.v11.getProtectVoucherLeft ? VG.v11.getProtectVoucherLeft() : 10;

    var returnBar = '';
    if (AU.returnCtx && AU.returnCtx.returnTo === 'anvil') {
      returnBar = '<div class="au-return-bar">' +
        '<span>◈ 来自铁砧工坊的补货跳转（购买完成后点击右侧按钮保留选中装备并返回）</span>' +
        '<button type="button" class="myth-btn primary small" id="auBackAnvil">← 返回强化工坊</button>' +
      '</div>';
    }

    var bodyHtml = '';
    if (AU.tab === 'buy') {
      var list = (B.AUCTION_ITEMS || []).filter(function (it) {
        return AU.cat === 'all' || it.category === AU.cat;
      });
      var cards = list.map(function (it) {
        var have = it.kind === 'mat' ? ((s.mats && s.mats[it.id]) || 0) : ((s.items && s.items[it.id]) || 0);
        var isPV = it.id === 'protect_charm';
        var maxBuy = isPV ? vLeft : 99;
        var qty = Math.max(1, Math.min(Math.max(1, maxBuy), AU.qtyMap[it.id] || 1));
        AU.qtyMap[it.id] = qty;
        var total = it.price * qty;
        var afford = (s.coins || 0) >= total;
        var focus = AU.focusId === it.id;
        return '<div class="au-card' + (focus ? ' focus' : '') + '">' +
          '<div class="au-card-top">' +
            '<span class="au-ico">' + it.icon + '</span>' +
            '<div class="au-info">' +
              '<b>' + esc(it.name) + (focus ? ' <em class="au-need-tag">铁砧所缺</em>' : '') + '</b>' +
              '<span>' + esc(it.desc) + '</span>' +
              '<small>持有：<b>' + have + '</b> ' + it.unit + ' · 单价：<b>' + B.formatNum(it.price) + '</b> 金币' + (isPV ? (' · <em class="au-lim">今日限购剩 ' + vLeft + '/10 张</em>') : '') + '</small>' +
            '</div>' +
          '</div>' +
          '<div class="au-buy-row">' +
            '<div class="au-qty">' +
              '<button type="button" class="myth-btn ghost tiny" data-qdec="' + it.id + '">-</button>' +
              '<b>' + qty + '</b>' +
              '<button type="button" class="myth-btn ghost tiny" data-qinc="' + it.id + '">+</button>' +
            '</div>' +
            '<span class="au-total' + (afford ? '' : ' lack') + '">总价 ' + B.formatNum(total) + '</span>' +
            '<button type="button" class="myth-btn ' + (isPV && vLeft <= 0 ? 'ghost' : 'primary') + ' small" data-aubuy="' + it.id + '"' + ((isPV && vLeft <= 0) || !afford ? ' disabled' : '') + '>' +
              (isPV && vLeft <= 0 ? '今日已满' : (!afford ? '金币不足' : '确认购买')) +
            '</button>' +
          '</div>' +
        '</div>';
      }).join('');
      bodyHtml = '' +
        '<div class="au-cats">' +
          '<button type="button" class="myth-btn tiny ' + (AU.cat === 'all' ? 'primary' : 'ghost') + '" data-aucat="all">全部寄售</button>' +
          '<button type="button" class="myth-btn tiny ' + (AU.cat === 'enhance' ? 'primary' : 'ghost') + '" data-aucat="enhance">强化材料</button>' +
          '<button type="button" class="myth-btn tiny ' + (AU.cat === 'herb' ? 'primary' : 'ghost') + '" data-aucat="herb">采药草药</button>' +
          '<button type="button" class="myth-btn tiny ' + (AU.cat === 'ticket' ? 'primary' : 'ghost') + '" data-aucat="ticket">凭证/保护券</button>' +
        '</div>' +
        '<div class="au-grid">' + cards + '</div>';
    } else if (AU.tab === 'sell') {
      var sellKeys = Object.keys(VG.v11Data.auctionPrices || {});
      var sCards = sellKeys.map(function (k) {
        var cfg = VG.v11Data.auctionPrices[k];
        var isItem = (k === 'red_potion' || k === 'abyss_ticket' || k === 'protect_charm');
        var have = isItem ? ((s.items && s.items[k]) || 0) : ((s.mats && s.mats[k]) || 0);
        return '<div class="au-card' + (k === 'dawn_mithril' ? ' focus' : '') + '">' +
          '<div class="au-card-top"><div class="au-info">' +
            '<b>' + esc(cfg.name) + '（持有 ' + have + ' ' + cfg.unit + '）</b>' +
            '<small>系统寄售收价：<b>' + cfg.base + '</b> 金币/' + cfg.unit + '（扣 5% 税） · 奸商霍克仅收 ' + cfg.hawke + '</small>' +
          '</div></div>' +
          '<div class="au-buy-row">' +
            '<button type="button" class="myth-btn primary small" data-ausell="' + k + '" data-qty="1"' + (have < 1 ? ' disabled' : '') + '>卖 1 ' + cfg.unit + '</button>' +
            '<button type="button" class="myth-btn ghost small" data-ausell="' + k + '" data-qty="' + Math.max(1, have) + '"' + (have < 2 ? ' disabled' : '') + '>全卖 (×' + have + ')</button>' +
          '</div>' +
        '</div>';
      }).join('');
      bodyHtml = '<div class="au-grid">' + sCards + '</div>' +
        '<div class="au-hawke">' +
          '<span>蒙德酒馆彩蛋：携粉色【黎明秘银】试探压价二道贩子霍克？</span>' +
          '<button type="button" class="myth-btn primary small" id="auBustHawke">试探霍克</button>' +
        '</div>';
    } else {
      var pinks = s.sealedPinks || [];
      if (!pinks.length) {
        bodyHtml = '<div class="au-empty">当前行囊暂无【未解封封装粉装】。前往【前线废墟】或【无尽深渊】有机会爆出！</div>';
      } else {
        bodyHtml = '<div class="au-grid">' + pinks.map(function (pk) {
          return '<div class="au-card focus">' +
            '<div class="au-card-top"><div class="au-info"><b>✦ ' + esc(pk.name) + '</b><span>未解封可挂拍变现，滴血解封后受职业武器类型限制。</span></div></div>' +
            '<div class="au-buy-row">' +
              '<button type="button" class="myth-btn ghost small" data-pkunseal="' + pk.uid + '">解封入囊</button>' +
              '<button type="button" class="myth-btn primary small" data-pksell="' + pk.uid + '">1680 币挂拍 (5%税)</button>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>';
      }
    }

    host.innerHTML = '' +
      '<div class="au-shell">' +
        returnBar +
        '<div class="au-head">' +
          '<div class="au-tabs">' +
            '<button type="button" class="myth-btn small ' + (AU.tab === 'buy' ? 'primary' : 'ghost') + '" data-autab="buy">寄售采购</button>' +
            '<button type="button" class="myth-btn small ' + (AU.tab === 'sell' ? 'primary' : 'ghost') + '" data-autab="sell">出售变现</button>' +
            '<button type="button" class="myth-btn small ' + (AU.tab === 'pink' ? 'primary' : 'ghost') + '" data-autab="pink">封装粉装 (' + ((s.sealedPinks || []).length) + ')</button>' +
          '</div>' +
          '<div class="au-bal">💰 金币余额：<b>' + B.formatNum(s.coins || 0) + '</b> · 保护券今剩 <b>' + vLeft + '/10</b></div>' +
        '</div>' +
        '<div class="au-note">迷迷空间锚点 · 城邦系统寄售商行（单机直购，无需联网，买价始终高于回收价）。</div>' +
        bodyHtml +
      '</div>';

    var backB = host.querySelector('#auBackAnvil');
    if (backB) {
      backB.onclick = function () {
        var ctx = AU.returnCtx;
        AU.returnCtx = null;
        AU.focusId = null;
        if (VG.openAnvilWithState) VG.openAnvilWithState(ctx);
        else if (VG.anvilUI) VG.anvilUI.render(host, { restore: ctx });
      };
    }
    host.querySelectorAll('[data-autab]').forEach(function (b) {
      b.onclick = function () { AU.tab = this.getAttribute('data-autab'); AU.render(host); };
    });
    host.querySelectorAll('[data-aucat]').forEach(function (b) {
      b.onclick = function () { AU.cat = this.getAttribute('data-aucat'); AU.render(host); };
    });
    host.querySelectorAll('[data-qdec]').forEach(function (b) {
      b.onclick = function () {
        var id = this.getAttribute('data-qdec');
        AU.qtyMap[id] = Math.max(1, (AU.qtyMap[id] || 1) - 1);
        AU.render(host);
      };
    });
    host.querySelectorAll('[data-qinc]').forEach(function (b) {
      b.onclick = function () {
        var id = this.getAttribute('data-qinc');
        var lim = id === 'protect_charm' ? Math.max(1, vLeft) : 99;
        AU.qtyMap[id] = Math.min(lim, (AU.qtyMap[id] || 1) + 1);
        AU.render(host);
      };
    });
    host.querySelectorAll('[data-aubuy]').forEach(function (b) {
      b.onclick = function () {
        var id = this.getAttribute('data-aubuy');
        var qty = AU.qtyMap[id] || 1;
        var r = VG.v11.buyAuctionItem(id, qty);
        VG.ui && VG.ui.toast(r.msg, 2200, r.ok ? 'jade' : 'pink');
        AU.render(host);
      };
    });
    host.querySelectorAll('[data-ausell]').forEach(function (b) {
      b.onclick = function () {
        var k = this.getAttribute('data-ausell');
        var qty = parseInt(this.getAttribute('data-qty') || '1', 10) || 1;
        var r = VG.v11.sellAuction(k, qty, false);
        VG.ui && VG.ui.toast(r.msg, 2200, r.ok ? 'jade' : 'pink');
        AU.render(host);
      };
    });
    var hawke = host.querySelector('#auBustHawke');
    if (hawke) hawke.onclick = function () {
      var r = VG.v11.bustHawke();
      VG.ui && VG.ui.toast(r.msg, 3000, r.ok ? 'jade' : 'pink');
      AU.render(host);
    };
    host.querySelectorAll('[data-pkunseal]').forEach(function (b) {
      b.onclick = function () {
        var r = VG.v11.unsealPink(this.getAttribute('data-pkunseal'));
        VG.ui && VG.ui.toast(r.msg, 2400, r.ok ? 'pink' : '');
        AU.render(host);
      };
    });
    host.querySelectorAll('[data-pksell]').forEach(function (b) {
      b.onclick = function () {
        var r = VG.v11.sellSealedPink(this.getAttribute('data-pksell'));
        VG.ui && VG.ui.toast(r.msg, 2400, r.ok ? 'jade' : '');
        AU.render(host);
      };
    });
  };
})();
