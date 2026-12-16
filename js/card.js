/* 战绩留念卡：Canvas 合成 + 一键保存 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var K = (VG.card = {});

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function cls(id) {
    var m = VG.game.manifest;
    for (var i = 0; i < m.assets.classes_1_0.length; i++) if (m.assets.classes_1_0[i].id === id) return m.assets.classes_1_0[i];
    return m.assets.classes_1_0[0];
  }

  function timeText(t) {
    if (!t || t <= 0) return '——';
    var s = Math.round(t * 10) / 10;
    var mm = Math.floor(s / 60);
    var ss = (s % 60).toFixed(1);
    return (mm > 0 ? mm + ' 分 ' : '') + ss + ' 秒';
  }

  K.draw = function (cv) {
    var ctx = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    var M = VG.game.manifest;
    var c = cls(VG.save.classId || 'phainon');
    var rec = VG.save.lastClear();
    var badges = VG.BADGES;

    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;

    // 底色
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#07130f');
    g.addColorStop(0.42, '#0d221c');
    g.addColorStop(1, '#08171a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 叶脉光晕
    var lg = ctx.createRadialGradient(W * 0.18, H * 0.2, 40, W * 0.18, H * 0.2, 620);
    lg.addColorStop(0, 'rgba(78,220,170,.20)');
    lg.addColorStop(1, 'rgba(20,60,50,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    var rg = ctx.createRadialGradient(W * 0.92, H * 0.88, 40, W * 0.92, H * 0.88, 520);
    rg.addColorStop(0, 'rgba(255,140,190,.14)');
    rg.addColorStop(1, 'rgba(120,40,80,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    // 像素点阵纹理
    ctx.fillStyle = 'rgba(255,255,255,.035)';
    for (var i = 0; i < 900; i++) {
      ctx.fillRect((i * 97) % W, (i * 173) % H, 2, 2);
    }

    // 外框
    ctx.strokeStyle = 'rgba(140,255,220,.55)';
    ctx.lineWidth = 2;
    roundRect(ctx, 22, 22, W - 44, H - 44, 18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(140,255,220,.16)';
    ctx.lineWidth = 1;
    roundRect(ctx, 32, 32, W - 64, H - 64, 14);
    ctx.stroke();

    // 顶部渐变带
    var tg = ctx.createLinearGradient(0, 0, W, 0);
    tg.addColorStop(0, 'rgba(120,255,210,.85)');
    tg.addColorStop(0.5, 'rgba(255,170,215,.65)');
    tg.addColorStop(1, 'rgba(120,200,255,.5)');
    ctx.fillStyle = tg;
    ctx.fillRect(22, 22, W - 44, 3);

    // 标题
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eafff6';
    ctx.font = 'bold 54px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText('《' + M.game_title + '》', 56, 118);
    ctx.fillStyle = 'rgba(190,255,230,.8)';
    ctx.font = '22px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(M.subtitle, 58, 166);

    // 分隔线
    var dl = ctx.createLinearGradient(56, 0, W - 56, 0);
    dl.addColorStop(0, 'rgba(140,255,220,.7)');
    dl.addColorStop(1, 'rgba(140,255,220,0)');
    ctx.fillStyle = dl;
    ctx.fillRect(56, 196, W - 112, 1.5);

    // 职业点阵卡
    var img = VG.assets.img['clsPixel:' + c.id];
    var fx = 56, fy = 222, fw = 200, fh = 300;
    ctx.save();
    roundRect(ctx, fx, fy, fw, fh, 12);
    ctx.clip();
    ctx.fillStyle = '#0a1512';
    ctx.fillRect(fx, fy, fw, fh);
    if (img) {
      var s = Math.max(fw / img.width, fh / img.height);
      ctx.drawImage(img, fx + (fw - img.width * s) / 2, fy + (fh - img.height * s) / 2, img.width * s, img.height * s);
    }
    ctx.restore();
    ctx.strokeStyle = c.theme_color;
    ctx.lineWidth = 2;
    roundRect(ctx, fx, fy, fw, fh, 12);
    ctx.stroke();
    ctx.fillStyle = c.theme_color;
    ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.name, fx + fw / 2, fy + fh + 26);

    // 信息
    ctx.textAlign = 'left';
    var ix = 282, iy = 258, gap = 46;
    var eqInfo = VG.v11 ? VG.v11.getCombatBonus() : null;
    var rows = [
      ['旅人名', VG.save.name || '无火旅人'],
      ['逐火传承', c.name + ' · ' + c.role],
      ['极境姿态', c.demo_hero],
      ['当前佩兵', eqInfo ? (eqInfo.weapon.name + (eqInfo.weapon.plus ? ' +' + eqInfo.weapon.plus : '') + (eqInfo.weapon.rarity === 5 ? ' ' + VG.v11.refineText(eqInfo.weapon.refine) : '')) : timeText(rec ? rec.time : 0)],
      ['彩蛋徽章', VG.save.badgeCount() + ' / ' + badges.length]
    ];
    for (var r = 0; r < rows.length; r++) {
      ctx.fillStyle = 'rgba(150,230,205,.62)';
      ctx.font = '16px "Microsoft YaHei", sans-serif';
      ctx.fillText(rows[r][0], ix, iy + r * gap);
      ctx.fillStyle = '#f2fffa';
      if (rows[r][0] === '逐火传承') {
        ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
        ctx.fillText(c.name, ix + 104, iy + r * gap);
        ctx.fillStyle = c.theme_color;
        ctx.font = '14px "Microsoft YaHei", sans-serif';
        ctx.fillText(c.role, ix + 104, iy + r * gap + 22);
      } else {
        ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
        var val = rows[r][1];
        var maxW = 552 - ix;
        while (ctx.measureText(val).width > maxW && val.length > 4) val = val.slice(0, val.length - 2) + '…';
        ctx.fillText(val, ix + 104, iy + r * gap);
      }
    }

    // 技能
    ctx.fillStyle = 'rgba(150,230,205,.55)';
    ctx.font = '15px "Microsoft YaHei", sans-serif';
    ctx.fillText('逐火技能', ix, 494);
    for (var s2 = 0; s2 < c.skills.length; s2++) {
      var sk = c.skills[s2];
      var yy = 520 + s2 * 27;
      ctx.fillStyle = c.theme_color;
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillText(sk.key, ix, yy);
      ctx.fillStyle = '#dffdf3';
      ctx.font = '14px "Microsoft YaHei", sans-serif';
      var dtxt = sk.name + ' · ' + sk.desc;
      while (ctx.measureText(dtxt).width > W - ix - 44 && dtxt.length > 8) dtxt = dtxt.slice(0, dtxt.length - 2) + '…';
      ctx.fillText(dtxt, ix + 30, yy);
    }

    // 徽章（优先展示已解锁的 4 枚，避免多徽章溢出画布）
    var by = 600;
    ctx.fillStyle = 'rgba(150,230,205,.55)';
    ctx.font = '15px "Microsoft YaHei", sans-serif';
    ctx.fillText('结局与彩蛋（已解锁 ' + VG.save.badgeCount() + ' / ' + badges.length + '）', 56, by);
    var showBadges = badges.slice().sort(function (a, b) {
      return (VG.save.has(b.id) ? 1 : 0) - (VG.save.has(a.id) ? 1 : 0);
    }).slice(0, 4);
    var chipW = (W - 112 - 3 * 12) / 4;
    for (var b = 0; b < showBadges.length; b++) {
      var on = VG.save.has(showBadges[b].id);
      var cx = 56 + b * (chipW + 12);
      roundRect(ctx, cx, by + 14, chipW, 54, 10);
      ctx.fillStyle = on ? 'rgba(255,170,210,.16)' : 'rgba(255,255,255,.05)';
      ctx.fill();
      ctx.strokeStyle = on ? 'rgba(255,180,220,.75)' : 'rgba(255,255,255,.14)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = on ? '#ffd6e8' : 'rgba(230,240,238,.4)';
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      var nm = showBadges[b].name;
      while (ctx.measureText(nm).width > chipW - 14 && nm.length > 2) nm = nm.slice(0, nm.length - 1);
      ctx.fillText((on ? '✦ ' : '· ') + nm, cx + chipW / 2, by + 48);
    }
    ctx.textAlign = 'left';

    // 小昔涟印章
    var por = VG.assets.sprite.cyrenePortrait;
    if (por) {
      ctx.save();
      roundRect(ctx, W - 196, 236, 156, 156, 78);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,190,220,.10)';
      ctx.fillRect(W - 196, 236, 156, 156);
      ctx.drawImage(por.canvas, W - 196, 236, 156, 156);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,180,215,.75)';
      ctx.lineWidth = 2;
      roundRect(ctx, W - 196, 236, 156, 156, 78);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,200,225,.85)';
      ctx.font = '13px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('哀丽秘榭 · 小昔涟', W - 118, 412);
      ctx.textAlign = 'left';
    }

    // 旅途剪影（三格）
    var thY = 680, thH = 118, thW = (W - 112 - 2 * 12) / 3;
    var shots = [
      { key: 'bg:forest', label: '哀丽秘榭 · 密林' },
      { key: 'bg:treehouse', label: '小树屋 · 热茶' },
      { key: 'bg:okhema', label: '前线城邦 · 奥赫玛' }
    ];
    for (var t2 = 0; t2 < shots.length; t2++) {
      var tx = 56 + t2 * (thW + 12);
      var im2 = VG.assets.img[shots[t2].key];
      ctx.save();
      roundRect(ctx, tx, thY, thW, thH, 10);
      ctx.clip();
      ctx.fillStyle = '#0a1512';
      ctx.fillRect(tx, thY, thW, thH);
      if (im2) {
        var sc = Math.max(thW / im2.width, thH / im2.height);
        ctx.drawImage(im2, tx + (thW - im2.width * sc) / 2, thY + (thH - im2.height * sc) / 2, im2.width * sc, im2.height * sc);
      }
      var sh2 = ctx.createLinearGradient(0, thY + thH - 54, 0, thY + thH);
      sh2.addColorStop(0, 'rgba(0,0,0,0)');
      sh2.addColorStop(1, 'rgba(0,0,0,.78)');
      ctx.fillStyle = sh2;
      ctx.fillRect(tx, thY + thH - 54, thW, 54);
      ctx.restore();
      ctx.strokeStyle = 'rgba(140,255,220,.35)';
      ctx.lineWidth = 1.4;
      roundRect(ctx, tx, thY, thW, thH, 10);
      ctx.stroke();
      ctx.fillStyle = 'rgba(230,255,245,.92)';
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(shots[t2].label, tx + thW / 2, thY + thH - 16);
    }
    ctx.textAlign = 'left';

    // 中部诗句
    ctx.fillStyle = 'rgba(180,255,230,.55)';
    ctx.font = '19px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('—— 火种不熄 · 传承不止 ——', W / 2, 826);
    // 分隔叶线
    var dl3 = ctx.createLinearGradient(56, 0, W - 56, 0);
    dl3.addColorStop(0, 'rgba(140,255,220,0)');
    dl3.addColorStop(0.5, 'rgba(140,255,220,.45)');
    dl3.addColorStop(1, 'rgba(140,255,220,0)');
    ctx.fillStyle = dl3;
    ctx.fillRect(56, 848, W - 112, 1);
    ctx.textAlign = 'left';

    // 底部信息
    var fy2 = 884;
    roundRect(ctx, 56, fy2, W - 112, 150, 14);
    ctx.fillStyle = 'rgba(255,255,255,.045)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,255,220,.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(210,255,240,.9)';
    ctx.font = 'bold 17px "Microsoft YaHei", sans-serif';
    ctx.fillText('《' + M.game_title + '》1.2 逐火地下城 · 多区域与深渊留念', 76, fy2 + 40);
    ctx.fillStyle = 'rgba(190,255,230,.62)';
    ctx.font = '15px "Microsoft YaHei", sans-serif';
    var d = new Date();
    var ds = d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate();
    ctx.fillText('旅人：' + (VG.save.name || '无火旅人') + '（' + (VG.save.gender === 'female' ? '♀ 女旅人' : '♂ 男旅人') + '）  ·  记录日期 ' + ds, 76, fy2 + 74);
    ctx.fillText('特别鸣谢：千夜浮梦叶 · 逐火筹备组', 76, fy2 + 104);

    // 水印
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,190,220,.66)';
    ctx.font = '15px "Microsoft YaHei", sans-serif';
    ctx.fillText('免费同人作品 · 无任何充值入口 · 禁止商用', W / 2, fy2 + 178);
    ctx.fillStyle = 'rgba(160,220,205,.5)';
    ctx.font = '14px "Microsoft YaHei", sans-serif';
    ctx.fillText(M.device_name + ' · 逐火地下城 1.2 · 平安区与危险深渊', W / 2, fy2 + 206);
    ctx.textAlign = 'left';

    // 角标像素叶
    drawLeaf(ctx, W - 96, 96, 34);
    drawLeaf(ctx, W - 62, H - 34, 24, true);
  };

  function drawLeaf(ctx, x, y, s, flip) {
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, -1);
    ctx.strokeStyle = 'rgba(140,255,220,.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.8, -s * 0.4, s * 0.8, s * 0.5, 0, s);
    ctx.bezierCurveTo(-s * 0.8, s * 0.5, -s * 0.8, -s * 0.4, 0, -s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(0, s);
    ctx.stroke();
    ctx.restore();
  }

  K.save = function (cv) {
    try {
      cv.toBlob(function (blob) {
        if (!blob) { VG.ui.toast('生成失败，请长按图片手动保存', 2200); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = '翁法罗斯战记_战绩卡_' + (VG.save.name || '无火旅人') + '.png';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          URL.revokeObjectURL(url);
          a.remove();
        }, 1500);
        VG.ui.toast('战绩卡已保存 · 也可长按图片保存到相册', 2600, 'jade');
        VG.audio.fanfare();
      }, 'image/png');
    } catch (e) {
      VG.ui.toast('当前环境不支持下载，请长按图片保存', 2600);
    }
  };
})();
