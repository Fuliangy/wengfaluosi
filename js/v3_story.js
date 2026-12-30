/* 《翁法罗斯战记 V2.2》开场剧情、建角、密林遇险、逐火传承双职选择、树屋赠礼与空树屋彩蛋
 * 忠实还原小说第 53 章与旧版 manifest-data.js 剧本
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var ST = (VG.story = {
    active: false,
    onDone: null,
    selectedClass: 'phainon'
  });

  function $(id) { return document.getElementById(id); }

  function scripts() {
    var m = window.__VG_MANIFEST__ || {};
    return m.scripts || {};
  }

  function lockedPreviews() {
    var m = window.__VG_MANIFEST__ || {};
    return (m.assets && m.assets.locked_classes_preview) || [];
  }

  function show(html) {
    ST.active = true;
    var el = $('v3Story');
    el.innerHTML = html;
    el.classList.add('on');
    document.body.classList.add('dlg-open');
    return el;
  }

  function hide() {
    ST.active = false;
    var el = $('v3Story');
    if (el) {
      el.classList.remove('on');
      el.innerHTML = '';
    }
    document.body.classList.remove('dlg-open');
  }

  ST.hide = hide;

  /* 1. 建角（性别 + 昵称） */
  ST.startIntro = function (onClassSelected) {
    ST.onDone = onClassSelected || null;
    if (VG.v2) VG.v2.showStoryBackdrop('bg_forest_far', false, 0);
    var s = (VG.v11 && VG.v11.s) || {};
    var curGender = s.gender || 'male';
    var curName = s.playerName || '旅人';

    var el = show('' +
      '<div class="st-panel">' +
        '<div class="myth-tag">◈ 铭刻心念 · 踏入逐火纪元</div>' +
        '<h2 class="st-title">建立你的浮梦叶旅人</h2>' +
        '<div class="st-create-row">' +
          '<img class="st-pair-img" src="assets/generated/player_travelers_pair.png?v=2.2.0" alt="双子旅人">' +
          '<div class="st-form">' +
            '<div class="st-label">选择外形</div>' +
            '<div class="st-gender-btns">' +
              '<button type="button" class="myth-btn small' + (curGender === 'male' ? ' primary' : ' ghost') + '" data-g="male">少年旅人</button>' +
              '<button type="button" class="myth-btn small' + (curGender === 'female' ? ' primary' : ' ghost') + '" data-g="female">少女旅人</button>' +
            '</div>' +
            '<label class="st-label" for="stNameInput">铭刻昵称</label>' +
            '<input id="stNameInput" class="st-input" maxlength="10" value="' + curName.replace(/"/g, '') + '" placeholder="输入昵称">' +
            '<div class="st-hint">新存档将获赠 <b>10 枚逐火复活币</b>（本版本唯一发放，请谨慎使用）。</div>' +
          '</div>' +
        '</div>' +
        '<div class="st-actions">' +
          '<button type="button" class="myth-btn primary" id="stCreateGo">推开哀丽秘榭密林</button>' +
        '</div>' +
      '</div>');

    var gPicked = curGender;
    var gBtns = el.querySelectorAll('[data-g]');
    for (var i = 0; i < gBtns.length; i++) {
      gBtns[i].onclick = function () {
        gPicked = this.getAttribute('data-g');
        for (var j = 0; j < gBtns.length; j++) {
          gBtns[j].classList.toggle('primary', gBtns[j] === this);
          gBtns[j].classList.toggle('ghost', gBtns[j] !== this);
        }
      };
    }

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

  /* 2. 密林遇险 + 小昔涟求救 + 两项抉择 */
  ST.showForestEncounter = function () {
    if (VG.v2) VG.v2.showStoryBackdrop('bg_forest_far', true, 0);
    var sc = scripts();
    var intro = sc.forest_intro || [
      '哀丽秘榭外围的密林今日格外阴冷，黑潮雾气悄然漫过树根。',
      '空地中央，粉白麦穗长裙的少女抱着书本缩成一团，头顶急促跳动着求救的感叹号！'
    ];

    var el = show('' +
      '<div class="st-dlg-wrap">' +
        '<div class="st-alert-mark">！</div>' +
        '<div class="st-dlg">' +
          '<div class="dlg-speaker">哀丽秘榭外围密林 · 遭遇黑潮</div>' +
          '<p class="st-text">' + intro.join('<br>') + '</p>' +
          '<p class="st-prompt">' + (sc.choice_prompt || '黑潮正在逼近，你手边只有一根防身木棍——') + '</p>' +
          '<div class="st-choices">' +
            '<button type="button" class="myth-btn primary" id="stHelp">' + (sc.choice_1 || '拔刀相助！护住这位粉发姑娘，义不容辞！') + '</button>' +
            '<button type="button" class="myth-btn ghost" id="stFlee">' + (sc.choice_2 || '黑雾看着好渗人……风紧扯呼，我先溜了！') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>');

    el.querySelector('#stHelp').onclick = function () { ST.showStickHit(); };
    el.querySelector('#stFlee').onclick = function () { ST.showPeacefulEnding(); };
  };

  /* 2b. 选项二：平稳终老结局（可重开） */
  ST.showPeacefulEnding = function () {
    if (VG.v2) VG.v2.showStoryBackdrop('bg_ending', false, 0);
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
        '<div class="st-actions">' +
          '<button type="button" class="myth-btn primary" id="stRestartForest">' + (sc.choice_2_restart || '重新推开那片森林') + '</button>' +
        '</div>' +
      '</div>');

    el.querySelector('#stRestartForest').onclick = function () { ST.showForestEncounter(); };
  };

  /* 2c. 选项一：木棍「叮！-1」+ 粉色涟漪时间暂停 */
  ST.showStickHit = function () {
    if (VG.v2) VG.v2.showStoryBackdrop('bg_forest_far', true, 0.08);
    if (VG.sfx) VG.sfx.armorClang();
    var sc = scripts();
    var lines = sc.choice_1_stick_hit || [
      '你抡起防身木棍冲上前，狠狠敲在黑潮怪的铠甲上——',
      '「叮！-1」',
      '黑潮怪纹丝不动，反手掀起的黑雾将你震退数步！',
      '千钧一发之际，粉发少女身周荡开淡粉涟漪，整片密林的时间仿佛静止。'
    ];
    var idx = 0;

    function drawStep() {
      var el = show('' +
        '<div class="st-dlg-wrap">' +
          '<div class="st-stick-pop' + (idx === 1 ? ' show' : '') + '">叮！ -1</div>' +
          '<div class="st-dlg">' +
            '<div class="dlg-speaker">时间凝滞 · 粉光涟漪</div>' +
            '<p class="st-text">' + lines.slice(0, idx + 1).join('<br>') + '</p>' +
            '<div class="st-actions">' +
              '<button type="button" class="myth-btn primary" id="stStickNext">' + (idx < lines.length - 1 ? '继续' : '前往逐火传承') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>');

      el.querySelector('#stStickNext').onclick = function () {
        idx++;
        if (idx >= lines.length) {
          ST.showClassSelect(false);
        } else {
          if (idx === 3 && VG.v2) VG.v2.showStoryBackdrop('bg_forest_far', true, 0.05);
          drawStep();
        }
      };
    }
    drawStep();
  };

  /* 3. 星空【逐火传承】职业选择（开放 负世剑士 & 冥镰使 + 其余灰暗预览 + 第十二席岁月石碑彩蛋） */
  ST.showClassSelect = function (fromTown) {
    ST.selectedClass = (VG.v11 && VG.v11.s && VG.v11.s.classId === 'castorice') ? 'castorice' : 'phainon';
    var clsData = VG.v2data.classes;
    var locked = lockedPreviews().slice(0, 3);
    var extraLocked = [
      { id: 'hyacine', name: '晨昏医师（待开）' },
      { id: 'anaxa', name: '理性术士（待开）' },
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
              '<h2 class="st-title" style="margin:4px 0 0;">选择你的传承职业</h2>' +
            '</div>' +
            (fromTown ? '<button type="button" class="myth-btn ghost small" id="stClsCancel">返回</button>' : '') +
          '</div>' +
          '<div class="cls-grid">' +
            '<div class="cls-cards">' +
              ['phainon', 'castorice'].map(function (cid) {
                var c = clsData[cid];
                var act = cid === ST.selectedClass ? ' active' : '';
                return '<button type="button" class="cls-card' + act + '" data-cid="' + cid + '">' +
                  '<img src="' + c.avatar + '?v=2.2.0" alt="' + c.name + '">' +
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
              '<img class="cls-hd" src="' + cur.portraitHd + '?v=2.2.0" alt="' + cur.name + '">' +
              '<div class="cls-desc">' +
                '<div class="cls-cap">' + cur.demoCaption + '</div>' +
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
            '<span class="st-hint">※ 提示：上方立绘为【极境传承演示 · 终极觉醒姿态】，当前将以基础形态起步历练。</span>' +
            '<button type="button" class="myth-btn primary" id="stClsConfirm">' + (fromTown ? '切换为' : '承接') + '【' + cur.name + '】' + (fromTown ? '' : ' · 出征密林') + '</button>' +
          '</div>' +
        '</div>');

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

  /* 4. 新手副本通关后：哀丽秘榭小树屋对话赠礼（解锁奥赫玛 + arm_oak 护具 + 确认 10 枚复活币） */
  ST.showTreehouse = function (onEnterOkhema) {
    if (VG.v2) VG.v2.showStoryBackdrop('bg_treehouse', false, 0);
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
        '<div class="st-dlg-wrap">' +
          '<img class="st-cyrene-por" src="assets/sprites/cyrene_portrait_happy.png?v=2.2.0" alt="小昔涟">' +
          '<div class="st-dlg with-por">' +
            '<div class="dlg-speaker">' + ln.speaker + '（哀丽秘榭树屋）</div>' +
            '<p class="st-text">' + ln.text + '</p>' +
            (last ? '<div class="st-gift-note">获得赠礼：【树屋织纹护腕】（防御 +6 / 生命 +30） · 存档初始复活币：10 枚（暂无其他获取途径）</div>' : '') +
            '<div class="st-actions">' +
              '<button type="button" class="myth-btn primary" id="stThNext">' + (last ? '收下谢礼 · 前往奥赫玛' : '继续') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>');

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

  /* 5. 空树屋彩蛋（抵达奥赫玛后折返哀丽秘榭） */
  ST.showEmptyTreehouse = function (onBack) {
    if (VG.v2) VG.v2.showStoryBackdrop('bg_treehouse', false, 0);
    var sc = scripts();
    var lines = sc.empty_treehouse_callback || [
      '你循着原路折返哀丽秘榭，推开那扇熟悉的木门。',
      '……树屋里空无一人。',
      '只有微风轻轻拂过，和木桌边几片静止不动的粉色像素花瓣。'
    ];
    var el = show('' +
      '<div class="st-dlg-wrap">' +
        '<div class="st-dlg">' +
          '<div class="dlg-speaker">哀丽秘榭 · 寂静树屋</div>' +
          '<p class="st-text">' + lines.join('<br>') + '</p>' +
          '<div class="st-actions">' +
            '<button type="button" class="myth-btn primary" id="stEmptyBack">合上木门 · 返回奥赫玛</button>' +
          '</div>' +
        '</div>' +
      '</div>');

    el.querySelector('#stEmptyBack').onclick = function () {
      hide();
      if (onBack) onBack();
      else if (VG.v2) VG.v2.enterTown();
    };
  };
})();
