/* 《翁法罗斯战记 2.0》主入口：循环调度、HUD 同步、键盘/触屏双输入、NPC 对话与旧系统无损挂载 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var E = VG.v2;
  var A2 = VG.v2assets;
  var D = VG.v2data;

  var canvas, ctx;
  var rafId = 0, lastT = 0;
  var toastTimer = null;

  function $(id) { return document.getElementById(id); }

  function detectDesktop() {
    var hasFine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    var wide = window.innerWidth >= 900 && !('ontouchstart' in window);
    document.documentElement.classList.toggle('is-desktop', !!(hasFine || wide));
  }

  /* 轻量化 Toast（供 VG.ui.toast 兼容复用） */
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

  /* 兼容旧 v11_systems.js / v11_ui.js 调用的轻量存档与场景占位 */
  VG.save = VG.save || {
    classId: 'phainon',
    badges: {},
    hasBadge: function (id) { return !!this.badges[id]; },
    addBadge: function (id) { this.badges[id] = true; },
    load: function () {},
    save: function () {}
  };
  VG.game = VG.game || {
    manifest: window.__VG_MANIFEST__ || null,
    enter: function (scene) {
      closeModal();
      if (scene === 'combat') E.startForest(0);
      else E.enterTown();
    }
  };
  VG.fx = VG.fx || {
    flashScreen: function () {},
    shakeScreen: function () {},
    startDemo: function () {}
  };

  /* ---------------- 输入绑定 ---------------- */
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
      if (isModalOpen()) {
        if (ev.code === 'Escape') closeModal();
        return;
      }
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
      if (!act) return;
      E.setKey(act, false);
    });

    window.addEventListener('blur', function () { E.clearInputs(); });

    // 虚拟触控按键绑定（pointer events 同时兼容鼠标测试与手机多指！）
    var touchBtns = document.querySelectorAll('[data-v2key]');
    for (var i = 0; i < touchBtns.length; i++) {
      (function (btn) {
        var key = btn.getAttribute('data-v2key');
        function down(ev) {
          ev.preventDefault();
          if (VG.sfx) VG.sfx.unlock();
          btn.classList.add('held');
          try { btn.setPointerCapture(ev.pointerId); } catch (e) {}
          E.setKey(key, true);
        }
        function up(ev) {
          ev.preventDefault();
          btn.classList.remove('held');
          E.setKey(key, false);
        }
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('lostpointercapture', up);
      })(touchBtns[i]);
    }
  }

  /* ---------------- HUD 实时同步 ---------------- */
  var lastComboShown = 0;
  function syncHud() {
    var hud = $('v2Hud');
    var inPlay = (E.mode === 'town' || E.mode === 'dungeon');
    hud.classList.toggle('on', inPlay);
    $('v2Title').classList.toggle('on', E.mode === 'title');

    // 对话框
    var dlgOn = !!E.activeDialog;
    $('v2Dialog').classList.toggle('on', dlgOn);
    if (dlgOn) {
      var n = E.activeDialog;
      $('dlgSpeaker').textContent = n.icon + ' ' + n.name + ' · ' + n.title;
      $('dlgText').textContent = n.line;
      $('dlgAction').textContent = n.actionLabel;
      var por = $('dlgPortrait');
      por.src = n.portrait === 'por_phainon'
        ? 'assets/classes/class_phainon_hd.png'
        : 'assets/sprites/cyrene_portrait_happy.png';
    }

    if (!E.P) return;
    var P = E.P;
    var hpPct = Math.max(0, Math.min(100, (P.hp / P.maxHp) * 100));
    $('hudHpBar').style.width = hpPct + '%';
    $('hudHpTxt').textContent = Math.round(P.hp) + '/' + Math.round(P.maxHp);

    var ragePct = Math.max(0, Math.min(100, P.rage));
    $('hudRageBar').style.width = ragePct + '%';
    $('hudRageWrap').classList.toggle('full', ragePct >= 100);
    $('hudRageTxt').textContent = ragePct >= 100 ? '奥义就绪 [O]' : '怒气 ' + Math.round(ragePct) + '%';

    // 光合 / 疲劳 & 快捷物品数量
    if (VG.v11 && VG.v11.s) {
      $('hudPhoto').textContent = '☀ 光合 ' + Math.round(VG.v11.s.photo) + '%';
      $('hudFatigue').textContent = '✧ 疲劳 ' + Math.round(VG.v11.s.fatigue) + '%';
      $('qHpCnt').textContent = VG.v11.s.items.red_potion || 0;
      $('qFatCnt').textContent = VG.v11.s.items.honey_fatigue || 0;
      $('hudCoins').textContent = VG.v11.s.coins || 0;
    }

    // 区域名 + 任务指引
    if (E.mode === 'town') {
      $('hudZone').textContent = D.town.name;
      $('hudQuest').textContent = E.nearNpc
        ? '靠近「' + E.nearNpc.name + '」，按 J 对话'
        : '向左/右漫步交易，右端光门出征密林';
    } else if (E.mode === 'dungeon' && E.room) {
      $('hudZone').textContent = E.room.title;
      var alive = 0;
      for (var mi = 0; mi < E.mobs.length; mi++) if (E.mobs[mi].alive) alive++;
      $('hudQuest').textContent = E.portalOpen && !E.room.isBossRoom
        ? '已清空！向右进入翡翠光门 →'
        : (E.room.quest + '（剩余 ' + alive + '）');
    }

    // Boss/精英血条
    var elite = null;
    for (var i = 0; i < E.mobs.length; i++) if (E.mobs[i].alive && E.mobs[i].def.isElite) elite = E.mobs[i];
    var bossEl = $('hudBoss');
    bossEl.classList.toggle('on', !!elite);
    if (elite) {
      $('hudBossName').textContent = elite.name;
      $('hudBossHpTxt').textContent = Math.round(elite.hp) + '/' + elite.maxHp;
      $('hudBossHpBar').style.width = (elite.hp / elite.maxHp * 100) + '%';
      var ab = $('hudBossArmor');
      ab.classList.toggle('broken', elite.brokenT > 0);
      $('hudBossArmorBar').style.width = elite.brokenT > 0 ? '100%' : ((elite.armor / Math.max(1, elite.maxArmor)) * 100) + '%';
    }

    // 连击 COMBO
    var cbEl = $('hudCombo');
    if (E.combo >= 2 && E.mode === 'dungeon') {
      if (E.combo !== lastComboShown) {
        cbEl.classList.remove('on'); void cbEl.offsetWidth;
        lastComboShown = E.combo;
      }
      cbEl.classList.add('on');
      $('hudComboNum').textContent = E.combo + ' HIT!';
    } else {
      cbEl.classList.remove('on');
      lastComboShown = 0;
    }

    // 技能 CD 遮罩与奥义高亮
    setCd('btnS1', P.cd1);
    setCd('btnS2', P.cd2);
    setCd('btnDash', P.cdDash);
    $('btnUlt').classList.toggle('ready', P.rage >= 100);
    // 城镇中隐藏纯战斗技能提示降低视觉干扰
    $('touchRight').style.opacity = (E.mode === 'town') ? '0.68' : '';
  }

  function setCd(id, val) {
    var b = $(id); if (!b) return;
    var em = b.querySelector('em');
    if (val > 0.05) { b.classList.add('cd'); if (em) em.textContent = val.toFixed(1); }
    else { b.classList.remove('cd'); }
  }

  /* ---------------- 弹窗与旧系统无缝复用 ---------------- */
  function isModalOpen() { return $('v2ModalBg').classList.contains('on'); }
  function closeModal() {
    $('v2ModalBg').classList.remove('on');
    $('v2V11Host').innerHTML = '';
    E.paused = false;
  }

  function openCustomModal(title, html, onReady) {
    E.paused = true;
    E.clearInputs();
    $('v2ModalTitle').textContent = title;
    $('v2ModalBody').innerHTML = html;
    $('v2V11Host').innerHTML = '';
    $('v2ModalBg').classList.add('on');
    if (onReady) onReady();
  }

  function openV11Section(section, title) {
    if (!VG.v11ui) { toast('外围系统模块未加载', 1800, 'pink'); return; }
    E.paused = true;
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
    openV11Section(n.action, n.icon + ' ' + n.name);
  }

  function openMenuModal() {
    var dmgState = E.showDmgNums ? '开' : '关';
    openCustomModal('◈ 千夜浮梦叶 · 菜单', '' +
      '<div style="font-size:12px;color:#b8f2dc;margin-bottom:8px;">当前金币：<b style="color:#ffeaa8;">' + ((VG.v11 && VG.v11.s.coins) || 0) + '</b> ｜ 操作：A/D移动（双击奔跑）· K/空格跳跃 · J三段普攻 · U裂地重劈 · I黎明剑气 · L闪避 · O奥义 · 1喝红药</div>' +
      '<div class="v2-menu-grid">' +
        '<button class="v2-menu-btn" data-act="town">🏛 返回奥赫玛街市</button>' +
        '<button class="v2-menu-btn" data-act="forest">🌲 重进哀丽秘榭密林</button>' +
        '<button class="v2-menu-btn" data-act="bag">🎒 装备与行囊</button>' +
        '<button class="v2-menu-btn" data-act="anvil">⚒ 奥赫玛铁砧</button>' +
        '<button class="v2-menu-btn" data-act="shop">🛒 奇美拉杂货摊</button>' +
        '<button class="v2-menu-btn" data-act="gacha">✦ 神兵祈愿</button>' +
        '<button class="v2-menu-btn" data-act="auction">⚖ 迷迷拍卖行</button>' +
        '<button class="v2-menu-btn" data-act="forum">✎ 梦叶论坛</button>' +
        '<button class="v2-menu-btn" data-act="dmg">伤害飘字：' + dmgState + '</button>' +
        '<button class="v2-menu-btn" data-act="sun">☀ 晒太阳充光合</button>' +
      '</div>', function () {
        var btns = $('v2ModalBody').querySelectorAll('[data-act]');
        for (var i = 0; i < btns.length; i++) {
          btns[i].addEventListener('click', function () {
            var a = this.getAttribute('data-act');
            if (a === 'town') { closeModal(); E.enterTown(); }
            else if (a === 'forest') { closeModal(); E.startForest(0); }
            else if (a === 'dmg') {
              E.showDmgNums = !E.showDmgNums;
              this.textContent = '伤害飘字：' + (E.showDmgNums ? '开' : '关');
              toast(E.showDmgNums ? '已开启伤害数字' : '已关闭伤害数字（专注检验招式可读性）', 1800, 'jade');
            } else if (a === 'sun') {
              if (VG.v11) { VG.v11.s.photo = 100; VG.v11.save(); }
              toast('☀ 光合蓄能已补充至 100%！', 1600, 'jade');
            } else {
              openV11Section(a, this.textContent);
            }
          });
        }
      });
  }

  function onEngineState(mode) {
    if (mode === 'clear') {
      var st = E.clearStats || { coins: 0, shards: 0, potions: 0, mithril: 0, time: 0 };
      openCustomModal('✦ 哀丽秘榭外围密林 · 已通关！', '' +
        '<div class="v2-stats">' +
          '<div class="v2-stat">通关用时 <b>' + st.time.toFixed(1) + 's</b></div>' +
          '<div class="v2-stat">最高连击 <b>' + E.maxCombo + ' HIT</b></div>' +
          '<div class="v2-stat">击溃黑潮 <b>' + E.killsTotal + ' 只</b></div>' +
          '<div class="v2-stat">获得金币 <b>+' + st.coins + '</b></div>' +
          '<div class="v2-stat">黑潮晶屑 <b>+' + st.shards + '</b></div>' +
          '<div class="v2-stat">止血红药/秘银 <b>' + st.potions + ' / ' + st.mithril + '</b></div>' +
        '</div>' +
        '<div class="dlg-actions" style="justify-content:center;margin-top:14px;">' +
          '<button class="v2-cta gold" id="clrTown">返回奥赫玛街市</button>' +
          '<button class="v2-cta" id="clrRetry">再次出征密林</button>' +
        '</div>', function () {
          $('clrTown').onclick = function () { closeModal(); E.enterTown(); };
          $('clrRetry').onclick = function () { closeModal(); E.startForest(0); };
        });
    } else if (mode === 'dead') {
      var revCnt = (VG.v11 && VG.v11.s.items.revive_coin) || 0;
      openCustomModal('✕ 力竭倒下', '' +
        '<p style="color:#ffd8df;font-size:13px;line-height:1.6;">黑潮涌来，你倒在了哀丽秘榭密林深处……（背包逐火复活币：<b>' + revCnt + '</b> 枚）</p>' +
        '<div class="dlg-actions" style="justify-content:center;margin-top:14px;">' +
          (revCnt > 0 ? '<button class="v2-cta gold" id="deadRevive">使用复活币再起</button>' : '') +
          '<button class="v2-cta" id="deadTown">返回奥赫玛街市</button>' +
        '</div>', function () {
          if ($('deadRevive')) $('deadRevive').onclick = function () { closeModal(); E.revive(); };
          $('deadTown').onclick = function () { closeModal(); E.enterTown(); };
        });
    }
    syncHud();
  }

  /* ---------------- 主循环 ---------------- */
  function loop(ts) {
    if (!lastT) lastT = ts;
    var dt = Math.min(0.05, (ts - lastT) / 1000);
    lastT = ts;
    E.update(dt);
    E.draw(ctx);
    syncHud();
    rafId = requestAnimationFrame(loop);
  }

  function toggleFullscreen() {
    var doc = document;
    var el = $('v2App');
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } else {
      if (doc.exitFullscreen) doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    }
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    detectDesktop();
    window.addEventListener('resize', detectDesktop);
    canvas = $('v2Canvas');
    canvas.width = D.VIEW_W;
    canvas.height = D.VIEW_H;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    if (VG.v11 && VG.v11.init) VG.v11.init();
    if (VG.audio && VG.audio.init) VG.audio.init();
    E.onStateChange = onEngineState;

    // 绑定按钮
    $('btnStartTown').onclick = function () { if (VG.sfx) VG.sfx.unlock(); E.enterTown(); };
    $('btnStartForest').onclick = function () { if (VG.sfx) VG.sfx.unlock(); E.startForest(0); };
    $('dlgClose').onclick = function () { E.closeDialog(); };
    $('dlgAction').onclick = triggerDialogAction;
    $('btnMenu').onclick = openMenuModal;
    $('btnFs').onclick = toggleFullscreen;
    $('btnMute').onclick = function () {
      if (VG.audio && VG.audio.toggleMuted) {
        var m = VG.audio.toggleMuted();
        this.textContent = m ? '✕' : '♪';
        toast(m ? '已静音' : '音效已开启', 1200);
      }
    };
    $('v2ModalClose').onclick = closeModal;
    $('v2ModalBg').addEventListener('pointerdown', function (ev) {
      if (ev.target === $('v2ModalBg')) closeModal();
    });
    $('qHp').onclick = function () { E.drinkPotion(); };
    $('qFat').onclick = function () { E.useFatiguePotion(); };
    $('qBag').onclick = function () { openV11Section('bag', '🎒 装备与行囊'); };
    $('qDmg').onclick = function () {
      E.showDmgNums = !E.showDmgNums;
      this.classList.toggle('off', !E.showDmgNums);
      toast(E.showDmgNums ? '伤害数字：开' : '伤害数字：关（纯招式检验模式）', 1600, 'jade');
    };
    $('btnRotateDismiss').onclick = function () { $('v2Rotate').classList.add('dismissed'); };

    bindInputs();

    // 加载 v2 精灵与分层视差资源（约 240KB 秒开！）
    A2.load(function (p) {
      var bar = $('v2BootBar');
      if (bar) bar.style.width = Math.round(p * 100) + '%';
    }).then(function () {
      $('v2BootTxt').textContent = '翡翠固光已就绪 · 逐火横版启程';
      E.startTitle();
      setTimeout(function () {
        $('v2Boot').classList.add('hide');
      }, 220);
      rafId = requestAnimationFrame(loop);
    });
  }

  window.addEventListener('DOMContentLoaded', boot);
  void rafId;
})();
