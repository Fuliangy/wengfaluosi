/* 《翁法罗斯战记 V2.4》哀丽秘榭 · 溪畔采药安全区（零敌对怪物）
 * 还原小说安娜采药林地：止血草、黄金蜜麦、夜露花、星辉苔 + 隐藏树根石缝概率出粉色【黎明秘银】！
 * 独立刷新倒计时、采集进度条、不破坏副本 3 次药水限制。
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var G = (VG.gather = {
    width: 1760,
    spawnX: 160,
    exitX: 90,
    anna: {
      id: 'anna', name: '安娜', title: '溪畔采药姑娘',
      x: 265, portrait: 'por_anna',
      line: '这片溪畔绝对安全，没有黑潮怪物哦！大路边有止血草，湿地开着夜露花，古树背面还能摸到星辉苔——听说最深处的树根石缝偶尔能挖出粉色【黎明秘银】呢♪',
      actionLabel: '记下采药图鉴', action: 'gather_info'
    },
    nodes: [],
    activeNode: null,
    progress: 0,
    gatherDur: 0.85,
    nearNode: null
  });

  function buildInitialNodes() {
    return [
      { id: 'n1', kind: 'hemostatic', matId: 'herb_hemostatic', name: '止血草', iconKey: 'node_hemostatic', x: 430,  qty: [1, 2], respawn: 22, cd: 0 },
      { id: 'n2', kind: 'wheat',      matId: 'herb_wheat',      name: '黄金蜜麦', iconKey: 'node_wheat',      x: 610,  qty: [1, 2], respawn: 24, cd: 0 },
      { id: 'n3', kind: 'nightdew',   matId: 'herb_nightdew',   name: '夜露花', iconKey: 'node_nightdew',   x: 800,  qty: [1, 2], respawn: 26, cd: 0 },
      { id: 'n4', kind: 'hemostatic', matId: 'herb_hemostatic', name: '止血草', iconKey: 'node_hemostatic', x: 960,  qty: [1, 2], respawn: 22, cd: 0 },
      { id: 'n5', kind: 'starmoss',   matId: 'herb_starmoss',   name: '星辉苔', iconKey: 'node_starmoss',   x: 1120, qty: [1, 1], respawn: 28, cd: 0 },
      { id: 'n6', kind: 'nightdew',   matId: 'herb_nightdew',   name: '夜露花', iconKey: 'node_nightdew',   x: 1270, qty: [1, 2], respawn: 26, cd: 0 },
      { id: 'n7', kind: 'wheat',      matId: 'herb_wheat',      name: '黄金蜜麦', iconKey: 'node_wheat',      x: 1410, qty: [1, 2], respawn: 24, cd: 0 },
      { id: 'n8', kind: 'mithril',    matId: 'dawn_mithril',    name: '树根石缝', iconKey: 'node_mithril_root', x: 1515, qty: [1, 1], respawn: 35, cd: 0, special: true }
    ];
  }

  G.reset = function () {
    G.nodes = buildInitialNodes();
    G.activeNode = null;
    G.progress = 0;
    G.nearNode = null;
  };

  G.update = function (dt, P) {
    var near = null, bd = 68;
    for (var i = 0; i < G.nodes.length; i++) {
      var n = G.nodes[i];
      if (n.cd > 0) n.cd = Math.max(0, n.cd - dt);
      else if (P && Math.abs(P.x - n.x) < bd) { bd = Math.abs(P.x - n.x); near = n; }
    }
    G.nearNode = near;

    if (G.activeNode) {
      if (!P || Math.abs(P.x - G.activeNode.x) > 74 || G.activeNode.cd > 0) {
        G.activeNode = null;
        G.progress = 0;
        return;
      }
      G.progress += dt;
      if (G.progress >= G.gatherDur) {
        var nd = G.activeNode;
        G.activeNode = null;
        G.progress = 0;
        completeNode(nd, P);
      }
    }
  };

  G.startGather = function (node) {
    node = node || G.nearNode;
    if (!node || node.cd > 0) return false;
    G.activeNode = node;
    G.progress = 0;
    if (VG.sfx) VG.sfx.step(false);
    return true;
  };

  function completeNode(n, P) {
    var s = VG.v11 && VG.v11.s;
    if (!s) return;
    if (!s.mats) s.mats = {};
    n.cd = n.respawn;
    var msg, col = '#9ef5c8';
    if (n.special) {
      // 树根石缝：35% 爆粉色【黎明秘银】，否则掉黑潮晶屑与星辉苔！
      if (Math.random() < 0.35) {
        s.mats.dawn_mithril = (s.mats.dawn_mithril || 0) + 1;
        msg = '✦ 粉光闪耀！获【黎明秘银】×1';
        col = '#ff98d4';
        if (VG.save) VG.save.unlock('pink_mithril');
        if (VG.sfx) VG.sfx.clear();
      } else {
        s.mats.blacktide_shard = (s.mats.blacktide_shard || 0) + 2;
        s.mats.herb_starmoss = (s.mats.herb_starmoss || 0) + 1;
        msg = '获 黑潮晶屑×2 · 星辉苔×1';
        col = '#c69aff';
        if (VG.sfx) VG.sfx.loot();
      }
    } else {
      var q = n.qty[0] + Math.floor(Math.random() * (n.qty[1] - n.qty[0] + 1));
      s.mats[n.matId] = (s.mats[n.matId] || 0) + q;
      msg = '采集 ' + n.name + ' ×' + q;
      if (VG.sfx) VG.sfx.loot();
    }
    if (s.stats) s.stats.gatherRuns = (s.stats.gatherRuns || 0) + 1;
    VG.v11.save();
    if (VG.ui && VG.ui.toast) VG.ui.toast(msg, 2200, n.special ? 'pink' : 'jade');
    if (VG.v2 && VG.v2.spawnText) VG.v2.spawnText(n.x, 232, msg, col, 1.05, 1.15);
  }
})();
