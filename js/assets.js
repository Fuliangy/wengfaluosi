/* 素材加载 + 运行时裁切（男女旅人左右各 50%、顶部 26% 去掉性别符号） */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var AS = (VG.assets = {});

  AS.manifest = null;
  AS.img = {};          // key -> HTMLImageElement
  AS.sprite = {};       // key -> {canvas,w,h}
  AS.errors = [];
  AS.progress = 0;
  AS.TOTAL = 0;

  var PAIR_CROP_TOP = 0.26;      // 去掉顶部约 26%（♂/♀ 符号）
  var MALE_X = [0.333, 0.833];   // 相对左半张的横向边界
  var FEMALE_X = [0.167, 0.667]; // 相对右半张的横向边界

  AS.loadManifest = function () {
    return fetch('data/manifest.json', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (m) { return m; })
      .catch(function () {
        // file:// 直接打开时的兜底（内容由 tools/build_data.py 从 manifest.json 生成）
        if (window.__VG_MANIFEST__) {
          AS.fallbackUsed = true;
          return window.__VG_MANIFEST__;
        }
        throw new Error('manifest 读取失败');
      });
  };

  function collectPaths(m) {
    var list = [];
    var a = m.assets;
    var i;
    for (i in a.backgrounds) list.push({ key: 'bg:' + i, url: a.backgrounds[i] });
    for (i in a.sprites) list.push({ key: 'sp:' + i, url: a.sprites[i] });
    for (i = 0; i < a.classes_1_0.length; i++) {
      var c = a.classes_1_0[i];
      list.push({ key: 'clsPixel:' + c.id, url: c.portrait_pixel });
      list.push({ key: 'clsHd:' + c.id, url: c.portrait_hd });
    }
    for (i = 0; i < a.locked_classes_preview.length; i++) {
      var l = a.locked_classes_preview[i];
      list.push({ key: 'lock:' + l.id, url: l.img });
    }
    return list;
  }

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error(url)); };
      im.decoding = 'async';
      im.src = encodeURI(url);
    });
  }

  AS.load = function () {
    return AS.loadManifest().then(function (m) {
      AS.manifest = m;
      var list = collectPaths(m);
      AS.TOTAL = list.length;
      var done = 0;
      var tasks = list.map(function (item) {
        return loadImage(item.url).then(function (im) {
          AS.img[item.key] = im;
          done++;
          AS.progress = done / AS.TOTAL;
          if (VG.boot && VG.boot.setProgress) VG.boot.setProgress(AS.progress);
          return null;
        }).catch(function (err) {
          AS.errors.push({ key: item.key, url: item.url, message: err.message });
          done++;
          AS.progress = done / AS.TOTAL;
          return null;
        });
      });
      return Promise.all(tasks).then(function () { return AS.manifest; });
    });
  };

  /* ---------------- 运行时降采样裁切 ---------------- */

  function halved(src, dw, dh) {
    var c = src;
    var cw = c.width, ch = c.height;
    while (cw > dw * 2 && ch > dh * 2) {
      var nw = Math.max(dw, Math.floor(cw / 2));
      var nh = Math.max(dh, Math.floor(ch / 2));
      var nc = document.createElement('canvas');
      nc.width = nw; nc.height = nh;
      var nx = nc.getContext('2d');
      nx.imageSmoothingEnabled = true;
      nx.imageSmoothingQuality = 'high';
      nx.drawImage(c, 0, 0, cw, ch, 0, 0, nw, nh);
      c = nc; cw = nw; ch = nh;
    }
    var out = document.createElement('canvas');
    out.width = dw; out.height = dh;
    var ox = out.getContext('2d');
    ox.imageSmoothingEnabled = true;
    ox.imageSmoothingQuality = 'high';
    ox.drawImage(c, 0, 0, cw, ch, 0, 0, dw, dh);
    return out;
  }

  /** 从原图取一块矩形并高质量缩到目标尺寸，返回 canvas */
  function cut(img, sx, sy, sw, sh, dw, dh) {
    var stage = document.createElement('canvas');
    stage.width = Math.max(1, Math.round(sw));
    stage.height = Math.max(1, Math.round(sh));
    var cx = stage.getContext('2d');
    cx.imageSmoothingEnabled = false;
    cx.drawImage(img, sx, sy, sw, sh, 0, 0, stage.width, stage.height);
    return halved(stage, Math.max(1, Math.round(dw)), Math.max(1, Math.round(dh)));
  }

  AS.makeSprite = function (canvas, meta) {
    var s = {
      canvas: canvas,
      w: canvas.width,
      h: canvas.height,
      white: null,
      meta: meta || {}
    };
    return s;
  };

  /** 纯白剪影，用于受击闪白 */
  AS.makeWhite = function (spr) {
    if (spr.white) return spr.white;
    var c = document.createElement('canvas');
    c.width = spr.w; c.height = spr.h;
    var cx = c.getContext('2d');
    cx.drawImage(spr.canvas, 0, 0);
    cx.globalCompositeOperation = 'source-atop';
    cx.fillStyle = '#ffffff';
    cx.fillRect(0, 0, spr.w, spr.h);
    spr.white = c;
    return c;
  };

  AS.prepareSprites = function () {
    var pair = AS.img['sp:player_travelers_pair'];
    if (pair) {
      var W = pair.naturalWidth || pair.width;
      var H = pair.naturalHeight || pair.height;
      var top = Math.round(H * PAIR_CROP_TOP);
      var halfW = W / 2;

      AS.sprite.travelerMale = AS.makeSprite(
        cut(pair, halfW * MALE_X[0], top, halfW * (MALE_X[1] - MALE_X[0]), H - top, 50, 86),
        { kind: 'traveler', gender: 'male' }
      );
      AS.sprite.travelerFemale = AS.makeSprite(
        cut(pair, halfW + halfW * FEMALE_X[0], top, halfW * (FEMALE_X[1] - FEMALE_X[0]), H - top, 54, 86),
        { kind: 'traveler', gender: 'female' }
      );
      // 选性别卡用整半张（含 ♂/♀ 符号）
      AS.sprite.cardMale = AS.makeSprite(cut(pair, 0, 0, halfW, H, 260, 347), { kind: 'card' });
      AS.sprite.cardFemale = AS.makeSprite(cut(pair, halfW, 0, halfW, H, 260, 347), { kind: 'card' });
    }

    var mon = AS.img['sp:monster_blacktide'];
    if (mon) {
      var mw2 = mon.naturalWidth || mon.width;
      var mh2 = mon.naturalHeight || mon.height;
      // 原图 2048×2048，实测内容 bbox ≈ (65,168)-(1872,1968)
      var bx = 0.0317, by = 0.082, bw = 0.881, bh = 0.879;
      AS.sprite.monster = AS.makeSprite(cut(mon, mw2 * bx, mh2 * by, mw2 * bw, mh2 * bh, 112, 112), { kind: 'monster' });
      AS.makeWhite(AS.sprite.monster);
    }

    var bossImg = AS.img['sp:boss_blacktide_axe'];
    if (bossImg) {
      var bw2 = bossImg.naturalWidth || bossImg.width;
      var bh2 = bossImg.naturalHeight || bossImg.height;
      AS.sprite.bossAxe = AS.makeSprite(cut(bossImg, 0, 0, bw2, bh2, 152, 152), { kind: 'boss' });
      AS.makeWhite(AS.sprite.bossAxe);
    }

    var cs = AS.img['sp:cyrene_forest_scared'];
    if (cs) {
      var cw = cs.naturalWidth || cs.width;
      var ch = cs.naturalHeight || cs.height;
      // bbox ≈ (327,71)-(1670,1997)
      AS.sprite.cyreneScared = AS.makeSprite(
        cut(cs, cw * (327 / 2048), ch * (71 / 2048), cw * ((1670 - 327) / 2048), ch * ((1997 - 71) / 2048), 72, 104),
        { kind: 'cyrene' }
      );
    }

    var por = AS.img['sp:cyrene_happy_portrait'];
    if (por) {
      var pw = por.naturalWidth || por.width;
      var ph = por.naturalHeight || por.height;
      AS.sprite.cyrenePortrait = AS.makeSprite(cut(por, 0, 0, pw, ph, 178, 177), { kind: 'portrait' });
    }
  };

  /* ---------------- 绘制辅助 ---------------- */

  /** 背景 cover 绘制（保持 16:9 不拉伸） */
  AS.drawCover = function (ctx, img, w, h, alpha) {
    if (!img) return;
    var iw = img.naturalWidth || img.width;
    var ih = img.naturalHeight || img.height;
    var s = Math.max(w / iw, h / ih);
    var dw = iw * s, dh = ih * s;
    ctx.save();
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.restore();
  };

  /** 以脚底中心定位绘制 sprite */
  AS.drawAnchor = function (ctx, spr, cx, by, flip, scale) {
    if (!spr) return;
    var k = scale == null ? 1 : scale;
    var w = spr.w * k, h = spr.h * k;
    ctx.save();
    if (flip) {
      ctx.translate(cx, by);
      ctx.scale(-1, 1);
      ctx.drawImage(spr.canvas, -w / 2, -h, w, h);
    } else {
      ctx.drawImage(spr.canvas, cx - w / 2, by - h, w, h);
    }
    ctx.restore();
  };
})();
