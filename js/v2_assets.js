/* 《翁法罗斯战记 V2.3》轻量素材加载器：双职业Q版精灵、骨龙、三副本视差、城镇新摊位与专属头像、Q版旅人 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var A2 = (VG.v2assets = {
    img: {},
    sheets: {},
    ready: false,
    progress: 0,
    errors: []
  });

  var SHEET_META = {
    hero_move:       { url: 'assets/v2/hero_move.png',            cw: 136, ch: 118, count: 6, footPad: 6 },
    hero_atk:        { url: 'assets/v2/hero_atk.png',             cw: 164, ch: 128, count: 6, footPad: 6 },
    hero_hit:        { url: 'assets/v2/hero_hit.png',             cw: 136, ch: 118, count: 4, footPad: 6 },
    cas_move:        { url: 'assets/v2/cas_move.png',             cw: 136, ch: 118, count: 6, footPad: 6 },
    cas_atk:         { url: 'assets/v2/cas_atk.png',              cw: 164, ch: 128, count: 6, footPad: 6 },
    cas_hit:         { url: 'assets/v2/cas_hit.png',              cw: 136, ch: 118, count: 4, footPad: 6 },
    hya_move:        { url: 'assets/v2/hya_move.png',             cw: 136, ch: 118, count: 6, footPad: 6 },
    hya_atk:         { url: 'assets/v2/hya_atk.png',              cw: 164, ch: 128, count: 6, footPad: 6 },
    hya_hit:         { url: 'assets/v2/hya_hit.png',              cw: 136, ch: 118, count: 4, footPad: 6 },
    ana_move:        { url: 'assets/v2/ana_move.png',             cw: 136, ch: 118, count: 6, footPad: 6 },
    ana_atk:         { url: 'assets/v2/ana_atk.png',              cw: 164, ch: 128, count: 6, footPad: 6 },
    ana_hit:         { url: 'assets/v2/ana_hit.png',              cw: 136, ch: 118, count: 4, footPad: 6 },
    ica_sheet:       { url: 'assets/v2/ica_sheet.png',            cw: 88,  ch: 76,  count: 4, footPad: 10 },
    mob_rush:        { url: 'assets/v2/mob_rush.png',             cw: 120, ch: 96,  count: 4, footPad: 5 },
    mob_caster:      { url: 'assets/v2/mob_caster.png',           cw: 128, ch: 104, count: 4, footPad: 8 },
    mob_elite:       { url: 'assets/v2/mob_elite.png',            cw: 168, ch: 136, count: 4, footPad: 6 },
    mob_assassin:    { url: 'assets/v2/mobs/mob_assassin.png',    cw: 120, ch: 96,  count: 4, footPad: 5 },
    mob_shield:      { url: 'assets/v2/mobs/mob_shield.png',      cw: 120, ch: 96,  count: 4, footPad: 5 },
    mob_charger:     { url: 'assets/v2/mobs/mob_charger.png',     cw: 120, ch: 96,  count: 4, footPad: 5 },
    mob_summoner:    { url: 'assets/v2/mobs/mob_summoner.png',    cw: 128, ch: 104, count: 4, footPad: 8 },
    mob_hexer:       { url: 'assets/v2/mobs/mob_hexer.png',       cw: 128, ch: 104, count: 4, footPad: 8 },
    mob_boss_warden: { url: 'assets/v2/mobs/mob_boss_warden.png', cw: 168, ch: 136, count: 4, footPad: 6 },
    mob_boss_archon: { url: 'assets/v2/mobs/mob_boss_archon.png', cw: 168, ch: 136, count: 4, footPad: 6 },
    mob_boss_tyrant: { url: 'assets/v2/mobs/mob_boss_tyrant.png', cw: 168, ch: 136, count: 4, footPad: 6 }
  };

  var TEX_LIST = [
    { key: 'bg_forest_far',    url: 'assets/v2/bg_forest_far.jpg' },
    { key: 'bg_frontline_far', url: 'assets/v2/bg_frontline_far.jpg' },
    { key: 'bg_abyss_far',     url: 'assets/v2/bg_abyss_far.jpg' },
    { key: 'bg_abyss_temple',  url: 'assets/v2/bg_abyss_temple.jpg' },
    { key: 'bg_abyss_crystal', url: 'assets/v2/bg_abyss_crystal.jpg' },
    { key: 'bg_gather_far',    url: 'assets/v2/bg_gather_far.jpg' },
    { key: 'bg_okhema',        url: 'assets/v2/bg_okhema_street.jpg' },
    // V2.4 战斗特效素材
    { key: 'fx_dawn_wave',     url: 'assets/v2/vfx/fx_dawn_wave.png' },
    { key: 'fx_dawn_sword',    url: 'assets/v2/vfx/fx_dawn_sword.png' },
    { key: 'fx_nether_flower', url: 'assets/v2/vfx/fx_nether_flower.png' },
    { key: 'fx_nether_flame',  url: 'assets/v2/vfx/fx_nether_flame.png' },
    { key: 'fx_butterfly',     url: 'assets/v2/vfx/fx_butterfly.png' },
    { key: 'fx_ana_circle',    url: 'assets/v2/vfx/fx_ana_circle.png' },
    { key: 'fx_ana_beam',      url: 'assets/v2/vfx/fx_ana_beam.png' },
    { key: 'fx_hya_cyclone',   url: 'assets/v2/vfx/fx_hya_cyclone.png' },
    { key: 'fx_hya_feather',   url: 'assets/v2/vfx/fx_hya_feather.png' },
    // V2.5 Q 版城镇居民精灵
    { key: 'npc_res_1',        url: 'assets/v2/props/npc_res_1.png' },
    { key: 'npc_res_2',        url: 'assets/v2/props/npc_res_2.png' },
    { key: 'npc_res_3',        url: 'assets/v2/props/npc_res_3.png' },
    { key: 'npc_res_4',        url: 'assets/v2/props/npc_res_4.png' },
    // V2.4 采药节点与奥赫玛扩建道具
    { key: 'node_hemostatic',  url: 'assets/v2/props/node_hemostatic.png' },
    { key: 'node_wheat',       url: 'assets/v2/props/node_wheat.png' },
    { key: 'node_nightdew',    url: 'assets/v2/props/node_nightdew.png' },
    { key: 'node_starmoss',    url: 'assets/v2/props/node_starmoss.png' },
    { key: 'node_mithril_root', url: 'assets/v2/props/node_mithril_root.png' },
    { key: 'town_fountain',    url: 'assets/v2/props/town_fountain.png' },
    { key: 'town_monument',    url: 'assets/v2/props/town_monument.png' },
    { key: 'town_gate_gather', url: 'assets/v2/props/town_gate_gather.png' },
    { key: 'town_banner',      url: 'assets/v2/props/town_banner.png' },
    { key: 'por_anna',         url: 'assets/v2/por_anna.png' },
    { key: 'por_monument',     url: 'assets/v2/por_monument.png' },
    { key: 'forest_ground',    url: 'assets/v2/forest_ground.png' },
    { key: 'plat_stone',       url: 'assets/v2/plat_stone.png' },
    { key: 'plat_log',         url: 'assets/v2/plat_log.png' },
    { key: 'prop_tree',        url: 'assets/v2/prop_tree.png' },
    { key: 'prop_portal',      url: 'assets/v2/prop_portal.png' },
    { key: 'prop_pillar',      url: 'assets/v2/prop_pillar.png' },
    { key: 'prop_lantern',     url: 'assets/v2/prop_lantern.png' },
    { key: 'cas_dragon',       url: 'assets/v2/cas_dragon.png' },
    // 奥赫玛 5 大统一画风功能摊位（秦什长已替换为物资回收处）
    { key: 'town_forge',       url: 'assets/v2/town_forge.png' },
    { key: 'town_shop',        url: 'assets/v2/town_shop.png' },
    { key: 'town_altar',       url: 'assets/v2/town_altar.png' },
    { key: 'town_mimi',        url: 'assets/v2/town_mimi.png' },
    { key: 'town_recycle',     url: 'assets/v2/town_recycle.png' },
    // 5 张独立 NPC 对话立绘头像
    { key: 'por_forge',        url: 'assets/v2/por_forge.png' },
    { key: 'por_shop',         url: 'assets/v2/por_shop.png' },
    { key: 'por_altar',        url: 'assets/v2/por_altar.png' },
    { key: 'por_mimi',         url: 'assets/v2/por_mimi.png' },
    { key: 'por_recycle',      url: 'assets/v2/por_recycle.png' },
    // Q 版初始旅人（男女各一，供建角与开场剧情舞台使用）
    { key: 'traveler_male',    url: 'assets/v2/chibi/traveler_male.png' },
    { key: 'traveler_female',  url: 'assets/v2/chibi/traveler_female.png' },
    // 剧情与高清预览复用
    { key: 'bg_treehouse',     url: 'assets/generated/bg_treehouse.jpg' },
    { key: 'bg_ending',        url: 'assets/generated/ending_peaceful.jpg' },
    { key: 'cyrene_scared',    url: 'assets/generated/cyrene_forest_scared.png' },
    { key: 'por_cyrene',       url: 'assets/sprites/cyrene_portrait_happy.png' },
    { key: 'por_phainon',      url: 'assets/classes/class_phainon_hd.png' },
    { key: 'por_castorice',    url: 'assets/classes/class_castorice_hd.jpg' },
    // 预加载双职业新古铜铸币技能图标与头像，杜绝切职/旋屏闪裂图
    { key: 'ui_btn_atk',       url: 'assets/v2/ui_btn_atk.png' },
    { key: 'ui_btn_dash',      url: 'assets/v2/ui_btn_dash.png' },
    { key: 'ui_btn_jump',      url: 'assets/v2/ui_btn_jump.png' },
    { key: 'ui_btn_slam',      url: 'assets/v2/ui_btn_slam.png' },
    { key: 'ui_btn_wave',      url: 'assets/v2/ui_btn_wave.png' },
    { key: 'ui_btn_ult',       url: 'assets/v2/ui_btn_ult.png' },
    { key: 'ui_cas_atk',       url: 'assets/v2/ui_cas_atk.png' },
    { key: 'ui_cas_dash',      url: 'assets/v2/ui_cas_dash.png' },
    { key: 'ui_cas_jump',      url: 'assets/v2/ui_cas_jump.png' },
    { key: 'ui_cas_s1',        url: 'assets/v2/ui_cas_s1.png' },
    { key: 'ui_cas_s2',        url: 'assets/v2/ui_cas_s2.png' },
    { key: 'ui_cas_ult',       url: 'assets/v2/ui_cas_ult.png' },
    { key: 'ui_avatar_ph',     url: 'assets/v2/ui_avatar_phainon.png' },
    { key: 'ui_avatar_cas',    url: 'assets/v2/ui_avatar_castorice.png' },
    { key: 'ui_avatar_hya',    url: 'assets/v2/ui_avatar_hyacine.png' },
    { key: 'ui_avatar_ana',    url: 'assets/v2/ui_avatar_anaxa.png' },
    { key: 'ui_hya_atk',       url: 'assets/v2/ui_hya_atk.png' },
    { key: 'ui_hya_dash',      url: 'assets/v2/ui_hya_dash.png' },
    { key: 'ui_hya_jump',      url: 'assets/v2/ui_hya_jump.png' },
    { key: 'ui_hya_s1',        url: 'assets/v2/ui_hya_s1.png' },
    { key: 'ui_hya_s2',        url: 'assets/v2/ui_hya_s2.png' },
    { key: 'ui_hya_ult',       url: 'assets/v2/ui_hya_ult.png' },
    { key: 'ui_ana_atk',       url: 'assets/v2/ui_ana_atk.png' },
    { key: 'ui_ana_dash',      url: 'assets/v2/ui_ana_dash.png' },
    { key: 'ui_ana_jump',      url: 'assets/v2/ui_ana_jump.png' },
    { key: 'ui_ana_s1',        url: 'assets/v2/ui_ana_s1.png' },
    { key: 'ui_ana_s2',        url: 'assets/v2/ui_ana_s2.png' },
    { key: 'ui_ana_ult',       url: 'assets/v2/ui_ana_ult.png' }
  ];

  var VER = '?v=2.5.0';

  function loadImg(url) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error(url)); };
      im.src = encodeURI(url + VER);
    });
  }

  function makeWhite(img) {
    var c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    var cx = c.getContext('2d');
    cx.drawImage(img, 0, 0);
    cx.globalCompositeOperation = 'source-atop';
    cx.fillStyle = '#ffffff';
    cx.fillRect(0, 0, c.width, c.height);
    return c;
  }

  A2.load = function (onProgress) {
    var items = [];
    for (var k in SHEET_META) items.push({ kind: 'sheet', key: k, url: SHEET_META[k].url });
    for (var i = 0; i < TEX_LIST.length; i++) items.push({ kind: 'tex', key: TEX_LIST[i].key, url: TEX_LIST[i].url });
    var total = items.length, done = 0;

    return Promise.all(items.map(function (it) {
      return loadImg(it.url).then(function (im) {
        if (it.kind === 'sheet') {
          var meta = SHEET_META[it.key];
          A2.sheets[it.key] = { img: im, white: makeWhite(im), cw: meta.cw, ch: meta.ch, count: meta.count, footPad: meta.footPad };
        } else {
          A2.img[it.key] = im;
        }
        done++; A2.progress = done / total;
        if (onProgress) onProgress(A2.progress);
      }).catch(function () {
        A2.errors.push(it.url);
        done++; A2.progress = done / total;
        if (onProgress) onProgress(A2.progress);
      });
    })).then(function () { A2.ready = true; return A2; });
  };

  A2.drawFrame = function (ctx, sheetKey, frameIdx, x, y, facing, opt) {
    var sh = A2.sheets[sheetKey];
    if (!sh) return false;
    opt = opt || {};
    var idx = Math.max(0, Math.min(sh.count - 1, Math.floor(frameIdx)));
    var src = opt.white ? sh.white : sh.img;
    var sx = opt.scaleX != null ? opt.scaleX : (opt.scale || 1);
    var sy = opt.scaleY != null ? opt.scaleY : (opt.scale || 1);
    var fp = sh.footPad || 0;
    ctx.save();
    if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
    ctx.translate(Math.round(x), Math.round(y));
    if (opt.rot) ctx.rotate(opt.rot);
    ctx.scale((facing < 0 ? -1 : 1) * sx, sy);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, idx * sh.cw, 0, sh.cw, sh.ch, -sh.cw * 0.5, -(sh.ch - fp), sh.cw, sh.ch);
    ctx.restore();
    return true;
  };
})();
