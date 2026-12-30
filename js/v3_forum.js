/* 《翁法罗斯战记 V2.2》梦叶论坛（千夜浮梦叶手写涂鸦板 · 原著预设热帖 · 本地存档发帖/点赞/回复） */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var FM = (VG.forumUI = {});

  var EXTRA_POSTS = [
    {
      id: 'p_aether_pouch',
      author: '荒野空钱袋旅人',
      region: '须弥',
      time: '半日前',
      body: '八十抽歪了光杖，硬生生吃满一百六十抽大保底才摸出【负世黎明大剑】……倒抖钱袋一看一滴不剩。旁边擦剑的兄弟沉默盯了我半天，这游戏，真没意思。',
      likes: 618,
      replies: [
        { author: '月海亭夜班文书', text: '（小声）要不……去刷两把哀丽秘榭密林？现在通关一次足足赏 6000 金币呢。' },
        { author: '层岩矿工老周', text: '好家伙，兄弟你这是把半个蒙德的盘缠都按进叶背了吧！' }
      ]
    }
  ];

  function createDoodleSvg(kind) {
    if (kind !== 'stickman_anvil') return '';
    return '<svg viewBox="0 0 220 74" class="fm-doodle-svg" aria-label="火柴人暴打铁匠手绘">' +
      '<rect width="220" height="74" fill="#17241e"/>' +
      '<line x1="20" y1="60" x2="200" y2="60" stroke="#7d6946" stroke-width="2"/>' +
      // 铁砧
      '<path d="M128 60v-12h-10v-8h36v8h-10v12z" fill="#6f798f" stroke="#111" stroke-width="1.5"/>' +
      // 火柴人挥锤暴打
      '<circle cx="62" cy="24" r="7" fill="none" stroke="#f3ead2" stroke-width="2"/>' +
      '<path d="M62 31v18m0-12l16-6m-16 6l-10 8m10 4l-9 11m9-11l10 11" stroke="#f3ead2" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M78 31l16-14" stroke="#e6bd60" stroke-width="3"/>' +
      '<rect x="92" y="10" width="14" height="9" fill="#d95248" stroke="#111"/>' +
      '<text x="112" y="24" fill="#ffd97a" font-size="11" font-weight="bold">砰!碎了!</text>' +
      '</svg>';
  }

  FM.render = function (host) {
    host.innerHTML = '';
    var s = VG.v11.s;
    if (!Array.isArray(s.userPosts)) s.userPosts = [];
    if (!s.likedIds) s.likedIds = {};

    var wrap = document.createElement('div');
    wrap.className = 'fm-scroll';

    // 发帖 + 手写涂鸦区
    var box = document.createElement('div');
    box.className = 'fm-compose';
    box.innerHTML = '' +
      '<div class="fm-comp-head"><b>◈ 浮梦叶传书 · 手写涂鸦发帖</b>' +
        '<select id="fmRegion" class="fm-sel">' +
          '<option value="奥赫玛">奥赫玛</option><option value="璃月">璃月</option><option value="蒙德">蒙德</option><option value="须弥">须弥</option>' +
        '</select>' +
      '</div>' +
      '<textarea id="fmText" class="fm-ta" maxlength="160" placeholder="在浮梦叶上写下你的吐槽、攻略或出金晒卡吧……"></textarea>' +
      '<div class="fm-pad-wrap">' +
        '<canvas id="fmCanvas" width="320" height="92" class="fm-canvas"></canvas>' +
        '<div class="fm-tools">' +
          '<button type="button" class="fm-dot" data-c="#f3ead2" style="background:#f3ead2" title="象牙白"></button>' +
          '<button type="button" class="fm-dot" data-c="#e6bd60" style="background:#e6bd60" title="暖金"></button>' +
          '<button type="button" class="fm-dot" data-c="#d95248" style="background:#d95248" title="朱砂"></button>' +
          '<button type="button" class="fm-dot" data-c="#b986ff" style="background:#b986ff" title="冥紫"></button>' +
          '<button type="button" class="fm-dot" data-c="#62d6be" style="background:#62d6be" title="翡翠"></button>' +
          '<button type="button" class="myth-btn ghost small" id="fmClear">清空画板</button>' +
          '<button type="button" class="myth-btn primary small" id="fmPost">刻叶发布</button>' +
        '</div>' +
      '</div>';
    wrap.appendChild(box);

    // 帖子列表
    var feed = document.createElement('div');
    feed.className = 'fm-feed';
    var allPosts = s.userPosts.concat(EXTRA_POSTS).concat(VG.v11Data.presetPosts || []);
    allPosts.forEach(function (p) {
      var card = document.createElement('div');
      card.className = 'fm-card';
      var liked = !!s.likedIds[p.id];
      var likesCnt = (p.likes || 0) + (liked ? 1 : 0);
      var media = p.doodleData
        ? '<img src="' + p.doodleData + '" class="fm-doodle-img" alt="玩家手绘涂鸦">'
        : (p.doodleKind ? createDoodleSvg(p.doodleKind) : '');
      var repHtml = (p.replies || []).map(function (r) {
        return '<div class="fm-rep"><b>' + r.author + '：</b>' + r.text + '</div>';
      }).join('');
      card.innerHTML = '' +
        '<div class="fm-card-h"><span class="fm-av">' + (p.author || '旅')[0] + '</span><b>' + p.author + '</b><span class="fm-tag">' + (p.region || '奥赫玛') + '</span><span class="fm-time">' + (p.time || '方才') + '</span></div>' +
        '<div class="fm-body">' + String(p.body || '').replace(/\n/g, '<br>') + '</div>' +
        media +
        '<div class="fm-actions">' +
          '<button type="button" class="myth-btn ghost small fm-like">' + (liked ? '♥ 已赞 ' : '♡ 点赞 ') + likesCnt + '</button>' +
          '<button type="button" class="myth-btn ghost small fm-reply-btn">回帖</button>' +
        '</div>' +
        (repHtml ? '<div class="fm-reps">' + repHtml + '</div>' : '');

      card.querySelector('.fm-like').onclick = function () {
        s.likedIds[p.id] = !s.likedIds[p.id];
        VG.v11.save();
        FM.render(host);
      };
      card.querySelector('.fm-reply-btn').onclick = function () {
        var existing = card.querySelector('.fm-rep-box');
        if (existing) { existing.remove(); return; }
        var rb = document.createElement('div');
        rb.className = 'fm-rep-box';
        rb.innerHTML = '<input class="fm-in" maxlength="80" placeholder="写下回复……"><button class="myth-btn primary small">发送</button>';
        rb.querySelector('button').onclick = function () {
          var txt = rb.querySelector('input').value.trim();
          if (!txt) return;
          if (!p.replies) p.replies = [];
          p.replies.push({ author: s.playerName || '旅人', text: txt });
          if (s.userPosts.indexOf(p) >= 0) VG.v11.save();
          FM.render(host);
        };
        card.appendChild(rb);
      };
      feed.appendChild(card);
    });
    wrap.appendChild(feed);
    host.appendChild(wrap);

    // 绑定手写涂鸦板（支持触屏与鼠标）
    var cv = wrap.querySelector('#fmCanvas');
    var cx = cv.getContext('2d');
    cx.fillStyle = '#10211c';
    cx.fillRect(0, 0, cv.width, cv.height);
    var drawing = false, hasInk = false, brushCol = '#f3ead2';
    var dots = wrap.querySelectorAll('.fm-dot');
    for (var i = 0; i < dots.length; i++) {
      dots[i].onclick = function () {
        brushCol = this.getAttribute('data-c');
        for (var j = 0; j < dots.length; j++) dots[j].classList.remove('active');
        this.classList.add('active');
      };
    }
    if (dots[0]) dots[0].classList.add('active');

    function pos(ev) {
      var r = cv.getBoundingClientRect();
      // 若处于 CSS 90° 模拟横屏下，需要反算坐标
      var rot = document.getElementById('v2App') && document.getElementById('v2App').classList.contains('force-rot');
      if (!rot) {
        return { x: (ev.clientX - r.left) * (cv.width / Math.max(1, r.width)), y: (ev.clientY - r.top) * (cv.height / Math.max(1, r.height)) };
      }
      return { x: (ev.clientY - r.top) * (cv.width / Math.max(1, r.height)), y: (r.right - ev.clientX) * (cv.height / Math.max(1, r.width)) };
    }
    cv.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      drawing = true; hasInk = true;
      var p = pos(ev);
      cx.beginPath(); cx.moveTo(p.x, p.y);
      cx.strokeStyle = brushCol; cx.lineWidth = 3; cx.lineCap = 'round';
      try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!drawing) return;
      ev.preventDefault();
      var p = pos(ev);
      cx.lineTo(p.x, p.y); cx.stroke();
    });
    function end() { drawing = false; }
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);

    wrap.querySelector('#fmClear').onclick = function () {
      cx.fillStyle = '#10211c'; cx.fillRect(0, 0, cv.width, cv.height); hasInk = false;
    };
    wrap.querySelector('#fmPost').onclick = function () {
      var txt = wrap.querySelector('#fmText').value.trim();
      if (!txt && !hasInk) { VG.ui.toast('写点字或画一笔再发布吧~', 1500, 'pink'); return; }
      s.userPosts.unshift({
        id: 'u_' + Date.now(),
        author: s.playerName || '旅人',
        region: wrap.querySelector('#fmRegion').value,
        time: '刚刚',
        body: txt || '【随手涂鸦】',
        doodleData: hasInk ? cv.toDataURL('image/png') : '',
        likes: 0,
        replies: []
      });
      if (s.userPosts.length > 20) s.userPosts.pop();
      VG.v11.save();
      VG.ui.toast('新帖已刻入千夜浮梦叶！', 1800, 'jade');
      FM.render(host);
    };
  };
})();
