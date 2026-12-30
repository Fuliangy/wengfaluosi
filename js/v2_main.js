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
  var VER = '?v=2.5.0';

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
      if (lbl) lbl.textContent = (sk.key === 'atk' && (E.mode === 'town' || E.mode === 'gather')) ? '交互' : sk.label;
      b.setAttribute('aria-label', sk.name);
    }
  }
  VG.syncClassHud = syncClassHud;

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
      por_anna: 'assets/v2/por_anna.png',
      por_monument: 'assets/v2/por_monument.png',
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
    var inSafeTown = (E.mode === 'town' || E.mode === 'gather');
    var inPlay = (E.mode === 'town' || E.mode === 'dungeon' || E.mode === 'gather' || E.mode === 'training') && !gachaOn && !storyOn;
    var showHudShell = (E.mode === 'town' || E.mode === 'dungeon' || E.mode === 'gather' || E.mode === 'training' || E.mode === 'clear' || E.mode === 'dead' || E.mode === 'abyss_rest') && !gachaOn && !storyOn;
    var hudEl = $('v2Hud');
    hudEl.classList.toggle('on', showHudShell);
    hudEl.classList.toggle('town-hud', inSafeTown);
    var atkLbl = $('btnAtk') && $('btnAtk').querySelector('.coin-lbl');
    if (atkLbl) {
      var clsCur = D.classes[E.classId] || D.classes.phainon;
      var atkSkill = clsCur.skills[0];
      atkLbl.textContent = inSafeTown ? '交互' : (atkSkill ? atkSkill.label : '普攻');
    }
    $('v2Controls').style.display = inPlay ? '' : 'none';
    $('v2Title').classList.toggle('on', E.mode === 'title' && !storyOn && !isModalOpen());
    if (E.mode === 'title') syncTitleButtons();

    // 奥赫玛扩建区段快捷条（仅在主城自由漫步时呈现）
    var zbar = $('v2TownBar');
    if (zbar) {
      var showZ = (E.mode === 'town' && !isModalOpen() && !storyOn && !gachaOn && !E.activeDialog);
      zbar.classList.toggle('on', showZ);
      if (showZ) {
        zbar.querySelectorAll('[data-tzone]').forEach(function (b) {
          b.classList.toggle('on', b.getAttribute('data-tzone') === E.townZoneId);
        });
      }
    }

    // 演武训练场统计与控制条
    var trBar = $('v2TrainBar');
    if (trBar) {
      var showTr = (E.mode === 'training' && !isModalOpen() && !storyOn && !gachaOn);
      trBar.classList.toggle('on', showTr);
    }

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

    // 区域铭牌（无尽深渊显示个人最高纪录！）
    if (E.mode === 'town') {
      var tz = E.getTownZone ? E.getTownZone() : D.town;
      $('hudZone').textContent = E.nearNpc ? (E.nearNpc.name + ' · 可交互') : tz.name;
    } else if (E.mode === 'gather') {
      $('hudZone').textContent = (VG.gather && VG.gather.nearNode) ? ('溪畔采药区 · 可采 ' + VG.gather.nearNode.name) : '哀丽秘榭 · 溪畔采药区';
    } else if (E.mode === 'training') {
      $('hudZone').textContent = '奥赫玛演武场 · 训练木桩';
    } else if (E.mode === 'clear') {
      $('hudZone').textContent = (E.dungeon ? E.dungeon.name : '副本') + ' · 已通关';
    } else if (E.mode === 'abyss_rest') {
      $('hudZone').textContent = '极境深渊 · 第 ' + (VG.abyss ? VG.abyss.floor : 5) + ' 层休整营地';
    } else if (E.mode === 'dungeon' && E.dungeonId === 'endless_abyss' && VG.abyss) {
      var rec = VG.abyss.getRecord ? VG.abyss.getRecord(E.classId) : null;
      var best = rec ? rec.bestFloor : 0;
      $('hudZone').textContent = '极境深渊 · 第' + VG.abyss.floor + '层 ｜ 纪录:' + best + '层';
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
    var B = VG.balance;
    var cards = ids.map(function (id) {
      var d = D.dungeons[id];
      var df = B && B.DUNGEON_DIFFICULTY[id];
      var recTag = df ? (' · ' + df.label) : '';
      return '<div class="dng-card">' +
        '<div><b>' + d.name + '</b><div class="dng-tag">' + d.tag + recTag + ' · 通关奖 6000 金币 · 限 3 次药水</div></div>' +
        '<button type="button" class="myth-btn primary small" data-dng="' + id + '">出征</button>' +
      '</div>';
    }).join('');
    var tickets = (VG.v11 && VG.v11.s && VG.v11.s.items.abyss_ticket) || 0;
    var rec = (VG.abyss && VG.abyss.getRecord) ? VG.abyss.getRecord(E.classId) : null;
    var abyssCard = '<div class="dng-card abyss">' +
      '<div><b>🌀 无尽极境深渊（个人纪录：' + (rec ? ('第 ' + rec.bestFloor + ' 层') : '暂无') + '）</b>' +
      '<div class="dng-tag">消耗 1 张深渊挑战券（当前 ' + tickets + ' 张） · 每 5 层 Boss + 休整营地 · 整次限 3 次药水</div></div>' +
      '<button type="button" class="myth-btn primary small" id="dngStartAbyss"' + (tickets < 1 ? ' disabled' : '') + '>开启深渊</button>' +
    '</div>';
    var gatherCard = '<div class="dng-card safe">' +
      '<div><b>🌿 哀丽秘榭 · 溪畔采药区（平安安全区）</b>' +
      '<div class="dng-tag">零敌对怪物 · 采止血草 / 夜露花 / 蜜麦 / 星辉苔 / 树根石缝黎明秘银</div></div>' +
      '<button type="button" class="myth-btn ghost small" id="dngGoGather">前往采药</button>' +
    '</div>';
    openCustomModal('选择出征副本（整本共享 3 次药水）', '<div class="dng-list">' + cards + abyssCard + gatherCard + '</div>', function () {
      var btns = $('v2ModalBody').querySelectorAll('[data-dng]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].onclick = function () {
          var id = this.getAttribute('data-dng');
          closeModal(true);
          E.startDungeon(id, 0);
        };
      }
      if ($('dngStartAbyss')) $('dngStartAbyss').onclick = function () { closeModal(true); E.startAbyssRun(); };
      if ($('dngGoGather')) $('dngGoGather').onclick = function () { closeModal(true); E.enterGather(); };
    });
  }

  function renderAbyssRecordsModal() {
    var s = VG.v11.s;
    var recs = s.abyssRecords || {};
    var rows = ['phainon', 'castorice', 'hyacine', 'anaxa'].map(function (cid) {
      var nm = (D.classes[cid] && D.classes[cid].name) || cid;
      var r = recs[cid];
      if (!r) return '<div class="dng-card"><div><b>' + nm + '</b><div class="dng-tag">尚未踏入极境深渊</div></div><span class="au-lim">—</span></div>';
      return '<div class="dng-card abyss"><div><b>' + nm + ' · ' + (r.playerName || '旅人') + '</b>' +
        '<div class="dng-tag">武器：' + r.weaponName + ' +' + (r.weaponPlus || 0) + ' · 用时 ' + r.duration + 's · ' + (r.date || '') + '</div></div>' +
        '<b class="rec-floor">第 ' + r.bestFloor + ' 层</b></div>';
    }).join('');
    openCustomModal('深渊挑战纪念碑 · 个人最高纪录', '<div class="dng-list">' + rows + '</div>' +
      '<div class="dlg-actions" style="justify-content:center;margin-top:10px;">' +
        '<button type="button" class="myth-btn primary" id="recGoAbyss">前往无尽深渊（券 ' + ((s.items.abyss_ticket) || 0) + '）</button>' +
      '</div>', function () {
        if ($('recGoAbyss')) $('recGoAbyss').onclick = function () { closeModal(true); E.startAbyssRun(); };
      });
  }

  function showAbyssRestModal() {
    var fl = VG.abyss.floor;
    var bag = VG.abyss.bag;
    var rec = VG.abyss.getRecord ? VG.abyss.getRecord(E.classId) : null;
    openCustomModal('极境休整营地 · 已征服第 ' + fl + ' 层！', '' +
      '<div class="v2-stats">' +
        '<div class="v2-stat">已恢复生命 <b>+40%</b></div>' +
        '<div class="v2-stat">剩余药水 <b>' + E.run.potionsLeft + '/3</b></div>' +
        '<div class="v2-stat">个人最高 <b>第 ' + (rec ? rec.bestFloor : fl) + ' 层</b></div>' +
        '<div class="v2-stat">累计金币 <b>+' + bag.gold + '</b></div>' +
        '<div class="v2-stat">黑潮晶屑 <b>+' + bag.shards + '</b></div>' +
        '<div class="v2-stat">深渊蚀核/秘银 <b>+' + bag.cores + '/' + bag.mithril + '</b></div>' +
      '</div>' +
      '<div class="bag-ult-tip">休整不刷新药水次数与免费奥义试用。累计掉落装备：' + (bag.gears.length ? bag.gears.map(function (g) { return g.name; }).join('、') : '无') + '</div>' +
      '<div class="dlg-actions" style="justify-content:center;flex-wrap:wrap;margin-top:12px;">' +
        '<button type="button" class="myth-btn primary" id="abNext">继续挑战第 ' + (fl + 1) + ' 层</button>' +
        '<button type="button" class="myth-btn" id="abBag">打开背包整理</button>' +
        '<button type="button" class="myth-btn ghost" id="abCashOut">见好就收 · 结算退出</button>' +
      '</div>', function () {
        $('abNext').onclick = function () { closeModal(true); E.enterAbyssFloor(fl + 1); };
        $('abBag').onclick = function () { renderUpgradedBag(function () { showAbyssRestModal(); }); };
        $('abCashOut').onclick = function () {
          var out = VG.abyss.settle();
          closeModal(true);
          if (out) toast('深渊结算完成：+' + out.gold + ' 金币 · +' + out.shards + ' 晶屑 · +' + out.cores + ' 蚀核', 2800, 'jade');
          E.enterTown('expedition', 790);
        };
      }, { locked: true, guardMs: 420 });
  }

  function renderUpgradedBag(onBack) {
    var s = VG.v11.s;
    VG.v11.sanitizeEquippedWeapon(E.classId);
    if (VG.v11.migrateArmors) VG.v11.migrateArmors(s);
    var cls = D.classes[E.classId] || D.classes.phainon;
    var B = VG.balance;
    var st = B.computePlayerStats(s, E.classId);

    var wHtml = Object.keys(s.weapons).map(function (k) {
      var w = VG.v11.normalizeWeapon(s.weapons[k]);
      var eq = s.equippedId === k;
      var chk = VG.v11.canEquipWeapon(w, E.classId);
      var star = w.rarity >= 5 ? '★5专武' : (w.rarity >= 4.5 ? '★粉装' : (w.rarity >= 4 ? '★4' : '★3'));
      var wAtk = Math.round(B.getWeaponBaseAtk(w, w.classId) * B.getWeaponMul(w.plus || 0));
      var mismatch = !chk.ok
        ? '<em class="bag-mismatch">【当前职业无法装备】<br>【适用职业：' + chk.reqClassName + '】</em>'
        : '';
      return '<div class="bag-item r' + Math.floor(w.rarity) + (eq ? ' eq' : '') + (!chk.ok ? ' locked-cls' : '') + '">' +
        '<div><b>' + w.name + (w.plus ? ' +' + w.plus : '') + '</b>' +
        '<span>' + star + ' · ' + chk.weaponTypeName + ' · 攻' + B.formatNum(wAtk) + ' · 精' + (w.refine || 1) + '</span>' +
        mismatch + '</div>' +
        '<button type="button" class="myth-btn small ' + (eq || !chk.ok ? 'ghost' : 'primary') + '" data-eqw="' + k + '"' + (eq || !chk.ok ? ' disabled' : '') + '>' + (eq ? '已装备' : (chk.ok ? '装备' : '无法装备')) + '</button>' +
      '</div>';
    }).join('');

    var aMap = s.armors || {};
    var aKeys = Object.keys(aMap).sort(function (a, b) {
      var sa = B.ARMOR_SLOTS.indexOf(aMap[a].slot || 'body');
      var sb = B.ARMOR_SLOTS.indexOf(aMap[b].slot || 'body');
      return sa - sb || (aMap[b].rarity || 0) - (aMap[a].rarity || 0);
    });
    var aHtml = aKeys.map(function (k) {
      var a = aMap[k];
      var eq = VG.v11.isArmorEquipped ? VG.v11.isArmorEquipped(k) : (s.equippedArmorId === k);
      var ps = B.getArmorPieceStats(a);
      var sName = B.SLOT_NAMES[a.slot] || '防具';
      return '<div class="bag-item' + (a.rarity >= 5 ? ' r5' : a.rarity >= 4.5 ? ' r5' : (a.rarity >= 4 ? ' r4' : '')) + (eq ? ' eq' : '') + '">' +
        '<div><b>[' + sName + '] ' + a.name + (a.plus ? ' +' + a.plus : '') + '</b><span>生命+' + ps.maxHp + ' · 防+' + ps.def + (ps.crit ? (' · 暴+' + Math.round(ps.crit * 100) + '%') : '') + '</span></div>' +
        '<button type="button" class="myth-btn small ' + (eq ? 'ghost' : 'primary') + '" data-eqa="' + k + '"' + (eq ? ' disabled' : '') + '>' + (eq ? '已穿戴' : '穿戴') + '</button>' +
      '</div>';
    }).join('');

    var mHtml = Object.keys(B.MAT_DEFS).map(function (mk) {
      var md = B.MAT_DEFS[mk];
      var hv = (s.mats && s.mats[mk]) || 0;
      return '<div class="bag-item"><div><b>' + md.icon + ' ' + md.name + ' ×' + hv + '</b><span>' + md.desc + ' · 回收价 ' + md.recyclePrice + '</span></div></div>';
    }).join('');

    var sigOk = E.hasSigEquipped();
    openCustomModal('装备与行囊 · ' + cls.name + '（仅限' + (D.WEAPON_TYPES[cls.weaponKey] || '专属武器') + '）', '' +
      (onBack ? '<div style="margin-bottom:8px"><button type="button" class="myth-btn primary small" id="bagBackBtn">← 返回休整营地</button></div>' : '') +
      '<div class="v2-status-strip">' +
        '<span>攻击：<b>' + B.formatNum(st.atk) + '</b>(武器' + Math.round(st.wpShare * 100) + '%)</span>' +
        '<span>生命：<b>' + B.formatNum(st.maxHp) + '</b></span>' +
        '<span>防御：<b>' + st.def + '</b>(减伤' + Math.round(st.mitigation * 100) + '%)</span>' +
        '<span>有效生命：<b>' + B.formatNum(st.ehp) + '</b></span>' +
        '<span>暴击：<b>' + Math.round(st.crit * 100) + '%</b></span>' +
        '<span>保护券：<b>' + ((s.items.protect_charm) || 0) + '</b></span>' +
      '</div>' +
      '<div class="bag-ult-tip">' + (sigOk ? '✦ 当前已装备本职业专武，已解锁【奥义】怒气冷却循环！' : '※ 未装备本职业专武，每副本仅可免费试用 1 次奥义。前往【神兵祭坛】祈愿获取专武。') + '</div>' +
      '<div class="bag-sec">武器库</div><div class="bag-grid">' + wHtml + '</div>' +
      '<div class="bag-sec">防具（头饰 / 上衣 / 下装 / 鞋子 · 可在铁砧强化）</div><div class="bag-grid">' + aHtml + '</div>' +
      '<div class="bag-sec">材料与草药</div><div class="bag-grid">' + mHtml + '</div>', function () {
        if ($('bagBackBtn') && onBack) $('bagBackBtn').onclick = onBack;
        var wb = $('v2ModalBody').querySelectorAll('[data-eqw]');
        for (var i = 0; i < wb.length; i++) {
          wb[i].onclick = function () {
            var res = VG.v11.equipWeapon(this.getAttribute('data-eqw'));
            toast(res.msg, 2000, res.ok ? 'jade' : 'pink');
            syncClassHud();
            renderUpgradedBag(onBack);
          };
        }
        var ab = $('v2ModalBody').querySelectorAll('[data-eqa]');
        for (var j = 0; j < ab.length; j++) {
          ab[j].onclick = function () {
            var r = VG.v11.equipArmor(this.getAttribute('data-eqa'));
            toast(r.msg, 1800, 'jade');
            renderUpgradedBag(onBack);
          };
        }
      });
  }

  VG.closeModalForce = function () { closeModal(true); };
  VG.openCharPanelModal = function () {
    if (!VG.charPanel) return;
    E.paused = true; releaseRockerSafe(); E.clearInputs(); modalLocked = false;
    $('v2ModalBg').classList.remove('locked', 'guard');
    $('v2ModalTitle').textContent = '人物属性与装备面板 · ' + ((D.classes[E.classId] && D.classes[E.classId].name) || '');
    $('v2ModalBody').innerHTML = '';
    var host = $('v2V11Host'); host.innerHTML = '';
    $('v2ModalBg').classList.add('on');
    VG.charPanel.render(host);
  };
  VG.openAuctionForMaterial = function (matId, missingQty, returnCtx) {
    E.paused = true; releaseRockerSafe(); E.clearInputs(); modalLocked = false;
    $('v2ModalBg').classList.remove('locked', 'guard');
    $('v2ModalTitle').textContent = '迷迷拍卖行 · 缺料补货';
    $('v2ModalBody').innerHTML = '';
    var host = $('v2V11Host'); host.innerHTML = '';
    $('v2ModalBg').classList.add('on');
    VG.auctionUI.openForMaterial(host, matId, missingQty, returnCtx);
  };
  VG.openAnvilWithState = function (saved) {
    E.paused = true; releaseRockerSafe(); E.clearInputs(); modalLocked = false;
    $('v2ModalBg').classList.remove('locked', 'guard');
    $('v2ModalTitle').textContent = '奥赫玛铁砧工坊 · 武器与防具强化';
    $('v2ModalBody').innerHTML = '';
    var host = $('v2V11Host'); host.innerHTML = '';
    $('v2ModalBg').classList.add('on');
    VG.anvilUI.render(host, { restore: saved });
  };

  function openV11Section(section, title) {
    if (section === 'gacha_scene' || section === 'gacha') {
      closeModal(true);
      E.paused = true; releaseRockerSafe(); E.clearInputs();
      VG.gachaScene.show(function () { syncClassHud(); });
      return;
    }
    if (section === 'dungeons') { renderDungeonSelect(); return; }
    if (section === 'bag') { renderUpgradedBag(); return; }
    if (section === 'charpanel' && VG.charPanel) { VG.charPanel.open(); return; }
    if (section === 'training') { closeModal(true); E.enterTraining(); return; }
    if (section === 'gather') { closeModal(true); E.enterGather(); return; }
    if (section === 'gather_info') {
      toast('采药图鉴：止血草 / 黄金蜜麦 / 夜露花 / 星辉苔 / 深处树根石缝概率出黎明秘银！', 3200, 'jade');
      return;
    }
    if (section === 'abyss_enter') { closeModal(true); E.startAbyssRun(); return; }
    if (section === 'abyss_records') { renderAbyssRecordsModal(); return; }
    if (section === 'anvil' && VG.anvilUI) { VG.openAnvilWithState(null); return; }
    if (section === 'auction' && VG.auctionUI) {
      E.paused = true; releaseRockerSafe(); E.clearInputs(); modalLocked = false;
      $('v2ModalBg').classList.remove('locked', 'guard');
      $('v2ModalTitle').textContent = '迷迷拍卖行 · 跨城系统寄售';
      $('v2ModalBody').innerHTML = '';
      var ahost = $('v2V11Host'); ahost.innerHTML = '';
      $('v2ModalBg').classList.add('on');
      VG.auctionUI.render(ahost);
      return;
    }
    if (section === 'recycle' && VG.recycleUI) {
      E.paused = true; releaseRockerSafe(); E.clearInputs(); modalLocked = false;
      $('v2ModalBg').classList.remove('locked', 'guard');
      $('v2ModalTitle').textContent = '奥赫玛 · 物资回收处';
      $('v2ModalBody').innerHTML = '';
      var rhost = $('v2V11Host'); rhost.innerHTML = '';
      $('v2ModalBg').classList.add('on');
      VG.recycleUI.render(rhost);
      return;
    }
    if (section === 'forum' && VG.forumUI) {
      E.paused = true; releaseRockerSafe(); E.clearInputs(); modalLocked = false;
      $('v2ModalBg').classList.remove('locked', 'guard');
      $('v2ModalTitle').textContent = '梦叶论坛 · 千夜浮梦叶';
      $('v2ModalBody').innerHTML = '';
      var fhost = $('v2V11Host'); fhost.innerHTML = '';
      $('v2ModalBg').classList.add('on');
      VG.forumUI.render(fhost);
      return;
    }
    if (!VG.v11ui) { toast('外围系统模块未加载', 1800, 'pink'); return; }
    E.paused = true; releaseRockerSafe(); E.clearInputs(); modalLocked = false;
    $('v2ModalBg').classList.remove('locked', 'guard');
    $('v2ModalTitle').textContent = title || '奥赫玛工坊';
    $('v2ModalBody').innerHTML = '';
    var host = $('v2V11Host'); host.innerHTML = '';
    $('v2ModalBg').classList.add('on');
    if (section === 'shop') VG.v11ui.renderShop(host);
    else if (section === 'board') VG.v11ui.renderBoard(host);
    else VG.v11ui.buildOkhemaHub(host);
  }

  function triggerDialogAction() {
    var n = E.activeDialog;
    if (!n) return;
    E.closeDialog();
    openV11Section(n.action, n.name);
  }

  /* 四分类古典神话暂停菜单：冒险 / 旅人 / 奥赫玛 / 系统设置 */
  function openMenuModal() {
    var s = (VG.v11 && VG.v11.s) || { coins: 0, photo: 100, fatigue: 100, reviveCoins: 0, items: {}, settings: {} };
    var bp = (VG.bgm && VG.bgm.getPrefs) ? VG.bgm.getPrefs() : { bgmOn: true, bgmVol: 0.45, sfxOn: true, sfxVol: 0.85 };
    var vfxQ = (s.settings && s.settings.vfxQuality) || E.vfxQuality || 'high';
    var inDungeonOrClear = (E.mode === 'dungeon' || E.mode === 'clear' || E.mode === 'dead' || E.mode === 'abyss_rest');
    var menuTab = openMenuModal._tab || 'adv';

    var body = '' +
      '<div class="v2-status-strip">' +
        '<span>旅人：<b>' + (s.playerName || '旅人') + '</b></span>' +
        '<span>金币：<b>' + (VG.balance ? VG.balance.formatNum(s.coins || 0) : (s.coins || 0)) + '</b></span>' +
        '<span>复活币：<b>' + (s.reviveCoins || 0) + '</b></span>' +
        '<span>深渊券：<b>' + ((s.items && s.items.abyss_ticket) || 0) + '</b></span>' +
        '<span>保护券：<b>' + ((s.items && s.items.protect_charm) || 0) + '</b></span>' +
      '</div>' +
      '<div class="pm-tabs">' +
        '<button type="button" class="pm-tab' + (menuTab === 'adv' ? ' on' : '') + '" data-pmtab="adv">⚔ 冒险</button>' +
        '<button type="button" class="pm-tab' + (menuTab === 'hero' ? ' on' : '') + '" data-pmtab="hero">◈ 旅人</button>' +
        '<button type="button" class="pm-tab' + (menuTab === 'city' ? ' on' : '') + '" data-pmtab="city">🏛 奥赫玛</button>' +
        '<button type="button" class="pm-tab' + (menuTab === 'sys' ? ' on' : '') + '" data-pmtab="sys">⚙ 系统设置</button>' +
      '</div>';

    if (menuTab === 'adv') {
      body += '<div class="v2-menu-grid">' +
        '<button class="v2-menu-btn primary" data-act="resume">▸ ' + (E.mode === 'clear' ? '查看通关结算' : E.mode === 'abyss_rest' ? '返回休整营地' : '继续游玩') + '</button>' +
        (isOnboarded() ? '<button class="v2-menu-btn" data-act="dungeons">⚔ 出征普通副本</button>' : '<button class="v2-menu-btn" data-act="retry_tut">重开新手试炼</button>') +
        (isOnboarded() ? '<button class="v2-menu-btn" data-act="abyss_enter">🌀 无尽极境深渊</button>' : '') +
        (isOnboarded() ? '<button class="v2-menu-btn" data-act="gather">🌿 溪畔采药安全区</button>' : '') +
        (inDungeonOrClear && isOnboarded() ? '<button class="v2-menu-btn warn" data-act="safe_exit">↩ 安全退出副本</button>' : '') +
      '</div>';
    } else if (menuTab === 'hero') {
      body += '<div class="v2-menu-grid">' +
        '<button class="v2-menu-btn primary" data-act="charpanel">◈ 人物属性与装备</button>' +
        '<button class="v2-menu-btn" data-act="bag">🎒 装备与行囊</button>' +
        '<button class="v2-menu-btn" data-act="switch_cls">⇄ 切换职业</button>' +
        '<button class="v2-menu-btn" data-act="training">🎯 演武训练场</button>' +
        '<button class="v2-menu-btn" data-act="abyss_records">☍ 深渊挑战记录</button>' +
        '<button class="v2-menu-btn" data-act="anvil">⚒ 强化武器/防具</button>' +
      '</div>';
    } else if (menuTab === 'city') {
      body += '<div class="v2-menu-grid">' +
        (isOnboarded() ? '<button class="v2-menu-btn primary" data-act="town">🏛 返回中央广场</button>' : '') +
        '<button class="v2-menu-btn" data-act="anvil">⚒ 奥赫玛铁砧</button>' +
        '<button class="v2-menu-btn" data-act="gacha_scene">✦ 神兵祭坛祈愿</button>' +
        '<button class="v2-menu-btn" data-act="auction">⚖ 迷迷拍卖行</button>' +
        '<button class="v2-menu-btn" data-act="shop">🛒 奇美拉杂货摊</button>' +
        '<button class="v2-menu-btn" data-act="recycle">♻ 物资回收处</button>' +
        '<button class="v2-menu-btn" data-act="forum">✎ 梦叶论坛</button>' +
        (isOnboarded() ? '<button class="v2-menu-btn" data-act="treehouse">❀ 回访树屋</button>' : '') +
      '</div>';
    } else {
      body += '<div class="pm-settings">' +
        '<div class="pm-set-row"><span>背景音乐（BGM）</span><button type="button" class="myth-btn small ' + (bp.bgmOn ? 'primary' : 'ghost') + '" id="pmBgmTog">' + (bp.bgmOn ? '开' : '关') + '</button><input type="range" id="pmBgmVol" min="0" max="100" value="' + Math.round(bp.bgmVol * 100) + '"></div>' +
        '<div class="pm-set-row"><span>战斗音效（SFX）</span><button type="button" class="myth-btn small ' + (bp.sfxOn ? 'primary' : 'ghost') + '" id="pmSfxTog">' + (bp.sfxOn ? '开' : '关') + '</button><input type="range" id="pmSfxVol" min="0" max="100" value="' + Math.round(bp.sfxVol * 100) + '"></div>' +
        '<div class="pm-set-row"><span>特效画质</span><div class="pm-qbtns">' +
          '<button type="button" class="myth-btn tiny ' + (vfxQ === 'high' ? 'primary' : 'ghost') + '" data-vfxq="high">高</button>' +
          '<button type="button" class="myth-btn tiny ' + (vfxQ === 'med' ? 'primary' : 'ghost') + '" data-vfxq="med">标准</button>' +
          '<button type="button" class="myth-btn tiny ' + (vfxQ === 'low' ? 'primary' : 'ghost') + '" data-vfxq="low">轻量</button>' +
        '</div></div>' +
        '<div class="pm-set-row"><span>显示与屏幕</span><div class="pm-qbtns">' +
          '<button type="button" class="myth-btn small ghost" data-act="dmg">伤害数字：' + (E.showDmgNums ? '开' : '关') + '</button>' +
          '<button type="button" class="myth-btn small ghost" data-act="fs">切换全屏</button>' +
        '</div></div>' +
        '<details class="pm-danger"><summary>▸ 危险区域：存档管理</summary>' +
          '<p>重置后将清空当前浏览器本地全部进度与装备（复活币重设为 10 枚）。</p>' +
          '<button type="button" class="myth-btn small warn" data-act="reset_save">清空存档并重新开始</button>' +
        '</details>' +
      '</div>';
    }

    openCustomModal('暂停与菜单 · 千夜浮梦叶', body, function () {
      $('v2ModalBody').querySelectorAll('[data-pmtab]').forEach(function (t) {
        t.onclick = function () { openMenuModal._tab = this.getAttribute('data-pmtab'); openMenuModal(); };
      });
      if ($('pmBgmTog')) $('pmBgmTog').onclick = function () {
        var on = !(VG.bgm && VG.bgm.getPrefs().bgmOn);
        VG.bgm && VG.bgm.setBgmOn(on);
        openMenuModal();
      };
      if ($('pmBgmVol')) $('pmBgmVol').oninput = function () { VG.bgm && VG.bgm.setBgmVol(this.value / 100); };
      if ($('pmSfxTog')) $('pmSfxTog').onclick = function () {
        var on = !(VG.bgm && VG.bgm.getPrefs().sfxOn);
        VG.bgm && VG.bgm.setSfxOn(on);
        openMenuModal();
      };
      if ($('pmSfxVol')) $('pmSfxVol').oninput = function () { VG.bgm && VG.bgm.setSfxVol(this.value / 100); };
      $('v2ModalBody').querySelectorAll('[data-vfxq]').forEach(function (qBtn) {
        qBtn.onclick = function () {
          var q = this.getAttribute('data-vfxq');
          E.vfxQuality = q;
          if (VG.v11 && VG.v11.s) {
            if (!VG.v11.s.settings) VG.v11.s.settings = {};
            VG.v11.s.settings.vfxQuality = q; VG.v11.save();
          }
          toast('特效画质已切换为：' + (q === 'high' ? '高' : q === 'med' ? '标准' : '轻量'), 1400, 'jade');
          openMenuModal();
        };
      });

      var btns = $('v2ModalBody').querySelectorAll('[data-act]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].addEventListener('click', function () {
          var a = this.getAttribute('data-act');
          if (a === 'resume') {
            if (E.mode === 'clear' && lastClearSummary) showClearModal(lastClearSummary);
            else if (E.mode === 'abyss_rest') showAbyssRestModal();
            else closeModal(true);
          } else if (a === 'safe_exit') {
            if (VG.abyss && VG.abyss.active) VG.abyss.settle();
            E.clearPendingState(); closeModal(true); E.enterTown('expedition', 790);
          } else if (a === 'town') {
            E.clearPendingState(); closeModal(true); E.enterTown('plaza');
          } else if (a === 'retry_tut') {
            E.clearPendingState(); closeModal(true); E.startDungeon('tutorial_forest', 0);
          } else if (a === 'switch_cls') { closeModal(true); VG.story.showClassSelect(true); }
          else if (a === 'treehouse') { closeModal(true); VG.story.showEmptyTreehouse(function () { E.enterTown('plaza'); }); }
          else if (a === 'dmg') {
            E.showDmgNums = !E.showDmgNums;
            if (VG.v11 && VG.v11.s && VG.v11.s.settings) { VG.v11.s.settings.showDmgNums = E.showDmgNums; VG.v11.save(); }
            this.textContent = '伤害数字：' + (E.showDmgNums ? '开' : '关');
          } else if (a === 'fs') toggleFullscreen();
          else if (a === 'reset_save') {
            if (window.confirm('第一次确认：清空当前本地全部存档？') && window.confirm('第二次确认：操作不可撤销，确定清空并从头开始？')) {
              try { localStorage.removeItem('valoros.save.v11'); } catch (e) {}
              location.reload();
            }
          } else openV11Section(a, this.textContent);
        });
      }
    });
  }

  function onEngineState(mode) {
    if (mode === 'abyss_rest') {
      showAbyssRestModal();
    } else if (mode === 'clear') {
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
      var inAbyss = (E.dungeonId === 'endless_abyss' && VG.abyss);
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
          '<button class="myth-btn" id="deadRetry" type="button">' + (inAbyss ? '结算并重新开启深渊' : '重新挑战本副本') + '</button>' +
          (isOnboarded() ? '<button class="myth-btn ghost" id="deadTown" type="button">' + (inAbyss ? '放弃挑战 · 结算并返回奥赫玛' : '返回奥赫玛') + '</button>' : '') +
        '</div>', function () {
          $('deadRevive').onclick = function () {
            if (revCnt <= 0) return;
            runDeadOnce(function () { E.revive(); });
          };
          $('deadRetry').onclick = function () {
            runDeadOnce(function () {
              E.clearPendingState();
              if (inAbyss) {
                var out = VG.abyss.settle();
                if (out && out.gold) toast('已结算上轮深渊：+' + out.gold + ' 金币 · +' + out.shards + ' 晶屑', 2400, 'jade');
                var rr = E.startAbyssRun();
                if (!rr || !rr.ok) E.enterTown('expedition', 790);
              } else {
                E.startDungeon(E.dungeonId, 0);
              }
            });
          };
          if ($('deadTown')) $('deadTown').onclick = function () {
            runDeadOnce(function () {
              E.clearPendingState();
              if (inAbyss) {
                var out2 = VG.abyss.settle();
                if (out2) toast('深渊已结算：+' + out2.gold + ' 金币 · +' + out2.shards + ' 晶屑 · +' + out2.cores + ' 蚀核', 2600, 'jade');
                E.enterTown('expedition', 790);
              } else {
                E.enterTown();
              }
            });
          };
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
    if ($('gcTargetHy')) $('gcTargetHy').onclick = function () { VG.v11.s.gacha.targetId = 'w_hyacine'; VG.v11.save(); VG.gachaScene.syncUI(); };
    if ($('gcTargetAn')) $('gcTargetAn').onclick = function () { VG.v11.s.gacha.targetId = 'w_anaxa'; VG.v11.save(); VG.gachaScene.syncUI(); };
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
    if ($('hudCharBtn')) {
      $('hudCharBtn').onclick = function () {
        if (VG.gachaScene && VG.gachaScene.open) return;
        if (VG.story && VG.story.active) return;
        if (VG.charPanel) VG.charPanel.open();
      };
      $('hudCharBtn').onkeydown = function (ev) {
        if (ev.code === 'Enter' || ev.code === 'Space') { ev.preventDefault(); this.click(); }
      };
    }
    if ($('v2TownQuick')) {
      $('v2TownQuick').querySelectorAll('[data-tq]').forEach(function (qb) {
        qb.onclick = function () {
          var act = this.getAttribute('data-tq');
          openV11Section(act, this.textContent);
        };
      });
    }
    if ($('trResetDummy')) $('trResetDummy').onclick = function () { VG.training && VG.training.resetDummy(); };
    if ($('trResetStats')) $('trResetStats').onclick = function () { VG.training && VG.training.resetStats(); };
    if ($('trMaxUlt')) $('trMaxUlt').onclick = function () { VG.training && VG.training.maxRageAndResetCd(); };
    if ($('trBackTown')) $('trBackTown').onclick = function () { E.enterTown('expedition', 615); };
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

    // 点击城镇 NPC / 采药节点 / 副本开启的传送门直接交互
    canvas.addEventListener('pointerdown', function (ev) {
      if (E.activeDialog || isModalOpen() || (VG.gachaScene && VG.gachaScene.open)) return;
      var pt = toLocalXY(canvas, ev.clientX, ev.clientY);
      var worldX = (pt.x / Math.max(1, pt.w)) * E.viewW + E.camX;
      if (E.mode === 'town') {
        var tz = E.getTownZone ? E.getTownZone() : D.town;
        if (tz.portalX && Math.abs(worldX - tz.portalX) < 58) { renderDungeonSelect(); return; }
        if (tz.leftGate && Math.abs(worldX - tz.leftGate.x) < 46) {
          var tl = D.townZones[tz.leftGate.to];
          E.enterTown(tz.leftGate.to, tl && tl.rightGate ? tl.rightGate.x - 78 : tl.width - 260); return;
        }
        if (tz.rightGate && Math.abs(worldX - tz.rightGate.x) < 46) {
          var tr = D.townZones[tz.rightGate.to];
          E.enterTown(tz.rightGate.to, tr && tr.leftGate ? tr.leftGate.x + 78 : 220); return;
        }
        if (tz.fountainX && Math.abs(worldX - tz.fountainX) < 70) {
          toast('喷泉的水冰冰凉凉的，带着一丝清甜麦香♪', 2000, 'jade'); return;
        }
        var tnpcs = tz.npcs || [];
        for (var i = 0; i < tnpcs.length; i++) {
          var n = tnpcs[i];
          if (Math.abs(worldX - n.x) < 62) { E.openNpcDialog(n); return; }
        }
      } else if (E.mode === 'gather' && VG.gather) {
        if (Math.abs(worldX - VG.gather.exitX) < 46) { E.enterTown('expedition', 430); return; }
        if (Math.abs(worldX - VG.gather.anna.x) < 52) { E.openNpcDialog(VG.gather.anna); return; }
        for (var gi = 0; gi < VG.gather.nodes.length; gi++) {
          var nd = VG.gather.nodes[gi];
          if (nd.cd <= 0 && Math.abs(worldX - nd.x) < 42 && Math.abs(E.P.x - nd.x) < 120) {
            VG.gather.startGather(nd); return;
          }
        }
      } else if (E.mode === 'dungeon' && E.portalOpen && E.room && !E.room.isBossRoom) {
        if (Math.abs(worldX - E.room.portalX) < 60) {
          if (E.dungeonId === 'endless_abyss' && VG.abyss) E.enterAbyssFloor(VG.abyss.floor + 1);
          else E.startDungeon(E.dungeonId, E.roomIdx + 1);
        }
      }
    });

    // 绑定奥赫玛 3 区快捷传送条 + 采药区 + 演武训练场
    if ($('v2TownBar')) {
      $('v2TownBar').querySelectorAll('[data-tzone]').forEach(function (btn) {
        btn.onclick = function () {
          var zid = this.getAttribute('data-tzone');
          if (zid === 'gather') E.enterGather();
          else if (zid === 'training') E.enterTraining();
          else E.enterTown(zid);
        };
      });
    }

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
