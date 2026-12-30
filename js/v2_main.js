/* 《翁法罗斯战记 2.1》主控入口：
 * - 手机横屏优先 + 竖屏封面引导 + 全屏横屏锁定 + CSS 90° 模拟横屏与触控坐标映射
 * - 动态 16:9 ~ 20:9 画布视口宽度（消除超宽屏黑边）
 * - 一体式横移控制条（滑动换向 + 自动奔跑 + 下滑下台阶/坠击）+ 独立药水 + 6 铸币弧形按键
 * - 键盘模式自动隐藏触控按钮；无缝复用原版 v11 系统与存档
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var E = VG.v2;
  var A2 = VG.v2assets;
  var D = VG.v2data;

  var canvas, ctx;
  var rafId = 0, lastT = 0;
  var toastTimer = null;
  var forceRot = false;
  var gatePassed = false;
  var rockerPtr = null;
  var rockerStartY = 0;
  var rockerDir = 0;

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

  /* 兼容旧 v11 模块 */
  VG.save = VG.save || {
    classId: 'phainon', badges: {},
    hasBadge: function (id) { return !!this.badges[id]; },
    addBadge: function (id) { this.badges[id] = true; },
    load: function () {}, save: function () {}
  };
  VG.game = VG.game || {
    manifest: window.__VG_MANIFEST__ || null,
    enter: function (scene) { closeModal(); if (scene === 'combat') E.startForest(0); else E.enterTown(); }
  };
  VG.fx = VG.fx || { flashScreen: function () {}, shakeScreen: function () {}, startDemo: function () {} };

  /* ---------------- 横屏锁定 + CSS 90° 模拟横屏 ---------------- */
  function isTouchPortrait() {
    var isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    return isTouch && window.innerWidth < window.innerHeight;
  }

  function applyLayoutSize() {
    var rawW = forceRot ? window.innerHeight : window.innerWidth;
    var rawH = forceRot ? window.innerWidth : window.innerHeight;
    var aspect = rawW / Math.max(1, rawH);
    // 固定 360px 逻辑高，动态横向扩展至最多 860px（20:9 / 19.5:9 全面屏零黑边！）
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
      // 真实横屏：绝不重复旋转，直接隐藏竖屏引导
      forceRot = false;
      app.classList.remove('force-rot');
      gate.classList.remove('on');
    } else if (gatePassed) {
      // 用户已点击【横屏开始游戏】且仍处于竖屏 -> 自动 CSS 90° 模拟横屏
      forceRot = true;
      app.classList.add('force-rot');
      gate.classList.remove('on');
    } else if (isTouchPortrait()) {
      forceRot = false;
      app.classList.remove('force-rot');
      gate.classList.add('on');
    } else {
      // 桌面窄竖窗口：不强制挡门，直接显示游戏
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
      } catch (e) { /* 忽略不支持的浏览器 */ }
      setTimeout(function () {
        updateOrientationState();
        if (forceRot) toast('已启用模拟横屏，请横持手机游玩', 2200, 'jade');
      }, 220);
    }

    if (fsProm && fsProm.then) fsProm.then(tryLock).catch(tryLock);
    else tryLock();
  }

  /** 将屏幕触控坐标映射为控件内部逻辑坐标（自动兼容 CSS 90° 顺时针旋转！） */
  function toLocalXY(el, clientX, clientY) {
    var r = el.getBoundingClientRect();
    if (!forceRot) {
      return { x: clientX - r.left, y: clientY - r.top, w: r.width, h: r.height };
    }
    // rotate(90deg) transform-origin: top left:
    // screen +Y 对应元素内部 +X；screen -X 对应元素内部 +Y（元素顶边贴着 r.right）
    return { x: clientY - r.top, y: r.right - clientX, w: r.height, h: r.width };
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
      // 使用键盘时自动隐藏触屏按键，保持桌面纯净视野
      if (KEY_MAP[ev.code]) document.body.classList.add('kb-mode');

      if (isModalOpen()) { if (ev.code === 'Escape') closeModal(); return; }
      if (E.activeDialog) {
        if (ev.code === 'Escape') E.closeDialog();
        else if (ev.code === 'Enter' || ev.code === 'KeyJ') triggerDialogAction();
        return;
      }
      if (E.mode === 'title') {
        if (ev.code === 'Enter' || ev.code === 'Space') E.enterTown();
        return;
      }
      if (ev.code === 'Digit1') { E.drinkPotion(); return; }
      if (ev.code === 'Digit2') { E.useFatiguePotion(); return; }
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

    // 任一真实触摸立刻恢复触屏按键
    window.addEventListener('touchstart', function () {
      document.body.classList.remove('kb-mode');
    }, { passive: true });

    window.addEventListener('blur', function () { releaseRocker(); E.clearInputs(); });

    // 左手一体式横移控制条（支持按住、左右滑动换向、外侧加速奔跑、下滑下台阶/坠击）
    var rocker = $('rockerBar');
    function updateRockerFromEvent(ev) {
      var pt = toLocalXY(rocker, ev.clientX, ev.clientY);
      var nx = (pt.x / Math.max(1, pt.w)) * 2 - 1; // -1 左 ~ +1 右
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
      rockerPtr = null;
      rockerDir = 0;
      E.setKey('left', false);
      E.setKey('right', false);
      E.setKey('sprint', false);
      E.setKey('down', false);
      $('rockerL').classList.remove('active');
      $('rockerR').classList.remove('active');
      rocker.classList.remove('sprinting', 'dropping');
    }
    rocker.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      document.body.classList.remove('kb-mode');
      if (VG.sfx) VG.sfx.unlock();
      if (rockerPtr !== null) return;
      rockerPtr = ev.pointerId;
      var pt = toLocalXY(rocker, ev.clientX, ev.clientY);
      rockerStartY = pt.y;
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

    // 独立药水按钮（阻止冒泡，绝不误触方向条）
    var potBtn = $('btnPotion');
    potBtn.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (VG.sfx) VG.sfx.unlock();
      E.drinkPotion();
    });

    // 右手 6 枚青铜铸币按键（多点触控独立 pointerId 追踪）
    var btns = document.querySelectorAll('[data-v2key]');
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        var key = btn.getAttribute('data-v2key');
        var activePtr = null;
        btn.addEventListener('pointerdown', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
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

  /* ---------------- HUD 实时同步 ---------------- */
  var lastCombo = 0;
  function syncHud() {
    var inPlay = (E.mode === 'town' || E.mode === 'dungeon');
    $('v2Hud').classList.toggle('on', inPlay);
    $('v2Title').classList.toggle('on', E.mode === 'title');

    // NPC 对话框
    var dlgOn = !!E.activeDialog;
    $('v2Dialog').classList.toggle('on', dlgOn);
    document.body.classList.toggle('dlg-open', dlgOn);
    if (dlgOn) {
      var n = E.activeDialog;
      $('dlgSpeaker').textContent = n.name + ' · ' + n.title;
      $('dlgText').textContent = n.line;
      $('dlgAction').textContent = n.actionLabel;
      $('dlgPortrait').src = n.portrait === 'por_phainon'
        ? 'assets/classes/class_phainon_hd.png'
        : 'assets/sprites/cyrene_portrait_happy.png';
    }

    if (!E.P) return;
    var P = E.P;
    $('hudHpBar').style.width = Math.max(0, Math.min(100, (P.hp / P.maxHp) * 100)) + '%';
    $('hudHpTxt').textContent = Math.round(P.hp) + '/' + Math.round(P.maxHp);

    var rage = Math.max(0, Math.min(100, P.rage));
    $('hudRageBar').style.width = rage + '%';
    $('hudRageWrap').classList.toggle('full', rage >= 100);
    $('hudRageTxt').textContent = rage >= 100 ? '奥义就绪' : Math.round(rage) + '%';

    // 药水计数
    var hpCnt = (VG.v11 && VG.v11.s.items.red_potion) || 0;
    $('qHpCnt').textContent = hpCnt;
    $('btnPotion').classList.toggle('empty', hpCnt <= 0);

    // 右上角区域铭牌（精简清晰）
    if (E.mode === 'town') {
      $('hudZone').textContent = E.nearNpc ? (E.nearNpc.name + ' · 可对话') : D.town.name;
    } else if (E.mode === 'dungeon' && E.room) {
      $('hudZone').textContent = E.room.title;
    }

    // 精英 / Boss 黑潮血条
    var elite = null;
    for (var i = 0; i < E.mobs.length; i++) if (E.mobs[i].alive && E.mobs[i].def.isElite) elite = E.mobs[i];
    $('hudBoss').classList.toggle('on', !!elite);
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

    // 技能 CD 与奥义燃火
    setCd('btnS1', P.cd1);
    setCd('btnS2', P.cd2);
    setCd('btnDash', P.cdDash);
    $('btnUlt').classList.toggle('ready', rage >= 100);
  }

  function setCd(id, val) {
    var b = $(id); if (!b) return;
    var em = b.querySelector('em');
    if (val > 0.05) { b.classList.add('cd'); if (em) em.textContent = val.toFixed(1); }
    else b.classList.remove('cd');
  }

  /* ---------------- 暂停菜单 / 旧系统复用 ---------------- */
  function isModalOpen() { return $('v2ModalBg').classList.contains('on'); }
  function closeModal() {
    $('v2ModalBg').classList.remove('on');
    $('v2V11Host').innerHTML = '';
    E.paused = false;
  }

  function openCustomModal(title, html, onReady) {
    E.paused = true;
    releaseRockerSafe();
    E.clearInputs();
    $('v2ModalTitle').textContent = title;
    $('v2ModalBody').innerHTML = html;
    $('v2V11Host').innerHTML = '';
    $('v2ModalBg').classList.add('on');
    if (onReady) onReady();
  }

  function releaseRockerSafe() {
    rockerPtr = null; rockerDir = 0;
    var r = $('rockerBar');
    if (r) r.classList.remove('sprinting', 'dropping');
    if ($('rockerL')) $('rockerL').classList.remove('active');
    if ($('rockerR')) $('rockerR').classList.remove('active');
  }

  function openV11Section(section, title) {
    if (!VG.v11ui) { toast('外围系统模块未加载', 1800, 'pink'); return; }
    E.paused = true;
    releaseRockerSafe();
    E.clearInputs();
    $('v2ModalTitle').textContent = title || '奥赫玛工坊';
    $('v2ModalBody').innerHTML = '';
    var host = $('v2V11Host');
    host.innerHTML = '';
    $('v2ModalBg').classList.add('on');

    if (section === 'anvil') VG.v11ui.renderAnvil(host);
    else if (section === 'shop') VG.v11ui.renderShop(host);
    else if (section === 'gacha') VG.v11ui.renderGacha(host);
    else if (section === 'auction') VG.v11ui.renderAuction(host);
    else if (section === 'forum') VG.v11ui.renderForum(host);
    else if (section === 'bag') VG.v11ui.renderBag(host);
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
    var s = (VG.v11 && VG.v11.s) || { coins: 0, photo: 100, fatigue: 100, items: {} };
    var muted = VG.audio && VG.audio.isMuted ? VG.audio.isMuted() : false;
    var dmgOn = E.showDmgNums;
    openCustomModal('暂停与菜单 · 千夜浮梦叶', '' +
      '<div class="v2-status-strip">' +
        '<span>金币：<b>' + (s.coins || 0) + '</b></span>' +
        '<span>光合蓄能：<b>' + Math.round(s.photo || 100) + '%</b></span>' +
        '<span>每日疲劳：<b>' + Math.round(s.fatigue || 100) + '%</b></span>' +
        '<span>蜜麦疲劳药：<b>' + ((s.items && s.items.honey_fatigue) || 0) + '</b></span>' +
      '</div>' +
      '<div class="v2-menu-grid">' +
        '<button class="v2-menu-btn" data-act="resume">继续游玩</button>' +
        '<button class="v2-menu-btn" data-act="town">返回奥赫玛街市</button>' +
        '<button class="v2-menu-btn" data-act="forest">重进密林副本</button>' +
        '<button class="v2-menu-btn" data-act="bag">装备与行囊</button>' +
        '<button class="v2-menu-btn" data-act="anvil">奥赫玛铁砧</button>' +
        '<button class="v2-menu-btn" data-act="shop">奇美拉杂货摊</button>' +
        '<button class="v2-menu-btn" data-act="gacha">神兵祈愿</button>' +
        '<button class="v2-menu-btn" data-act="auction">迷迷拍卖行</button>' +
        '<button class="v2-menu-btn" data-act="forum">梦叶论坛</button>' +
        '<button class="v2-menu-btn" data-act="fatigue">喝蜜麦疲劳药</button>' +
        '<button class="v2-menu-btn" data-act="sun">晒太阳补光合</button>' +
        '<button class="v2-menu-btn" data-act="mute">音效：' + (muted ? '关' : '开') + '</button>' +
        '<button class="v2-menu-btn" data-act="dmg">伤害数字：' + (dmgOn ? '开' : '关') + '</button>' +
        '<button class="v2-menu-btn" data-act="fs">切换全屏</button>' +
      '</div>', function () {
        var btns = $('v2ModalBody').querySelectorAll('[data-act]');
        for (var i = 0; i < btns.length; i++) {
          btns[i].addEventListener('click', function () {
            var a = this.getAttribute('data-act');
            if (a === 'resume') closeModal();
            else if (a === 'town') { closeModal(); E.enterTown(); }
            else if (a === 'forest') { closeModal(); E.startForest(0); }
            else if (a === 'fatigue') { E.useFatiguePotion(); openMenuModal(); }
            else if (a === 'sun') { if (VG.v11) { VG.v11.s.photo = 100; VG.v11.save(); } toast('光合蓄能已补满！', 1600, 'jade'); openMenuModal(); }
            else if (a === 'mute') {
              if (VG.audio && VG.audio.toggleMuted) {
                var m = VG.audio.toggleMuted();
                this.textContent = '音效：' + (m ? '关' : '开');
              }
            } else if (a === 'dmg') {
              E.showDmgNums = !E.showDmgNums;
              this.textContent = '伤害数字：' + (E.showDmgNums ? '开' : '关');
            } else if (a === 'fs') toggleFullscreen();
            else openV11Section(a, this.textContent);
          });
        }
      });
  }

  function onEngineState(mode) {
    if (mode === 'clear') {
      var st = E.clearStats || { coins: 0, shards: 0, potions: 0, mithril: 0, time: 0 };
      openCustomModal('哀丽秘榭外围密林 · 已通关', '' +
        '<div class="v2-stats">' +
          '<div class="v2-stat">通关用时 <b>' + st.time.toFixed(1) + 's</b></div>' +
          '<div class="v2-stat">最高连击 <b>' + E.maxCombo + ' HIT</b></div>' +
          '<div class="v2-stat">击溃黑潮 <b>' + E.killsTotal + ' 只</b></div>' +
          '<div class="v2-stat">获得金币 <b>+' + st.coins + '</b></div>' +
          '<div class="v2-stat">黑潮晶屑 <b>+' + st.shards + '</b></div>' +
          '<div class="v2-stat">红药 / 秘银 <b>' + st.potions + ' / ' + st.mithril + '</b></div>' +
        '</div>' +
        '<div class="dlg-actions" style="justify-content:center;margin-top:12px;">' +
          '<button class="myth-btn primary" id="clrTown">返回奥赫玛街市</button>' +
          '<button class="myth-btn" id="clrRetry">再次出征密林</button>' +
        '</div>', function () {
          $('clrTown').onclick = function () { closeModal(); E.enterTown(); };
          $('clrRetry').onclick = function () { closeModal(); E.startForest(0); };
        });
    } else if (mode === 'dead') {
      var revCnt = (VG.v11 && VG.v11.s.items.revive_coin) || 0;
      openCustomModal('力竭倒下', '' +
        '<p style="color:#f0d8c8;font-size:13px;line-height:1.6;">黑潮涌来，你倒在了哀丽秘榭密林深处……（逐火复活币：<b>' + revCnt + '</b> 枚）</p>' +
        '<div class="dlg-actions" style="justify-content:center;margin-top:12px;">' +
          (revCnt > 0 ? '<button class="myth-btn primary" id="deadRevive">使用复活币再起</button>' : '') +
          '<button class="myth-btn" id="deadTown">返回奥赫玛街市</button>' +
        '</div>', function () {
          if ($('deadRevive')) $('deadRevive').onclick = function () { closeModal(); E.revive(); };
          $('deadTown').onclick = function () { closeModal(); E.enterTown(); };
        });
    }
    syncHud();
  }

  function toggleFullscreen() {
    var doc = document;
    var el = document.documentElement;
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
    E.onStateChange = onEngineState;

    $('btnEnterLandscape').onclick = enterLandscapeFlow;
    $('btnManualHint').onclick = enterLandscapeFlow;
    $('btnStartTown').onclick = function () { if (VG.sfx) VG.sfx.unlock(); E.enterTown(); };
    $('btnStartForest').onclick = function () { if (VG.sfx) VG.sfx.unlock(); E.startForest(0); };
    $('dlgClose').onclick = function () { E.closeDialog(); };
    $('dlgAction').onclick = triggerDialogAction;
    $('btnMenu').onclick = openMenuModal;
    $('v2ModalClose').onclick = closeModal;
    $('v2ModalBg').addEventListener('pointerdown', function (ev) { if (ev.target === $('v2ModalBg')) closeModal(); });

    // 点击城镇 NPC 本身也能直接弹出对话（对手机玩家超级友好！）
    canvas.addEventListener('pointerdown', function (ev) {
      if (E.mode !== 'town' || E.activeDialog || isModalOpen()) return;
      var pt = toLocalXY(canvas, ev.clientX, ev.clientY);
      var worldX = (pt.x / Math.max(1, pt.w)) * E.viewW + E.camX;
      for (var i = 0; i < D.town.npcs.length; i++) {
        var n = D.town.npcs[i];
        if (Math.abs(worldX - n.x) < 52 && Math.abs(E.P.x - n.x) < 160) {
          E.openNpcDialog(n);
          return;
        }
      }
    });

    bindInputs();

    A2.load(function (p) {
      var bar = $('v2BootBar');
      if (bar) bar.style.width = Math.round(p * 100) + '%';
    }).then(function () {
      $('v2BootTxt').textContent = '浮梦叶已就绪';
      E.startTitle();
      setTimeout(function () { $('v2Boot').classList.add('hide'); }, 180);
      rafId = requestAnimationFrame(loop);
    });
  }

  window.addEventListener('DOMContentLoaded', boot);
  void rafId;
})();
