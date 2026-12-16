/* DOM 面板层：叙事 / 选择 / 选职 / 对话 / 主城 / 战绩卡入口 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var U = (VG.ui = {});

  var M = null, S = null;
  var overlay = null, deckMid = null, panel = null, toastEl = null, deckEl = null;
  var timers = [];
  var tickers = [];
  var tapHandler = null;
  var scene = '';
  var silent = null;

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  U.init = function (manifest) {
    M = manifest;
    S = manifest.scripts;
    VG.game.setManifest(manifest);
    overlay = $('overlay');
    deckMid = $('deckMid');
    panel = $('panel');
    toastEl = $('toast');
    deckEl = $('deck');
  };

  /* ---------------- 基础工具 ---------------- */
  function later(fn, ms) {
    var id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }
  function repeat(fn, ms) {
    var id = setInterval(fn, ms);
    tickers.push(id);
    return id;
  }
  function clearTimers() {
    for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
    for (var j = 0; j < tickers.length; j++) clearInterval(tickers[j]);
    timers = []; tickers = [];
    tapHandler = null;
  }

  function clearPanel() {
    panel.innerHTML = '';
    panel.className = 'panel';
    panel.scrollTop = 0;
  }

  function btn(label, onClick, cls, icon) {
    var b = el('button', 'btn ' + (cls || ''));
    if (icon) {
      var ic = el('span', 'btn-ico', icon);
      b.appendChild(ic);
    }
    b.appendChild(el('span', 'btn-label', label));
    b.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      ev.preventDefault();
      VG.audio.unlock();
      VG.audio.ui();
      if (onClick) onClick(ev);
      VG.audio.vibrate(15);
    });
    b.addEventListener('click', function (ev) { ev.preventDefault(); });
    return b;
  }

  function add(node) { panel.appendChild(node); return node; }

  function head(txt, cls) { return add(el('div', 'panel-head ' + (cls || ''), txt)); }
  function sub(txt) { return add(el('div', 'panel-sub', txt)); }
  function para(txt, cls) { return add(el('p', 'panel-para ' + (cls || ''), txt)); }
  function actions() { return add(el('div', 'panel-actions')); }
  function push(parent, node) { parent.appendChild(node); return node; }

  function blit(canvasEl, srcImgOrCanvas, smoothing) {
    var ctx = canvasEl.getContext('2d');
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    ctx.imageSmoothingEnabled = smoothing !== false;
    ctx.imageSmoothingQuality = 'high';
    var iw = srcImgOrCanvas.naturalWidth || srcImgOrCanvas.width;
    var ih = srcImgOrCanvas.naturalHeight || srcImgOrCanvas.height;
    var s = Math.min(canvasEl.width / iw, canvasEl.height / ih);
    var dw = iw * s, dh = ih * s;
    ctx.drawImage(srcImgOrCanvas, (canvasEl.width - dw) / 2, (canvasEl.height - dh) / 2, dw, dh);
  }

  U.toast = function (msg, ms, tone) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = 'toast show ' + (tone || '');
    clearTimeout(U._toastTimer);
    U._toastTimer = setTimeout(function () {
      toastEl.className = 'toast ' + (tone || '');
    }, ms || 1800);
  };

  U.canvasTap = function () {
    if (tapHandler) tapHandler();
  };

  U.primaryAction = function () {
    var b = panel ? panel.querySelector('.btn.primary') : null;
    if (b) {
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      return true;
    }
    if (tapHandler) { tapHandler(); return true; }
    return false;
  };

  /* 面板挂载位置：竖屏剧情态 → 手柄区；其余 → 画框内 */
  U.place = function () {
    var battle = scene === 'combat';
    var portrait = VG.layout && VG.layout.portrait;
    document.body.classList.toggle('mode-battle', battle);
    document.body.classList.toggle('mode-story', !battle);
    if (!panel) return;
    if (battle) {
      panel.style.display = 'none';
      return;
    }
    panel.style.display = '';
    var dh2 = deckMid && deckMid.querySelector('.deck-hint');
    if (dh2 && !battle) dh2.remove();
    if (portrait && deckMid) {
      if (panel.parentNode !== deckMid) deckMid.appendChild(panel);
      panel.classList.add('in-deck');
    } else if (overlay) {
      if (panel.parentNode !== overlay) overlay.appendChild(panel);
      panel.classList.remove('in-deck');
    }
  };

  /* ---------------- 场景入口 ---------------- */
  U.enterScene = function (name) {
    scene = name;
    clearTimers();
    clearPanel();
    U.place();
    var fn = BUILD[name];
    if (fn) fn();
  };

  U.onPhase = function (name, phase) {
    if (name === 'ending') {
      if (phase === 'lamp') {
        clearPanel();
        VG.audio.lampOut();
      } else if (phase === 'credits') {
        buildCredits();
      } else if (phase === 'restart') {
        buildRestart();
      }
    }
  };

  /* ---------------- 各场景面板 ---------------- */
  var BUILD = {};

  BUILD.boot = function () { clearPanel(); };

  BUILD.title = function () {
    var wrap = add(el('div', 'title-wrap'));
    var leaf = el('div', 'title-leaf');
    leaf.innerHTML = '<svg viewBox="0 0 64 64" width="46" height="46"><path d="M32 4c14 8 22 20 22 32 0 14-10 24-22 24S10 50 10 36C10 24 18 12 32 4z" fill="none" stroke="url(#g1)" stroke-width="2.5"/><path d="M32 8v48" stroke="url(#g1)" stroke-width="1.5" opacity=".7"/><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9dffd8"/><stop offset="1" stop-color="#3fbf92"/></linearGradient></defs></svg>';
    wrap.appendChild(leaf);

    var t = el('h1', 'game-title', M.game_title);
    wrap.appendChild(t);
    wrap.appendChild(el('div', 'game-sub', M.subtitle));

    var badges = VG.save.badgeCount();
    if (badges > 0) {
      wrap.appendChild(el('div', 'save-line', '已解锁彩蛋徽章 ' + badges + ' / ' + VG.BADGES.length + ' · 通关记录 ' + VG.save.clearCount() + ' 次'));
    }

    var a = el('div', 'panel-actions center');
    push(a, btn('推开翡翠森林之门', function () { VG.game.enter('create'); }, 'primary big', '▶'));
    if (VG.v11ui) {
      push(a, btn('直达奥赫玛 1.2（老玩家快捷入口）', function () {
        if (!VG.save.classId) VG.save.setClass('phainon');
        VG.audio.confirm();
        VG.game.enter('okhema', { lineIndex: 99 });
      }, 'ghost small', '✦'));
    }
    push(a, btn('静音开关 ' + (VG.audio.isMuted() ? '（已静音）' : '（有声）'), function () {
      var m = VG.audio.toggleMuted();
      VG.ui.toast(m ? '已静音，只剩风声' : '已开启 8-bit 音效', 1400);
      BUILD.title();
    }, 'ghost small'));
    wrap.appendChild(a);
    wrap.appendChild(el('div', 'panel-foot', M.disclaimer));
  };

  BUILD.create = function () {
    head(S.create_title);
    sub('选择你的旅人形象 · 男女皆可，故事完全一致');

    var row = add(el('div', 'traveler-row'));
    var genders = [
      { id: 'male', label: '男旅人', sym: '♂', canvasSpr: 'cardMale', tone: 'blue' },
      { id: 'female', label: '女旅人', sym: '♀', canvasSpr: 'cardFemale', tone: 'pink' }
    ];
    var picked = VG.save.gender || 'male';

    genders.forEach(function (g) {
      var card = el('div', 'traveler-card ' + g.tone + (picked === g.id ? ' on' : ''));
      card.setAttribute('data-gender', g.id);
      var cv = el('canvas', 'traveler-art');
      cv.width = 180; cv.height = 240;
      card.appendChild(cv);
      var sym = el('span', 'gender-sym', g.sym);
      card.appendChild(sym);
      card.appendChild(el('span', 'traveler-label', g.label));
      card.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        VG.audio.unlock(); VG.audio.ui();
        picked = g.id;
        VG.save.setGender(g.id);
        var all = row.querySelectorAll('.traveler-card');
        for (var i = 0; i < all.length; i++) all[i].classList.remove('on');
        card.classList.add('on');
        VG.audio.vibrate(15);
      });
      row.appendChild(card);
    });

    later(function () {
      var spr = VG.assets.sprite;
      var c1 = row.querySelector('.traveler-card.blue canvas');
      var c2 = row.querySelector('.traveler-card.pink canvas');
      if (c1 && spr.cardMale) blit(c1, spr.cardMale.canvas);
      if (c2 && spr.cardFemale) blit(c2, spr.cardFemale.canvas);
    }, 30);

    var nameWrap = add(el('div', 'name-wrap'));
    nameWrap.appendChild(el('label', 'name-label', '旅人昵称'));
    var input = el('input', 'name-input');
    input.type = 'text';
    input.maxLength = 12;
    input.value = VG.save.name || '无火旅人';
    input.setAttribute('autocomplete', 'off');
    nameWrap.appendChild(input);
    input.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    input.addEventListener('input', function () {
      VG.save.setName(input.value.trim() || '无火旅人');
    });

    var a = actions();
    push(a, btn('踏入哀丽秘榭密林', function () {
      var nm = (input.value || '').trim().slice(0, 12);
      VG.save.setName(nm || '无火旅人');
      VG.save.setGender(picked);
      VG.audio.confirm();
      VG.game.enter('forest');
    }, 'primary big', '✦'));
    push(a, btn('返回', function () { VG.game.enter('title'); }, 'ghost'));
  };

  /* --- 密林叙事 + 双分支 --- */
  BUILD.forest = function () {
    var st = VG.game.st;
    if (st.phase === 'choice') return buildChoice();
    showNarration(S.forest_intro, st.narrIndex, function () {
      st.narrIndex++;
      if (st.narrIndex >= S.forest_intro.length) {
        st.phase = 'choice';
        buildChoice();
      } else {
        BUILD.forest();
      }
      VG.audio.warmScale(st.narrIndex);
    }, '密林 · 序章');
  };

  function showNarration(lines, idx, onNext, tag) {
    clearPanel();
    if (tag) add(el('div', 'scene-tag', tag));
    var line = el('p', 'narration-line', lines[idx]);
    line.style.animationDelay = '0s';
    add(line);
    var dots = add(el('div', 'narr-dots'));
    for (var i = 0; i < lines.length; i++) {
      var d = el('span', 'dot' + (i <= idx ? ' on' : ''));
      dots.appendChild(d);
    }
    var a = actions();
    push(a, btn('轻触继续 ▾', onNext, 'primary wide'));
    tapHandler = onNext;
    VG.audio.petal();
  }

  function buildChoice() {
    clearPanel();
    add(el('div', 'scene-tag', '密林 · 抉择'));
    add(el('p', 'narration-line prompt', S.choice_prompt));
    var a = el('div', 'choice-actions');
    var b1 = btn(S.choice_1, function () {
      VG.save.setChoice(1);
      VG.game.enter('stick');
    }, 'primary choice hero');
    b1.setAttribute('data-kind', 'hero');
    var b2 = btn(S.choice_2, function () {
      VG.save.setChoice(2);
      VG.audio.back();
      VG.game.enter('flee');
    }, 'choice flee');
    b2.setAttribute('data-kind', 'flee');
    push(a, b1); push(a, b2);
    add(a);
    add(el('div', 'panel-foot', '两个选择都会成为《翁法罗斯战记》正史的一部分。'));
  }

  /* --- 选项一小过场 --- */
  BUILD.stick = function () {
    if (!VG.game.st.fog) VG.game.st.fog = null;
    var lines = S.choice_1_stick_hit;
    var idx = 0;
    clearPanel();
    add(el('div', 'scene-tag', '千钧一发'));
    var box = add(el('p', 'narration-line cutscene', lines[0]));
    tapHandler = function () { VG.game.enter('classes'); };
    var delays = [0.85, 1.6, 2.4, 3.3];
    for (var i = 1; i < lines.length; i++) {
      (function (k) {
        later(function () {
          if (VG.game.scene !== 'stick') return;
          box.textContent = lines[k];
          box.classList.remove('tick');
          void box.offsetWidth;
          box.classList.add('tick');
          if (k >= 2) VG.audio.hit(true);
        }, delays[k] * 1000);
      })(i);
    }
  };

  /* --- 选项二：慢节奏结局 --- */
  BUILD.ending = function () {
    VG.save.unlock('flee_end');
    var lines = S.choice_2_ending;
    var idx = 0;
    var advance = function () {
      idx++;
      if (idx >= lines.length) {
        tapHandler = null;
        VG.game.setPhase('lamp');
        return;
      }
      showEndingLine(idx);
    };
    var showEndingLine = function (i) {
      clearPanel();
      var box = add(el('div', 'ending-box'));
      box.appendChild(el('div', 'scene-tag dim', '局外人的安宁 · ' + (i + 1) + ' / ' + lines.length));
      var line = el('p', 'ending-line', lines[i]);
      box.appendChild(line);
      var a = el('div', 'panel-actions right');
      push(a, btn('继续 ▾', advance, 'ghost small'));
      box.appendChild(a);
    };
    showEndingLine(0);
    tapHandler = advance;
  };

  function buildCredits() {
    clearPanel();
    panel.classList.add('credits-mode');
    var roll = add(el('div', 'credits-roll'));
    for (var i = 0; i < S.choice_2_credits.length; i++) {
      roll.appendChild(el('div', i === 0 ? 'credit-title' : 'credit-line', S.choice_2_credits[i]));
    }
    roll.appendChild(el('div', 'credit-line dim', '—— 斯人已远去 · 火种仍在别处燃烧 ——'));

    var done = function () {
      if (VG.game.scene !== 'ending') return;
      VG.game.setPhase('restart');
    };
    later(done, 8200);
    tapHandler = done;
  }

  function buildRestart() {
    clearPanel();
    panel.classList.remove('credits-mode');
    add(el('div', 'scene-tag', '旅程已抵达终点'));
    add(el('p', 'ending-line', S.choice_2_restart));
    var a = actions();
    push(a, btn('重新推开那片森林', function () {
      VG.game.enter('forest');
    }, 'primary big', '❖'));
    push(a, btn('回到掌机主页', function () { VG.game.enter('title'); }, 'ghost'));
    VG.audio.warmScale(3);
    tapHandler = null;
  }

  /* --- 星空选职 --- */
  BUILD.classes = function () {
    var guide = add(el('div', 'class-head'));
    guide.appendChild(el('div', 'scene-tag star', '逐火传承 · 第一步'));
    guide.appendChild(el('p', 'class-guide', S.class_select_guide));

    var strip = add(el('div', 'class-strip'));

    M.assets.classes_1_0.forEach(function (c) {
      var card = el('div', 'cls-card' + (VG.save.classId === c.id ? ' on' : ''));
      card.style.setProperty('--theme', c.theme_color);
      var art = el('canvas', 'cls-art');
      art.width = 96; art.height = 162;
      card.appendChild(art);
      var info = el('div', 'cls-info');
      info.appendChild(el('div', 'cls-name', c.name));
      info.appendChild(el('div', 'cls-role', c.role));
      card.appendChild(info);
      card.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        VG.audio.unlock();
        selectClass(c.id);
      });
      strip.appendChild(card);
      later(function () { blit(art, VG.assets.img['clsPixel:' + c.id]); }, 30);
      if (VG.save.classId === c.id) card.classList.add('on');
    });

    M.assets.locked_classes_preview.forEach(function (l) {
      var card = el('div', 'cls-card locked');
      var art = el('canvas', 'cls-art');
      art.width = 96; art.height = 162;
      card.appendChild(art);
      var info = el('div', 'cls-info');
      info.appendChild(el('div', 'cls-name', l.name));
      info.appendChild(el('div', 'cls-role', '未解锁席位'));
      card.appendChild(info);
      card.appendChild(el('span', 'lock-mark', '锁'));
      card.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        VG.audio.back();
        U.toast('浅层地脉承压已满，更多逐火传承敬请期待后续版本', 2200);
      });
      strip.appendChild(card);
      later(function () { blit(art, VG.assets.img['lock:' + l.id]); }, 30);
    });

    // 第十二席：岁月（代码绘制的灰暗开裂石碑）
    var stele = el('div', 'cls-card stele');
    var scv = el('canvas', 'cls-art stele-art');
    scv.width = 96; scv.height = 162;
    stele.appendChild(scv);
    var sinfo = el('div', 'cls-info');
    sinfo.appendChild(el('div', 'cls-name dim', M.assets.twelfth_stele.label));
    sinfo.appendChild(el('div', 'cls-role', '席位空悬'));
    stele.appendChild(sinfo);
    stele.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      VG.save.unlock('stele12');
      showSilent(M.assets.twelfth_stele.click_text);
    });
    strip.appendChild(stele);
    later(function () { drawStele(scv); }, 30);

    // 选中详情
    var detail = add(el('div', 'cls-detail'));
    var noteEl = add(el('div', 'cls-note', S.class_select_note));
    var a = actions();
    var confirmBtn = push(a, btn('择此传承 · 迈出第一步', function () {
      if (!VG.save.classId) { U.toast('先在星空中点选一位逐火者', 1600); return; }
      VG.audio.confirm();
      if (VG.v11 && VG.save.clearCount() > 0 && VG.v11.currentStage !== 'prologue') {
        VG.game.enter('okhema', { lineIndex: 99 });
        return;
      }
      if (VG.v11) VG.v11.currentStage = 'prologue';
      VG.game.enter('combat');
    }, 'primary big', '⚔'));

    U._renderDetail = function (id) {
      var c = null;
      for (var i = 0; i < M.assets.classes_1_0.length; i++) if (M.assets.classes_1_0[i].id === id) c = M.assets.classes_1_0[i];
      if (!c) return;
      detail.innerHTML = '';
      detail.style.setProperty('--theme', c.theme_color);
      var top = el('div', 'detail-top');
      top.appendChild(el('div', 'detail-name', c.name));
      top.appendChild(el('div', 'detail-hero', '极境之姿 · ' + c.demo_hero));
      detail.appendChild(top);
      var desc = el('p', 'detail-desc', c.desc);
      detail.appendChild(desc);
      var sk = el('div', 'detail-skills');
      c.skills.forEach(function (s) {
        var row = el('div', 'skill-row');
        row.appendChild(el('span', 'skill-key', s.key));
        row.appendChild(el('span', 'skill-name', s.name));
        row.appendChild(el('span', 'skill-desc', s.desc));
        sk.appendChild(row);
      });
      detail.appendChild(sk);
      detail.appendChild(el('div', 'detail-gift', '树屋赠礼：' + c.starter_gift));
      detail.appendChild(el('div', 'detail-caption', c.demo_caption));
      if (VG.v11ui && VG.v11ui.showHdPreview) {
        var hdBtn = btn('✦ 观看【极境记忆留影（高清）】', function () {
          VG.v11ui.showHdPreview(id);
        }, 'ghost small');
        hdBtn.style.marginTop = '6px';
        detail.appendChild(hdBtn);
      }
      confirmBtn.querySelector('.btn-label').textContent = '以【' + c.name + '】之姿 · 踏入逐火';
    };

    if (!VG.save.classId && M.assets.classes_1_0.length) {
      VG.save.setClass(M.assets.classes_1_0[0].id);
      var firstCard = strip.querySelector('.cls-card');
      if (firstCard) firstCard.classList.add('on');
    }
    if (VG.save.classId) U._renderDetail(VG.save.classId);

    function selectClass(id) {
      VG.save.setClass(id);
      var cards = strip.querySelectorAll('.cls-card');
      for (var i = 0; i < cards.length; i++) cards[i].classList.remove('on');
      var c = null;
      for (var k = 0; k < M.assets.classes_1_0.length; k++) if (M.assets.classes_1_0[k].id === id) c = M.assets.classes_1_0[k];
      if (c) {
        var idx = M.assets.classes_1_0.indexOf(c);
        cards[idx].classList.add('on');
        if (id === 'castorice') VG.save.unlock('castorice_trial');
        U._renderDetail(id);
        VG.fx.startDemo(id, 2.0);
        VG.audio.confirm();
        VG.audio.vibrate(20);
      }
    }
  };

  function drawStele(cv) {
    var ctx = cv.getContext('2d');
    var w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2a2b30');
    g.addColorStop(0.5, '#1b1c20');
    g.addColorStop(1, '#121317');
    ctx.fillStyle = g;
    // 石碑轮廓（上圆下方）
    ctx.beginPath();
    ctx.moveTo(10, h - 8);
    ctx.lineTo(10, 46);
    ctx.quadraticCurveTo(w / 2, -8, w - 10, 46);
    ctx.lineTo(w - 10, h - 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(120,130,140,.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 裂纹
    ctx.strokeStyle = 'rgba(8,9,11,.9)';
    ctx.lineWidth = 1.6;
    var cracks = [
      [[48, 20], [42, 52], [54, 74], [46, 108]],
      [[54, 74], [70, 92], [66, 130]],
      [[42, 52], [26, 66], [22, 96]],
      [[66, 130], [58, 150]]
    ];
    for (var i = 0; i < cracks.length; i++) {
      ctx.beginPath();
      for (var j = 0; j < cracks[i].length; j++) {
        if (j === 0) ctx.moveTo(cracks[i][j][0], cracks[i][j][1]);
        else ctx.lineTo(cracks[i][j][0], cracks[i][j][1]);
      }
      ctx.stroke();
    }
    // 残存刻痕
    ctx.fillStyle = 'rgba(150,160,170,.18)';
    for (var k = 0; k < 6; k++) {
      ctx.fillRect(26 + (k % 3) * 18, 60 + Math.floor(k / 3) * 26, 12, 3);
    }
    // 岁月微光
    var rg = ctx.createRadialGradient(w / 2, 70, 0, w / 2, 70, 46);
    rg.addColorStop(0, 'rgba(190,200,215,.13)');
    rg.addColorStop(1, 'rgba(190,200,215,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 24, w, 96);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(210,215,225,.30)';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('?', w / 2, h - 26);
  }

  function showSilent(text) {
    if (silent) silent.remove();
    silent = el('div', 'silent-overlay');
    var inner = el('div', 'silent-box');
    inner.appendChild(el('p', 'silent-text', text));
    inner.appendChild(el('div', 'silent-hint', '轻触继续'));
    silent.appendChild(inner);
    document.body.appendChild(silent);
    var close = function (ev) {
      if (ev) { ev.stopPropagation(); }
      silent.remove();
      silent = null;
    };
    silent.addEventListener('pointerdown', close);
    U.toast('彩蛋徽章解锁：第十二席 · 岁月之谜', 2200, 'pink');
  }

  /* --- 战斗 --- */
  BUILD.combat = function () {
    panel.style.display = 'none';
    document.body.classList.add('mode-battle');
    var oldBar = document.getElementById('squadBar');
    if (oldBar) oldBar.remove();
    if (deckMid && !deckMid.querySelector('.deck-hint')) {
      var dh = el('div', 'deck-hint', '◈ 手柄操作区 · 左摇杆移动 / 右侧按键攻击 ◈');
      deckMid.appendChild(dh);
    }
    var stId = (VG.v11 && VG.v11.currentStage) || 'prologue';
    var shell = document.getElementById('screenShell');
    if (shell && stId !== 'prologue') {
      var bar = el('div', 'squad-bar');
      bar.id = 'squadBar';
      if (stId === 'boss_armored') {
        bar.appendChild(btn('🛡 换防吃刀', function () { VG.combat.squadCommand('swap'); }, 'squad-btn'));
        bar.appendChild(btn('✦ 补盾疗伤', function () { VG.combat.squadCommand('heal'); }, 'squad-btn'));
        bar.appendChild(btn('⚔ 全队集火', function () { VG.combat.squadCommand('focus'); }, 'squad-btn'));
      }
      if (stId === 'frontline' || stId === 'boss_armored' || stId === 'dungeon_forest' || stId === 'dungeon_abyss') {
        var potBtn = btn('🧪 喝红药 (' + (VG.v11.s.items.red_potion || 0) + ')', function () {
          if (VG.combat.drinkPotion()) {
            potBtn.querySelector('.btn-label').textContent = '🧪 喝红药 (' + (VG.v11.s.items.red_potion || 0) + ')';
          }
        }, 'squad-btn');
        bar.appendChild(potBtn);
      }
      bar.appendChild(btn('撤回奥赫玛', function () {
        bar.remove();
        VG.game.enter('okhema', { lineIndex: 99 });
      }, 'squad-btn'));
      shell.appendChild(bar);
    }
    var tip = stId === 'okhema_town'
      ? '🏛 奥赫玛平安主城：移动靠近广场 NPC 按【J】对话直达铁砧/杂货/祈愿/拍卖，向右走出征！'
      : stId === 'forest_gather'
      ? '🌿 平安采集区：找 NPC【安娜】领红药，靠近发光草药/树根按【J】采集爆粉色【黎明秘银】！'
      : stId === 'dungeon_abyss'
      ? '🌀 黑潮深渊裂隙：轰碎中央【深渊恶魔柱】，用【U→I 组合技】与【O 极境奥义】爆封装粉装！'
      : stId === 'boss_armored'
      ? '⚔ 裂甲黑潮据点：打碎金色霸体触发【BREAK!】，留意红圈与【U→I 组合技】+ 军阵口令！'
      : stId === 'frontline' || stId === 'dungeon_forest'
      ? '⚔ 危险地下城：小心冲锋兵与红圈法师！试试【U→I 组合技】与【K+J 空中下劈】！'
      : S.combat_start_tip;
    U.toast(tip, 3000, 'jade');
    VG.audio.confirm();
  };

  /* --- 树屋 --- */
  BUILD.treehouse = function () {
    var st = VG.game.st;
    var lines = S.treehouse_dialogues;
    var idx = st.lineIndex || 0;

    if (st.phase === 'gift') return buildGift();
    clearPanel();

    var c = VG.combat.cls || null;
    var giftName = null;
    for (var i = 0; i < M.assets.classes_1_0.length; i++) {
      if (M.assets.classes_1_0[i].id === (VG.save.classId || 'phainon')) giftName = M.assets.classes_1_0[i].starter_gift;
    }

    var box = add(el('div', 'dlg'));
    var nameplate = el('div', 'dlg-name', '小昔涟');
    box.appendChild(nameplate);
    var textEl = el('p', 'dlg-text');
    box.appendChild(textEl);

    // treehouse_dialogues 条目是 {speaker, text} 对象（其余脚本数组是纯字符串）
    var entry = lines[idx] || {};
    var speaker = entry.speaker || '小昔涟';
    var plain = entry.text != null ? String(entry.text) : String(entry || '');
    nameplate.textContent = speaker;
    var HL = '今天，也是充满希望的一天呢♪';
    var html = plain.indexOf(HL) >= 0 ? plain.split(HL).join('<span class="hl">' + HL + '</span>') : plain;
    // 打字机
    var i2 = 0;
    textEl.innerHTML = '';
    var tickAnim = repeat(function () {
      i2 += 1;
      if (i2 >= plain.length) {
        clearInterval(tickAnim);
        textEl.innerHTML = html;
        return;
      }
      textEl.textContent = plain.slice(0, i2);
    }, 26);

    var a = el('div', 'panel-actions right');
    push(a, btn('继续 ▾', function () {
      if (i2 < plain.length) { clearInterval(tickAnim); i2 = plain.length; textEl.innerHTML = html; return; }
      idx++;
      if (idx >= lines.length) {
        VG.game.st.phase = 'gift';
        buildGift();
        return;
      }
      VG.game.st.lineIndex = idx;
      VG.audio.warmScale(idx);
      BUILD.treehouse();
    }, 'primary'));
    box.appendChild(a);
    add(box);

    tapHandler = function () {
      if (i2 < plain.length) { clearInterval(tickAnim); i2 = plain.length; textEl.innerHTML = html; return; }
      idx++;
      if (idx >= lines.length) { VG.game.st.phase = 'gift'; buildGift(); return; }
      VG.game.st.lineIndex = idx;
      BUILD.treehouse();
    };
  };

  function buildGift() {
    clearPanel();
    var gift = el('div', 'gift-box');
    var c = null;
    for (var i = 0; i < M.assets.classes_1_0.length; i++) {
      if (M.assets.classes_1_0[i].id === (VG.save.classId || 'phainon')) c = M.assets.classes_1_0[i];
    }
    gift.appendChild(el('div', 'gift-title', '获得新手行装'));
    gift.appendChild(el('div', 'gift-item', (c ? c.starter_gift : '新手装备')));
    gift.appendChild(el('div', 'gift-sub', '微光记忆碎片 ×1 · 树屋热茶 ×1'));
    var a = el('div', 'panel-actions');
    push(a, btn('前往前线城邦「奥赫玛」', function () {
      VG.save.unlock('gift');
      VG.audio.confirm();
      VG.game.enter('okhema');
    }, 'primary big', '→'));
    gift.appendChild(a);
    add(gift);
    tapHandler = null;
  }

  /* --- 奥赫玛主城 --- */
  BUILD.okhema = function () {
    var st = VG.game.st;
    if (!st.lineIndex) st.lineIndex = 0;
    if (st.lineIndex < S.okhema_arrival.length - 1) {
      clearPanel();
      var box = add(el('div', 'arrive-box'));
      box.appendChild(el('div', 'scene-tag gold', '前线城邦 · 奥赫玛'));
      box.appendChild(el('p', 'arrival-line', S.okhema_arrival[st.lineIndex]));
      var a = el('div', 'panel-actions');
      push(a, btn('继续 ▾', function () {
        st.lineIndex++;
        BUILD.okhema();
        VG.audio.warmScale(st.lineIndex);
      }, 'primary'));
      box.appendChild(a);
      tapHandler = function () { st.lineIndex++; BUILD.okhema(); };
      return;
    }
    buildOkhemaMenu();
  };

  function buildOkhemaMenu() {
    var oldBar = document.getElementById('squadBar');
    if (oldBar) oldBar.remove();
    if (VG.v11ui && VG.v11ui.buildOkhemaHub) {
      VG.v11ui.buildOkhemaHub(panel);
      tapHandler = null;
      return;
    }
    clearPanel();
    var wrap = add(el('div', 'okhema-menu'));
    var banner = el('div', 'okhema-banner');
    banner.appendChild(el('div', 'scene-tag gold', '前线城邦「奥赫玛」已抵达'));
    var st = VG.game.st;
    st.gloryT = st.gloryT || 0;
    banner.appendChild(el('p', 'arrival-line small', S.okhema_arrival[2]));
    wrap.appendChild(banner);

    var a = el('div', 'okhema-actions');
    push(a, btn('折返哀丽秘榭树屋', function () { VG.audio.back(); VG.game.enter('empty'); }, 'primary', '⌂'));
    push(a, btn('生成战绩留念卡', function () {
      VG.audio.confirm();
      VG.game.enter('card');
    }, 'primary', '▤'));
    var reselect = btn('重选分支 / 体验其他职业', function () {
      VG.audio.ui();
      buildReselect();
    }, 'ghost', '↺');
    push(a, reselect);
    wrap.appendChild(a);

    var soon = el('div', 'soon-row');
    var s1 = el('div', 'soon-card');
    s1.appendChild(el('span', 'soon-ico', '⚒'));
    s1.appendChild(el('span', 'soon-name', '工坊铁砧 · 武器强化'));
    s1.appendChild(el('span', 'soon-tag', '敬请期待'));
    var s2 = el('div', 'soon-card');
    s2.appendChild(el('span', 'soon-ico', '🛒'));
    s2.appendChild(el('span', 'soon-name', '奇美拉杂货摊'));
    s2.appendChild(el('span', 'soon-tag', '敬请期待'));
    s1.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); U.toast('铁砧还在 1.1 版本的地下工坊里冒着火星…', 2000); });
    s2.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); U.toast('奇美拉摊主还在驮着货箱赶路…', 2000); });
    soon.appendChild(s1); soon.appendChild(s2);
    wrap.appendChild(soon);

    var badges = el('div', 'badge-row');
    VG.BADGES.forEach(function (b) {
      var chip = el('span', 'badge-chip' + (VG.save.has(b.id) ? ' on' : ''), (VG.save.has(b.id) ? '✦ ' : '· ') + b.name);
      badges.appendChild(chip);
    });
    wrap.appendChild(badges);

    function buildReselect() {
      var old = wrap.querySelector('.reselect');
      if (old) { old.remove(); return; }
      var sub = el('div', 'reselect');
      sub.appendChild(el('div', 'reselect-title', '要回到哪一步？'));
      push(sub, btn('重新面对密林抉择（守护 / 转身）', function () {
        VG.save.setClass(null);
        VG.game.enter('forest');
      }, 'primary small'));
      push(sub, btn('重新择职 · 再战一次黑潮', function () {
        VG.game.enter('classes');
      }, 'small'));
      push(sub, btn('取消', function () { sub.remove(); }, 'ghost small'));
      sub.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
      wrap.appendChild(sub);
    }

    tapHandler = null;
  }

  /* --- 空树屋回访 --- */
  BUILD.empty = function () {
    var lines = S.empty_treehouse_callback;
    var idx = VG.game.st.lineIndex || 0;
    if (idx < lines.length) {
      clearPanel();
      var box = add(el('div', 'empty-box'));
      box.appendChild(el('div', 'scene-tag dim', '哀丽秘榭 · 空树屋'));
      var line = el('p', 'ending-line', lines[idx]);
      box.appendChild(line);
      var a = el('div', 'panel-actions');
      push(a, btn(idx === lines.length - 1 ? '离开树屋' : '继续 ▾', function () {
        VG.game.st.lineIndex = idx + 1;
        VG.audio.warmScale(idx + 2);
        if (idx + 1 >= lines.length) {
          VG.save.unlock('empty_house');
          U.toast('隐藏标签解锁：空树屋的微风', 2400, 'pink');
          return BUILD.empty();
        }
        BUILD.empty();
      }, 'primary'));
      box.appendChild(a);
      tapHandler = function () { VG.game.st.lineIndex = idx + 1; BUILD.empty(); };
      return;
    }
    clearPanel();
    var done = add(el('div', 'empty-box'));
    done.appendChild(el('div', 'scene-tag dim', '空树屋'));
    done.appendChild(el('p', 'ending-line dim', '（木桌上那枚静止的粉色像素花瓣，被你轻轻放进了口袋。）'));
    var a = el('div', 'panel-actions');
    push(a, btn('返回「奥赫玛」', function () {
      VG.game.st.lineIndex = 0;
      VG.game.enter('okhema', { lineIndex: 99 });
    }, 'primary'));
    done.appendChild(a);
  };

  /* --- 战绩卡 --- */
  BUILD.card = function () {
    clearPanel();
    panel.classList.add('card-mode');
    var wrap = add(el('div', 'card-wrap'));
    wrap.appendChild(el('div', 'scene-tag', '战绩留念卡'));
    var cv = el('canvas', 'card-canvas');
    cv.width = 760; cv.height = 1120;
    wrap.appendChild(cv);
    var a = el('div', 'panel-actions');
    push(a, btn('保存图片', function () { VG.card.save(cv); }, 'primary', '⤓'));
    push(a, btn('返回「奥赫玛」', function () {
      panel.classList.remove('card-mode');
      VG.game.enter('okhema');
    }, 'ghost'));
    wrap.appendChild(a);
    wrap.appendChild(el('div', 'panel-foot', '手机上长按图片同样可以保存 · ' + M.disclaimer));
    later(function () { VG.card.draw(cv); }, 40);
  };

  U.buildTitleAgain = BUILD.title;
})();
