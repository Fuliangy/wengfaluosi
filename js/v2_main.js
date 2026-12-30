/* 《翁法罗斯战记 V2.3》主控入口：
 * - 结算窗锁定防误关 + 520ms 防穿透保护 + 常驻兜底操作条 #v2ClearBar + 刷新 pendingClear 恢复
 * - 全链路职业武器限制（背包/铁砧/祈愿/旧档自动安全卸下，绝不删除武器）
 * - 奥义试用状态仅收拢至奥义铸币角标，怒气条清爽显示百分比
 * - 物资回收处接入、专用 NPC 立绘头像精准绑定、传送门点击直达
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var E = VG.v2;
  var A2 = VG.v2assets;
  var D = VG.v2data;
  var VER = '?v=2.3.0';

  var canvas, ctx;
  var rafId = 0, lastT = 0;
  var toastTimer = null;
  var forceRot = false;
  var gatePassed = false;
  var rockerPtr = null;
  var rockerStartY = 0;
  var rockerDir = 0;
  var lastHudClass = '';

  /* 结算 / 阵亡弹窗锁定与防穿透状态 */
  var modalLocked = false;
  var modalGuardUntil = 0;
  var guardTimer = null;
  var lastClearSummary = null;

  function $(id) { return document.getElementById(id); }

  function toast(msg, ms, tone) {
    var el = $('v2Toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'v2-toast on ' + (tone || '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, ms || 2200);
  }
  VG.ui = VG.ui || {};
  VG.ui.toast = toast;
  VG.ui.openDungeonGate = function () { renderDungeonSelect(); };

  VG.save = VG.save || {
    classId: 'phainon', badges: {},
    hasBadge: function (id) { return !!this.badges[id]; },
    addBadge: function (id) { this.badges[id] = true; },
    unlock: function (id) { this.badges[id] = true; },
    load: function () {}, save: function () {}
  };
  VG.game = VG.game || {
    manifest: window.__VG_MANIFEST__ || null,
    enter: function (scene) { closeModal(true); if (scene === 'combat') E.startDungeon('dungeon_forest', 0); else E.enterTown(); }
  };
  VG.fx = VG.fx || { flashScreen: function () {}, shakeScreen: function () {}, startDemo: function () {} };

  function isOnboarded() { return !!(VG.v11 && VG.v11.s && VG.v11.s.onboarded); }

  /* ---------------- 横屏锁定 + CSS 90° 模拟横屏 ---------------- */
  function isTouchPortrait() {
    var isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    return isTouch && window.innerWidth < window.innerHeight;
  }

  function applyLayoutSize() {
    var rawW = forceRot ? window.innerHeight : window.innerWidth;
    var rawH = forceRot ? window.innerWidth : window.innerHeight;
    var aspect = rawW / Math.max(1, rawH);
    var logicalW = Math.max(640, Math.min(860, Math.round(360 * aspect)));
    if (canvas && (canvas.width !== logicalW || canvas.height !== 360)) {
      canvas.width = logicalW;
      canvas.height = 360;
      if (ctx) ctx.imageSmoothingEnabled = false;
    }
    E.setViewWidth(logicalW);
  }

  function updateOrientationState() {
    var app = $('v2App');
    var gate = $('v2PortraitGate');
    var realLandscape = window.innerWidth >= window.innerHeight;
    if (realLandscape) {
      forceRot = false;
      app.classList.remove('force-rot');
      gate.classList.remove('on');
    } else if (gatePassed) {
      forceRot = true;
      app.classList.add('force-rot');
      gate.classList.remove('on');
    } else if (isTouchPortrait()) {
      forceRot = false;
      app.classList.remove('force-rot');
      gate.classList.add('on');
    } else {
      forceRot = false;
      app.classList.remove('force-rot');
      gate.classList.remove('on');
    }
    applyLayoutSize();
  }

  function enterLandscapeFlow() {
    if (VG.sfx) VG.sfx.unlock();
    gatePassed = true;
    var root = document.documentElement;
    var fsProm = null;
    try {
      if (root.requestFullscreen) fsProm = root.requestFullscreen();
      else if (root.webkitRequestFullscreen) fsProm = root.webkitRequestFullscreen();
    } catch (e) { fsProm = null; }

    function tryLock() {
      try {
        if (screen.orientation && screen.orientation.lock) {
          var lk = screen.orientation.lock('landscape');
          if (lk && lk.catch) lk.catch(function () {});
        }
      } catch (e) {}
      setTimeout(function () {
        updateOrientationState();
        if (forceRot) toast('已启用模拟横屏，请横持手机游玩', 2200, 'jade');
      }, 220);
    }

    if (fsProm && fsProm.then) fsProm.then(tryLock).catch(tryLock);
    else tryLock();
  }

  function toLocalXY(el, clientX, clientY) {
    var r = el.getBoundingClientRect();
    if (!forceRot) return { x: clientX - r.left, y: clientY - r.top, w: r.width, h: r.height };
    return { x: clientY - r.top, y: r.right - clientX, w: r.height, h: r.width };
  }

  /* ---------------- 动态切换职业 HUD 头像与 6 铸币图标 ---------------- */
  function syncClassHud() {
    var cid = E.classId || 'phainon';
    var cls = D.classes[cid] || D.classes.phainon;
    lastHudClass = cid;
    var av = $('hudAvatar');
    if (av) { av.src = cls.avatar + VER; av.alt = cls.name; }
    var nm = $('hudClassName');
    if (nm) nm.textContent = cls.name;
    var tag = $('hudPlayerTag');
    if (tag) tag.textContent = (VG.v11 && VG.v11.s.playerName ? VG.v11.s.playerName : '旅人');

    var idMap = { atk: 'btnAtk', dash: 'btnDash', jump: 'btnJump', s1: 'btnS1', s2: 'btnS2', ult: 'btnUlt' };
    for (var i = 0; i < cls.skills.length; i++) {
      var sk = cls.skills[i];
      var b = $(idMap[sk.key]);
      if (!b) continue;
      var im = b.querySelector('img');
      if (im) im.src = sk.icon + VER;
      var lbl = b.querySelector('.coin-lbl');
      if (lbl) lbl.textContent = sk.label;
      b.setAttribute('aria-label', sk.name);
    }
  }

  /* ---------------- 键盘与多点触控输入 ---------------- */
  var KEY_MAP = {
    'ArrowLeft': 'left', 'KeyA': 'left',
    'ArrowRight': 'right', 'KeyD': 'right',
    'ArrowDown': 'down', 'KeyS': 'down',
    'ArrowUp': 'jump', 'KeyW': 'jump', 'KeyK': 'jump', 'Space': 'jump',
    'KeyJ': 'atk', 'KeyZ': 'atk',
    'KeyU': 's1', 'KeyX': 's1',
    'KeyI': 's2', 'KeyC': 's2',
    'KeyO': 'ult', 'KeyV': 'ult',
    'KeyL': 'dash', 'KeyE': 'dash',
    'ShiftLeft': 'shift', 'ShiftRight': 'shift'
  };

  function bindInputs() {
    window.addEventListener('keydown', function (ev) {
      var tg = ev.target && ev.target.tagName;
      if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
      if (KEY_MAP[ev.code]) document.body.classList.add('kb-mode');

      if (VG.gachaScene && VG.gachaScene.open) {
        if (ev.code === 'Escape') { VG.gachaScene.hide(); E.paused = false; }
        return;
      }
      if (VG.story && VG.story.active) return;
      if (isModalOpen()) {
        // 结算 / 阵亡弹窗处于锁定状态时禁止 Escape 关闭！
        if (ev.code === 'Escape' && !modalLocked) closeModal();
        return;
      }
      if (E.activeDialog) {
        if (ev.code === 'Escape') E.closeDialog();
        else if (ev.code === 'Enter' || ev.code === 'KeyJ') triggerDialogAction();
        return;
      }
      if (E.mode === 'title') {
        if (ev.code === 'Enter' || ev.code === 'Space') handlePrimaryStart();
        return;
      }
      if (ev.code === 'Digit1') { E.drinkPotion(); return; }
      if (ev.code === 'Escape') { openMenuModal(); return; }

      var act = KEY_MAP[ev.code];
      if (!act) return;
      ev.preventDefault();
      if (VG.sfx) VG.sfx.unlock();
      E.setKey(act, true);
    });

    window.addEventListener('keyup', function (ev) {
      var act = KEY_MAP[ev.code];
      if (act) E.setKey(act, false);
    });

    window.addEventListener('touchstart', function () {
      document.body.classList.remove('kb-mode');
    }, { passive: true });

    window.addEventListener('blur', function () { releaseRockerSafe(); E.clearInputs(); });

    var rocker = $('rockerBar');
    function updateRockerFromEvent(ev) {
      var pt = toLocalXY(rocker, ev.clientX, ev.clientY);
      var nx = (pt.x / Math.max(1, pt.w)) * 2 - 1;
      var newDir = nx < -0.10 ? -1 : (nx > 0.10 ? 1 : rockerDir);
      var fast = Math.abs(nx) > 0.68;
      var dropDown = (pt.y - rockerStartY) > 22;

      if (newDir !== rockerDir) {
        rockerDir = newDir;
        E.setKey('left', rockerDir === -1);
        E.setKey('right', rockerDir === 1);
      }
      E.setKey('sprint', fast);
      E.setKey('down', dropDown);
      $('rockerL').classList.toggle('active', rockerDir === -1);
      $('rockerR').classList.toggle('active', rockerDir === 1);
      rocker.classList.toggle('sprinting', fast && rockerDir !== 0);
      rocker.classList.toggle('dropping', dropDown);
    }
    function releaseRocker() {
      rockerPtr = null; rockerDir = 0;
      E.setKey('left', false); E.setKey('right', false); E.setKey('sprint', false); E.setKey('down', false);
      if ($('rockerL')) $('rockerL').classList.remove('active');
      if ($('rockerR')) $('rockerR').classList.remove('active');
      if (rocker) rocker.classList.remove('sprinting', 'dropping');
    }
    rocker.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      document.body.classList.remove('kb-mode');
      if (VG.sfx) VG.sfx.unlock();
      if (rockerPtr !== null) return;
      rockerPtr = ev.pointerId;
      rockerStartY = toLocalXY(rocker, ev.clientX, ev.clientY).y;
      try { rocker.setPointerCapture(ev.pointerId); } catch (e) {}
      updateRockerFromEvent(ev);
    });
    rocker.addEventListener('pointermove', function (ev) {
      if (ev.pointerId !== rockerPtr) return;
      ev.preventDefault();
      updateRockerFromEvent(ev);
    });
    rocker.addEventListener('pointerup', function (ev) { if (ev.pointerId === rockerPtr) releaseRocker(); });
    rocker.addEventListener('pointercancel', function (ev) { if (ev.pointerId === rockerPtr) releaseRocker(); });
    rocker.addEventListener('lostpointercapture', function () { releaseRocker(); });

    $('btnPotion').addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (VG.sfx) VG.sfx.unlock();
      E.drinkPotion();
    });

    var btns = document.querySelectorAll('[data-v2key]');
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        var key = btn.getAttribute('data-v2key');
        var activePtr = null;
        btn.addEventListener('pointerdown', function (ev) {
          ev.preventDefault(); ev.stopPropagation();
          document.body.classList.remove('kb-mode');
          if (VG.sfx) VG.sfx.unlock();
          activePtr = ev.pointerId;
          btn.classList.add('held');
          try { btn.setPointerCapture(ev.pointerId); } catch (e) {}
          E.setKey(key, true);
        });
        function up(ev) {
          if (activePtr !== null && ev.pointerId !== activePtr) return;
          activePtr = null;
          btn.classList.remove('held');
          E.setKey(key, false);
        }
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('lostpointercapture', up);
      })(btns[i]);
    }
  }

  /* ---------------- 标题按钮分发（强制新档走开场流程） ---------------- */
  function syncTitleButtons() {
    var p = $('btnStartPrimary');
    var s = $('btnStartSecondary');
    if (isOnboarded()) {
      p.textContent = '继续冒险 · 奥赫玛街市';
      s.style.display = 'inline-block';
      s.textContent = '选择副本出征';
    } else {
      p.textContent = '踏入哀丽秘榭（新旅程）';
      s.style.display = 'none';
    }
  }

  function handlePrimaryStart() {
    if (VG.sfx) VG.sfx.unlock();
    if (!isOnboarded()) VG.story.startIntro();
    else E.enterTown();
  }

  /* ---------------- 专用 NPC 头像路径绑定 ---------------- */
  function npcPortraitUrl(key) {
    var map = {
      por_forge: 'assets/v2/por_forge.png',
      por_shop: 'assets/v2/por_shop.png',
      por_altar: 'assets/v2/por_altar.png',
      por_mimi: 'assets/v2/por_mimi.png',
      por_recycle: 'assets/v2/por_recycle.png',
      por_phainon: 'assets/v2/ui_avatar_phainon.png',
      por_cyrene: 'assets/sprites/cyrene_portrait_happy.png'
    };
    return (map[key] || 'assets/v2/por_altar.png') + VER;
  }

  /* ---------------- HUD 实时同步 ---------------- */
  var lastCombo = 0;
  function syncHud() {
    if (E.classId !== lastHudClass) syncClassHud();
    if ($('hudPlayerTag') && VG.v11 && VG.v11.s) $('hudPlayerTag').textContent = VG.v11.s.playerName || '旅人';

    var gachaOn = !!(VG.gachaScene && VG.gachaScene.open);
    var storyOn = !!(VG.story && VG.story.active);
    var inPlay = (E.mode === 'town' || E.mode === 'dungeon') && !gachaOn && !storyOn;
    var showHudShell = (E.mode === 'town' || E.mode === 'dungeon' || E.mode === 'clear' || E.mode === 'dead') && !gachaOn && !storyOn;
    $('v2Hud').classList.toggle('on', showHudShell);
    $('v2Controls').style.display = inPlay ? '' : 'none';
    $('v2Title').classList.toggle('on', E.mode === 'title' && !storyOn && !isModalOpen());
    if (E.mode === 'title') syncTitleButtons();

    // 常驻兜底通关出口条：只要处于 clear 且弹窗意外不在，立刻自动浮现！
    var cb = $('v2ClearBar');
    if (cb) {
      var showBar = (E.mode === 'clear' && !isModalOpen() && !storyOn && !gachaOn);
      cb.classList.toggle('on', showBar);
      if (showBar && $('cbExitTown')) {
        var tutPending = lastClearSummary && lastClearSummary.isTutorial && !isOnboarded();
        $('cbExitTown').textContent = tutPending ? '返回哀丽秘榭树屋' : '返回奥赫玛街市';
      }
    }

    var dlgOn = !!E.activeDialog;
    $('v2Dialog').classList.toggle('on', dlgOn);
    document.body.classList.toggle('dlg-open', dlgOn || storyOn || gachaOn);
    if (dlgOn) {
      var n = E.activeDialog;
      $('dlgSpeaker').textContent = n.name + ' · ' + n.title;
      $('dlgText').textContent = n.line;
      $('dlgAction').textContent = n.actionLabel;
      $('dlgPortrait').src = npcPortraitUrl(n.portrait);
    }

    if (!E.P) return;
    var P = E.P;
    $('hudHpBar').style.width = Math.max(0, Math.min(100, (P.hp / P.maxHp) * 100)) + '%';
    $('hudHpTxt').textContent = Math.round(P.hp) + '/' + Math.round(P.maxHp);

    // 怒气条清爽显示百分比（试用次数状态完全收拢至奥义按钮角标！）
    var rage = Math.max(0, Math.min(100, P.rage));
    var hasSig = E.hasSigEquipped();
    $('hudRageBar').style.width = rage + '%';
    var ultReady = hasSig ? (rage >= 100 && P.ultCd <= 0) : (!E.run.trialUltUsed && rage >= 40);
    $('hudRageWrap').classList.toggle('full', ultReady);
    $('hudRageTxt').textContent = (hasSig && rage >= 100 && P.ultCd <= 0) ? '奥义就绪' : (Math.round(rage) + '%');

    // 药水计数（整本共享 0~3）
    var potLeft = Math.max(0, E.run ? E.run.potionsLeft : 3);
    $('qHpCnt').textContent = potLeft;
    $('btnPotion').classList.toggle('empty', potLeft <= 0);

    // 区域铭牌
    if (E.mode === 'town') {
      $('hudZone').textContent = E.nearNpc ? (E.nearNpc.name + ' · 可对话') : D.town.name;
    } else if (E.mode === 'clear') {
      $('hudZone').textContent = (E.dungeon ? E.dungeon.name : '副本') + ' · 已通关';
    } else if (E.mode === 'dungeon' && E.room) {
      $('hudZone').textContent = E.room.title;
    }

    // 精英 / Boss 血条
    var elite = null;
    for (var i = 0; i < E.mobs.length; i++) if (E.mobs[i].alive && E.mobs[i].def.isElite) elite = E.mobs[i];
    $('hudBoss').classList.toggle('on', !!elite && inPlay);
    if (elite) {
      $('hudBossName').textContent = elite.name;
      $('hudBossHpTxt').textContent = Math.round(elite.hp) + '/' + elite.maxHp;
      $('hudBossHpBar').style.width = (elite.hp / elite.maxHp * 100) + '%';
      $('hudBossArmor').classList.toggle('broken', elite.brokenT > 0);
      $('hudBossArmorBar').style.width = elite.brokenT > 0 ? '100%' : ((elite.armor / Math.max(1, elite.maxArmor)) * 100) + '%';
    }

    // 连击 COMBO
    var cbEl = $('hudCombo');
    if (E.combo >= 2 && E.mode === 'dungeon') {
      if (E.combo !== lastCombo) { cbEl.classList.remove('on'); void cbEl.offsetWidth; lastCombo = E.combo; }
      cbEl.classList.add('on');
      $('hudComboNum').textContent = E.combo + ' HIT!';
    } else {
      cbEl.classList.remove('on');
      lastCombo = 0;
    }

    setCd('btnS1', P.cd1);
    setCd('btnS2', P.cd2);
    setCd('btnDash', P.cdDash);

    var uBtn = $('btnUlt');
    var uBadge = $('ultBadge');
    if (hasSig) {
      uBtn.classList.remove('trial', 'exhausted');
      setCd('btnUlt', P.ultCd);
      uBtn.classList.toggle('ready', ultReady);
      if (uBadge) uBadge.textContent = ultReady ? '就绪' : '专武';
    } else {
      setCd('btnUlt', 0);
      uBtn.classList.toggle('exhausted', !!E.run.trialUltUsed);
      uBtn.classList.toggle('trial', !E.run.trialUltUsed);
      uBtn.classList.toggle('ready', ultReady);
      if (uBadge) uBadge.textContent = E.run.trialUltUsed ? '已用' : '试1';
    }
  }

  function setCd(id, val) {
    var b = $(id); if (!b) return;
    var em = b.querySelector('em');
    if (val > 0.05) { b.classList.add('cd'); if (em) em.textContent = val.toFixed(1); }
    else b.classList.remove('cd');
  }

  /* ---------------- 弹窗控制（支持锁定防误关 + 防穿透保护） ---------------- */
  function isModalOpen() { return $('v2ModalBg').classList.contains('on'); }
  function closeModal(force) {
    if (modalLocked && !force) return;
    modalLocked = false;
    modalGuardUntil = 0;
    if (guardTimer) { clearTimeout(guardTimer); guardTimer = null; }
    var bg = $('v2ModalBg');
    bg.classList.remove('on', 'locked', 'guard');
    $('v2V11Host').innerHTML = '';
    E.paused = false;
  }

  function openCustomModal(title, html, onReady, opts) {
    opts = opts || {};
    E.paused = true;
    releaseRockerSafe();
    E.clearInputs();
    modalLocked = !!opts.locked;
    var bg = $('v2ModalBg');
    bg.classList.toggle('locked', modalLocked);
    if (guardTimer) { clearTimeout(guardTimer); guardTimer = null; }
    if (opts.guardMs && opts.guardMs > 0) {
      modalGuardUntil = performance.now() + opts.guardMs;
      bg.classList.add('guard');
      guardTimer = setTimeout(function () { bg.classList.remove('guard'); }, opts.guardMs);
    } else {
      modalGuardUntil = 0;
      bg.classList.remove('guard');
    }
    $('v2ModalTitle').textContent = title;
    $('v2ModalBody').innerHTML = html;
    $('v2V11Host').innerHTML = '';
    bg.classList.add('on');
    if (onReady) onReady();
  }

  function releaseRockerSafe() {
    rockerPtr = null; rockerDir = 0;
    var r = $('rockerBar');
    if (r) r.classList.remove('sprinting', 'dropping');
    if ($('rockerL')) $('rockerL').classList.remove('active');
    if ($('rockerR')) $('rockerR').classList.remove('active');
  }

  /* ---------------- 通关结算弹窗（只展示快照，绝不重复发奖！） ---------------- */
  function showClearModal(summary) {
    if (!summary) return;
    if ($('v2Toast')) $('v2Toast').classList.remove('on');
    lastClearSummary = summary;
    var isFirstTut = !!summary.isTutorial && !isOnboarded();
    var gearsHtml = (summary.gears && summary.gears.length) ? summary.gears.join('、') : '无';
    var actionTaken = false;

    function runOnce(fn) {
      if (performance.now() < modalGuardUntil || actionTaken) return;
      actionTaken = true;
      E.clearPendingState();
      closeModal(true);
      fn();
    }

    openCustomModal((summary.dungeonName || '副本') + ' · 已通关', '' +
      '<div class="v2-stats">' +
        '<div class="v2-stat">通关用时 <b>' + Number(summary.time || 0).toFixed(1) + 's</b></div>' +
        '<div class="v2-stat">最高连击 <b>' + (summary.maxCombo || 0) + ' HIT</b></div>' +
        '<div class="v2-stat">击溃黑潮 <b>' + (summary.kills || 0) + ' 只</b></div>' +
        '<div class="v2-stat">通关金币 <b>+' + (summary.coins || 0) + '</b></div>' +
        '<div class="v2-stat">黑潮晶屑 <b>+' + (summary.shards || 0) + '</b></div>' +
        '<div class="v2-stat">黎明秘银 <b>+' + (summary.mithril || 0) + '</b></div>' +
      '</div>' +
      '<div class="bag-ult-tip">获得装备：' + gearsHtml + '（已发放并自动保存）</div>' +
      '<div class="dlg-actions" style="justify-content:center;flex-wrap:wrap;margin-top:12px;">' +
        (isFirstTut
          ? '<button class="myth-btn primary" id="clrTreehouse" type="button">返回哀丽秘榭树屋</button>'
          : '<button class="myth-btn primary" id="clrTown" type="button">返回奥赫玛街市</button><button class="myth-btn" id="clrRetry" type="button">再次挑战本副本</button>') +
      '</div>', function () {
        if ($('clrTreehouse')) {
          $('clrTreehouse').onclick = function () { runOnce(function () { VG.story.showTreehouse(function () { E.enterTown(); }); }); };
        }
        if ($('clrTown')) {
          $('clrTown').onclick = function () { runOnce(function () { E.enterTown(); }); };
        }
        if ($('clrRetry')) {
          $('clrRetry').onclick = function () { runOnce(function () { E.startDungeon(summary.dungeonId || E.dungeonId, 0); }); };
        }
      }, { locked: true, guardMs: 520 });
  }

  /* ---------------- 副本选择 / 双槽位严格校验行囊 / 物资回收处 ---------------- */
  function renderDungeonSelect() {
    var ids = ['dungeon_forest', 'frontline', 'dungeon_abyss'];
    var cards = ids.map(function (id) {
      var d = D.dungeons[id];
      return '<div class="dng-card">' +
        '<div><b>' + d.name + '</b><div class="dng-tag">' + d.tag + ' · 通关奖 6000 金币 · 限 3 次药水</div></div>' +
        '<button type="button" class="myth-btn primary small" data-dng="' + id + '">出征</button>' +
      '</div>';
    }).join('');
    openCustomModal('选择出征副本（整本共享 3 次药水）', '<div class="dng-list">' + cards + '</div>', function () {
      var btns = $('v2ModalBody').querySelectorAll('[data-dng]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].onclick = function () {
          var id = this.getAttribute('data-dng');
          closeModal(true);
          E.startDungeon(id, 0);
        };
      }
    });
  }

  function renderUpgradedBag() {
    var s = VG.v11.s;
    VG.v11.sanitizeEquippedWeapon(E.classId);
    var cls = D.classes[E.classId] || D.classes.phainon;
    var wpObj = VG.v11.getEquipped();
    var armObj = (s.armors && s.armors[s.equippedArmorId]) || (s.armors && s.armors.arm_cloth) || { def: 4, maxHp: 20, crit: 0 };
    var refMul = 1 + ((wpObj.refine || 1) - 1) * 0.045;
    var atkVal = Math.round((20 + (wpObj.atk || 12) + (wpObj.plus || 0) * 3.2) * refMul);
    var hpVal = Math.round(150 + (armObj.maxHp || 20) + (wpObj.plus || 0) * 3);
    var critPct = Math.round(Math.min(0.65, 0.16 + (armObj.crit || 0)) * 100);

    var wHtml = Object.keys(s.weapons).map(function (k) {
      var w = VG.v11.normalizeWeapon(s.weapons[k]);
      var eq = s.equippedId === k;
      var chk = VG.v11.canEquipWeapon(w, E.classId);
      var star = w.rarity >= 5 ? '★5专武' : (w.rarity >= 4.5 ? '★粉装' : (w.rarity >= 4 ? '★4' : '★3'));
      var mismatch = !chk.ok
        ? '<em class="bag-mismatch">【当前职业无法装备】<br>【适用职业：' + chk.reqClassName + '】</em>'
        : '';
      return '<div class="bag-item r' + Math.floor(w.rarity) + (eq ? ' eq' : '') + (!chk.ok ? ' locked-cls' : '') + '">' +
        '<div><b>' + w.name + (w.plus ? ' +' + w.plus : '') + '</b>' +
        '<span>' + star + ' · ' + chk.weaponTypeName + ' · 攻' + (w.atk || 12) + ' · 精' + (w.refine || 1) + '</span>' +
        mismatch + '</div>' +
        '<button type="button" class="myth-btn small ' + (eq || !chk.ok ? 'ghost' : 'primary') + '" data-eqw="' + k + '"' + (eq || !chk.ok ? ' disabled' : '') + '>' + (eq ? '已装备' : (chk.ok ? '装备' : '无法装备')) + '</button>' +
      '</div>';
    }).join('');

    var aMap = s.armors || {};
    var aHtml = Object.keys(aMap).map(function (k) {
      var a = aMap[k];
      var eq = s.equippedArmorId === k;
      return '<div class="bag-item' + (a.rarity >= 4.5 ? ' r5' : (a.rarity >= 4 ? ' r4' : '')) + (eq ? ' eq' : '') + '">' +
        '<div><b>' + a.name + '</b><span>防+' + (a.def || 0) + ' · 生命+' + (a.maxHp || 0) + (a.crit ? (' · 暴+' + Math.round(a.crit * 100) + '%') : '') + '</span></div>' +
        '<button type="button" class="myth-btn small ' + (eq ? 'ghost' : 'primary') + '" data-eqa="' + k + '"' + (eq ? ' disabled' : '') + '>' + (eq ? '已穿戴' : '穿戴') + '</button>' +
      '</div>';
    }).join('');

    var sigOk = E.hasSigEquipped();
    openCustomModal('装备与行囊 · ' + cls.name + '（仅限' + (D.WEAPON_TYPES[cls.weaponKey] || '专属武器') + '）', '' +
      '<div class="v2-status-strip">' +
        '<span>攻击：<b>' + atkVal + '</b></span>' +
        '<span>防御：<b>' + (armObj.def || 4) + '</b></span>' +
        '<span>生命：<b>' + hpVal + '</b></span>' +
        '<span>暴击：<b>' + critPct + '%</b></span>' +
        '<span>复活币：<b>' + (s.reviveCoins || 0) + '</b></span>' +
        '<span>晶屑/秘银：<b>' + (s.mats.blacktide_shard || 0) + '/' + (s.mats.dawn_mithril || 0) + '</b></span>' +
      '</div>' +
      '<div class="bag-ult-tip">' + (sigOk ? '✦ 当前已装备本职业专武，已解锁【奥义】怒气冷却循环！' : '※ 未装备本职业专武，每副本仅可免费试用 1 次奥义。前往【神兵祭坛】祈愿获取专武。') + '</div>' +
      '<div class="bag-sec">武器库</div><div class="bag-grid">' + wHtml + '</div>' +
      '<div class="bag-sec">防具与饰品</div><div class="bag-grid">' + aHtml + '</div>', function () {
        var wb = $('v2ModalBody').querySelectorAll('[data-eqw]');
        for (var i = 0; i < wb.length; i++) {
          wb[i].onclick = function () {
            var id = this.getAttribute('data-eqw');
            var res = VG.v11.equipWeapon(id);
            toast(res.msg, 2000, res.ok ? 'jade' : 'pink');
            syncClassHud();
            renderUpgradedBag();
          };
        }
        var ab = $('v2ModalBody').querySelectorAll('[data-eqa]');
        for (var j = 0; j < ab.length; j++) {
          ab[j].onclick = function () {
            var id = this.getAttribute('data-eqa');
            s.equippedArmorId = id;
            VG.v11.save();
            toast('已穿戴：' + s.armors[id].name + '（属性已实时生效）', 1800, 'jade');
            renderUpgradedBag();
          };
        }
      });
  }

  function openV11Section(section, title) {
    if (section === 'gacha_scene' || section === 'gacha') {
      closeModal(true);
      E.paused = true;
      releaseRockerSafe();
      E.clearInputs();
      VG.gachaScene.show(function () { syncClassHud(); });
      return;
    }
    if (section === 'dungeons') { renderDungeonSelect(); return; }
    if (section === 'bag') { renderUpgradedBag(); return; }
    if (section === 'recycle' && VG.recycleUI) {
      E.paused = true;
      releaseRockerSafe();
      E.clearInputs();
      modalLocked = false;
      $('v2ModalBg').classList.remove('locked', 'guard');
      $('v2ModalTitle').textContent = '奥赫玛 · 物资回收处';
      $('v2ModalBody').innerHTML = '';
      var rhost = $('v2V11Host');
      rhost.innerHTML = '';
      $('v2ModalBg').classList.add('on');
      VG.recycleUI.render(rhost);
      return;
    }
    if (section === 'forum' && VG.forumUI) {
      E.paused = true;
      releaseRockerSafe();
      E.clearInputs();
      modalLocked = false;
      $('v2ModalBg').classList.remove('locked', 'guard');
      $('v2ModalTitle').textContent = '梦叶论坛 · 千夜浮梦叶';
      $('v2ModalBody').innerHTML = '';
      var fhost = $('v2V11Host');
      fhost.innerHTML = '';
      $('v2ModalBg').classList.add('on');
      VG.forumUI.render(fhost);
      return;
    }
    if (!VG.v11ui) { toast('外围系统模块未加载', 1800, 'pink'); return; }
    E.paused = true;
    releaseRockerSafe();
    E.clearInputs();
    modalLocked = false;
    $('v2ModalBg').classList.remove('locked', 'guard');
    $('v2ModalTitle').textContent = title || '奥赫玛工坊';
    $('v2ModalBody').innerHTML = '';
    var host = $('v2V11Host');
    host.innerHTML = '';
    $('v2ModalBg').classList.add('on');

    if (section === 'anvil') VG.v11ui.renderAnvil(host);
    else if (section === 'shop') VG.v11ui.renderShop(host);
    else if (section === 'auction') VG.v11ui.renderAuction(host);
    else if (section === 'board') VG.v11ui.renderBoard(host);
    else VG.v11ui.buildOkhemaHub(host);
  }

  function triggerDialogAction() {
    var n = E.activeDialog;
    if (!n) return;
    E.closeDialog();
    openV11Section(n.action, n.name);
  }

  function openMenuModal() {
    var s = (VG.v11 && VG.v11.s) || { coins: 0, photo: 100, fatigue: 100, reviveCoins: 0, items: {} };
    var muted = VG.audio && VG.audio.isMuted ? VG.audio.isMuted() : false;
    var dmgOn = E.showDmgNums;
    var inDungeonOrClear = (E.mode === 'dungeon' || E.mode === 'clear' || E.mode === 'dead');
    openCustomModal('暂停与菜单 · 千夜浮梦叶', '' +
      '<div class="v2-status-strip">' +
        '<span>旅人：<b>' + (s.playerName || '旅人') + '</b></span>' +
        '<span>金币：<b>' + (s.coins || 0) + '</b></span>' +
        '<span>复活币：<b>' + (s.reviveCoins || 0) + '</b></span>' +
        '<span>光合：<b>' + Math.round(s.photo || 100) + '%</b></span>' +
        '<span>疲劳：<b>' + Math.round(s.fatigue || 100) + '%</b></span>' +
      '</div>' +
      '<div class="v2-menu-grid">' +
        '<button class="v2-menu-btn" data-act="resume">' + (E.mode === 'clear' ? '查看通关结算' : '继续游玩') + '</button>' +
        (inDungeonOrClear && isOnboarded() ? '<button class="v2-menu-btn" data-act="safe_exit">安全退出副本</button>' : '') +
        (isOnboarded() ? '<button class="v2-menu-btn" data-act="town">返回奥赫玛街市</button>' : '') +
        (isOnboarded() ? '<button class="v2-menu-btn" data-act="dungeons">出征副本选择</button>' : '<button class="v2-menu-btn" data-act="retry_tut">重开新手试炼</button>') +
        '<button class="v2-menu-btn" data-act="switch_cls">切换职业</button>' +
        '<button class="v2-menu-btn" data-act="bag">装备与行囊</button>' +
        '<button class="v2-menu-btn" data-act="recycle">物资回收处</button>' +
        '<button class="v2-menu-btn" data-act="anvil">奥赫玛铁砧</button>' +
        '<button class="v2-menu-btn" data-act="shop">奇美拉杂货摊</button>' +
        '<button class="v2-menu-btn" data-act="gacha_scene">神兵祈愿</button>' +
        '<button class="v2-menu-btn" data-act="auction">迷迷拍卖行</button>' +
        '<button class="v2-menu-btn" data-act="forum">梦叶论坛</button>' +
        (isOnboarded() ? '<button class="v2-menu-btn" data-act="treehouse">回访树屋</button>' : '') +
        '<button class="v2-menu-btn" data-act="mute">音效：' + (muted ? '关' : '开') + '</button>' +
        '<button class="v2-menu-btn" data-act="dmg">伤害数字：' + (dmgOn ? '开' : '关') + '</button>' +
        '<button class="v2-menu-btn" data-act="fs">切换全屏</button>' +
        '<button class="v2-menu-btn warn" data-act="reset_save">重置新档</button>' +
      '</div>', function () {
        var btns = $('v2ModalBody').querySelectorAll('[data-act]');
        for (var i = 0; i < btns.length; i++) {
          btns[i].addEventListener('click', function () {
            var a = this.getAttribute('data-act');
            if (a === 'resume') {
              if (E.mode === 'clear' && lastClearSummary) showClearModal(lastClearSummary);
              else closeModal(true);
            } else if (a === 'safe_exit' || a === 'town') {
              E.clearPendingState();
              closeModal(true);
              E.enterTown();
            } else if (a === 'retry_tut') {
              E.clearPendingState();
              closeModal(true);
              E.startDungeon('tutorial_forest', 0);
            } else if (a === 'switch_cls') { closeModal(true); VG.story.showClassSelect(true); }
            else if (a === 'treehouse') { closeModal(true); VG.story.showEmptyTreehouse(function () { E.enterTown(); }); }
            else if (a === 'mute') {
              if (VG.audio && VG.audio.toggleMuted) {
                var m = VG.audio.toggleMuted();
                this.textContent = '音效：' + (m ? '关' : '开');
              }
            } else if (a === 'dmg') {
              E.showDmgNums = !E.showDmgNums;
              this.textContent = '伤害数字：' + (E.showDmgNums ? '开' : '关');
            } else if (a === 'fs') toggleFullscreen();
            else if (a === 'reset_save') {
              if (window.confirm('确认清空当前本地存档并从头体验开场剧情？（复活币将重新初始化为10枚）')) {
                try { localStorage.removeItem('valoros.save.v11'); } catch (e) {}
                location.reload();
              }
            } else openV11Section(a, this.textContent);
          });
        }
      });
  }

  function onEngineState(mode) {
    if (mode === 'clear') {
      var st = (VG.v11 && VG.v11.s && VG.v11.s.pendingClear) || {
        dungeonId: E.dungeonId,
        dungeonName: E.dungeon ? E.dungeon.name : '副本',
        isTutorial: !!(E.dungeon && E.dungeon.isTutorial),
        coins: (E.clearStats && E.clearStats.coins) || 0,
        shards: (E.clearStats && E.clearStats.shards) || 0,
        mithril: (E.clearStats && E.clearStats.mithril) || 0,
        gears: (E.clearStats && E.clearStats.gears) || [],
        time: (E.clearStats && E.clearStats.time) || 0,
        maxCombo: E.maxCombo || 0,
        kills: E.killsTotal || 0
      };
      showClearModal(st);
    } else if (mode === 'dead') {
      var revCnt = (VG.v11 && VG.v11.s.reviveCoins) || 0;
      var deadAct = false;
      function runDeadOnce(fn) {
        if (performance.now() < modalGuardUntil || deadAct) return;
        deadAct = true;
        closeModal(true);
        fn();
      }
      openCustomModal('力竭倒下', '' +
        '<p class="dead-lead">黑潮涌来，你倒在了战场之中……</p>' +
        '<div class="dead-rev-box">' +
          '<div class="dead-rev-num">剩余复活币：<b>' + revCnt + '</b></div>' +
          '<div class="dead-rev-warn">当前版本复活币仅有10枚，暂无其他获取途径，请谨慎使用。</div>' +
        '</div>' +
        '<div class="dlg-actions" style="justify-content:center;flex-wrap:wrap;margin-top:12px;">' +
          '<button class="myth-btn primary" id="deadRevive" type="button"' + (revCnt <= 0 ? ' disabled' : '') + '>消耗 1 枚复活币继续战斗</button>' +
          '<button class="myth-btn" id="deadRetry" type="button">重新挑战本副本</button>' +
          (isOnboarded() ? '<button class="myth-btn ghost" id="deadTown" type="button">返回奥赫玛</button>' : '') +
        '</div>', function () {
          $('deadRevive').onclick = function () {
            if (revCnt <= 0) return;
            runDeadOnce(function () { E.revive(); });
          };
          $('deadRetry').onclick = function () { runDeadOnce(function () { E.clearPendingState(); E.startDungeon(E.dungeonId, 0); }); };
          if ($('deadTown')) $('deadTown').onclick = function () { runDeadOnce(function () { E.clearPendingState(); E.enterTown(); }); };
        }, { locked: true, guardMs: 520 });
    }
    syncHud();
  }

  function bindGachaUI() {
    $('gcClose').onclick = function () { VG.gachaScene.hide(); E.paused = false; syncClassHud(); };
    $('gcResultExit').onclick = function () { VG.gachaScene.hide(); E.paused = false; syncClassHud(); };
    $('gcResultBack').onclick = function () { VG.gachaScene.phase = 'idle'; VG.gachaScene.syncUI(); };
    $('gcSkipBtn').onclick = function () { VG.gachaScene.skipAnim(); };
    $('gcTargetPh').onclick = function () { VG.v11.s.gacha.targetId = 'w_phainon'; VG.v11.save(); VG.gachaScene.syncUI(); };
    $('gcTargetCa').onclick = function () { VG.v11.s.gacha.targetId = 'w_castorice'; VG.v11.save(); VG.gachaScene.syncUI(); };
    $('gcPull1').onclick = function () { if (VG.sfx) VG.sfx.unlock(); VG.gachaScene.pull(1); };
    $('gcPull10').onclick = function () { if (VG.sfx) VG.sfx.unlock(); VG.gachaScene.pull(10); };
  }

  function toggleFullscreen() {
    var doc = document, el = document.documentElement;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } else {
      if (doc.exitFullscreen) doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    }
  }

  function loop(ts) {
    if (!lastT) lastT = ts;
    var dt = Math.min(0.05, (ts - lastT) / 1000);
    lastT = ts;
    E.update(dt);
    E.draw(ctx);
    syncHud();
    rafId = requestAnimationFrame(loop);
  }

  function boot() {
    canvas = $('v2Canvas');
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    updateOrientationState();
    window.addEventListener('resize', updateOrientationState);
    window.addEventListener('orientationchange', function () { setTimeout(updateOrientationState, 120); });

    if (VG.v11 && VG.v11.init) VG.v11.init();
    if (VG.audio && VG.audio.init) VG.audio.init();
    if (VG.v11 && VG.v11.s && VG.v11.s.classId) E.setClass(VG.v11.s.classId);
    E.onStateChange = onEngineState;

    $('btnEnterLandscape').onclick = enterLandscapeFlow;
    $('btnManualHint').onclick = enterLandscapeFlow;
    $('btnStartPrimary').onclick = handlePrimaryStart;
    $('btnStartSecondary').onclick = function () { if (VG.sfx) VG.sfx.unlock(); renderDungeonSelect(); };
    $('dlgClose').onclick = function () { E.closeDialog(); };
    $('dlgAction').onclick = triggerDialogAction;
    $('btnMenu').onclick = openMenuModal;
    $('v2ModalClose').onclick = function () { closeModal(false); };
    $('v2ModalBg').addEventListener('pointerdown', function (ev) {
      if (ev.target === $('v2ModalBg') && !modalLocked) closeModal(false);
    });

    // 常驻兜底通关条按钮绑定
    $('cbReopen').onclick = function () { if (lastClearSummary) showClearModal(lastClearSummary); };
    $('cbExitTown').onclick = function () {
      var tutPending = lastClearSummary && lastClearSummary.isTutorial && !isOnboarded();
      E.clearPendingState();
      closeModal(true);
      if (tutPending) VG.story.showTreehouse(function () { E.enterTown(); });
      else E.enterTown();
    };
    $('cbRetry').onclick = function () {
      var did = (lastClearSummary && lastClearSummary.dungeonId) || E.dungeonId || 'dungeon_forest';
      E.clearPendingState();
      closeModal(true);
      E.startDungeon(did, 0);
    };

    // 点击城镇 NPC / 副本开启的传送门直接交互
    canvas.addEventListener('pointerdown', function (ev) {
      if (E.activeDialog || isModalOpen() || (VG.gachaScene && VG.gachaScene.open)) return;
      var pt = toLocalXY(canvas, ev.clientX, ev.clientY);
      var worldX = (pt.x / Math.max(1, pt.w)) * E.viewW + E.camX;
      if (E.mode === 'town') {
        if (Math.abs(worldX - D.town.portalX) < 56) { renderDungeonSelect(); return; }
        for (var i = 0; i < D.town.npcs.length; i++) {
          var n = D.town.npcs[i];
          if (Math.abs(worldX - n.x) < 56 && Math.abs(E.P.x - n.x) < 190) {
            E.openNpcDialog(n);
            return;
          }
        }
      } else if (E.mode === 'dungeon' && E.portalOpen && E.room && !E.room.isBossRoom) {
        if (Math.abs(worldX - E.room.portalX) < 58 && Math.abs(E.P.x - E.room.portalX) < 220) {
          E.startDungeon(E.dungeonId, E.roomIdx + 1);
        }
      }
    });

    bindInputs();
    bindGachaUI();
    syncClassHud();

    A2.load(function (p) {
      var bar = $('v2BootBar');
      if (bar) bar.style.width = Math.round(p * 100) + '%';
    }).then(function () {
      $('v2BootTxt').textContent = '浮梦叶已就绪';
      // 刷新页面时若存在待确认通关快照 -> 恢复结算界面且绝不重复发放奖励！
      var pend = VG.v11 && VG.v11.s && VG.v11.s.pendingClear;
      if (pend && pend.rewardClaimed) {
        E.mode = 'clear';
        E.dungeonId = pend.dungeonId || 'dungeon_forest';
        E.dungeon = D.dungeons[E.dungeonId] || D.dungeons.dungeon_forest;
        E.worldW = D.town.width;
        E.P = E.P || { hp: 170, maxHp: 170, rage: 0, cd1: 0, cd2: 0, cdDash: 0, ultCd: 0, x: 200, y: D.GROUND_Y, facing: 1, state: 'idle' };
        lastClearSummary = pend;
        showClearModal(pend);
      } else {
        E.startTitle();
      }
      setTimeout(function () { $('v2Boot').classList.add('hide'); }, 180);
      rafId = requestAnimationFrame(loop);
    });
  }

  window.addEventListener('DOMContentLoaded', boot);
  void rafId;
})();
