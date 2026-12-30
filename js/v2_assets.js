/* 《翁法罗斯战记 2.0》轻量素材加载器：精灵图集、视差分层、受击纯白剪影预烘焙 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var A2 = (VG.v2assets = {
    img: {},
    white: {},
    sheets: {},
    ready: false,
    progress: 0,
    errors: []
  });

  /* 与 tools/build_assets.py 输出的帧尺寸严格一致 */
  var SHEET_META = {
    hero_move:  { url: 'assets/v2/hero_move.png',  cw: 136, ch: 112, count: 6, footPad: 6 },
    hero_atk:   { url: 'assets/v2/hero_atk.png',   cw: 164, ch: 128, count: 6, footPad: 6 },
    hero_hit:   { url: 'assets/v2/hero_hit.png',   cw: 136, ch: 112, count: 4, footPad: 6 },
    mob_rush:   { url: 'assets/v2/mob_rush.png',   cw: 120, ch: 96,  count: 4, footPad: 5 },
    mob_caster: { url: 'assets/v2/mob_caster.png', cw: 128, ch: 104, count: 4, footPad: 8 },
    mob_elite:  { url: 'assets/v2/mob_elite.png',  cw: 168, ch: 136, count: 4, footPad: 6 }
  };

  var TEX_LIST = [
    { key: 'bg_forest_far',   url: 'assets/v2/bg_forest_far.jpg' },
    { key: 'bg_okhema',       url: 'assets/v2/bg_okhema_street.jpg' },
    { key: 'forest_ground',   url: 'assets/v2/forest_ground.png' },
    { key: 'plat_stone',      url: 'assets/v2/plat_stone.png' },
    { key: 'plat_log',        url: 'assets/v2/plat_log.png' },
    { key: 'prop_tree',       url: 'assets/v2/prop_tree.png' },
    { key: 'prop_portal',     url: 'assets/v2/prop_portal.png' },
    { key: 'prop_pillar',     url: 'assets/v2/prop_pillar.png' },
    { key: 'prop_lantern',    url: 'assets/v2/prop_lantern.png' },
    // 复用仓库内已有高清头像 / NPC 立绘（0 额外体积！）
    { key: 'por_phainon',     url: 'assets/classes/class_phainon_hd.png' },
    { key: 'por_cyrene',      url: 'assets/sprites/cyrene_portrait_happy.png' },
    // 第二阶段：奥赫玛精致像素 NPC 与摊位精灵
    { key: 'town_forge',      url: 'assets/v2/town_forge.png' },
    { key: 'town_shop',       url: 'assets/v2/town_shop.png' },
    { key: 'town_altar',      url: 'assets/v2/town_altar.png' },
    { key: 'town_mimi',       url: 'assets/v2/town_mimi.png' },
    { key: 'town_qin',        url: 'assets/v2/town_qin.png' }
  ];

  /* 可选 NPC 图（当前城镇使用精致 Canvas 像素摊位，不发起多余 404 请求） */
  var OPTIONAL_TEX = [];

  var VER = '?v=2.1.1';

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

  function loadAtlasMeta() {
    return fetch('assets/v2/atlas.json' + VER, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  A2.load = function (onProgress) {
    var tasks = [];
    var items = [];
    var k;
    for (k in SHEET_META) {
      items.push({ kind: 'sheet', key: k, url: SHEET_META[k].url });
    }
    for (var i = 0; i < TEX_LIST.length; i++) {
      items.push({ kind: 'tex', key: TEX_LIST[i].key, url: TEX_LIST[i].url });
    }
    var total = items.length;
    var done = 0;

    return loadAtlasMeta().then(function (metaJson) {
      if (metaJson) {
        for (var mk in metaJson) {
          if (SHEET_META[mk]) {
            SHEET_META[mk].cw = metaJson[mk].cw;
            SHEET_META[mk].ch = metaJson[mk].ch;
            SHEET_META[mk].count = metaJson[mk].count;
            SHEET_META[mk].footPad = metaJson[mk].footPad;
          }
        }
      }
      items.forEach(function (it) {
        var p = loadImg(it.url).then(function (im) {
          if (it.kind === 'sheet') {
            A2.sheets[it.key] = {
              img: im,
              white: makeWhite(im),
              cw: SHEET_META[it.key].cw,
              ch: SHEET_META[it.key].ch,
              count: SHEET_META[it.key].count,
              footPad: SHEET_META[it.key].footPad
            };
          } else {
            A2.img[it.key] = im;
          }
          done++;
          A2.progress = done / total;
          if (onProgress) onProgress(A2.progress);
        }).catch(function () {
          A2.errors.push(it.url);
          done++;
          A2.progress = done / total;
          if (onProgress) onProgress(A2.progress);
        });
        tasks.push(p);
      });

      // 可选 NPC 贴图静默加载，不阻塞首屏失败
      OPTIONAL_TEX.forEach(function (opt) {
        loadImg(opt.url).then(function (im) {
          A2.img[opt.key] = im;
        }).catch(function () { /* 忽略可选图缺失 */ });
      });

      return Promise.all(tasks).then(function () {
        A2.ready = true;
        return A2;
      });
    });
  };

  /** 按脚底中心锚点绘制精灵帧，facing = 1(右) / -1(左) */
  A2.drawFrame = function (ctx, sheetKey, frameIdx, x, y, facing, opt) {
    var sh = A2.sheets[sheetKey];
    if (!sh) return false;
    opt = opt || {};
    var idx = Math.max(0, Math.min(sh.count - 1, Math.floor(frameIdx)));
    var src = opt.white ? sh.white : sh.img;
    var sc = opt.scale || 1;
    var sx = opt.scaleX != null ? opt.scaleX : sc;
    var sy = opt.scaleY != null ? opt.scaleY : sc;
    var footPad = sh.footPad || 0;
    var dw = sh.cw;
    var dh = sh.ch;

    ctx.save();
    if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
    ctx.translate(Math.round(x), Math.round(y));
    if (opt.rot) ctx.rotate(opt.rot);
    ctx.scale((facing < 0 ? -1 : 1) * sx, sy);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      src,
      idx * sh.cw, 0, sh.cw, sh.ch,
      -dw * 0.5, -(dh - footPad), dw, dh
    );
    ctx.restore();
    return true;
  };
})();
