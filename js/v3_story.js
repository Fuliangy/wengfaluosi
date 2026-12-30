/* 《翁法罗斯战记 V2.3》建角（双 Q 版旅人点选 + 随机骰子昵称）、
 * 多幕活态开场剧情（密林铺垫 -> 闻声推进 -> 黑潮与昔涟完整出场 -> 紧凑底部抉择 -> 叮!-1与粉光时停）、
 * 星空逐火传承双职选择、树屋赠礼与空树屋彩蛋
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var VER = '?v=2.5.0';
  var ST = (VG.story = {
    active: false,
    onDone: null,
    selectedClass: 'phainon'
  });

  var NAME_PREFIX = ['逐火', '晨昏', '浮梦', '微光', '黎明', '星轨', '麦穗', '长风', '清露', '石刻', '翡翠', '青铜', '守望', '拾光', '破晓', '远行'];
  var NAME_SUFFIX = ['旅人', '剑影', '行者', '学徒', '信使', '歌者', '访客', '拾叶人', '牧星者', '旧客', '过客', '微尘', '晨星', '守夜人'];
  var NAME_POOL = [
    '哀丽秘榭行客', '麦田拾穗人', '黎明寻光者', '浮梦叶新手', '奥赫玛过客',
    '微光青铜匠', '星穹巡林客', '晨露采叶人', '长廊问路者', '石阶守望人',
    '无火远行客', '破晓执棒人', '风语小旅人', '月桂书页客'
  ];

  function randomTravelerName(prev) {
    for (var tries = 0; tries < 6; tries++) {
      var nm = Math.random() < 0.38
        ? NAME_POOL[Math.floor(Math.random() * NAME_POOL.length)]
        : (NAME_PREFIX[Math.floor(Math.random() * NAME_PREFIX.length)] + NAME_SUFFIX[Math.floor(Math.random() * NAME_SUFFIX.length)]);
      if (nm !== prev) return nm.slice(0, 10);
    }
    return '晨星旅人';
  }

  function $(id) { return document.getElementById(id); }

  function scripts() {
    var m = window.__VG_MANIFEST__ || {};
    return m.scripts || {};
  }

  function lockedPreviews() {
    var m = window.__VG_MANIFEST__ || {};
    return (m.assets && m.assets.locked_classes_preview) || [];
  }

  function show(html, modeCls) {
    ST.active = true;
    var el = $('v3Story');
    el.className = 'v3-story on ' + (modeCls || '');
    el.innerHTML = html;
    document.body.classList.add('dlg-open');
    return el;
  }

  function hide() {
    ST.active = false;
    var el = $('v3Story');
    if (el) {
      el.className = 'v3-story';
      el.innerHTML = '';
    }
    document.body.classList.remove('dlg-open');
  }

  ST.hide = hide;

  /* 1. 建角（可点击 Q 版少年/少女旅人卡片 + 随机名称骰子按钮） */
  ST.startIntro = function (onClassSelected) {
    ST.onDone = onClassSelected || null;
    if (VG.v2) VG.v2.showStoryBackdrop('bg_forest_far', false, 0, { act: 'static' });
    var s = (VG.v11 && VG.v11.s) || {};
    var curGender = s.gender || 'male';
    var curName = s.playerName || '旅人';

    var el = show('' +
      '<div class="st-panel create-panel">' +
        '<div class="myth-tag">◈ 铭刻心念 · 踏入逐火纪元</div>' +
        '<h2 class="st-title">建立你的浮梦叶旅人</h2>' +
        '<div class="st-create-grid">' +
          '<div class="st-trav-cards">' +
            '<button type="button" class="st-trav-card' + (curGender === 'male' ? ' active' : '') + '" data-g="male" aria-label="选择少年旅人">' +
              '<div class="st-trav-glow"></div>' +
              '<img src="assets/v2/chibi/traveler_male.png' + VER + '" alt="少年旅人">' +
              '<b>少年旅人</b>' +
            '</button>' +
            '<button type="button" class="st-trav-card' + (curGender === 'female' ? ' active' : '') + '" data-g="female" aria-label="选择少女旅人">' +
              '<div class="st-trav-glow"></div>' +
              '<img src="assets/v2/chibi/traveler_female.png' + VER + '" alt="少女旅人">' +
              '<b>少女旅人</b>' +
            '</button>' +
          '</div>' +
          '<div class="st-form">' +
            '<label class="st-label" for="stNameInput">铭刻旅人昵称</label>' +
            '<div class="st-name-row">' +
              '<input id="stNameInput" class="st-input" maxlength="10" value="' + curName.replace(/"/g, '') + '" placeholder="输入昵称">' +
              '<button type="button" class="st-dice-btn" id="stRandName" title="随机生成昵称" aria-label="随机生成昵称">🎲</button>' +
            '</div>' +
            '<div class="st-hint">点击左侧 Q 版旅人即可切换外形，亦可随时修改昵称或掷骰随机取名。</div>' +
            '<div class="st-hint">新存档唯一获赠 <b>10 枚逐火复活币</b>，请谨慎使用。</div>' +
            '<div class="st-actions" style="justify-content:flex-end;margin-top:6px;">' +
              '<button type="button" class="myth-btn primary" id="stCreateGo">推开哀丽秘榭密林</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>', 'modal-mode');

    var gPicked = curGender;
    var gBtns = el.querySelectorAll('[data-g]');
    for (var i = 0; i < gBtns.length; i++) {
      gBtns[i].onclick = function () {
        gPicked = this.getAttribute('data-g');
        for (var j = 0; j < gBtns.length; j++) {
          gBtns[j].classList.toggle('active', gBtns[j] === this);
        }
        if (VG.sfx) VG.sfx.jump();
      };
    }

    el.querySelector('#stRandName').onclick = function () {
      var inp = el.querySelector('#stNameInput');
      inp.value = randomTravelerName(inp.value);
      if (VG.sfx) VG.sfx.loot();
    };

    el.querySelector('#stCreateGo').onclick = function () {
      var nm = (el.querySelector('#stNameInput').value || '').trim().slice(0, 10) || '旅人';
      if (VG.v11 && VG.v11.s) {
        VG.v11.s.gender = gPicked;
        VG.v11.s.playerName = nm;
        VG.v11.save();
      }
      if (VG.sfx) VG.sfx.unlock();
      ST.showForestEncounter();
    };
  };

  /* 2. 多幕活态密林遇险演出（底部紧凑对话栏 ≤ 29% 高，昔涟全身与感叹号 100% 露出无遮挡！） */
  ST.showForestEncounter = function () {
    var sc = scripts();
    var acts = [
      {
        speaker: '哀丽秘榭外围密林',
        text: '你手握一根防身木棍，独自走进微凉的暮色森林。四周树影摇曳，紫黑色的雾气贴着石根悄然蔓延。',
        btn: '向前探路',
        scene: { act: 'walk', camX: 0, targetCamX: 0, travX: 145, mobX: 600, cyreneX: 390, showMobs: false, showCyrene: false, showBang: false, ripple: 0, showPetals: false }
      },
      {
        speaker: '林间深处 · 求救声',
        text: '“呜……谁来帮帮我呀——！”前方的空地忽然传来一阵急促又惊慌的少女呼救声，你加快脚步循声望去。',
        btn: '赶过去看看',
        scene: { act: 'walk', camX: 0, targetCamX: 70, travX: 195, mobX: 615, cyreneX: 395, showMobs: false, showCyrene: true, showBang: false, ripple: 0, showPetals: false }
      },
      {
        speaker: '哀丽秘榭空地 · 遭遇黑潮',
        text: '残破的紫黑黑潮怪物正从右侧步步逼近！空地中央，一名粉白麦穗长裙的少女紧紧抱着书本缩成一团，头顶急促跳动着「！」！',
        btn: '做出抉择',
        scene: { act: 'stand', camX: 70, targetCamX: 85, travX: 205, mobX: 560, cyreneX: 400, showMobs: true, showCyrene: true, showBang: true, ripple: 0, showPetals: false }
      }
    ];

    var idx = 0;
    if (VG.v2) VG.v2.showStoryBackdrop('bg_forest_far', false, 0, acts[0].scene);

    function renderAct() {
      var a = acts[idx];
      if (VG.v2) VG.v2.updateStoryScene(a.scene);
      var el = show('' +
        '<div class="st-bottom-dlg">' +
          '<div class="st-dlg-head"><b>' + a.speaker + '</b><span class="st-step">' + (idx + 1) + ' / ' + (acts.length + 1) + '</span></div>' +
          '<p class="st-dlg-p">' + a.text + '</p>' +
          '<div class="st-dlg-foot">' +
            '<button type="button" class="myth-btn primary small" id="stActNext">' + a.btn + ' ▸</button>' +
          '</div>' +
        '</div>', 'scene-mode');

      el.querySelector('#stActNext').onclick = function () {
        idx++;
        if (idx >= acts.length) renderChoice();
        else renderAct();
      };
    }

    function renderChoice() {
      if (VG.v2) VG.v2.updateStoryScene({ act: 'stand', targetCamX: 85, travX: 205, mobX: 560, cyreneX: 400, showMobs: true, showCyrene: true, showBang: true, ripple: 0 });
      var el = show('' +
        '<div class="st-bottom-dlg choice-bar">' +
          '<div class="st-dlg-head"><b>黑潮逼近 · 你手边只有一根防身木棍</b><span class="st-step">抉择</span></div>' +
          '<div class="st-choice-row">' +
            '<button type="button" class="myth-btn primary small" id="stHelp">' + (sc.choice_1 || '拔刀相助！护住这位粉发姑娘！') + '</button>' +
            '<button type="button" class="myth-btn ghost small" id="stFlee">' + (sc.choice_2 || '风紧扯呼，我先溜了！') + '</button>' +
          '</div>' +
        '</div>', 'scene-mode');

      el.querySelector('#stHelp').onclick = function () { ST.showStickHit(); };
      el.querySelector('#stFlee').onclick = function () { ST.showPeacefulEnding(); };
    }

    renderAct();
  };

  /* 2b. 选项二：平稳终老结局（保留原有趣味结局与重开入口） */
  ST.showPeacefulEnding = function () {
    if (VG.v2) VG.v2.showStoryBackdrop('bg_ending', false, 0, { act: 'static' });
    var sc = scripts();
    var lines = sc.choice_2_ending || [
      '你转身离开了密林，在安稳的村镇平平静静地度过了一生。',
      '直到某个寻常的夜晚，你在无声的终结里安然睡去。'
    ];
    var credits = sc.choice_2_credits || ['—— 终幕 · 局外人的安宁 ——', '《翁法罗斯战记》'];

    var el = show('' +
      '<div class="st-panel ending">' +
        '<div class="myth-tag">◈ 隐藏终幕 · 局外人的安宁</div>' +
        '<div class="st-ending-scroll">' +
          lines.map(function (l) { return '<p>' + l + '</p>'; }).join('') +
          '<div class="st-credits">' + credits.join('<br>') + '</div>' +
        '</div>' +
        '<div class="st-actions" style="justify-content:center;">' +
          '<button type="button" class="myth-btn primary" id="stRestartForest">' + (sc.choice_2_restart || '重新推开那片森林') + '</button>' +
        '</div>' +
      '</div>', 'modal-mode');

    el.querySelector('#stRestartForest').onclick = function () { ST.showForestEncounter(); };
  };

  /* 2c. 选项一：冲锋木棍「叮！-1」被震退 + 昔涟粉色花瓣与时间凝滞涟漪 */
  ST.showStickHit = function () {
    var steps = [
      {
        speaker: '奋身迎敌',
        text: '你攥紧防身木棍冲上前去，朝着黑潮怪物的铁甲狠狠敲下——',
        btn: '挥棍',
        pop: false,
        patch: { act: 'lunge', showMobs: true, showCyrene: true, showBang: false, ripple: 0, showPetals: false }
      },
      {
        speaker: '「叮！-1」',
        text: '木棍震得你虎口发麻！黑潮怪物纹丝不动，反手掀起的黑雾气浪将你震退数步！',
        btn: '稳住身形',
        pop: true,
        sfx: 'clang',
        patch: { act: 'recoil', showMobs: true, showCyrene: true, showBang: false, ripple: 0, showPetals: false }
      },
      {
        speaker: '时间凝滞 · 粉光涟漪',
        text: '千钧一发之际，粉发少女身周骤然荡开一圈柔和的淡粉涟漪，飘落的花瓣与黑潮一同静止在了半空！',
        btn: '前往逐火传承',
        pop: false,
        patch: { act: 'stand', showMobs: true, showCyrene: true, showBang: false, ripple: 0.08, showPetals: true }
      }
    ];
    var idx = 0;

    function drawStep() {
      var stp = steps[idx];
      if (VG.v2) VG.v2.updateStoryScene(stp.patch);
      if (stp.sfx === 'clang' && VG.sfx) VG.sfx.armorClang();
      var el = show('' +
        (stp.pop ? '<div class="st-stick-pop show">叮！ -1</div>' : '') +
        '<div class="st-bottom-dlg">' +
          '<div class="st-dlg-head"><b>' + stp.speaker + '</b><span class="st-step">' + (idx + 1) + ' / ' + steps.length + '</span></div>' +
          '<p class="st-dlg-p">' + stp.text + '</p>' +
          '<div class="st-dlg-foot">' +
            '<button type="button" class="myth-btn primary small" id="stStickNext">' + stp.btn + ' ▸</button>' +
          '</div>' +
        '</div>', 'scene-mode');

      el.querySelector('#stStickNext').onclick = function () {
        idx++;
        if (idx >= steps.length) ST.showClassSelect(false);
        else drawStep();
      };
    }
    drawStep();
  };

  /* 3. 星空【逐火传承】四职业选择（展示统一 Q 版立绘 + 第十二席岁月石碑彩蛋） */
  ST.showClassSelect = function (fromTown) {
    var curCid = (VG.v11 && VG.v11.s && VG.v11.s.classId) || 'phainon';
    ST.selectedClass = (['phainon', 'castorice', 'hyacine', 'anaxa'].indexOf(curCid) >= 0) ? curCid : 'phainon';
    var clsData = VG.v2data.classes;
    var locked = lockedPreviews().slice(0, 2);
    var extraLocked = [
      { id: 'tribbie', name: '门径祭司（待开）' }
    ];

    function render() {
      var cur = clsData[ST.selectedClass];
      var lockedHtml = extraLocked.map(function (lk) {
        return '<span class="cls-lock-chip">' + lk.name + '</span>';
      }).join('') + locked.map(function (lk) {
        return '<span class="cls-lock-chip muted">' + lk.name + '</span>';
      }).join('');

      var el = show('' +
        '<div class="st-panel cls-panel">' +
          '<div class="st-cls-head">' +
            '<div>' +
              '<div class="myth-tag">◈ 星空圣殿 · 逐火传承</div>' +
              '<h2 class="st-title">选择你的传承职业</h2>' +
            '</div>' +
            (fromTown ? '<button type="button" class="myth-btn ghost small" id="stClsCancel">返回</button>' : '') +
          '</div>' +
          '<div class="cls-grid">' +
            '<div class="cls-cards">' +
              ['phainon', 'castorice', 'hyacine', 'anaxa'].map(function (cid) {
                var c = clsData[cid];
                var act = cid === ST.selectedClass ? ' active' : '';
                return '<button type="button" class="cls-card' + act + '" data-cid="' + cid + '">' +
                  '<img src="' + c.avatar + VER + '" alt="' + c.name + '">' +
                  '<div class="cls-meta">' +
                    '<b>' + c.name + '</b>' +
                    '<span>' + c.weaponType + ' · ' + c.hero + '</span>' +
                  '</div>' +
                '</button>';
              }).join('') +
              '<div class="cls-locks">' + lockedHtml + '</div>' +
              '<button type="button" class="stele-12" id="stStele12">〔第十二席〕？？？ · 岁月（裂纹石碑）</button>' +
            '</div>' +
            '<div class="cls-preview">' +
              '<img class="cls-chibi" src="' + cur.chibiBase + VER + '" alt="' + cur.name + '">' +
              '<div class="cls-desc">' +
                '<div class="cls-cap">' + cur.name + ' · 专属武器：' + cur.sigName + '</div>' +
                '<p>' + cur.desc + '</p>' +
                '<div class="cls-skills">' +
                  cur.skills.filter(function (k) { return k.key === 's1' || k.key === 's2' || k.key === 'ult'; }).map(function (k) {
                    return '<span><b>' + k.label + '：</b>' + k.name + '</span>';
                  }).join('') +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="st-actions">' +
            '<span class="st-hint">※ 武器严格按职业限制（剑 / 镰刀 / 法杖 / 魔导铳），切换职业将自动记忆各自配装并保留全部行囊道具。</span>' +
            '<button type="button" class="myth-btn primary" id="stClsConfirm">' + (fromTown ? '切换为' : '承接') + '【' + cur.name + '】' + (fromTown ? '' : ' · 出征密林') + '</button>' +
          '</div>' +
        '</div>', 'modal-mode');

      var cBtns = el.querySelectorAll('[data-cid]');
      for (var i = 0; i < cBtns.length; i++) {
        cBtns[i].onclick = function () {
          ST.selectedClass = this.getAttribute('data-cid');
          if (VG.sfx) VG.sfx.jump();
          render();
        };
      }
      el.querySelector('#stStele12').onclick = function () {
        if (VG.ui) VG.ui.toast('……岁月沉默不语。你似乎遗落了某个重要之人的名字。', 2600, 'pink');
      };
      if (fromTown && el.querySelector('#stClsCancel')) {
        el.querySelector('#stClsCancel').onclick = function () { hide(); };
      }
      el.querySelector('#stClsConfirm').onclick = function () {
        if (VG.v2) VG.v2.setClass(ST.selectedClass);
        hide();
        if (ST.onDone) {
          var cb = ST.onDone;
          ST.onDone = null;
          cb(ST.selectedClass);
        } else if (fromTown) {
          if (VG.ui) VG.ui.toast('已切换传承职业：【' + clsData[ST.selectedClass].name + '】', 1800, 'jade');
        } else if (VG.v2) {
          VG.v2.startDungeon('tutorial_forest', 0);
        }
      };
    }

    render();
  };

  /* 4. 新手副本通关后：哀丽秘榭小树屋对话赠礼（收紧底部对话框高度保留完整画面） */
  ST.showTreehouse = function (onEnterOkhema) {
    if (VG.v2) VG.v2.showStoryBackdrop('bg_treehouse', false, 0, { act: 'static' });
    var sc = scripts();
    var lines = sc.treehouse_dialogues || [
      { speaker: '小昔涟', text: '呼……吓死人家了！谢谢你救了人家♪' },
      { speaker: '小昔涟', text: '这份新手行装【树屋织纹护腕】和 10 枚复活币就送给你啦！' },
      { speaker: '小昔涟', text: '顺着东边的石板路走，就能抵达前线城邦「奥赫玛」——真正的逐火之旅才刚刚开始呢♪' }
    ];
    var idx = 0;

    function drawLine() {
      var ln = lines[idx];
      var last = idx >= lines.length - 1;
      var el = show('' +
        '<div class="st-bottom-dlg with-por">' +
          '<img class="st-cyrene-side" src="assets/sprites/cyrene_portrait_happy.png' + VER + '" alt="小昔涟">' +
          '<div class="st-dlg-col">' +
            '<div class="st-dlg-head"><b>' + ln.speaker + '（哀丽秘榭树屋）</b><span class="st-step">' + (idx + 1) + ' / ' + lines.length + '</span></div>' +
            '<p class="st-dlg-p">' + ln.text + '</p>' +
            (last ? '<div class="st-gift-note">获得赠礼：【树屋织纹护腕】（防+6 / 生命+30） · 存档初始复活币：10 枚</div>' : '') +
            '<div class="st-dlg-foot">' +
              '<button type="button" class="myth-btn primary small" id="stThNext">' + (last ? '收下谢礼 · 前往奥赫玛' : '继续 ▸') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>', 'scene-mode');

      el.querySelector('#stThNext').onclick = function () {
        idx++;
        if (idx >= lines.length) {
          if (VG.v11 && VG.v11.s) {
            VG.v11.s.onboarded = true;
            if (!VG.v11.s.armors) VG.v11.s.armors = {};
            var oak = VG.v2data.armorPool.filter(function (a) { return a.id === 'arm_oak'; })[0];
            if (oak && !VG.v11.s.armors.arm_oak) {
              VG.v11.s.armors.arm_oak = Object.assign({}, oak);
              VG.v11.s.equippedArmorId = 'arm_oak';
            }
            VG.v11.save();
          }
          hide();
          if (onEnterOkhema) onEnterOkhema();
          else if (VG.v2) VG.v2.enterTown();
        } else {
          drawLine();
        }
      };
    }
    drawLine();
  };

  /* 5. 空树屋彩蛋 */
  ST.showEmptyTreehouse = function (onBack) {
    if (VG.v2) VG.v2.showStoryBackdrop('bg_treehouse', false, 0, { act: 'static' });
    var sc = scripts();
    var lines = sc.empty_treehouse_callback || [
      '你循着原路折返哀丽秘榭，推开那扇熟悉的木门。',
      '……树屋里空无一人。只有微风轻轻拂过，和木桌边几片静止不动的粉色像素花瓣。'
    ];
    var el = show('' +
      '<div class="st-bottom-dlg">' +
        '<div class="st-dlg-head"><b>哀丽秘榭 · 寂静树屋</b></div>' +
        '<p class="st-dlg-p">' + lines.join('<br>') + '</p>' +
        '<div class="st-dlg-foot">' +
          '<button type="button" class="myth-btn primary small" id="stEmptyBack">合上木门 · 返回奥赫玛</button>' +
        '</div>' +
      '</div>', 'scene-mode');

    el.querySelector('#stEmptyBack').onclick = function () {
      hide();
      if (onBack) onBack();
      else if (VG.v2) VG.v2.enterTown();
    };
  };
})();
