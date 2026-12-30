/* 《翁法罗斯战记 V2.2》双职业纯 2D 横版动作引擎
 * 支持：负世剑士(双手重剑) + 冥镰使(遐蝶·幽冥巨镰+骸骨巨龙)
 * 完整规则：3 次/整本药水限制、10 枚存档复活币、专武解锁奥义冷却(未拥有每本免费试用1次)、
 *           3 大多房间副本均奖 6000 金币、防具/武器真实属性关联、分级光柱掉落
 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var A2 = VG.v2assets;
  var D = VG.v2data;
  var R = D.RULES;
  var W = D.VIEW_W, H = D.VIEW_H, GY = D.GROUND_Y;

  var E = (VG.v2 = {
    viewW: W,
    mode: 'title',       // title | story_bg | town | dungeon | clear | dead
    storyBgKey: 'bg_forest_far',
    storyCyrene: false,
    storyRipple: 0,
    storyScene: { act: 'walk', camX: 0, targetCamX: 0, travX: 110, mobX: 590, cyreneX: 340, showMobs: false, showCyrene: false, showBang: false, ripple: 0, petals: [] },
    classId: 'phainon',
    dungeonId: 'dungeon_forest',
    dungeon: null,
    roomIdx: 0,
    room: null,
    worldW: 1460,
    camX: 0,
    camShakeT: 0,
    camShakeAmp: 0,
    hitstop: 0,
    slowmoT: 0,
    time: 0,
    paused: false,
    showDmgNums: true,

    /* 整本共享状态（跨房与复活严格继承，不刷新！通关与奖励领取状态分离） */
    run: {
      potionsLeft: R.POTIONS_PER_RUN,
      trialUltUsed: false,
      cleared: false,
      rewardClaimed: false
    },
    townZoneId: 'plaza',
    strollers: [],
    hazards: [],           // 地面紫焰危险法阵（地裂术士 / Boss）
    vfxQuality: 'high',    // high | med | low
    playerIdleT: 0,        // 反站桩计时
    lastGatherHint: '',

    P: null,
    pet: null,             // 风堇专属常驻伙伴「小伊卡」单例（切职即销毁，绝不重复生成）
    keys: {},
    buf: { atk: 0, jump: 0, s1: 0, s2: 0, ult: 0, dash: 0 },
    tapLast: { left: 0, right: 0 },
    sprintDir: 0,
    jumpHeld: false,

    mobs: [],
    wavesTriggered: [],
    projs: [],
    slashes: [],
    wavesFx: [],
    flowerZones: [],
    ultFx: null,
    parts: [],
    texts: [],
    afters: [],
    loots: [],
    motes: [],
    portalOpen: false,
    portalAnim: 0,
    roomFade: 0,
    clearStats: null,
    combo: 0,
    comboT: 0,
    maxCombo: 0,
    killsTotal: 0,
    nearNpc: null,
    activeDialog: null,
    onStateChange: null
  });

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  E.setViewWidth = function (w) {
    W = clamp(Math.round(w), 640, 860);
    E.viewW = W;
    D.VIEW_W = W;
  };

  var VALID_CLASSES = ['phainon', 'castorice', 'hyacine', 'anaxa'];
  var SIG_BY_CLASS = {
    phainon: 'w_phainon',
    castorice: 'w_castorice',
    hyacine: 'w_hyacine',
    anaxa: 'w_anaxa'
  };

  function syncPet(snapToPlayer) {
    if (E.classId === 'hyacine' && E.P && E.mode !== 'title' && E.mode !== 'story_bg') {
      if (!E.pet) {
        E.pet = {
          x: E.P.x - E.P.facing * 42, y: E.P.y - 46,
          vx: 0, vy: 0, facing: E.P.facing,
          mode: 'follow', t: 0, targetId: null, hitSet: {},
          startX: E.P.x, startY: E.P.y - 46,
          animT: 0, diveCd: 0
        };
      } else if (snapToPlayer) {
        E.pet.x = E.P.x - E.P.facing * 42;
        E.pet.y = E.P.y - 46;
        E.pet.vx = 0; E.pet.vy = 0;
        E.pet.mode = 'follow'; E.pet.t = 0; E.pet.hitSet = {}; E.pet.targetId = null;
      }
    } else {
      E.pet = null;
    }
  }
  E.syncPet = syncPet;

  E.setClass = function (cid) {
    var oldCid = E.classId || (VG.v11 && VG.v11.s && VG.v11.s.classId) || 'phainon';
    var nextCid = VALID_CLASSES.indexOf(cid) >= 0 ? cid : 'phainon';
    if (VG.v11 && VG.v11.s && VG.v11.saveClassLoadout && oldCid !== nextCid) {
      VG.v11.saveClassLoadout(oldCid);
    }
    E.classId = nextCid;
    if (VG.v11 && VG.v11.s) {
      VG.v11.s.classId = E.classId;
      // 自动记忆并恢复各职业上次合法配装（一次发放初始武器，严禁跨职业穿错与复制道具）
      if (VG.v11.restoreClassLoadout) VG.v11.restoreClassLoadout(E.classId);
      else VG.v11.sanitizeEquippedWeapon(E.classId);
      VG.v11.save();
    }
    if (VG.save) VG.save.classId = E.classId;
    if (E.P) {
      var stC = getStats();
      E.P.maxHp = stC.maxHp;
      E.P.hp = Math.min(E.P.hp, stC.maxHp);
    }
    syncPet(true);
  };

  E.clearPendingState = function () {
    if (VG.v11 && VG.v11.s) {
      VG.v11.s.pendingClear = null;
      VG.v11.save();
    }
  };

  E.hasSigEquipped = function () {
    if (!VG.v11 || !VG.v11.s) return false;
    var needId = SIG_BY_CLASS[E.classId] || 'w_phainon';
    var wp = VG.v11.s.weapons[VG.v11.s.equippedId];
    return VG.v11.s.equippedId === needId && !!wp && VG.v11.canEquipWeapon(wp, E.classId).ok;
  };

  E.hasSigOwned = function () {
    if (!VG.v11 || !VG.v11.s) return false;
    var needId = SIG_BY_CLASS[E.classId] || 'w_phainon';
    return !!VG.v11.s.weapons[needId];
  };

  /** 检查是否允许当前释放奥义 */
  E.canCastUlt = function () {
    if (!E.P || (E.mode !== 'dungeon' && E.mode !== 'training') || E.P.state === 'dead') return { ok: false, reason: '' };
    if (E.mode === 'training') {
      if (E.P.ultCd > 0) return { ok: false, reason: '奥义冷却中（可点【满怒试奥义】）' };
      if (E.P.rage < 40) return { ok: false, reason: '怒气不足（可点【满怒试奥义】）' };
      return { ok: true, trial: false, training: true };
    }
    if (E.hasSigEquipped()) {
      if (E.P.ultCd > 0) return { ok: false, reason: '奥义冷却中（' + E.P.ultCd.toFixed(1) + 's）' };
      if (E.P.rage < 100) return { ok: false, reason: '怒气未满（需 100%）' };
      return { ok: true, trial: false };
    }
    // 未装备对应专武 -> 每整本仅可免费试用 1 次！
    if (E.run.trialUltUsed) {
      return { ok: false, reason: '本次副本奥义试用次数已耗尽！获取对应专属武器后，可解锁奥义冷却使用。' };
    }
    if (E.P.rage < 40) return { ok: false, reason: '蓄积 40% 怒气即可免费试用一次奥义！' };
    return { ok: true, trial: true };
  };

  function getStats() {
    var s = (VG.v11 && VG.v11.s) || {};
    if (VG.balance && VG.balance.computePlayerStats) {
      return VG.balance.computePlayerStats(s, E.classId);
    }
    var rawWp = s.weapons && s.weapons[s.equippedId];
    var validWp = (rawWp && (!VG.v11 || !VG.v11.canEquipWeapon || VG.v11.canEquipWeapon(rawWp, E.classId).ok))
      ? rawWp
      : { atk: 56, plus: 0, refine: 1 };
    return {
      atk: Math.round((24 + (validWp.atk || 56)) * (1 + ((validWp.refine || 1) - 1) * 0.045)),
      def: 16, maxHp: 220, mitigation: 0.06, ehp: 234, crit: 0.16, spdMul: 1.0, wpPlus: validWp.plus || 0
    };
  }
  E.getStats = getStats;

  function qScale() {
    var q = (VG.v11 && VG.v11.s && VG.v11.s.settings && VG.v11.s.settings.vfxQuality) || E.vfxQuality || 'high';
    return q === 'low' ? 0.35 : (q === 'med' ? 0.65 : 1.0);
  }
  function pCount(n) { return Math.max(1, Math.round(n * qScale())); }

  function frontBlocked(P, maxDist) {
    for (var i = 0; i < E.mobs.length; i++) {
      var m = E.mobs[i];
      if (!m.alive) continue;
      var dx = (m.x - P.x) * P.facing;
      if (dx > 6 && dx < maxDist + m.def.hw * 0.55 && Math.abs(m.y - P.y) < 52) return true;
    }
    return false;
  }

  function seedMotes(theme) {
    E.motes = [];
    var n = 26;
    for (var i = 0; i < n; i++) {
      E.motes.push({
        x: Math.random() * Math.max(640, W),
        y: Math.random() * (GY - 12),
        vx: rnd(-10, 12),
        vy: theme === 'town' ? rnd(4, 12) : rnd(-6, 6),
        ph: Math.random() * 6.28,
        sz: Math.random() < 0.3 ? 2 : 1,
        col: theme === 'town' ? (Math.random() < 0.45 ? '#ffd4e4' : '#ffe49e')
           : theme === 'pink' ? '#ffb8dc'
           : (Math.random() < 0.6 ? '#7dffcf' : '#c99eff')
      });
    }
  }

  function makePlayer(spawnX) {
    var st = getStats();
    return {
      x: spawnX || 160, y: GY, vx: 0, vy: 0, facing: 1,
      grounded: true, coyote: 0, dropTimer: 0,
      hp: st.maxHp, maxHp: st.maxHp, rage: 0,
      state: 'idle', stateT: 0, stepT: 0, stepHalf: 0,
      squash: 0, invul: 0, flash: 0,
      atkHitIds: {}, atkDidActive: false, atkWaveFired: false,
      cd1: 0, cd2: 0, cdDash: 0, ultCd: 0,
      dashDir: 1, plungeHit: false,
      _holdDirT: 0, hw: 18, hh: 76
    };
  }

  function sheets() {
    if (E.classId === 'castorice') return { move: 'cas_move', atk: 'cas_atk', hit: 'cas_hit' };
    if (E.classId === 'hyacine')   return { move: 'hya_move', atk: 'hya_atk', hit: 'hya_hit' };
    if (E.classId === 'anaxa')     return { move: 'ana_move', atk: 'ana_atk', hit: 'ana_hit' };
    return { move: 'hero_move', atk: 'hero_atk', hit: 'hero_hit' };
  }

  function classAccent(cid) {
    cid = cid || E.classId;
    if (cid === 'castorice') return '#d094ff';
    if (cid === 'hyacine')   return '#ff9ec8';
    if (cid === 'anaxa')     return '#4de2dc';
    return '#ffd97a';
  }

  /* ---------------- 场景切换 ---------------- */
  E.startTitle = function () {
    if (VG.training) VG.training.stop();
    E.mode = 'title';
    E.worldW = D.town.width;
    E.camX = 0;
    E.P = makePlayer(300);
    E.pet = null;
    E.mobs = []; E.projs = []; E.loots = []; E.slashes = []; E.parts = []; E.texts = []; E.afters = []; E.wavesFx = []; E.flowerZones = []; E.ultFx = null;
    E.activeDialog = null; E.portalOpen = true;
    seedMotes('town');
    notify();
  };

  E.showStoryBackdrop = function (bgKey, showCyrene, ripple, scenePatch) {
    E.mode = 'story_bg';
    E.storyBgKey = bgKey || 'bg_forest_far';
    E.storyCyrene = !!showCyrene;
    E.storyRipple = ripple || 0;
    if (scenePatch) {
      E.storyScene = Object.assign({
        act: 'static', camX: 0, targetCamX: 0, travX: 110, mobX: 590, cyreneX: 340,
        showMobs: false, showCyrene: !!showCyrene, showBang: false, ripple: ripple || 0, petals: []
      }, scenePatch);
    } else {
      E.storyScene = { act: 'static', camX: 0, targetCamX: 0, travX: 110, mobX: 590, cyreneX: 340, showMobs: false, showCyrene: !!showCyrene, showBang: false, ripple: ripple || 0, petals: [] };
    }
    E.camX = E.storyScene.camX || 0;
    seedMotes(bgKey === 'bg_treehouse' ? 'pink' : 'forest');
    notify();
  };

  E.updateStoryScene = function (patch) {
    if (!E.storyScene) return;
    Object.assign(E.storyScene, patch || {});
    if (patch && patch.ripple != null) E.storyRipple = patch.ripple;
  };

  E.getTownZone = function () {
    return (D.townZones && D.townZones[E.townZoneId]) || (D.townZones && D.townZones.plaza) || D.town;
  };

  E.enterTown = function (zoneId, spawnX) {
    if (VG.training) VG.training.stop();
    zoneId = (zoneId && D.townZones && D.townZones[zoneId]) ? zoneId : 'plaza';
    var tz = D.townZones ? D.townZones[zoneId] : D.town;
    if (VG.abyss) VG.abyss.active = false;
    E.mode = 'town';
    E.townZoneId = zoneId;
    E.room = null;
    E.dungeon = null;
    E.worldW = tz.width;
    E.P = makePlayer(spawnX != null ? spawnX : tz.spawnX);
    syncPet(true);
    E.camX = clamp(E.P.x - W * 0.44, 0, Math.max(0, E.worldW - W));
    E.mobs = []; E.projs = []; E.loots = []; E.slashes = []; E.parts = []; E.texts = []; E.afters = []; E.wavesFx = []; E.flowerZones = []; E.hazards = []; E.ultFx = null;
    E.strollers = (tz.strollers || []).map(function (st) {
      return { x: st.x, minX: st.minX, maxX: st.maxX, spd: st.spd, dir: Math.random() < 0.5 ? 1 : -1, sprKey: st.sprKey, col: st.col, cloak: st.cloak, bark: st.bark, barkT: rnd(2, 6), ph: Math.random() * 6 };
    });
    E.portalOpen = true; E.activeDialog = null; E.nearNpc = null;
    E.roomFade = 0.36; E.paused = false;
    seedMotes('town');
    if (VG.bgm) VG.bgm.play('town');
    if (VG.sfx) VG.sfx.portal();
    notify();
  };

  E.enterGather = function () {
    if (VG.training) VG.training.stop();
    if (VG.abyss) VG.abyss.active = false;
    if (VG.gather) VG.gather.reset();
    E.mode = 'gather';
    E.room = null;
    E.dungeon = null;
    E.worldW = (VG.gather && VG.gather.width) || 1760;
    E.P = makePlayer((VG.gather && VG.gather.spawnX) || 160);
    syncPet(true);
    E.camX = 0;
    E.mobs = []; E.projs = []; E.loots = []; E.slashes = []; E.parts = []; E.texts = []; E.afters = []; E.wavesFx = []; E.flowerZones = []; E.hazards = []; E.ultFx = null;
    E.portalOpen = true; E.activeDialog = null; E.nearNpc = null;
    E.roomFade = 0.38; E.paused = false;
    seedMotes('forest');
    if (VG.bgm) VG.bgm.play('town');
    if (VG.sfx) VG.sfx.portal();
    notify();
  };

  /* 奥赫玛演武训练场（零消耗、零奖励、零存档污染） */
  E.enterTraining = function () {
    if (VG.abyss) VG.abyss.active = false;
    E.mode = 'training';
    E.dungeonId = 'training';
    E.dungeon = { id: 'training', name: '奥赫玛演武场', isTraining: true, bgKey: 'bg_frontline_far' };
    E.roomIdx = 0;
    E.room = {
      id: 1, title: '奥赫玛演武场 · 训练木桩', quest: '自由测试连招、装备强化与奥义 DPS（零消耗）',
      bgKey: 'bg_frontline_far', tint: 'rgba(14,24,22,0.18)', width: 920, portalX: 800,
      isBossRoom: false,
      platforms: [{ x: 310, y: 222, w: 136, kind: 'stone' }],
      props: [{ x: 140, kind: 'pillar', s: 0.96 }, { x: 640, kind: 'pillar', s: 0.98 }],
      waves: []
    };
    E.worldW = 920;
    E.P = makePlayer(230);
    E.P.rage = 100;
    syncPet(true);
    E.camX = 0;
    E.combo = 0; E.comboT = 0; E.maxCombo = 0;
    var dx = (VG.training && VG.training.DUMMY_X) || 470;
    var dhp = (VG.training && VG.training.DUMMY_MAX_HP) || 999999;
    var dDef = {
      name: '演武重甲木桩', sheet: 'mob_elite', ai: 'dummy',
      isElite: false, isBoss: false, isDummy: true,
      hp: dhp, atk: 0, speed: 0, aggroRange: 0, atkRange: 0,
      windTime: 9, hitTime: 9, recTime: 9, cooldown: 9,
      hw: 34, hh: 98, armor: 0, knockResist: 0.14
    };
    E.mobs = [{
      id: 'training_dummy', type: 'dummy', def: dDef, name: '演武重甲木桩',
      x: dx, y: GY, vx: 0, vy: 0, facing: -1,
      hp: dhp, maxHp: dhp, hpTrail: dhp,
      atk: 0, heavyMul: 1, spdMulBase: 0, atkSpdMul: 0,
      isAbyssBoss: false, phase: 1, summonCd: 99,
      armor: 0, maxArmor: 0, brokenT: 0, slowT: 0, weakStacks: 0, weakT: 0,
      state: 'idle', stateT: 0, atkCd: 99, atkMode: 'cleave',
      didHit: false, flash: 0, hitShake: 0, grounded: true, dyingT: 0, alive: true, animT: 0
    }];
    E.wavesTriggered = [];
    E.projs = []; E.slashes = []; E.wavesFx = []; E.flowerZones = []; E.hazards = []; E.ultFx = null;
    E.parts = []; E.texts = []; E.afters = []; E.loots = [];
    E.portalOpen = false; E.activeDialog = null; E.nearNpc = null; E.roomFade = 0.3; E.paused = false;
    seedMotes('town');
    if (VG.training) VG.training.start();
    if (VG.bgm) VG.bgm.play('dungeon');
    if (VG.sfx) VG.sfx.portal();
    notify();
  };

  E.startAbyssRun = function () {
    if (!VG.abyss) return { ok: false, msg: '深渊模块未加载' };
    var r = VG.abyss.startRun();
    if (!r.ok) { if (VG.ui) VG.ui.toast(r.msg, 2600, 'pink'); return r; }
    E.run = { potionsLeft: R.POTIONS_PER_RUN, trialUltUsed: false, cleared: false, rewardClaimed: false };
    E.combo = 0; E.comboT = 0; E.maxCombo = 0; E.killsTotal = 0;
    E.clearStats = { coins: 0, shards: 0, mithril: 0, gears: [], time: 0, isAbyss: true };
    E.P = makePlayer(105);
    E.enterAbyssFloor(1);
    return { ok: true };
  };

  E.enterAbyssFloor = function (floor) {
    if (!VG.abyss) return;
    VG.abyss.floor = floor;
    var room = VG.abyss.buildFloorRoom(floor);
    E.mode = 'dungeon';
    E.dungeonId = 'endless_abyss';
    E.dungeon = { id: 'endless_abyss', name: '无尽极境深渊', bgKey: room.bgKey, isAbyss: true };
    E.roomIdx = floor - 1;
    E.room = room;
    E.worldW = room.width;
    E.camX = 0;
    if (E.P) { E.P.x = 105; E.P.y = GY; E.P.vx = 0; E.P.vy = 0; E.P.grounded = true; E.P.state = 'idle'; }
    else E.P = makePlayer(105);
    E.mobs = []; E.wavesTriggered = room.waves.map(function () { return false; });
    syncPet(true);
    E.projs = []; E.slashes = []; E.wavesFx = []; E.flowerZones = []; E.hazards = []; E.ultFx = null;
    E.parts = []; E.texts = []; E.afters = []; E.loots = [];
    E.portalOpen = false; E.portalAnim = 0; E.roomFade = 0.34; E.activeDialog = null; E.nearNpc = null; E.paused = false;
    seedMotes('abyss');
    triggerWave(0);
    if (VG.bgm) VG.bgm.play(room.isBossRoom ? 'boss' : 'abyss');
    if (VG.sfx) VG.sfx.portal();
    notify();
  };

  E.startDungeon = function (dungeonId, roomIndex) {
    if (VG.training) VG.training.stop();
    if (VG.abyss) VG.abyss.active = false;
    var dCfg = D.dungeons[dungeonId] || D.dungeons.dungeon_forest;
    if (roomIndex == null) roomIndex = 0;

    if (roomIndex === 0) {
      E.run = {
        potionsLeft: R.POTIONS_PER_RUN,
        trialUltUsed: false,
        cleared: false,
        rewardClaimed: false
      };
      if (VG.v11 && VG.v11.s && VG.v11.s.pendingClear) {
        VG.v11.s.pendingClear = null;
        VG.v11.save();
      }
      E.combo = 0; E.comboT = 0; E.maxCombo = 0; E.killsTotal = 0;
      E.clearStats = { coins: 0, shards: 0, mithril: 0, gears: [], time: 0, isTutorial: !!dCfg.isTutorial };
      E.P = makePlayer(105);
      if (VG.v11 && VG.v11.s && !dCfg.isTutorial) {
        VG.v11.s.fatigue = Math.max(0, (VG.v11.s.fatigue || 0) - 8);
        VG.v11.save();
      }
    } else {
      var oldHp = E.P ? E.P.hp : 220;
      var oldRage = E.P ? E.P.rage : 0;
      var oldUltCd = E.P ? E.P.ultCd : 0;
      E.P = makePlayer(100);
      E.P.hp = Math.min(E.P.maxHp, oldHp + Math.round(E.P.maxHp * 0.22));
      E.P.rage = oldRage;
      E.P.ultCd = oldUltCd;
    }

    E.mode = 'dungeon';
    E.dungeonId = dCfg.id;
    E.dungeon = dCfg;
    E.roomIdx = roomIndex;
    E.room = dCfg.rooms[roomIndex];
    E.worldW = E.room.width;
    E.camX = 0;
    E.mobs = [];
    syncPet(true);
    E.wavesTriggered = E.room.waves.map(function () { return false; });
    E.projs = []; E.slashes = []; E.wavesFx = []; E.flowerZones = []; E.hazards = []; E.ultFx = null;
    E.parts = []; E.texts = []; E.afters = []; E.loots = [];
    E.portalOpen = false; E.portalAnim = 0; E.roomFade = 0.40; E.activeDialog = null; E.nearNpc = null; E.paused = false;
    seedMotes('forest');
    triggerWave(0);
    if (VG.bgm) VG.bgm.play(E.room.isBossRoom ? 'boss' : 'dungeon');
    if (VG.sfx) VG.sfx.portal();
    notify();
  };

  E.startForest = function (roomIndex) { E.startDungeon('dungeon_forest', roomIndex || 0); };

  function triggerWave(idx) {
    if (!E.room || E.wavesTriggered[idx]) return;
    E.wavesTriggered[idx] = true;
    var w = E.room.waves[idx];
    var diff = (VG.balance && VG.balance.DUNGEON_DIFFICULTY && VG.balance.DUNGEON_DIFFICULTY[E.dungeonId]) || null;
    for (var i = 0; i < w.mobs.length; i++) {
      var md = w.mobs[i];
      var def = D.mobDefs[md.type] || D.mobDefs.rush;
      var sc = md.hpScale || 1.0;
      var hp, atk, heavyMul = 2.0;
      if (md.hp != null) {
        hp = Math.round(md.hp);
        atk = Math.round(md.atk != null ? md.atk : def.atk);
        heavyMul = md.heavyMul || 2.15;
      } else if (diff) {
        hp = Math.round((def.isElite ? diff.eliteHp : diff.mobHp) * sc);
        atk = Math.round((def.isElite ? diff.eliteAtk : diff.mobAtk) * Math.pow(sc, 0.35));
        heavyMul = diff.heavyMul || 2.0;
      } else {
        hp = Math.round(def.hp * sc);
        atk = Math.round(def.atk * sc);
      }
      var maxArmor = def.armor ? Math.round(def.armor * Math.max(1, hp / Math.max(1, def.hp) * 0.45)) : 0;
      E.mobs.push({
        id: Math.random().toString(36).slice(2, 9),
        type: md.type, def: def, name: md.name || def.name,
        x: md.x, y: GY, vx: 0, vy: 0, facing: -1,
        hp: hp, maxHp: hp, hpTrail: hp,
        atk: atk, heavyMul: heavyMul,
        spdMulBase: md.spdMul || 1.0,
        atkSpdMul: md.atkSpdMul || 1.0,
        isAbyssBoss: !!md.isAbyssBoss,
        phase: 1, summonCd: 6.5,
        armor: maxArmor, maxArmor: maxArmor,
        brokenT: 0, slowT: 0, weakStacks: 0, weakT: 0,
        state: 'idle', stateT: 0, atkCd: rnd(0.55, 1.1), atkMode: 'cleave',
        didHit: false, flash: 0, hitShake: 0, grounded: true, dyingT: 0, alive: true, animT: Math.random() * 6
      });
      spawnBurst(md.x, GY - 34, pCount(8), '#a06aff', 70);
    }
  }

  function notify() { if (E.onStateChange) E.onStateChange(E.mode); }

  /* ---------------- 战斗与掉落 ---------------- */
  function addShake(amp, dur) {
    E.camShakeAmp = Math.max(E.camShakeAmp, amp);
    E.camShakeT = Math.max(E.camShakeT, dur);
  }

  function spawnText(x, y, txt, col, scale, life) {
    if (!E.showDmgNums && /^\d/.test(txt)) return;
    E.texts.push({ x: x + rnd(-8, 8), y: y, vy: -46, text: txt, col: col || '#fff5c8', s: scale || 1, t: 0, life: life || 0.72 });
  }
  E.spawnText = spawnText;

  function spawnBurst(x, y, n, col, spd, grav) {
    n = pCount(n);
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2, sp = rnd(spd * 0.35, spd);
      E.parts.push({
        x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - rnd(10, 45),
        grav: grav != null ? grav : 280, col: col, sz: Math.random() < 0.35 ? 3 : 2, t: 0, life: rnd(0.24, 0.56)
      });
    }
  }

  function spawnSlashSpark(x, y, dir, col, n) {
    n = pCount(n);
    for (var i = 0; i < n; i++) {
      var ang = (dir > 0 ? 0 : Math.PI) + rnd(-0.85, 0.85), sp = rnd(80, 220);
      E.parts.push({
        x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 20,
        grav: 180, col: i % 3 === 0 ? '#ffffff' : col, sz: i % 2 === 0 ? 3 : 2, t: 0, life: rnd(0.14, 0.3)
      });
    }
  }

  function spawnButterflies(x, y, n) {
    n = pCount(n);
    for (var i = 0; i < n; i++) {
      E.parts.push({
        kind: 'bfly', x: x + rnd(-16, 16), y: y + rnd(-18, 8),
        vx: rnd(-65, 65), vy: rnd(-85, -24), grav: -18,
        col: '#d898ff', sz: rnd(12, 18), t: 0, life: rnd(0.55, 0.95), ph: Math.random() * 6
      });
    }
  }

  function addSlashArc(x, y, facing, kind, color) {
    E.slashes.push({ x: x, y: y, facing: facing, kind: kind, col: color, t: 0, life: kind === 'slam' ? 0.30 : 0.24 });
  }

  function checkMeleeHit(box, opts) {
    var P = E.P, st = getStats(), hits = 0;
    for (var i = 0; i < E.mobs.length; i++) {
      var m = E.mobs[i];
      if (!m.alive || opts.hitSet[m.id]) continue;
      if (box.x1 >= m.x - m.def.hw && box.x0 <= m.x + m.def.hw && box.y1 >= m.y - m.def.hh && box.y0 <= m.y) {
        opts.hitSet[m.id] = true;
        hits++;
        applyHitToMob(m, st, opts);
      }
    }
    if (hits > 0) {
      P.rage = Math.min(100, P.rage + hits * (opts.rageGain != null ? opts.rageGain : 7));
      if (VG.sfx) VG.sfx.hitSlash(opts.heavy ? 3 : 1);
      E.hitstop = Math.max(E.hitstop, opts.hitstop || 0.048);
      addShake(opts.shake || 2.4, opts.shakeDur || 0.11);
      if (opts.leech && P.hp < P.maxHp) {
        P.hp = Math.min(P.maxHp, P.hp + opts.leech);
        spawnText(P.x, P.y - 78, '+' + opts.leech, '#c89eff', 0.85, 0.55);
      }
    }
    return hits;
  }

  function applyHitToMob(m, st, opts) {
    var P = E.P;
    var isCounter = (m.state === 'wind' || m.state === 'atk');
    var isAir = !m.grounded;
    var mul = opts.dmgMul || 1.0;
    if (isCounter) mul *= 1.28;
    if (isAir) mul *= 1.15;
    if (m.brokenT > 0) mul *= 1.3;
    var isCrit = Math.random() < st.crit || (isCounter && Math.random() < 0.4);
    var cDmg = st.critDmg || 1.5;
    if (isCrit) mul *= cDmg;

    var dmg = Math.max(1, Math.round(st.atk * mul * rnd(0.94, 1.06)));
    // 黑潮盾卫正面持盾减伤（绕背闪避或重击破甲可绕开！）
    var hitFromFront = (m.facing < 0 && P.x < m.x) || (m.facing > 0 && P.x > m.x);
    if (m.def.frontGuard && hitFromFront && m.armor > 0 && m.brokenT <= 0 && !opts.heavy) {
      dmg = Math.max(1, Math.round(dmg * (1 - m.def.frontGuard)));
      spawnText(m.x, m.y - m.def.hh - 2, '格挡', '#c8d6ee', 0.85, 0.55);
    }
    if (m.def.isDummy) {
      m.hp = m.hp - dmg;
      if (m.hp < 50000) { m.hp = m.maxHp; m.hpTrail = m.maxHp; }
      if (VG.training) VG.training.recordHit(dmg);
    } else {
      m.hp = Math.max(0, m.hp - dmg);
    }
    m.flash = 0.075; m.hitShake = 0.12;
    if (!m.def.isDummy) m.facing = P.x < m.x ? -1 : 1;
    if (opts.slowT) m.slowT = Math.max(m.slowT, opts.slowT);

    E.combo++; E.comboT = 3.0;
    if (E.combo > E.maxCombo) E.maxCombo = E.combo;

    var dir = P.x <= m.x ? 1 : -1;
    var col = classAccent();
    spawnSlashSpark(m.x - dir * 6, m.y - m.def.hh * 0.56, dir, isCounter ? '#ff8ca8' : col, opts.heavy ? 12 : 7);
    if (E.classId === 'castorice') spawnButterflies(m.x, m.y - m.def.hh * 0.55, opts.heavy ? 4 : 2);
    if (E.classId === 'hyacine' && Math.random() < 0.55) {
      E.parts.push({ kind: 'feather', x: m.x, y: m.y - m.def.hh * 0.55, vx: rnd(-48, 48), vy: rnd(-70, -25), grav: 40, col: '#ffe4f2', sz: 14, t: 0, life: 0.65, ph: Math.random() * 6 });
    }

    // 那刻夏被动【弱点分析】：普攻/指定技能叠层（上限3层），满层再命中或技能引爆打出额外真实解析伤害
    if (opts.addWeak) {
      m.weakT = 8.0;
      if ((m.weakStacks || 0) >= 3) {
        m.weakStacks = 0;
        var popDmg = Math.max(1, Math.round(st.atk * 0.76));
        if (m.def.isDummy) { m.hp -= popDmg; if (m.hp < 50000) m.hp = m.maxHp; if (VG.training) VG.training.recordHit(popDmg); }
        else m.hp = Math.max(0, m.hp - popDmg);
        spawnText(m.x, m.y - m.def.hh - 26, '弱点解析 ' + popDmg, '#58f2e8', 1.12, 0.82);
        spawnBurst(m.x, m.y - m.def.hh * 0.5, 12, '#4de2dc', 135, 90);
      } else {
        m.weakStacks = (m.weakStacks || 0) + 1;
      }
    }
    if (opts.detonateWeak && (m.weakStacks || 0) > 0) {
      var stks = m.weakStacks;
      m.weakStacks = 0; m.weakT = 0;
      var detDmg = Math.max(1, Math.round(st.atk * stks * (opts.detonateWeakMul || 0.58)));
      if (m.def.isDummy) { m.hp -= detDmg; if (m.hp < 50000) m.hp = m.maxHp; if (VG.training) VG.training.recordHit(detDmg); }
      else m.hp = Math.max(0, m.hp - detDmg);
      spawnText(m.x, m.y - m.def.hh - 28, '引爆×' + stks + ' ' + detDmg, '#6ef7ff', 1.24, 0.92);
      spawnBurst(m.x, m.y - m.def.hh * 0.5, 16, '#4de2dc', 165, 80);
    }

    var armored = m.armor > 0 && m.brokenT <= 0;
    if (armored) {
      m.armor = Math.max(0, m.armor - (opts.armorDmg || 22) * (isCounter ? 1.5 : 1));
      if (m.armor <= 0) {
        m.brokenT = 4.2; armored = false;
        spawnText(m.x, m.y - m.def.hh - 14, '破甲！BREAK', '#7df0ff', 1.25, 0.95);
        spawnBurst(m.x, m.y - m.def.hh * 0.5, 18, '#ffd97a', 150);
        if (VG.sfx) VG.sfx.armorBreak();
        E.hitstop = Math.max(E.hitstop, 0.11); addShake(5.5, 0.22);
      } else {
        if (VG.sfx) VG.sfx.armorClang();
      }
    }

    if (isCounter) spawnText(m.x, m.y - m.def.hh - 2, '破招!', '#ff98b8', 0.95, 0.72);
    else if (isAir) spawnText(m.x, m.y - m.def.hh - 2, '凌空!', '#98ffe0', 0.85, 0.62);

    spawnText(m.x - dir * 6, m.y - m.def.hh * 0.56 - 12, (VG.balance ? VG.balance.formatNum(dmg) : dmg) + (isCrit ? '!' : ''), isCrit ? '#ffd95e' : '#ffffff', isCrit ? 1.2 : 0.95, 0.72);

    if (m.def.isDummy) {
      m.vx = dir * 14;
      return;
    }
    if (m.hp <= 0) { killMob(m, dir); return; }

    if (!armored) {
      var kr = m.def.knockResist || 1.0;
      var kx = opts.knockX != null ? opts.knockX : 82;
      m.vx = dir * kx * kr;
      if (opts.launchY) {
        m.vy = opts.launchY * Math.max(0.75, kr);
        m.grounded = false; m.state = 'airborne'; m.stateT = 0; m.didHit = false;
      } else if (!m.grounded) {
        m.vy = Math.min(m.vy, -145); m.state = 'airborne'; m.stateT = 0;
      } else if (m.state !== 'down') {
        m.state = 'hurt'; m.stateT = 0; m.didHit = false;
      }
    } else {
      m.vx = dir * 18;
    }
  }

  function killMob(m, dir) {
    m.alive = false; m.state = 'die'; m.dyingT = 0.55;
    m.vx = dir * 130; m.vy = -170; m.grounded = false;
    E.killsTotal++;
    spawnBurst(m.x, m.y - 32, 16, '#9f60ea', 135);
    if (VG.sfx) VG.sfx.enemyDie();

    // 掉落体系（深渊单层奖励由 VG.abyss.onFloorCleared 统一结算，此处仅处理普通副本掉落与视觉光柱！）
    if (E.dungeonId === 'endless_abyss') {
      spawnBurst(m.x, m.y - 34, m.def.isBoss ? 28 : 10, m.def.isBoss ? '#ff9ad6' : '#b878ff', m.def.isBoss ? 190 : 110);
      return;
    }
    if (m.def.isElite) {
      E.slowmoT = 0.5; addShake(6, 0.28);
      spawnLoot(m.x - 16, m.y - 24, 'shard', '黑潮晶屑 ×4', '#c59cff', 4, 'purple');
      var isAbyss = E.dungeonId === 'dungeon_abyss';
      var isHard = E.dungeonId === 'frontline' || isAbyss;
      if (isHard) {
        spawnLoot(m.x - 2, m.y - 30, 'core', '深渊蚀核 ×1', '#b478ff', 1, 'purple');
      }
      if (Math.random() < (isAbyss ? 0.85 : isHard ? 0.55 : 0.38)) {
        spawnLoot(m.x + 14, m.y - 32, 'mithril', '【粉】黎明秘银', '#ff9ad6', 1, 'pink');
      }
      // 概率掉落 4 部位可强化防具
      var armorChance = isAbyss ? 0.85 : (isHard ? 0.70 : 0.55);
      if (Math.random() < armorChance) {
        var pool = D.armorPool.filter(function (a) { return isAbyss ? a.rarity >= 4 : (isHard ? a.rarity >= 4 : a.rarity <= 4.5); });
        var pick = pool[Math.floor(Math.random() * pool.length)] || D.armorPool[5];
        spawnLoot(m.x + 32, m.y - 36, 'armor', pick.name, pick.rarity >= 4.5 ? '#ff9ad6' : '#a88eff', pick, pick.rarity >= 4.5 ? 'pink' : 'purple');
      }
    } else {
      if (Math.random() < 0.44) spawnLoot(m.x, m.y - 22, 'shard', '黑潮晶屑', '#c59cff', 1, 'blue');
    }
  }

  function spawnLoot(x, y, kind, label, col, val, beam) {
    E.loots.push({
      x: x, y: y, vx: rnd(-50, 50), vy: rnd(-205, -135),
      kind: kind, label: label, col: col, val: val, beam: beam || 'blue', life: 30, bob: Math.random() * 6
    });
  }

  /* ---------------- 输入 / 药水(限3次) / 复活币(10枚限次) ---------------- */
  E.setKey = function (name, down) {
    if (name === 'left' || name === 'right') {
      if (down && !E.keys[name]) {
        var now = performance.now();
        if (now - E.tapLast[name] < 270) E.sprintDir = name === 'left' ? -1 : 1;
        E.tapLast[name] = now;
      }
      if (!down && E.sprintDir === (name === 'left' ? -1 : 1)) E.sprintDir = 0;
    }
    if (name === 'jump') {
      if (down && !E.keys.jump) E.buf.jump = 0.14;
      E.jumpHeld = down;
    }
    if (down && !E.keys[name]) {
      if (name === 'atk') E.buf.atk = 0.18;
      if (name === 's1') E.buf.s1 = 0.18;
      if (name === 's2') E.buf.s2 = 0.18;
      if (name === 'ult') E.buf.ult = 0.18;
      if (name === 'dash') E.buf.dash = 0.16;
    }
    E.keys[name] = down;
  };

  E.clearInputs = function () { E.keys = {}; E.jumpHeld = false; E.sprintDir = 0; };

  /* 每完整副本严格限 3 次药水（跨房/复活均不刷新！） */
  E.drinkPotion = function () {
    if (E.mode !== 'dungeon' || !E.P || E.P.state === 'dead') return false;
    if (E.run.potionsLeft <= 0) {
      if (VG.ui) VG.ui.toast('本次副本药水次数已耗尽（3/3）', 1900, 'pink');
      return false;
    }
    if (E.P.hp >= E.P.maxHp) {
      if (VG.ui) VG.ui.toast('当前生命已满', 1100);
      return false;
    }
    E.run.potionsLeft--;
    var heal = Math.round(E.P.maxHp * 0.48);
    E.P.hp = Math.min(E.P.maxHp, E.P.hp + heal);
    spawnText(E.P.x, E.P.y - 84, '+' + heal, '#78ffbe', 1.15, 0.85);
    spawnBurst(E.P.x, E.P.y - 40, 10, '#78ffbe', 90);
    if (VG.sfx) VG.sfx.loot();
    return true;
  };

  /* 复活币：存档级仅 10 枚，扣除立即存档，保留已消耗的药水与免费奥义次数！ */
  E.revive = function () {
    if (!E.P || E.mode !== 'dead') return false;
    var left = (VG.v11 && VG.v11.s.reviveCoins) || 0;
    if (left <= 0) {
      if (VG.ui) VG.ui.toast('复活币已耗尽，请重新挑战或返回奥赫玛', 2200, 'pink');
      return false;
    }
    VG.v11.s.reviveCoins = left - 1;
    VG.v11.save();
    E.mode = 'dungeon';
    E.P.hp = Math.round(E.P.maxHp * 0.72);
    E.P.state = 'getup'; E.P.stateT = 0; E.P.invul = 2.3;
    syncPet(true);
    spawnBurst(E.P.x, E.P.y - 40, 22, '#ffd97a', 150);
    if (VG.sfx) VG.sfx.clear();
    notify();
    return true;
  };

  /* ---------------- 动作触发（四职业独立节奏与技能冷却） ---------------- */
  function startAttack(name) {
    var P = E.P;
    var cid = E.classId;
    var cas = cid === 'castorice';
    var hya = cid === 'hyacine';
    var ana = cid === 'anaxa';
    P.state = name; P.stateT = 0; P.atkHitIds = {}; P.atkDidActive = false; P.atkWaveFired = false; P.plungeHit = false;
    if (E.keys.left) P.facing = -1;
    else if (E.keys.right) P.facing = 1;

    if (name === 'atk1' && VG.sfx) VG.sfx.swingHeavy(ana ? 1.48 : hya ? 1.42 : cas ? 1.18 : 1.0);
    if (name === 'atk2' && VG.sfx) VG.sfx.swingHeavy(ana ? 1.56 : hya ? 1.50 : cas ? 1.32 : 1.14);
    if (name === 'atk3' && VG.sfx) VG.sfx.swingHeavy(ana ? 1.28 : hya ? 1.22 : cas ? 0.96 : 0.84);
    if (name === 'air_atk' && VG.sfx) VG.sfx.swingHeavy(ana ? 1.52 : hya ? 1.42 : cas ? 1.24 : 1.1);

    if (name === 'skill1') {
      P.cd1 = ana ? 4.8 : hya ? 4.4 : cas ? 5.2 : 4.6;
      if (!cas && !hya && !ana) {
        P.vy = -255; P.grounded = false; P.vx = P.facing * 120;
      } else {
        P.vx = P.facing * (cas ? 35 : -12);
      }
      if (VG.sfx) VG.sfx.swingHeavy(hya || ana ? 1.28 : 0.75);
    }
    if (name === 'skill2') {
      P.cd2 = ana ? 5.4 : hya ? 5.2 : cas ? 4.2 : 3.6;
      P.vx = -P.facing * (ana || hya ? 20 : 30);
      if (VG.sfx) VG.sfx.swingHeavy(hya || ana ? 1.22 : 0.95);
    }
    if (name === 'ult') {
      var chk = E.canCastUlt();
      if (!chk.ok) {
        P.state = 'idle';
        if (VG.ui && chk.reason) VG.ui.toast(chk.reason, 2600, 'pink');
        return;
      }
      var st = getStats();
      if (chk.training) {
        P.rage = 0;
        P.ultCd = 0.8;
      } else if (chk.trial) {
        E.run.trialUltUsed = true;
        P.rage = 0;
        if (VG.ui) VG.ui.toast('已使用本次副本免费奥义试用（1/1）！', 2200, 'jade');
      } else {
        P.rage = 0;
        P.ultCd = (st && st.ultCd) ? st.ultCd : R.SIG_ULT_CD;
      }
      P.invul = Math.max(P.invul, 1.35);
      P.vx = 0;
      var uKind = cas ? 'dragon_bloom' : hya ? 'dawn_heal' : ana ? 'alchemy_end' : 'dawn_sword';
      E.ultFx = {
        kind: uKind,
        x: P.x, y: GY, facing: P.facing, t: 0, life: ana ? 1.18 : 1.05, hitDone: false, waveIdx: 0
      };
      if (hya && E.pet) { E.pet.mode = 'heal'; E.pet.t = 0; }
      if (VG.sfx) VG.sfx.ult();
      addShake(hya ? 3.5 : 6, 0.52);
    }
  }

  function startDash() {
    var P = E.P;
    var cid = E.classId;
    P.state = 'dash'; P.stateT = 0; P.cdDash = 0.56; P.invul = Math.max(P.invul, 0.26);
    P.dashDir = E.keys.left ? -1 : E.keys.right ? 1 : P.facing;
    P.facing = P.dashDir; P.vx = P.dashDir * (cid === 'castorice' ? 370 : cid === 'hyacine' ? 360 : cid === 'anaxa' ? 355 : 345);
    P.vy = Math.min(P.vy, 0);
    spawnBurst(P.x, P.y - 16, 7, classAccent(), 75, 50);
    if (cid === 'hyacine') {
      for (var fi = 0; fi < pCount(4); fi++) {
        E.parts.push({ kind: 'feather', x: P.x, y: P.y - rnd(20, 56), vx: -P.facing * rnd(25, 80), vy: rnd(-55, -15), grav: 45, col: '#ffe8f5', sz: 15, t: 0, life: 0.58, ph: fi });
      }
    }
    if (VG.sfx) VG.sfx.dash();
  }

  function isActionState(st) {
    return st === 'atk1' || st === 'atk2' || st === 'atk3' || st === 'air_atk' || st === 'plunge' ||
           st === 'skill1' || st === 'skill2' || st === 'ult' || st === 'dash';
  }

  /* ---------------- 主循环 ---------------- */
  E.update = function (rawDt) {
    var dt = Math.min(0.05, Math.max(0.001, rawDt));
    E.time += dt;

    for (var mi = 0; mi < E.motes.length; mi++) {
      var mt = E.motes[mi];
      mt.x += mt.vx * dt; mt.y += (mt.vy + Math.sin(E.time * 1.6 + mt.ph) * 5) * dt;
      if (mt.x < 0) mt.x += W; if (mt.x > W) mt.x -= W;
      if (mt.y < 0) mt.y += GY - 14; if (mt.y > GY - 10) mt.y -= GY - 14;
    }

    if (E.roomFade > 0) E.roomFade = Math.max(0, E.roomFade - dt * 1.9);
    if (E.camShakeT > 0) { E.camShakeT = Math.max(0, E.camShakeT - dt); if (E.camShakeT <= 0) E.camShakeAmp = 0; }
    if (E.storyRipple > 0) E.storyRipple = Math.min(1.5, E.storyRipple + dt * 1.4);

    if (E.mode === 'title') {
      E.camX = (Math.sin(E.time * 0.22) * 0.5 + 0.5) * 260;
      if (E.P) E.P.x = E.camX + 210;
      return;
    }
    if (E.mode === 'story_bg') {
      var sc = E.storyScene;
      if (sc) {
        sc.camX += (sc.targetCamX - sc.camX) * Math.min(1, dt * 3.2);
        if (sc.act === 'lunge' && sc.travX < sc.mobX - 66) sc.travX = Math.min(sc.mobX - 66, sc.travX + 260 * dt);
        if (sc.act === 'recoil' && sc.travX > 145) sc.travX = Math.max(145, sc.travX - 240 * dt);
        if (sc.ripple > 0 && sc.ripple < 1.8) sc.ripple += dt * 0.9;
        if (sc.showPetals) {
          if (sc.petals.length < 22 && Math.random() < 0.35) {
            sc.petals.push({ x: Math.random() * W, y: -8, vx: rnd(-26, -8), vy: rnd(22, 46), sz: rnd(2.5, 5), rot: Math.random() * 6 });
          }
          for (var pi = sc.petals.length - 1; pi >= 0; pi--) {
            var pt0 = sc.petals[pi];
            pt0.x += (pt0.vx + Math.sin(E.time * 3 + pi) * 8) * dt;
            pt0.y += pt0.vy * dt; pt0.rot += dt * 2.2;
            if (pt0.y > H + 10) sc.petals.splice(pi, 1);
          }
        }
      }
      return;
    }
    if (E.paused || E.activeDialog) return;

    if (E.slowmoT > 0) { E.slowmoT = Math.max(0, E.slowmoT - dt); dt *= 0.36; }
    if (E.hitstop > 0) { E.hitstop = Math.max(0, E.hitstop - rawDt); updateFxOnly(dt * 0.3); return; }

    if (E.mode === 'dungeon' && E.clearStats) E.clearStats.time += dt;
    if (E.comboT > 0) { E.comboT -= dt; if (E.comboT <= 0) E.combo = 0; }

    var P = E.P;
    if (P.cd1 > 0) P.cd1 = Math.max(0, P.cd1 - dt);
    if (P.cd2 > 0) P.cd2 = Math.max(0, P.cd2 - dt);
    if (P.cdDash > 0) P.cdDash = Math.max(0, P.cdDash - dt);
    if (P.ultCd > 0) P.ultCd = Math.max(0, P.ultCd - dt);
    if (P.invul > 0) P.invul = Math.max(0, P.invul - dt);
    if (P.flash > 0) P.flash = Math.max(0, P.flash - dt);
    if (P.squash > 0) P.squash = Math.max(0, P.squash - dt * 6);
    if (P.dropTimer > 0) P.dropTimer = Math.max(0, P.dropTimer - dt);
    for (var bk in E.buf) if (E.buf[bk] > 0) E.buf[bk] = Math.max(0, E.buf[bk] - dt);

    updatePlayer(dt);
    updatePet(dt);
    updateUltFx(dt);
    updateFlowerZones(dt);
    if (E.mode === 'dungeon') {
      updateWaves();
      updateMobs(dt);
      updateHazards(dt);
      updateLoots(dt);
      updatePortal(dt);
    } else if (E.mode === 'training') {
      updateMobs(dt);
      if (VG.training) VG.training.tick(dt);
    } else if (E.mode === 'town') {
      updateTownInteract(dt);
    } else if (E.mode === 'gather') {
      updateGatherInteract(dt);
    }
    updateProjs(dt);
    updateFxOnly(dt);

    var targetCam = clamp(P.x - W * 0.44 + P.facing * 42, 0, Math.max(0, E.worldW - W));
    E.camX += (targetCam - E.camX) * Math.min(1, dt * 7.5);
  };

  function getFloorAt(x, oldY, newY, ignorePlat) {
    if (newY >= GY) return GY;
    if (!ignorePlat && E.room && E.room.platforms && newY >= oldY) {
      for (var i = 0; i < E.room.platforms.length; i++) {
        var pl = E.room.platforms[i];
        if (x >= pl.x + 8 && x <= pl.x + pl.w - 8 && oldY <= pl.y + 4 && newY >= pl.y) return pl.y;
      }
    }
    return null;
  }

  function updatePlayer(dt) {
    var P = E.P, cid = E.classId, cas = cid === 'castorice', hya = cid === 'hyacine', ana = cid === 'anaxa', sh = sheets();
    var canFight = (E.mode === 'dungeon' || E.mode === 'training');
    P.stateT += dt;
    if (P.grounded) P.coyote = 0.11; else P.coyote = Math.max(0, P.coyote - dt);

    var moveInput = (E.keys.right ? 1 : 0) - (E.keys.left ? 1 : 0);
    P._holdDirT = moveInput !== 0 ? (P._holdDirT || 0) + dt : 0;
    var running = (moveInput !== 0) && (E.keys.shift || E.keys.sprint || E.sprintDir === moveInput || P._holdDirT > 0.28);

    if (P.state === 'dead') {
      P.vy += 1100 * dt; P.y += P.vy * dt;
      if (P.y >= GY) { P.y = GY; P.vy = 0; P.vx *= 0.8; }
      return;
    }

    if (P.state === 'hurt') {
      P.vx *= Math.pow(0.08, dt);
      if (P.stateT >= 0.24) { P.state = P.grounded ? 'idle' : 'fall'; P.stateT = 0; }
    } else if (P.state === 'airborne') {
      P.vy += 1080 * dt;
      if (P.grounded && P.stateT > 0.08) {
        P.state = 'down'; P.stateT = 0; P.vx *= 0.35;
        spawnBurst(P.x, P.y, 7, '#a8b09a', 65, 180);
        if (VG.sfx) VG.sfx.land();
      }
    } else if (P.state === 'down') {
      P.vx *= Math.pow(0.02, dt);
      if (P.stateT >= 0.42) { P.state = 'getup'; P.stateT = 0; P.invul = Math.max(P.invul, 0.55); }
    } else if (P.state === 'getup') {
      P.vx = 0;
      if (P.stateT >= 0.26) { P.state = 'idle'; P.stateT = 0; }
    } else if (P.state === 'dash') {
      if (Math.random() < (0.72 * qScale())) {
        if (cas) spawnButterflies(P.x, P.y - 34, 1);
        E.afters.push({ sheet: sh.move, f: 1, x: P.x, y: P.y, facing: P.facing, t: 0, life: 0.20, tint: classAccent() });
      }
      if (P.stateT >= 0.19) { P.vx *= 0.45; P.state = P.grounded ? (moveInput ? 'run' : 'idle') : 'fall'; P.stateT = 0; }
    } else if (P.state === 'atk1' || P.state === 'atk2' || P.state === 'atk3') {
      updateComboState(dt, moveInput);
    } else if (P.state === 'air_atk') {
      P.vy = Math.min(P.vy + 760 * dt, 145);
      if (P.stateT >= 0.05 && !P.atkDidActive) {
        P.atkDidActive = true;
        if (ana) {
          fireRangedShot('ana_air', 540, 0.57, 0.68, 1, true, false);
          if (VG.sfx) VG.sfx.wave();
        } else if (hya) {
          fireRangedShot('hya_arrow', 500, 0.58, 0.68, 1, false, true);
          if (VG.sfx) VG.sfx.wave();
        } else {
          var airReach = cas ? 114 : 94;
          addSlashArc(P.x + P.facing * 26, P.y - 42, P.facing, 'up', cas ? '#d49cff' : '#ffe69a');
          checkMeleeHit({ x0: P.x + (P.facing > 0 ? -8 : -airReach), x1: P.x + (P.facing > 0 ? airReach : 8), y0: P.y - 98, y1: P.y + 8 },
            { hitSet: P.atkHitIds, dmgMul: cas ? 1.12 : 1.05, knockX: 70, launchY: -200, hitstop: 0.052, shake: 2.5, rageGain: 7 });
        }
      }
      if (P.grounded || P.stateT >= 0.28) { P.state = P.grounded ? 'idle' : 'fall'; P.stateT = 0; }
    } else if (P.state === 'plunge') {
      P.vy = 520; P.vx = P.facing * 45;
      if (Math.random() < 0.7) E.afters.push({ sheet: sh.atk, f: 3, x: P.x, y: P.y, facing: P.facing, t: 0, life: 0.14 });
      if (P.grounded) { P.state = 'skill1'; P.stateT = 0.28; P.plungeHit = true; spawnSlamImpact(122, ana ? 0.92 : 1.45, cas); }
    } else if (P.state === 'skill1') {
      if (ana) {
        // 那刻夏技能 1：星轨贯射（315px 高穿透直线射线，引爆弱点标记）
        P.vx *= Math.pow(0.05, dt);
        if (P.stateT >= 0.10 && !P.atkDidActive) {
          P.atkDidActive = true;
          var bLen = 315;
          var x0 = P.facing > 0 ? P.x - 10 : P.x - bLen;
          var x1 = P.facing > 0 ? P.x + bLen : P.x + 10;
          E.wavesFx.push({ kind: 'ana_beam', x: P.x + P.facing * 24, y: P.y - 46, dir: P.facing, w: bLen, t: 0, life: 0.36, col: '#4de2dc' });
          spawnBurst(P.x + P.facing * 36, P.y - 46, 14, '#4de2dc', 130, 50);
          if (VG.sfx) VG.sfx.wave();
          addShake(3.2, 0.14);
          checkMeleeHit({ x0: x0, x1: x1, y0: P.y - 98, y1: P.y + 8 },
            { hitSet: P.atkHitIds, dmgMul: 1.08, detonateWeak: true, detonateWeakMul: 0.28, knockX: 72, armorDmg: 36, heavy: true, hitstop: 0.045, rageGain: 9 });
        }
        if (P.stateT >= 0.36) { P.state = 'idle'; P.stateT = 0; }
      } else if (hya) {
        // 风堇技能 1：小马冲锋（小伊卡向前冲锋 240px，轻击退浮空后返航）
        P.vx *= Math.pow(0.05, dt);
        if (P.stateT >= 0.07 && !P.atkDidActive) {
          P.atkDidActive = true;
          syncPet(false);
          if (E.pet) {
            E.pet.mode = 'charge';
            E.pet.t = 0;
            E.pet.facing = P.facing;
            E.pet.startX = P.x + P.facing * 12;
            E.pet.startY = P.y - 42;
            E.pet.x = E.pet.startX;
            E.pet.y = E.pet.startY;
            E.pet.targetX = clamp(P.x + P.facing * 240, 32, E.worldW - (D.RIGHT_SAFE_PAD || 185));
            E.pet.hitSet = {};
          }
          spawnBurst(P.x + P.facing * 28, P.y - 42, 10, '#ffb4d8', 110, 40);
          if (VG.sfx) VG.sfx.dash();
        }
        if (P.stateT >= 0.34) { P.state = 'idle'; P.stateT = 0; }
      } else if (!cas) {
        if (P.stateT < 0.26) {
          P.vy += 1160 * dt;
          if (Math.random() < 0.5) E.afters.push({ sheet: sh.atk, f: 3, x: P.x, y: P.y, facing: P.facing, t: 0, life: 0.14 });
          if (P.grounded && P.stateT > 0.08) { P.stateT = 0.28; spawnSlamImpact(142, 2.15, false); }
        } else {
          if (!P.atkDidActive && !P.plungeHit) spawnSlamImpact(142, 2.15, false);
          P.vx *= Math.pow(0.03, dt);
          if (P.stateT >= 0.52) { P.state = 'idle'; P.stateT = 0; }
        }
      } else {
        // 冥镰使技能 1：幽冥花海（范围紫黑花域 + 持续减速收割）
        P.vx *= Math.pow(0.04, dt);
        if (P.stateT >= 0.12 && !P.atkDidActive) {
          P.atkDidActive = true;
          addSlashArc(P.x + P.facing * 26, P.y - 36, P.facing, 'slam', '#c682ff');
          E.flowerZones.push({ kind: 'flower', x: P.x + P.facing * 68, y: GY, w: 196, t: 0, life: 3.4, tick: 0 });
          spawnBurst(P.x + P.facing * 68, GY - 12, 22, '#c87cff', 140, 140);
          if (VG.sfx) VG.sfx.slam();
          checkMeleeHit({ x0: P.x - 40 + P.facing * 68 - 70, x1: P.x + 40 + P.facing * 68 + 70, y0: P.y - 104, y1: P.y + 8 },
            { hitSet: P.atkHitIds, dmgMul: 1.45, slowT: 3.0, knockX: 40, armorDmg: 34, heavy: true, hitstop: 0.055, leech: 8 });
        }
        if (P.stateT >= 0.42) { P.state = 'idle'; P.stateT = 0; }
      }
    } else if (P.state === 'skill2') {
      P.vx *= Math.pow(0.06, dt);
      if (P.stateT >= 0.11 && !P.atkWaveFired) {
        P.atkWaveFired = true;
        if (ana) {
          var tx = clamp(P.x + P.facing * 170, 50, E.worldW - (D.RIGHT_SAFE_PAD || 185));
          var bestD = 315;
          for (var ai = 0; ai < E.mobs.length; ai++) {
            var am = E.mobs[ai];
            if (!am.alive) continue;
            var dxA = (am.x - P.x) * P.facing;
            if (dxA > -20 && dxA < bestD) { bestD = dxA; tx = am.x; }
          }
          E.flowerZones.push({ kind: 'alchemy', x: tx, y: GY, w: 176, t: 0, life: 0.92, fired: false });
          if (VG.sfx) VG.sfx.wave();
        } else if (hya) {
          var cx = clamp(P.x + P.facing * 145, 56, E.worldW - (D.RIGHT_SAFE_PAD || 185));
          E.flowerZones.push({ kind: 'cyclone', x: cx, y: GY, w: 196, t: 0, life: 3.0, tick: 0 });
          spawnBurst(cx, GY - 28, 12, '#a8eaff', 110, 40);
          if (VG.sfx) VG.sfx.wave();
        } else if (!cas) {
          addSlashArc(P.x + P.facing * 32, P.y - 42, P.facing, 'horiz', '#ffe99a');
          E.projs.push({ from: 'player', kind: 'dawn', x: P.x + P.facing * 36, y: P.y - 42, vx: P.facing * 455, vy: 0, r: 22, life: 1.05, dmgMul: 1.75, pierce: true, hitSet: {}, col: '#ffd97a' });
          spawnBurst(P.x + P.facing * 34, P.y - 42, 10, '#fff0b8', 110, 60);
          if (VG.sfx) VG.sfx.wave();
        } else {
          addSlashArc(P.x + P.facing * 30, P.y - 44, P.facing, 'horiz', '#d49cff');
          E.projs.push({ from: 'player', kind: 'dragon', x: P.x + P.facing * 36, y: P.y - 46, vx: P.facing * 410, vy: 0, r: 32, life: 1.05, dmgMul: 1.90, pierce: true, hitSet: {}, col: '#c66aff', age: 0 });
          spawnButterflies(P.x + P.facing * 38, P.y - 46, 5);
          spawnBurst(P.x + P.facing * 40, P.y - 46, 12, '#d480ff', 135, 40);
          if (VG.sfx) VG.sfx.wave();
        }
      }
      if (P.stateT >= 0.36) { P.state = 'idle'; P.stateT = 0; }
    } else if (P.state === 'ult') {
      P.vx = 0;
      if (P.stateT >= (ana ? 1.05 : 0.92)) { P.state = 'idle'; P.stateT = 0; }
    } else {
      // 自由移动
      if (moveInput !== 0) {
        E.playerIdleT = 0;
        P.facing = moveInput;
        var stSpd = (getStats().spdMul || 1.0);
        var spd = (running ? (cas ? 252 : 242) : (cas ? 152 : 146)) * stSpd;
        P.vx += (moveInput * spd - P.vx) * Math.min(1, dt * (P.grounded ? 16 : 9));
        if (P.grounded) {
          P.state = running ? 'run' : 'walk';
          P.stepT += dt * (running ? 11.5 : 7.8);
          var half = Math.floor(P.stepT / Math.PI);
          if (half !== P.stepHalf) {
            P.stepHalf = half;
            if (VG.sfx) VG.sfx.step(running);
            spawnBurst(P.x - P.facing * 10, P.y, running ? 3 : 1, running ? '#c9d6be' : '#93a68e', running ? 42 : 24, 90);
          }
        }
      } else {
        E.playerIdleT = (E.playerIdleT || 0) + dt;
        P.vx *= Math.pow(P.grounded ? 0.0008 : 0.15, dt);
        if (Math.abs(P.vx) < 4) P.vx = 0;
        if (P.grounded) P.state = 'idle';
      }

      if (E.mode === 'town' && E.buf.atk > 0 && E.nearNpc) {
        E.buf.atk = 0; E.openNpcDialog(E.nearNpc); return;
      }
      if (E.mode === 'gather' && E.buf.atk > 0) {
        E.buf.atk = 0;
        if (E.nearNpc) { E.openNpcDialog(E.nearNpc); return; }
        if (VG.gather && VG.gather.nearNode) { VG.gather.startGather(VG.gather.nearNode); return; }
      }
      if (E.buf.dash > 0 && P.cdDash <= 0) { E.buf.dash = 0; startDash(); }
      else if (E.buf.ult > 0 && canFight) { E.buf.ult = 0; startAttack('ult'); }
      else if (E.buf.s1 > 0 && P.cd1 <= 0 && canFight) { E.buf.s1 = 0; startAttack('skill1'); }
      else if (E.buf.s2 > 0 && P.cd2 <= 0 && canFight) { E.buf.s2 = 0; startAttack('skill2'); }
      else if (E.buf.atk > 0 && canFight) {
        E.buf.atk = 0;
        startAttack(!P.grounded ? (E.keys.down ? 'plunge' : 'air_atk') : 'atk1');
      }
      if (E.buf.jump > 0) {
        if (E.keys.down && P.grounded && P.y < GY - 4) {
          E.buf.jump = 0; P.dropTimer = 0.22; P.grounded = false; P.y += 4; P.vy = 70;
        } else if (P.coyote > 0) {
          E.buf.jump = 0; P.coyote = 0; P.grounded = false; P.vy = -402; P.squash = 0.7; P.state = 'jump';
          spawnBurst(P.x, P.y, 5, '#b8d4be', 55, 110);
          if (VG.sfx) VG.sfx.jump();
        }
      }
    }

    if (!P.grounded && !E.jumpHeld && P.vy < -175 && P.state === 'jump') P.vy *= Math.pow(0.06, dt);

    var prevY = P.y;
    if (P.state !== 'dash' && P.state !== 'air_atk' && P.state !== 'plunge' && P.state !== 'skill1' && P.state !== 'airborne' && P.state !== 'dead') {
      P.vy += 1180 * dt;
    }
    var safeMaxX = E.worldW - (D.RIGHT_SAFE_PAD || 185);
    P.x = clamp(P.x + P.vx * dt, 26, safeMaxX);
    var nextY = P.y + P.vy * dt;
    var floor = getFloorAt(P.x, prevY, nextY, P.dropTimer > 0);
    if (floor !== null && P.vy >= 0) {
      if (!P.grounded && P.vy > 190) {
        P.squash = Math.min(1.0, P.vy / 500);
        spawnBurst(P.x, floor, 6, '#9cb59a', 60, 140);
        if (VG.sfx) VG.sfx.land();
      }
      P.y = floor; P.vy = 0; P.grounded = true;
    } else if (floor === null) { P.grounded = false; P.y = nextY; }

    if (!isActionState(P.state) && P.state !== 'hurt' && P.state !== 'airborne' && P.state !== 'down' && P.state !== 'getup') {
      if (!P.grounded) P.state = P.vy < 0 ? 'jump' : 'fall';
    }
  }

  function spawnSlamImpact(range, dmgMul, isCas) {
    var P = E.P;
    P.atkDidActive = true; P.squash = 0.9; addShake(6.5, 0.24);
    addSlashArc(P.x + P.facing * 26, P.y - 34, P.facing, 'slam', isCas ? '#d090ff' : classAccent());
    E.wavesFx.push({ x: P.x + P.facing * 32, y: P.y, dir: P.facing, w: range, t: 0, life: 0.42, col: isCas ? '#c678ff' : classAccent(), isCas: isCas, cracks: true });
    spawnBurst(P.x + P.facing * 48, P.y - 6, 18, isCas ? '#d494ff' : classAccent(), 175, 340);
    for (var ri = 0; ri < pCount(7); ri++) {
      E.parts.push({ x: P.x + P.facing * rnd(18, range * 0.85), y: P.y - 4, vx: rnd(-110, 110) + P.facing * 50, vy: rnd(-210, -90), grav: 560, col: ri % 2 === 0 ? '#5c524a' : '#8a7a68', sz: rnd(3, 5), t: 0, life: rnd(0.38, 0.65) });
    }
    checkMeleeHit({ x0: P.x + (P.facing > 0 ? -18 : -range), x1: P.x + (P.facing > 0 ? range : 18), y0: P.y - 102, y1: P.y + 10 },
      { hitSet: P.atkHitIds, dmgMul: dmgMul, addWeak: E.classId === 'anaxa', knockX: 130, launchY: -260, armorDmg: 58, heavy: true, hitstop: 0.088, shake: 6, shakeDur: 0.22, rageGain: 10 });
    if (VG.sfx) VG.sfx.slam();
  }

  /* 远程普攻弹道（那刻夏限距 310px + 贴脸保护；风堇限距 295px 触发小伊卡协战） */
  function fireRangedShot(kind, speed, life, dmgMul, maxHits, addWeak, triggerPet) {
    var P = E.P, st = getStats();
    var p = {
      from: 'player', kind: kind,
      x: P.x + P.facing * 26, y: P.y - 44,
      vx: P.facing * speed, vy: 0,
      r: kind === 'ana_bolt_big' ? 18 : 13,
      life: life, dmgMul: dmgMul,
      maxHits: maxHits || 1, hitsDone: 0,
      pierce: (maxHits || 1) > 1,
      addWeak: !!addWeak, triggerPet: !!triggerPet,
      hitSet: {}, col: triggerPet ? '#ff9ec8' : '#4de2dc'
    };
    for (var i = 0; i < E.mobs.length; i++) {
      var m = E.mobs[i];
      if (!m.alive || p.hitsDone >= p.maxHits) continue;
      var dx = (m.x - P.x) * P.facing;
      if (dx >= -10 && dx <= 52 && Math.abs(m.y - P.y) < 76) {
        p.hitSet[m.id] = true; p.hitsDone++;
        applyHitToMob(m, st, { dmgMul: dmgMul, knockX: 42, armorDmg: addWeak ? 18 : 14, hitstop: 0.024, addWeak: addWeak });
        P.rage = Math.min(100, P.rage + 5.5);
        if (triggerPet) triggerPetDive(m);
      }
    }
    if (p.hitsDone < p.maxHits) E.projs.push(p);
  }

  function triggerPetDive(targetMob) {
    if (!E.pet || E.classId !== 'hyacine' || !targetMob || !targetMob.alive) return;
    if (E.pet.mode !== 'follow' || E.pet.diveCd > 0) return;
    E.pet.mode = 'dive';
    E.pet.t = 0;
    E.pet.diveCd = 0.45;
    E.pet.targetId = targetMob.id;
    E.pet.startX = E.pet.x;
    E.pet.startY = E.pet.y;
    E.pet.hitSet = {};
  }

  function updatePet(dt) {
    if (E.classId !== 'hyacine') { E.pet = null; return; }
    if (!E.P) return;
    syncPet(false);
    var pet = E.pet;
    pet.animT += dt;
    if (pet.diveCd > 0) pet.diveCd = Math.max(0, pet.diveCd - dt);
    var st = getStats();
    var homeX = E.P.x - E.P.facing * 42;
    var homeY = E.P.y - 54 + Math.sin(pet.animT * 4.2) * 6;

    if (pet.mode === 'dive') {
      pet.t += dt;
      var tgt = null;
      for (var i = 0; i < E.mobs.length; i++) if (E.mobs[i].id === pet.targetId && E.mobs[i].alive) { tgt = E.mobs[i]; break; }
      if (!tgt || pet.t >= 0.44) {
        pet.mode = 'follow'; pet.t = 0; pet.targetId = null;
      } else {
        var tx = tgt.x, ty = tgt.y - tgt.def.hh * 0.55;
        pet.facing = tx >= pet.x ? 1 : -1;
        pet.x += (tx - pet.x) * Math.min(1, dt * 16);
        pet.y += (ty - pet.y) * Math.min(1, dt * 16);
        if (!pet.hitSet[tgt.id] && Math.abs(pet.x - tx) < 34) {
          pet.hitSet[tgt.id] = true;
          applyHitToMob(tgt, st, { dmgMul: 0.34, knockX: 28, armorDmg: 10, hitstop: 0.015 });
          E.P.rage = Math.min(100, E.P.rage + 3.5);
          spawnText(tgt.x, tgt.y - tgt.def.hh - 14, '小伊卡♪', '#ff9ec8', 0.85, 0.52);
          spawnBurst(pet.x, pet.y, 6, '#ffe0f2', 75, 40);
          pet.mode = 'follow'; pet.t = 0;
        }
      }
    } else if (pet.mode === 'charge') {
      pet.t += dt;
      if (pet.t < 0.42) {
        pet.x += pet.facing * 560 * dt;
        pet.y = E.P.y - 40 + Math.sin(pet.t * 20) * 4;
        if (Math.random() < 0.65 * qScale()) {
          E.parts.push({ kind: 'feather', x: pet.x, y: pet.y, vx: -pet.facing * 35, vy: rnd(-20, 20), grav: 20, col: '#ffdff0', sz: 12, t: 0, life: 0.36, ph: 1 });
        }
        for (var j = 0; j < E.mobs.length; j++) {
          var m = E.mobs[j];
          if (!m.alive || pet.hitSet[m.id]) continue;
          if (Math.abs(pet.x - m.x) < m.def.hw + 26 && Math.abs(pet.y - (m.y - m.def.hh * 0.5)) < m.def.hh * 0.65 + 20) {
            pet.hitSet[m.id] = true;
            applyHitToMob(m, st, { dmgMul: 1.34, knockX: 122, launchY: -195, armorDmg: 32, heavy: true, hitstop: 0.048 });
            E.P.rage = Math.min(100, E.P.rage + 8);
            if (VG.sfx) VG.sfx.hitSlash(2);
          }
        }
        if ((pet.facing > 0 && pet.x >= pet.targetX) || (pet.facing < 0 && pet.x <= pet.targetX)) pet.t = 0.42;
      } else {
        pet.x += (homeX - pet.x) * Math.min(1, dt * 11);
        pet.y += (homeY - pet.y) * Math.min(1, dt * 11);
        pet.facing = E.P.facing;
        if (pet.t >= 0.78 || Math.abs(pet.x - homeX) < 18) { pet.mode = 'follow'; pet.t = 0; }
      }
    } else if (pet.mode === 'heal') {
      pet.t += dt;
      pet.x = E.P.x + Math.cos(pet.t * 6.5) * 44;
      pet.y = E.P.y - 68 + Math.sin(pet.t * 6.5) * 14;
      pet.facing = Math.cos(pet.t * 6.5) >= 0 ? 1 : -1;
      if (pet.t >= 1.05) { pet.mode = 'follow'; pet.t = 0; }
    } else {
      pet.x += (homeX - pet.x) * Math.min(1, dt * 7.2);
      pet.y += (homeY - pet.y) * Math.min(1, dt * 7.2);
      pet.facing = E.P.facing;
    }
  }

  function updateUltFx(dt) {
    if (!E.ultFx) return;
    var u = E.ultFx;
    u.t += dt;
    var st = getStats();
    if (u.kind === 'alchemy_end') {
      var cxA = u.x + u.facing * 148;
      var marks = [0.22, 0.42, 0.62, 0.82];
      if (u.waveIdx < marks.length && u.t >= marks[u.waveIdx]) {
        var lastWave = (u.waveIdx === marks.length - 1);
        u.waveIdx++;
        addShake(lastWave ? 7.5 : 3.5, 0.18);
        if (VG.sfx) VG.sfx.slam();
        spawnBurst(cxA + rnd(-65, 65), GY - rnd(20, 75), lastWave ? 28 : 12, '#4de2dc', lastWave ? 210 : 120, 110);
        for (var ai = 0; ai < E.mobs.length; ai++) {
          var am = E.mobs[ai];
          if (!am.alive || Math.abs(am.x - cxA) > 175) continue;
          applyHitToMob(am, st, {
            dmgMul: am.def.isElite ? 0.64 : 0.78,
            addWeak: !lastWave,
            detonateWeak: lastWave,
            detonateWeakMul: 0.48,
            knockX: lastWave ? 130 : 25,
            launchY: lastWave ? -220 : 0,
            armorDmg: lastWave ? 90 : 24,
            heavy: lastWave,
            hitstop: lastWave ? 0.09 : 0.022
          });
        }
      }
      if (u.t >= u.life) E.ultFx = null;
      return;
    }
    if (u.kind === 'dawn_heal') {
      if (!u.hitDone && u.t >= 0.30) {
        u.hitDone = true;
        var healAmt = Math.round(E.P.maxHp * 0.25);
        E.P.hp = Math.min(E.P.maxHp, E.P.hp + healAmt);
        spawnText(E.P.x, E.P.y - 92, '圣愈 +' + healAmt, '#9effd8', 1.3, 1.05);
        spawnBurst(E.P.x, E.P.y - 44, 24, '#ffdff2', 175, 45);
        for (var fi = 0; fi < pCount(10); fi++) {
          E.parts.push({ kind: 'feather', x: E.P.x + rnd(-90, 90), y: GY - rnd(40, 140), vx: rnd(-28, 28), vy: rnd(20, 56), grav: 10, col: '#fff0f8', sz: 16, t: 0, life: 1.0, ph: fi });
        }
        if (VG.sfx) VG.sfx.clear();
        for (var hi = 0; hi < E.mobs.length; hi++) {
          var hm = E.mobs[hi];
          if (!hm.alive || Math.abs(hm.x - E.P.x) > 195) continue;
          applyHitToMob(hm, st, { dmgMul: hm.def.isElite ? 1.48 : 1.90, knockX: 145, launchY: -195, armorDmg: 60, heavy: true, hitstop: 0.05 });
        }
      }
      if (u.t >= u.life) E.ultFx = null;
      return;
    }
    if (!u.hitDone && u.t >= 0.38) {
      u.hitDone = true;
      var cas = u.kind === 'dragon_bloom';
      var span = cas ? 320 : 290;
      var box = {
        x0: u.x + (u.facing > 0 ? -60 : -span),
        x1: u.x + (u.facing > 0 ? span : 60),
        y0: 0, y1: GY + 16
      };
      addShake(9, 0.42);
      if (VG.sfx) VG.sfx.slam();
      spawnBurst(u.x + u.facing * 120, GY - 48, 36, cas ? '#d07aff' : '#ffd966', 250, 180);
      if (cas) {
        E.flowerZones.push({ kind: 'flower', x: u.x + u.facing * 110, y: GY, w: 300, t: 0, life: 3.6, tick: 0 });
        var heal = Math.round(E.P.maxHp * 0.14);
        E.P.hp = Math.min(E.P.maxHp, E.P.hp + heal);
        spawnText(E.P.x, E.P.y - 86, '吸魂 +' + heal, '#dfadff', 1.1, 0.85);
      }
      for (var i = 0; i < E.mobs.length; i++) {
        var m = E.mobs[i];
        if (!m.alive) continue;
        if (m.x + m.def.hw >= box.x0 && m.x - m.def.hw <= box.x1) {
          var dmgMul = m.def.isElite ? (cas ? 3.8 : 4.2) : (cas ? 5.2 : 5.6);
          applyHitToMob(m, st, { dmgMul: dmgMul, knockX: 190, launchY: -310, armorDmg: 160, heavy: true, hitstop: 0.12 });
        }
      }
      E.hitstop = 0.12;
    }
    if (u.t >= u.life) E.ultFx = null;
  }

  function updateFlowerZones(dt) {
    var st = getStats();
    for (var i = E.flowerZones.length - 1; i >= 0; i--) {
      var z = E.flowerZones[i];
      z.t += dt;
      if (z.kind === 'alchemy') {
        if (!z.fired && z.t >= 0.18) {
          z.fired = true;
          addShake(4.8, 0.2);
          spawnBurst(z.x, GY - 28, 22, '#4de2dc', 180, 120);
          if (VG.sfx) VG.sfx.slam();
          for (var ai = 0; ai < E.mobs.length; ai++) {
            var am = E.mobs[ai];
            if (am.alive && Math.abs(am.x - z.x) < z.w * 0.56) {
              applyHitToMob(am, st, { dmgMul: 1.20, detonateWeak: true, detonateWeakMul: 0.35, knockX: 60, launchY: -190, armorDmg: 44, heavy: true, hitstop: 0.05 });
            }
          }
        }
      } else if (z.kind === 'cyclone') {
        for (var ci = 0; ci < E.mobs.length; ci++) {
          var cm = E.mobs[ci];
          if (!cm.alive || cm.def.isBoss || cm.def.isDummy) continue;
          var dist = z.x - cm.x;
          if (Math.abs(dist) < z.w * 0.68 && Math.abs(dist) > 10) {
            var pullSpd = cm.def.isElite ? 18 : 115;
            cm.x = clamp(cm.x + (dist > 0 ? 1 : -1) * pullSpd * dt, 34, E.worldW - (D.RIGHT_SAFE_PAD || 185) - 10);
          }
        }
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = 0.45;
          for (var cj = 0; cj < E.mobs.length; cj++) {
            var cm2 = E.mobs[cj];
            if (cm2.alive && Math.abs(cm2.x - z.x) < z.w * 0.55) {
              applyHitToMob(cm2, st, { dmgMul: 0.34, slowT: 0.8, knockX: 0, armorDmg: 7 });
            }
          }
        }
      } else {
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = 0.55;
          for (var j = 0; j < E.mobs.length; j++) {
            var m = E.mobs[j];
            if (m.alive && Math.abs(m.x - z.x) < z.w * 0.52) {
              applyHitToMob(m, st, { dmgMul: 0.45, slowT: 1.2, knockX: 8, armorDmg: 8 });
            }
          }
        }
      }
      if (z.t >= z.life) E.flowerZones.splice(i, 1);
    }
  }

  function updateComboState(dt, moveInput) {
    var P = E.P, cid = E.classId, cas = cid === 'castorice', hya = cid === 'hyacine', ana = cid === 'anaxa';
    var reach = cas ? 124 : 98;
    P.vx *= Math.pow(0.025, dt);
    if (P.state === 'atk1') {
      if (P.stateT >= 0.065 && !P.atkDidActive) {
        P.atkDidActive = true;
        if (ana) {
          fireRangedShot('ana_bolt', 520, 0.58, 0.62, 1, true, false);
          if (VG.sfx) VG.sfx.wave();
        } else if (hya) {
          fireRangedShot('hya_arrow', 490, 0.60, 0.63, 1, false, true);
          if (VG.sfx) VG.sfx.wave();
        } else {
          P.vx = frontBlocked(P, 38) ? P.facing * 26 : P.facing * (cas ? 120 : 135);
          addSlashArc(P.x + P.facing * (cas ? 32 : 26), P.y - 42, P.facing, 'horiz', cas ? '#d498ff' : '#ffe9a8');
          checkMeleeHit({ x0: P.x + (P.facing > 0 ? -4 : -reach), x1: P.x + (P.facing > 0 ? reach : 4), y0: P.y - 78, y1: P.y + 4 },
            { hitSet: P.atkHitIds, dmgMul: cas ? 0.96 : 1.0, knockX: cas ? 58 : 78, armorDmg: 22, hitstop: 0.048, shake: 2.2 });
        }
      }
      if (P.stateT >= 0.16) {
        if (E.buf.dash > 0 && P.cdDash <= 0) { E.buf.dash = 0; startDash(); return; }
        if (E.buf.ult > 0) { E.buf.ult = 0; startAttack('ult'); return; }
        if (E.buf.s1 > 0 && P.cd1 <= 0) { E.buf.s1 = 0; startAttack('skill1'); return; }
        if (E.buf.s2 > 0 && P.cd2 <= 0) { E.buf.s2 = 0; startAttack('skill2'); return; }
        if (E.buf.atk > 0) { E.buf.atk = 0; startAttack('atk2'); return; }
        if (E.buf.jump > 0 && P.coyote > 0) { E.buf.jump = 0; P.grounded = false; P.vy = -396; P.state = 'jump'; return; }
      }
      if (P.stateT >= (ana || hya ? 0.28 : 0.30)) { P.state = moveInput ? 'walk' : 'idle'; P.stateT = 0; }
    } else if (P.state === 'atk2') {
      if (P.stateT >= 0.06 && !P.atkDidActive) {
        P.atkDidActive = true;
        if (ana) {
          fireRangedShot('ana_bolt', 540, 0.57, 0.72, 1, true, false);
          if (VG.sfx) VG.sfx.wave();
        } else if (hya) {
          fireRangedShot('hya_arrow', 505, 0.58, 0.71, 1, false, true);
          if (VG.sfx) VG.sfx.wave();
        } else {
          P.vx = frontBlocked(P, 38) ? P.facing * 24 : P.facing * 125;
          addSlashArc(P.x + P.facing * (cas ? 32 : 26), P.y - 46, P.facing, 'up', cas ? '#e0b0ff' : '#fff0b8');
          checkMeleeHit({ x0: P.x + (P.facing > 0 ? -4 : -reach), x1: P.x + (P.facing > 0 ? reach : 4), y0: P.y - 98, y1: P.y + 4 },
            { hitSet: P.atkHitIds, dmgMul: 1.18, knockX: cas ? -28 : 86, launchY: -120, armorDmg: 26, hitstop: 0.055, shake: 2.8 });
        }
      }
      if (P.stateT >= 0.16) {
        if (E.buf.dash > 0 && P.cdDash <= 0) { E.buf.dash = 0; startDash(); return; }
        if (E.buf.ult > 0) { E.buf.ult = 0; startAttack('ult'); return; }
        if (E.buf.s1 > 0 && P.cd1 <= 0) { E.buf.s1 = 0; startAttack('skill1'); return; }
        if (E.buf.s2 > 0 && P.cd2 <= 0) { E.buf.s2 = 0; startAttack('skill2'); return; }
        if (E.buf.atk > 0) { E.buf.atk = 0; startAttack('atk3'); return; }
        if (E.buf.jump > 0 && P.coyote > 0) { E.buf.jump = 0; P.grounded = false; P.vy = -396; P.state = 'jump'; return; }
      }
      if (P.stateT >= (ana || hya ? 0.30 : 0.32)) { P.state = moveInput ? 'walk' : 'idle'; P.stateT = 0; }
    } else if (P.state === 'atk3') {
      if (P.stateT >= 0.095 && !P.atkDidActive) {
        P.atkDidActive = true;
        if (ana) {
          fireRangedShot('ana_bolt_big', 580, 0.54, 0.94, 2, true, false);
          spawnBurst(P.x + P.facing * 32, P.y - 44, 10, '#4de2dc', 120, 60);
          if (VG.sfx) VG.sfx.slam();
        } else if (hya) {
          fireRangedShot('hya_arrow', 525, 0.56, 0.87, 2, false, true);
          spawnBurst(P.x + P.facing * 30, P.y - 44, 8, '#ffb4d8', 95, 45);
          if (VG.sfx) VG.sfx.wave();
        } else {
          P.vx = frontBlocked(P, 42) ? P.facing * 32 : P.facing * 140;
          P.vy = -125; P.grounded = false;
          addSlashArc(P.x + P.facing * (cas ? 36 : 30), P.y - 52, P.facing, 'heavy_up', cas ? '#d48cff' : '#ffd95e');
          spawnBurst(P.x + P.facing * 44, P.y - 36, 12, cas ? '#cf88ff' : '#ffd95e', 130, 140);
          checkMeleeHit({ x0: P.x + (P.facing > 0 ? -6 : -(reach + 16)), x1: P.x + (P.facing > 0 ? (reach + 16) : 6), y0: P.y - 116, y1: P.y + 4 },
            { hitSet: P.atkHitIds, dmgMul: 1.55, knockX: 112, launchY: -285, armorDmg: 42, heavy: true, hitstop: 0.082, shake: 4.5, shakeDur: 0.18, leech: cas ? 6 : 0 });
        }
      }
      if (P.stateT >= 0.24) {
        if (E.buf.dash > 0 && P.cdDash <= 0) { E.buf.dash = 0; startDash(); return; }
        if (E.buf.ult > 0) { E.buf.ult = 0; startAttack('ult'); return; }
        if (E.buf.s1 > 0 && P.cd1 <= 0) { E.buf.s1 = 0; startAttack('skill1'); return; }
        if (E.buf.s2 > 0 && P.cd2 <= 0) { E.buf.s2 = 0; startAttack('skill2'); return; }
        if (E.buf.jump > 0 && P.coyote > 0) { E.buf.jump = 0; P.grounded = false; P.vy = -396; P.state = 'jump'; return; }
      }
      if (P.stateT >= (ana || hya ? 0.36 : 0.42)) { P.state = P.grounded ? 'idle' : 'fall'; P.stateT = 0; }
    }
  }

  /* ---------------- 怪物 AI（8 原型 + 3 多阶段 Boss + 反站桩与地面预警） ---------------- */
  function updateWaves() {
    if (!E.room) return;
    for (var i = 0; i < E.room.waves.length; i++) if (!E.wavesTriggered[i] && E.P.x >= E.room.waves[i].triggerX) triggerWave(i);
  }

  function updateHazards(dt) {
    for (var i = E.hazards.length - 1; i >= 0; i--) {
      var h = E.hazards[i];
      h.t += dt;
      if (!h.fired && h.t >= h.warn) {
        h.fired = true;
        spawnBurst(h.x, GY - 14, 16, h.col || '#d06aff', 150, 120);
        if (VG.sfx) VG.sfx.slam();
        if (Math.abs(E.P.x - h.x) < h.r && E.P.y > GY - 48) {
          tryHitPlayer(h.x, GY - 24, h.r, 34, h.dmg, E.P.x >= h.x ? 1 : -1, !!h.launch);
        }
      }
      if (h.t >= h.life) E.hazards.splice(i, 1);
    }
  }

  function updateMobs(dt) {
    var P = E.P;
    for (var i = E.mobs.length - 1; i >= 0; i--) {
      var m = E.mobs[i];
      m.animT += dt;
      if (m.flash > 0) m.flash = Math.max(0, m.flash - dt);
      if (m.hitShake > 0) m.hitShake = Math.max(0, m.hitShake - dt);
      if (m.slowT > 0) m.slowT = Math.max(0, m.slowT - dt);
      if (m.hpTrail > m.hp) m.hpTrail = Math.max(m.hp, m.hpTrail - m.maxHp * dt * 1.15);
      if (m.brokenT > 0) { m.brokenT = Math.max(0, m.brokenT - dt); if (m.brokenT <= 0 && m.alive) m.armor = m.maxArmor; }
      if (m.summonCd > 0) m.summonCd = Math.max(0, m.summonCd - dt);
      if (m.weakT > 0) { m.weakT = Math.max(0, m.weakT - dt); if (m.weakT <= 0) m.weakStacks = 0; }
      if (m.def.isDummy) {
        m.vx *= Math.pow(0.05, dt);
        m.x += m.vx * dt;
        var anchor = (VG.training && VG.training.DUMMY_X) || 470;
        m.x += (anchor - m.x) * Math.min(1, dt * 3.0);
        m.y = GY; m.grounded = true; m.state = 'idle';
        continue;
      }

      if (!m.alive) {
        m.dyingT -= dt; m.vy += 900 * dt; m.x += m.vx * dt; m.y += m.vy * dt;
        if (m.y >= GY) { m.y = GY; m.vy = 0; m.vx *= 0.7; }
        if (m.dyingT <= 0) E.mobs.splice(i, 1);
        continue;
      }

      // Boss 二阶段觉醒（血量 ≤ 55%）
      if (m.def.isBoss && m.phase === 1 && m.hp <= m.maxHp * 0.55) {
        m.phase = 2;
        m.armor = m.maxArmor;
        m.brokenT = 0;
        spawnBurst(m.x, m.y - 50, 26, '#ff64c8', 190, 90);
        spawnText(m.x, m.y - m.def.hh - 20, '狂怒阶段！', '#ff88d8', 1.3, 1.2);
        addShake(6, 0.35);
      }

      var spdMul = (m.slowT > 0 ? 0.55 : 1.0) * (m.spdMulBase || 1.0) * (m.phase === 2 ? 1.12 : 1.0);
      var aSpd = (m.atkSpdMul || 1.0) * (m.phase === 2 ? 1.12 : 1.0);
      var atkDmg = m.atk || m.def.atk;
      var heavyDmg = Math.round(atkDmg * (m.heavyMul || 2.15));
      var ai = m.def.ai || (m.type === 'caster' ? 'ranged' : m.type === 'elite' ? 'heavy' : 'melee');
      m.stateT += dt;
      if (m.atkCd > 0) m.atkCd = Math.max(0, m.atkCd - dt);
      var dx = P.x - m.x, adx = Math.abs(dx), dirP = dx >= 0 ? 1 : -1;

      if (m.state === 'hurt') {
        m.vx *= Math.pow(0.03, dt); if (m.stateT >= 0.28) { m.state = 'idle'; m.stateT = 0; }
      } else if (m.state === 'airborne') {
        m.vy += 980 * dt;
        if (m.y >= GY && m.vy >= 0 && m.stateT > 0.08) {
          m.y = GY;
          if (m.vy > 210) { m.vy = -m.vy * 0.32; m.vx *= 0.6; }
          else { m.vy = 0; m.grounded = true; m.state = 'down'; m.stateT = 0; m.vx *= 0.3; }
        }
      } else if (m.state === 'down') {
        m.vx *= Math.pow(0.02, dt); if (m.stateT >= 0.52) { m.state = 'idle'; m.stateT = 0; }
      } else if (m.state === 'wind') {
        m.vx *= Math.pow(0.04, dt);
        var wt = (m.atkMode === 'charge' ? 0.62 : m.def.windTime) / aSpd;
        if (m.stateT >= wt) {
          m.state = 'atk'; m.stateT = 0; m.didHit = false;
          if (ai === 'melee' || ai === 'assassin') m.vx = m.facing * (ai === 'assassin' ? 280 : 205) * spdMul;
          if (ai === 'charger' || m.atkMode === 'charge') m.vx = m.facing * 310 * spdMul;
        }
      } else if (m.state === 'atk') {
        if (ai === 'ranged' && !m.didHit) {
          m.didHit = true;
          E.projs.push({ from: 'mob', x: m.x + m.facing * 32, y: m.y - 44, vx: m.facing * 225, vy: 0, r: 10, life: 2.8, dmg: atkDmg, col: '#c87aff' });
        } else if (ai === 'hexer' && !m.didHit) {
          m.didHit = true;
          E.hazards.push({ x: clamp(P.x, 40, E.worldW - 220), r: 52, t: 0, warn: 0.78, life: 1.25, dmg: atkDmg, fired: false, launch: false, col: '#ff64b8' });
        } else if (ai === 'summoner' && !m.didHit) {
          m.didHit = true;
          if (E.mobs.filter(function (x) { return x.alive; }).length < 6) {
            var sDef = D.mobDefs.rush;
            var sHp = Math.round(m.maxHp * 0.42);
            E.mobs.push({ id: Math.random().toString(36).slice(2, 9), type: 'rush', def: sDef, name: '裂隙召唤爪', x: clamp(m.x + m.facing * 52, 40, E.worldW - 240), y: GY, vx: 0, vy: 0, facing: m.facing, hp: sHp, maxHp: sHp, hpTrail: sHp, atk: Math.round(atkDmg * 0.7), heavyMul: 1.6, spdMulBase: 1.0, atkSpdMul: 1.0, armor: 0, maxArmor: 0, brokenT: 0, slowT: 0, state: 'idle', stateT: 0, atkCd: 0.9, atkMode: 'cleave', didHit: false, flash: 0, hitShake: 0, grounded: true, dyingT: 0, alive: true, animT: 0 });
            spawnBurst(m.x + m.facing * 52, GY - 28, 12, '#78f5c8', 110);
          } else {
            E.projs.push({ from: 'mob', x: m.x + m.facing * 32, y: m.y - 44, vx: m.facing * 230, vy: 0, r: 10, life: 2.5, dmg: atkDmg, col: '#78f5c8' });
          }
        } else if (ai === 'charger' || m.atkMode === 'charge') {
          if (!m.didHit && Math.abs(P.x - m.x) < 50 && Math.abs(P.y - m.y) < 58) { m.didHit = true; tryHitPlayer(m.x, m.y - 40, 50, 46, heavyDmg * 0.85, m.facing, true); }
        } else if (ai === 'melee' || ai === 'assassin' || ai === 'shield') {
          m.vx *= Math.pow(0.18, dt);
          if (!m.didHit && m.stateT >= 0.03) {
            m.didHit = true;
            tryHitPlayer(m.x + m.facing * 36, m.y - 34, 44, 34, atkDmg, m.facing, false);
          }
        } else {
          // 重甲 / 3 大深渊 Boss
          m.vx *= Math.pow(0.02, dt);
          if (!m.didHit && m.stateT >= 0.04) {
            m.didHit = true;
            addShake(m.def.isBoss ? 6.5 : 5, 0.24);
            spawnBurst(m.x + m.facing * 54, GY - 4, 16, m.def.isBoss ? '#ff80d4' : '#b06aff', 150, 320);
            if (VG.sfx) VG.sfx.slam();
            if (m.atkMode === 'heavy_slam') {
              tryHitPlayer(m.x + m.facing * 58, m.y - 36, 76, 46, heavyDmg, m.facing, true);
              E.projs.push({ from: 'mob_wave', x: m.x + m.facing * 54, y: GY - 10, vx: m.facing * 245, vy: 0, r: 16, life: 2.4, dmg: atkDmg, col: '#ff64b8' });
              if (m.phase === 2) E.projs.push({ from: 'mob_wave', x: m.x - m.facing * 54, y: GY - 10, vx: -m.facing * 235, vy: 0, r: 16, life: 2.4, dmg: atkDmg, col: '#ff64b8' });
            } else if (m.atkMode === 'hazard_rain') {
              var nH = m.phase === 2 ? 3 : 2;
              for (var hi = 0; hi < nH; hi++) {
                E.hazards.push({ x: clamp(P.x + (hi - (nH - 1) * 0.5) * 115, 50, E.worldW - 220), r: 54, t: 0, warn: 0.85 + hi * 0.14, life: 1.4, dmg: heavyDmg * 0.78, fired: false, launch: true, col: '#d866ff' });
              }
            } else {
              tryHitPlayer(m.x + m.facing * 52, m.y - 36, 62, 42, atkDmg, m.facing, true);
              E.projs.push({ from: 'mob_wave', x: m.x + m.facing * 54, y: GY - 10, vx: m.facing * 225, vy: 0, r: 14, life: 2.2, dmg: Math.round(atkDmg * 0.82), col: '#c06aff' });
            }
          }
        }
        var ht = (ai === 'charger' || m.atkMode === 'charge') ? 0.38 : m.def.hitTime;
        if (m.stateT >= ht) { m.state = 'rec'; m.stateT = 0; m.atkCd = (m.def.cooldown / aSpd) * rnd(0.85, 1.15); }
      } else if (m.state === 'rec') {
        m.vx *= Math.pow(0.04, dt); if (m.stateT >= m.def.recTime) { m.state = 'idle'; m.stateT = 0; }
      } else {
        m.facing = dirP;
        if (adx < m.def.aggroRange) {
          if (ai === 'ranged' || ai === 'summoner' || ai === 'hexer') {
            if (adx < 130) { m.vx = -dirP * m.def.speed * 1.2 * spdMul; m.state = 'move'; }
            else if (adx > 270) { m.vx = dirP * m.def.speed * spdMul; m.state = 'move'; }
            else { m.vx *= Math.pow(0.05, dt); m.state = 'idle'; }
            // 仅在屏幕内且在有效射程才起手施法（禁止屏幕外偷袭！）
            var onScreen = m.x > E.camX + 20 && m.x < E.camX + W - 20;
            if (onScreen && adx <= m.def.atkRange && adx >= 85 && m.atkCd <= 0) { m.state = 'wind'; m.stateT = 0; m.vx = 0; }
          } else {
            // 反站桩与反远距风筝：远程拉远或长时间站立，精英/Boss 提高突进或地裂法阵倾向
            var antiTurret = (E.playerIdleT > 2.2 && (m.def.isElite || m.def.isBoss));
            var farKite = (adx > 170 && (m.def.isElite || m.def.isBoss));
            if ((adx <= m.def.atkRange || antiTurret || (farKite && adx < 340)) && m.atkCd <= 0) {
              m.state = 'wind'; m.stateT = 0; m.vx = 0;
              if (m.def.isBoss) {
                var roll = Math.random();
                if (antiTurret || (farKite && roll < 0.45) || (ai === 'boss_tyrant' && roll < 0.48)) m.atkMode = 'hazard_rain';
                else if (farKite && roll < 0.85) m.atkMode = 'charge';
                else if (roll < 0.34) m.atkMode = 'heavy_slam';
                else if (adx > 84 && roll < 0.68) m.atkMode = 'charge';
                else m.atkMode = 'cleave';
              } else if (m.type === 'elite') {
                m.atkMode = ((adx > 78 || farKite) && Math.random() < 0.58) ? 'charge' : (Math.random() < 0.35 ? 'heavy_slam' : 'cleave');
              } else if (ai === 'charger') {
                m.atkMode = 'charge';
              } else {
                m.atkMode = 'cleave';
              }
            } else {
              m.vx = dirP * m.def.speed * spdMul; m.state = 'move';
            }
          }
        } else { m.vx *= Math.pow(0.08, dt); m.state = 'idle'; }
      }

      // 防止近战怪完全重叠，保留舒适群攻聚怪手感
      if (m.grounded && m.state !== 'down') {
        for (var j = 0; j < E.mobs.length; j++) {
          if (j === i) continue;
          var o = E.mobs[j]; if (!o.alive || !o.grounded) continue;
          var sep = m.x - o.x, minD = (m.def.hw + o.def.hw) * 1.02;
          if (Math.abs(sep) < minD) m.vx += (sep === 0 ? (i < j ? -1 : 1) : (sep > 0 ? 1 : -1)) * (minD - Math.abs(sep)) * 6.0;
        }
      }

      var mMaxX = E.worldW - (D.RIGHT_SAFE_PAD || 185) - 10;
      m.x = clamp(m.x + m.vx * dt, 34, mMaxX);
      if (!m.grounded) { m.y += m.vy * dt; if (m.y >= GY) { m.y = GY; m.vy = 0; m.grounded = true; } }
    }
  }

  function tryHitPlayer(cx, cy, hx, hy, dmg, dir, launch) {
    var P = E.P;
    if (P.invul > 0 || P.state === 'dead') return;
    if (Math.abs(P.x - cx) < hx && Math.abs((P.y - 36) - cy) < hy + 28) {
      var st = getStats();
      var mit = st.mitigation != null ? st.mitigation : Math.min(0.72, st.def / (st.def + 260));
      var actual = Math.max(4, Math.round(dmg * (1 - mit) * rnd(0.92, 1.08)));
      P.hp = Math.max(0, P.hp - actual);
      P.flash = 0.14; P.invul = launch ? 0.85 : 0.58; P.facing = -dir;
      E.hitstop = Math.max(E.hitstop, 0.06); addShake(launch ? 5.5 : 3.2, 0.18);
      spawnText(P.x, P.y - 78, '-' + (VG.balance ? VG.balance.formatNum(actual) : actual), '#ff687c', launch ? 1.2 : 1.0, 0.8);
      spawnBurst(P.x, P.y - 38, 10, '#ff708c', 120);
      if (VG.sfx) VG.sfx.hurt();

      if (P.hp <= 0) {
        P.state = 'dead'; P.stateT = 0; P.vx = dir * 130; P.vy = -210; P.grounded = false;
        E.mode = 'dead'; notify(); return;
      }
      if (launch) { P.state = 'airborne'; P.stateT = 0; P.vx = dir * 165; P.vy = -240; P.grounded = false; }
      else { P.state = 'hurt'; P.stateT = 0; P.vx = dir * 95; }
    }
  }

  function updateProjs(dt) {
    var P = E.P, st = getStats();
    for (var i = E.projs.length - 1; i >= 0; i--) {
      var p = E.projs[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.from === 'player') {
        var isRangedBasic = (p.kind === 'ana_bolt' || p.kind === 'ana_bolt_big' || p.kind === 'ana_air' || p.kind === 'hya_arrow');
        for (var j = 0; j < E.mobs.length; j++) {
          var m = E.mobs[j]; if (!m.alive || p.hitSet[m.id]) continue;
          if (Math.abs(p.x - m.x) < m.def.hw + p.r && p.y >= m.y - m.def.hh - 14 && p.y <= m.y + 12) {
            p.hitSet[m.id] = true;
            p.hitsDone = (p.hitsDone || 0) + 1;
            applyHitToMob(m, st, {
              dmgMul: p.dmgMul,
              knockX: isRangedBasic ? 42 : 110,
              launchY: isRangedBasic ? 0 : -120,
              armorDmg: isRangedBasic ? (p.addWeak ? 18 : 14) : 30,
              heavy: !isRangedBasic || p.kind === 'ana_bolt_big',
              hitstop: isRangedBasic ? 0.02 : 0.03,
              addWeak: !!p.addWeak
            });
            E.P.rage = Math.min(100, E.P.rage + (isRangedBasic ? 5.5 : 6));
            if (p.triggerPet) triggerPetDive(m);
            if (VG.sfx) VG.sfx.hitSlash(isRangedBasic ? 1 : 2);
            if (isRangedBasic && p.hitsDone >= (p.maxHits || 1)) { p.life = 0; break; }
          }
        }
      } else if (P.invul <= 0 && P.state !== 'dead') {
        if (p.from === 'mob_wave') {
          if (Math.abs(p.x - P.x) < p.r + 10 && P.y > GY - 28) { tryHitPlayer(p.x, p.y, p.r + 10, 20, p.dmg, p.vx >= 0 ? 1 : -1, false); p.life = 0; }
        } else {
          if (Math.abs(p.x - P.x) < p.r + 12 && Math.abs(p.y - (P.y - 36)) < p.r + 24) { tryHitPlayer(p.x, p.y, p.r + 12, p.r + 14, p.dmg, p.vx >= 0 ? 1 : -1, false); p.life = 0; }
        }
      }
      if (p.life <= 0 || p.x < -80 || p.x > E.worldW + 80) E.projs.splice(i, 1);
    }
  }

  function updateLoots(dt) {
    var P = E.P;
    for (var i = E.loots.length - 1; i >= 0; i--) {
      var l = E.loots[i];
      l.life -= dt; l.bob += dt * 4; l.vy += 860 * dt;
      l.x = clamp(l.x + l.vx * dt, 30, E.worldW - (D.RIGHT_SAFE_PAD || 185) - 16); l.y += l.vy * dt;
      if (l.y >= GY) { l.y = GY; if (Math.abs(l.vy) > 90) { l.vy = -l.vy * 0.42; l.vx *= 0.6; } else { l.vy = 0; l.vx = 0; } }
      if (Math.abs(P.x - l.x) < 68 && P.y > GY - 54) l.x += (P.x - l.x) * Math.min(1, dt * 12);
      if (Math.abs(P.x - l.x) < 26 && Math.abs(P.y - l.y) < 42) { collectLoot(l); E.loots.splice(i, 1); continue; }
      if (l.life <= 0) E.loots.splice(i, 1);
    }
  }

  function collectLoot(l) {
    if (VG.sfx) VG.sfx.loot();
    if (!E.clearStats) E.clearStats = { coins: 0, shards: 0, mithril: 0, gears: [], time: 0 };
    if (l.kind === 'shard') {
      E.clearStats.shards += l.val;
      if (VG.v11) VG.v11.s.mats.blacktide_shard = (VG.v11.s.mats.blacktide_shard || 0) + l.val;
    } else if (l.kind === 'core') {
      if (VG.v11) VG.v11.s.mats.abyss_core = (VG.v11.s.mats.abyss_core || 0) + l.val;
    } else if (l.kind === 'mithril') {
      E.clearStats.mithril += l.val;
      if (VG.v11) VG.v11.s.mats.dawn_mithril = (VG.v11.s.mats.dawn_mithril || 0) + l.val;
    } else if (l.kind === 'armor' && l.val) {
      E.clearStats.gears.push(l.val.name);
      if (VG.v11) {
        if (!VG.v11.s.armors) VG.v11.s.armors = {};
        var armCopy = Object.assign({ plus: 0 }, l.val);
        if (VG.balance && VG.balance.getArmorPieceStats) {
          var ps = VG.balance.getArmorPieceStats(armCopy);
          armCopy.def = ps.def; armCopy.maxHp = ps.maxHp; armCopy.crit = ps.crit;
        }
        VG.v11.s.armors[l.val.id] = armCopy;
      }
    }
    if (VG.v11) VG.v11.save();
    spawnText(l.x, l.y - 32, l.label, l.col, l.beam === 'pink' ? 1.1 : 0.9, 0.95);
  }

  function updatePortal(dt) {
    var allW = E.wavesTriggered.every(Boolean);
    var alive = E.mobs.filter(function (m) { return m.alive; }).length;
    if (!E.portalOpen && allW && alive === 0) {
      // 无尽深渊分支（仅在活跃挑战中触发，杜绝仿真退出后的幽灵休整弹窗！）
      if (E.dungeonId === 'endless_abyss' && VG.abyss && VG.abyss.active) {
        E.portalOpen = true;
        var res = VG.abyss.onFloorCleared(VG.abyss.floor);
        if (res.isRestCamp) {
          // 每 5 层 Boss 后进入阶段休整营地（回 40% 血，不刷新药水与免费奥义！）
          var heal = Math.round(E.P.maxHp * 0.40);
          E.P.hp = Math.min(E.P.maxHp, E.P.hp + heal);
          E.clearInputs();
          E.mode = 'abyss_rest';
          if (VG.sfx) VG.sfx.clear();
          notify();
          return;
        }
        if (VG.sfx) VG.sfx.portal();
        if (VG.ui) VG.ui.toast('第 ' + VG.abyss.floor + ' 层清空！进入光门前往第 ' + (VG.abyss.floor + 1) + ' 层 →', 1800, 'jade');
      } else if (E.room.isBossRoom) {
        // 完整通关结算！分离 cleared 与 rewardClaimed，并持久化待确认快照（绝不重复发 6000 金币！）
        for (var k = E.loots.length - 1; k >= 0; k--) { collectLoot(E.loots[k]); E.loots.splice(k, 1); }
        E.portalOpen = true;
        E.run.cleared = true;
        E.clearInputs();
        if (!E.run.rewardClaimed) {
          E.run.rewardClaimed = true;
          E.clearStats.coins = R.CLEAR_GOLD;
          if (VG.v11) {
            VG.v11.s.coins = (VG.v11.s.coins || 0) + R.CLEAR_GOLD;
            VG.v11.s.stats.bossClears = (VG.v11.s.stats.bossClears || 0) + 1;
          }
        }
        if (VG.v11 && VG.v11.s) {
          VG.v11.s.pendingClear = {
            dungeonId: E.dungeonId,
            dungeonName: E.dungeon ? E.dungeon.name : '副本',
            isTutorial: !!(E.dungeon && E.dungeon.isTutorial),
            coins: E.clearStats.coins,
            shards: E.clearStats.shards,
            mithril: E.clearStats.mithril,
            gears: (E.clearStats.gears || []).slice(),
            time: E.clearStats.time || 0,
            maxCombo: E.maxCombo || 0,
            kills: E.killsTotal || 0,
            rewardClaimed: true
          };
          VG.v11.save();
        }
        E.mode = 'clear';
        if (VG.sfx) VG.sfx.clear();
        notify();
        return;
      } else {
        E.portalOpen = true;
        if (VG.sfx) VG.sfx.portal();
        if (VG.ui) VG.ui.toast('区域清空！向右进入翡翠光门前行 →', 2400, 'jade');
      }
    }
    if (E.portalOpen) {
      E.portalAnim += dt;
      if (E.dungeonId === 'endless_abyss' && VG.abyss && E.room && !E.room.isBossRoom && Math.abs(E.P.x - E.room.portalX) < 38 && E.P.grounded) {
        E.enterAbyssFloor(VG.abyss.floor + 1);
      } else if (E.room && !E.room.isBossRoom && Math.abs(E.P.x - E.room.portalX) < 34 && E.P.grounded) {
        E.startDungeon(E.dungeonId, E.roomIdx + 1);
      }
    }
  }

  function updateTownInteract(dt) {
    var tz = E.getTownZone();
    var npcs = tz.npcs || [];
    var near = null, bd = 76;
    for (var i = 0; i < npcs.length; i++) {
      var d = Math.abs(E.P.x - npcs[i].x);
      if (d < bd) { bd = d; near = npcs[i]; }
    }
    E.nearNpc = near;

    // 城镇漫步居民动态
    for (var s = 0; s < E.strollers.length; s++) {
      var st = E.strollers[s];
      st.x += st.dir * st.spd * dt;
      if (st.x <= st.minX) { st.x = st.minX; st.dir = 1; }
      if (st.x >= st.maxX) { st.x = st.maxX; st.dir = -1; }
      st.barkT -= dt;
      if (st.barkT <= 0) st.barkT = rnd(5.5, 9.5);
    }

    // 区域之间无缝切换门
    if (tz.leftGate && Math.abs(E.P.x - tz.leftGate.x) < 28 && E.P.grounded) {
      var targetL = D.townZones[tz.leftGate.to];
      E.enterTown(tz.leftGate.to, targetL && targetL.rightGate ? targetL.rightGate.x - 78 : targetL.width - 260);
      return;
    }
    if (tz.rightGate && Math.abs(E.P.x - tz.rightGate.x) < 28 && E.P.grounded) {
      var targetR = D.townZones[tz.rightGate.to];
      E.enterTown(tz.rightGate.to, targetR && targetR.leftGate ? targetR.leftGate.x + 78 : 220);
      return;
    }
    if (tz.portalX && Math.abs(E.P.x - tz.portalX) < 38 && E.P.grounded) {
      if (VG.ui && VG.ui.openDungeonGate) {
        E.P.x = tz.portalX - 58;
        E.clearInputs();
        VG.ui.openDungeonGate();
      } else {
        E.startDungeon('dungeon_forest', 0);
      }
    }
  }

  function updateGatherInteract(dt) {
    if (!VG.gather) return;
    VG.gather.update(dt, E.P);
    if (Math.abs(E.P.x - VG.gather.anna.x) < 70) E.nearNpc = VG.gather.anna;
    else E.nearNpc = null;
    if (Math.abs(E.P.x - VG.gather.exitX) < 28 && E.P.grounded) {
      E.enterTown('expedition', 430);
    }
  }

  E.openNpcDialog = function (npc) { if (npc) { E.activeDialog = npc; E.clearInputs(); notify(); } };
  E.closeDialog = function () { E.activeDialog = null; notify(); };

  function updateFxOnly(dt) {
    for (var i = E.slashes.length - 1; i >= 0; i--) { E.slashes[i].t += dt; if (E.slashes[i].t >= E.slashes[i].life) E.slashes.splice(i, 1); }
    for (var w = E.wavesFx.length - 1; w >= 0; w--) { E.wavesFx[w].t += dt; if (E.wavesFx[w].t >= E.wavesFx[w].life) E.wavesFx.splice(w, 1); }
    for (var p = E.parts.length - 1; p >= 0; p--) { var pt = E.parts[p]; pt.t += dt; pt.vy += pt.grav * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; if (pt.t >= pt.life) E.parts.splice(p, 1); }
    for (var t = E.texts.length - 1; t >= 0; t--) { var tx = E.texts[t]; tx.t += dt; tx.y += tx.vy * dt; tx.vy *= Math.pow(0.08, dt); if (tx.t >= tx.life) E.texts.splice(t, 1); }
    for (var a = E.afters.length - 1; a >= 0; a--) { E.afters[a].t += dt; if (E.afters[a].t >= E.afters[a].life) E.afters.splice(a, 1); }
  }

  /* ---------------- 渲染 ---------------- */
  E.draw = function (ctx) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    var shX = 0, shY = 0;
    if (E.camShakeT > 0) {
      var decay = Math.min(1, E.camShakeT * 5);
      shX = Math.round((Math.random() * 2 - 1) * E.camShakeAmp * decay);
      shY = Math.round((Math.random() * 2 - 1) * E.camShakeAmp * decay);
    }
    ctx.translate(shX, shY);

    if (E.mode === 'story_bg') {
      drawStoryBackdrop(ctx);
    } else if (E.mode === 'town' || E.mode === 'title') {
      drawTownScene(ctx);
    } else if (E.mode === 'gather') {
      drawGatherScene(ctx);
    } else {
      drawDungeonScene(ctx);
    }

    if (E.mode !== 'story_bg') {
      ctx.save();
      ctx.translate(-Math.round(E.camX), 0);
      drawFlowerZones(ctx);
      drawHazards(ctx);
      drawAfters(ctx);
      if (E.mode !== 'town' && E.mode !== 'title' && E.mode !== 'gather') drawMobs(ctx);
      if (E.P) drawPlayer(ctx);
      if (E.pet && E.classId === 'hyacine') drawPet(ctx);
      drawProjs(ctx);
      drawSlashes(ctx);
      drawWavesFx(ctx);
      drawLoots(ctx);
      drawParts(ctx);
      drawTexts(ctx);
      drawUltFx(ctx);
      ctx.restore();
    }

    drawMotes(ctx);
    if (E.roomFade > 0) { ctx.fillStyle = 'rgba(6,16,14,' + E.roomFade.toFixed(2) + ')'; ctx.fillRect(-10, -10, W + 20, H + 20); }
    if (E.mode === 'dungeon' && E.portalOpen && E.room && !E.room.isBossRoom) {
      ctx.save();
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(E.time * 6);
      ctx.font = 'bold 15px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'right';
      ctx.lineWidth = 3; ctx.strokeStyle = '#141210';
      var gx = W - 26 + Math.sin(E.time * 7) * 5;
      ctx.strokeText('前行 ➔', gx, 152); ctx.fillStyle = '#f2d98c'; ctx.fillText('前行 ➔', gx, 152);
      ctx.restore();
    }
    ctx.restore();
  };

  function drawStoryBackdrop(ctx) {
    var im = A2.img[E.storyBgKey];
    var sc = E.storyScene || { camX: 0, travX: 110, mobX: 590, cyreneX: 340, showMobs: false, showCyrene: E.storyCyrene, showBang: false, ripple: E.storyRipple, petals: [] };
    if (E.storyBgKey === 'bg_forest_far' && sc.act !== 'static') {
      // 活态森林多幕演出：视差背景 + 地面 + 完整旅人 + 完整昔涟（y=236，绝不被底部26%对话栏遮挡！）+ 黑潮怪 + 粉光花瓣时停！
      if (im) {
        var fw = im.naturalWidth || im.width;
        var ox = -(Math.round(sc.camX * 0.28) % fw);
        if (ox > 0) ox -= fw;
        for (var x = ox; x < W + fw; x += fw) ctx.drawImage(im, x, -10, fw, H - 18);
      }
      var sGY = 248;
      var gr = A2.img.forest_ground;
      if (gr) {
        var gw = gr.naturalWidth || gr.width;
        var gx0 = -(Math.round(sc.camX) % gw);
        if (gx0 > 0) gx0 -= gw;
        for (var gx = gx0; gx < W + gw; gx += gw) ctx.drawImage(gr, gx, sGY - 12, gw, 128);
      }
      var fog = ctx.createLinearGradient(0, sGY - 90, 0, sGY + 12);
      fog.addColorStop(0, 'rgba(18,22,38,0)'); fog.addColorStop(1, 'rgba(18,26,34,0.45)');
      ctx.fillStyle = fog; ctx.fillRect(0, sGY - 90, W, 102);

      // 树景层次
      if (A2.img.prop_tree) {
        var tr = A2.img.prop_tree, span = 340, tox = -(Math.round(sc.camX * 0.55) % span);
        if (tox > 0) tox -= span;
        ctx.save(); ctx.globalAlpha = 0.65;
        for (var tx = tox - 80; tx < W + span; tx += span) ctx.drawImage(tr, tx, sGY - 245, 220, 248);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(-Math.round(sc.camX), 0);
      // 1. 旅人小人（根据性别显示新切割的 Q 版旅人！）
      var gKey = (VG.v11 && VG.v11.s && VG.v11.s.gender === 'female') ? 'traveler_female' : 'traveler_male';
      var tIm = A2.img[gKey];
      if (tIm) {
        var tw = tIm.naturalWidth || tIm.width, th = tIm.naturalHeight || tIm.height;
        var scT = 104 / Math.max(1, th);
        drawShadow(ctx, sc.travX, sGY + 2, 22);
        ctx.imageSmoothingEnabled = true;
        var bobT = (sc.act === 'walk' || sc.act === 'lunge') ? Math.abs(Math.sin(E.time * 8)) * 3 : Math.sin(E.time * 2.5) * 1.2;
        ctx.drawImage(tIm, Math.round(sc.travX - tw * scT * 0.5), Math.round(sGY - 104 - bobT), Math.round(tw * scT), 104);
      }
      // 2. 完整昔涟（抱书瑟缩于林间空地中央，脚踩 sGY，头顶在 y≈118，完全不被底部约 98px 高对话栏挡住！）
      if (sc.showCyrene && A2.img.cyrene_scared) {
        drawShadow(ctx, sc.cyreneX, sGY + 2, 28);
        var cy = A2.img.cyrene_scared;
        var cyBob = Math.sin(E.time * (sc.ripple > 0 ? 1.2 : 6)) * (sc.ripple > 0 ? 0.6 : 1.8);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(cy, Math.round(sc.cyreneX - 62), Math.round(sGY - 122 + cyBob), 124, 124);
        if (sc.showBang) {
          ctx.save();
          ctx.font = 'bold 26px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
          var by = sGY - 134 + Math.sin(E.time * 8) * 3;
          ctx.lineWidth = 4; ctx.strokeStyle = '#1b0f0a'; ctx.strokeText('！', sc.cyreneX, by);
          ctx.fillStyle = '#ffdf66'; ctx.fillText('！', sc.cyreneX, by);
          ctx.restore();
        }
      }
      // 3. 右侧逼近的黑潮怪物（时间凝滞后定格）
      if (sc.showMobs) {
        var fMob = sc.ripple > 0 ? 2 : (Math.floor(E.time * 4) % 2);
        drawShadow(ctx, sc.mobX, sGY + 2, 24);
        A2.drawFrame(ctx, 'mob_rush', fMob, sc.mobX, sGY, -1, { scale: 1.0 });
        drawShadow(ctx, sc.mobX + 76, sGY + 2, 22);
        A2.drawFrame(ctx, 'mob_caster', sc.ripple > 0 ? 2 : (Math.floor(E.time * 3) % 2), sc.mobX + 76, sGY, -1, { scale: 0.96 });
      }
      // 4. 粉色时间凝滞涟漪
      if (sc.ripple > 0) {
        ctx.save();
        var rr = sc.ripple * 210;
        ctx.strokeStyle = 'rgba(255,176,220,' + Math.max(0, 0.92 - sc.ripple * 0.45) + ')';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(sc.cyreneX, sGY - 60, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,220,240,' + Math.max(0, 0.65 - sc.ripple * 0.35) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sc.cyreneX, sGY - 60, Math.max(4, rr * 0.72), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      // 5. 飘落粉色花瓣
      if (sc.petals && sc.petals.length) {
        ctx.save();
        for (var pti = 0; pti < sc.petals.length; pti++) {
          var pt = sc.petals[pti];
          ctx.save();
          ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot);
          ctx.fillStyle = pti % 2 === 0 ? 'rgba(255,190,224,0.9)' : 'rgba(255,226,242,0.85)';
          ctx.beginPath(); ctx.ellipse(0, 0, pt.sz, pt.sz * 0.55, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
      return;
    }

    // 静态剧情底图（如树屋 / 平静终老结局）
    if (im) {
      var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
      var sc2 = Math.max(W / iw, H / ih), dw = iw * sc2, dh = ih * sc2;
      ctx.drawImage(im, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
    } else {
      ctx.fillStyle = '#0d1a16'; ctx.fillRect(0, 0, W, H);
    }
  }

  function drawTownScene(ctx) {
    var tz = E.getTownZone();
    var bg = A2.img.bg_okhema;
    if (bg) {
      var tw = bg.naturalWidth || bg.width;
      var ox = -(Math.round(E.camX * 0.65) % tw);
      if (ox > 0) ox -= tw;
      for (var x = ox; x < W + tw; x += tw) ctx.drawImage(bg, x, 0, tw, H);
    }
    ctx.save();
    ctx.translate(-Math.round(E.camX), 0);
    ctx.fillStyle = 'rgba(54,34,18,0.22)'; ctx.fillRect(0, GY + 1, E.worldW, 3);

    // 飘动奥赫玛太阳旗帜（生活气息装饰）
    var bn = A2.img.town_banner;
    if (bn) {
      for (var bx = 180; bx < E.worldW - 180; bx += 320) {
        var sway = Math.sin(E.time * 2.4 + bx * 0.02) * 3;
        ctx.save(); ctx.translate(bx, GY - 150); ctx.rotate(sway * 0.015);
        ctx.drawImage(bn, -16, 0, 32, 80); ctx.restore();
      }
    }

    // 中央广场喷泉 + 流水光晕
    if (tz.fountainX && A2.img.town_fountain) {
      var fn = A2.img.town_fountain;
      drawShadow(ctx, tz.fountainX, GY + 2, 66);
      ctx.drawImage(fn, Math.round(tz.fountainX - 80), GY - 126, 160, 132);
      ctx.fillStyle = 'rgba(195,248,255,' + (0.45 + 0.3 * Math.sin(E.time * 5)) + ')';
      ctx.fillRect(Math.round(tz.fountainX - 2), GY - 108 - Math.abs(Math.sin(E.time * 8)) * 6, 4, 8);
    }

    // 3. 城镇漫步居民动态：使用基于 Q 版旅人变体的细腻居民精灵（无重叠巡游 + 趣味台词）
    for (var s = 0; s < E.strollers.length; s++) {
      var st = E.strollers[s];
      var bob = Math.abs(Math.sin(E.time * 6 + st.ph)) * 1.8;
      var sx = Math.round(st.x), sy = GY;
      var rIm = st.sprKey ? A2.img[st.sprKey] : null;
      if (rIm) {
        var rw = rIm.naturalWidth || rIm.width, rh = rIm.naturalHeight || rIm.height;
        var scR = 76 / Math.max(1, rh);
        drawShadow(ctx, sx, sy + 1, 15);
        ctx.save();
        ctx.translate(sx, Math.round(sy - bob));
        ctx.scale(st.dir < 0 ? -1 : 1, 1);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(rIm, -Math.round(rw * scR * 0.5), -76, Math.round(rw * scR), 76);
        ctx.restore();
      } else {
        drawShadow(ctx, sx, sy + 1, 9);
        ctx.fillStyle = st.cloak || '#2c5c52';
        ctx.beginPath(); ctx.moveTo(sx - 6, sy - 8); ctx.lineTo(sx - 5, sy - 27 - bob); ctx.lineTo(sx + 5, sy - 27 - bob); ctx.lineTo(sx + 6, sy - 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f2d3bc'; ctx.beginPath(); ctx.arc(sx, sy - 33 - bob, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = st.col || '#d8cfa6'; ctx.beginPath(); ctx.arc(sx, sy - 35 - bob, 5.8, Math.PI, Math.PI * 2); ctx.fill();
      }
      if (st.barkT < 2.2 && E.mode === 'town') {
        ctx.save(); ctx.font = '9px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
        var bw = st.bark.length * 9.5 + 14;
        var by0 = rIm ? sy - 96 : sy - 64;
        ctx.fillStyle = 'rgba(12,26,22,0.88)'; ctx.fillRect(sx - bw * 0.5, by0, bw, 15);
        ctx.strokeStyle = 'rgba(202,170,104,0.80)'; ctx.lineWidth = 1; ctx.strokeRect(sx - bw * 0.5, by0, bw, 15);
        ctx.fillStyle = '#f2e8cc'; ctx.fillText(st.bark, sx, by0 + 11);
        ctx.restore();
      }
    }

    var npcs = tz.npcs || [];
    for (var i = 0; i < npcs.length; i++) drawTownNpc(ctx, npcs[i]);
    if (tz.leftGate) drawPortal(ctx, tz.leftGate.x, GY, true, tz.leftGate.label);
    if (tz.rightGate) drawPortal(ctx, tz.rightGate.x, GY, true, tz.rightGate.label);
    if (tz.portalX) drawPortal(ctx, tz.portalX, GY, true, '出征副本光门');
    ctx.restore();
  }

  function drawGatherScene(ctx) {
    var bg = A2.img.bg_gather_far || A2.img.bg_forest_far;
    if (bg) {
      var fw = bg.naturalWidth || bg.width;
      var ox = -(Math.round(E.camX * 0.25) % fw);
      if (ox > 0) ox -= fw;
      for (var x = ox; x < W + fw; x += fw) ctx.drawImage(bg, x, -4, fw, H - 14);
    }
    var gr = A2.img.forest_ground;
    ctx.save();
    ctx.translate(-Math.round(E.camX), 0);
    if (gr) {
      var gw = gr.naturalWidth || gr.width, startX = Math.floor(E.camX / gw) * gw;
      for (var gx = startX; gx < E.camX + W + gw; gx += gw) ctx.drawImage(gr, gx, GY - 14, gw, 80);
    }
    if (VG.gather) {
      drawPortal(ctx, VG.gather.exitX, GY, true, '返回奥赫玛');
      // 安娜 NPC（Q 版少女旅人造型变体）
      var an = VG.gather.anna;
      drawShadow(ctx, an.x, GY + 2, 22);
      var tIm = A2.img.traveler_female;
      if (tIm) {
        var tw = tIm.naturalWidth || tIm.width, th = tIm.naturalHeight || tIm.height, sc = 96 / Math.max(1, th);
        ctx.drawImage(tIm, Math.round(an.x - tw * sc * 0.5), Math.round(GY - 96), Math.round(tw * sc), 96);
      }
      ctx.save(); ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(14,32,24,0.88)'; ctx.fillRect(an.x - 36, GY - 114, 72, 14);
      ctx.strokeStyle = '#9ae0b4'; ctx.strokeRect(an.x - 36, GY - 114, 72, 14);
      ctx.fillStyle = '#e8ffe8'; ctx.fillText('采药姑娘 安娜', an.x, GY - 104); ctx.restore();

      // 药草与秘银矿脉节点
      for (var i = 0; i < VG.gather.nodes.length; i++) {
        var nd = VG.gather.nodes[i];
        var img = A2.img[nd.iconKey];
        var ready = nd.cd <= 0;
        var isNear = VG.gather.nearNode && VG.gather.nearNode.id === nd.id;
        ctx.save();
        if (!ready) ctx.globalAlpha = 0.28;
        if (img) ctx.drawImage(img, Math.round(nd.x - 30), Math.round(GY - 56), 60, 60);
        if (ready && nd.special) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255,148,220,' + (0.28 + 0.2 * Math.sin(E.time * 5)) + ')';
          ctx.beginPath(); ctx.arc(nd.x, GY - 22, 26, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        ctx.save(); ctx.font = 'bold 9px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = ready ? (isNear ? '#fff4be' : '#d8f5dc') : '#8aa296';
        ctx.lineWidth = 3; ctx.strokeStyle = '#0c1a14';
        var txt = ready ? (isNear ? ('[攻击/点击] 采' + nd.name) : nd.name) : (Math.ceil(nd.cd) + 's');
        ctx.strokeText(txt, nd.x, GY - 60); ctx.fillText(txt, nd.x, GY - 60);
        if (VG.gather.activeNode && VG.gather.activeNode.id === nd.id) {
          var p = Math.min(1, VG.gather.progress / VG.gather.gatherDur);
          ctx.fillStyle = 'rgba(10,22,18,0.9)'; ctx.fillRect(nd.x - 26, GY - 76, 52, 8);
          ctx.fillStyle = nd.special ? '#ff98d4' : '#7ef0be'; ctx.fillRect(nd.x - 24, GY - 74, 48 * p, 4);
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawTownNpc(ctx, n) {
    var x = Math.round(n.x), y = GY;
    var isNear = (E.mode === 'town') && E.nearNpc && E.nearNpc.id === n.id;
    var bob = (n.id === 'auction' || n.id === 'gacha' || n.id === 'abyss_gate') ? Math.round(Math.sin(E.time * 3.2 + x * 0.02) * 2) : 0;
    drawShadow(ctx, x, y + 1, n.id === 'anvil' || n.id === 'shop' ? 50 : 42);
    var map = { anvil: 'town_forge', shop: 'town_shop', gacha: 'town_altar', auction: 'town_mimi', recycle: 'town_recycle', gather_gate: 'town_gate_gather', monument: 'town_monument', abyss_gate: 'prop_portal' };
    var spr = A2.img[n.propKey || map[n.id]];
    if (spr) {
      var sw = spr.naturalWidth || spr.width, sh = spr.naturalHeight || spr.height;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(spr, Math.round(x - sw * 0.5), Math.round(y - sh + 4 + bob), sw, sh);
      if (n.id === 'anvil') {
        // 铁匠炉火动态闪烁火星
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,156,56,' + (0.22 + 0.16 * Math.sin(E.time * 9)) + ')';
        ctx.beginPath(); ctx.arc(x - 16, y - 34, 22, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (E.mode === 'title') return;
    ctx.save();
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
    var ly = y - (spr ? Math.max(106, (spr.naturalHeight || 100) + 2) : 106), tw2 = Math.max(60, n.name.length * 10 + 14);
    ctx.fillStyle = isNear ? 'rgba(32,26,16,0.92)' : 'rgba(14,24,20,0.78)';
    ctx.fillRect(x - tw2 * 0.5, ly - 10, tw2, 13);
    ctx.strokeStyle = isNear ? '#f2cf78' : '#8a6f40'; ctx.lineWidth = 1;
    ctx.strokeRect(x - tw2 * 0.5, ly - 10, tw2, 13);
    ctx.fillStyle = isNear ? '#fff4cc' : '#ede2c4';
    ctx.fillText(n.name, x, ly);
    if (isNear) {
      var by = ly - 16 + Math.sin(E.time * 6) * 2;
      ctx.fillStyle = 'rgba(14,36,30,0.95)'; ctx.fillRect(x - 26, by - 9, 52, 13);
      ctx.strokeStyle = '#d8b468'; ctx.strokeRect(x - 26, by - 9, 52, 13);
      ctx.fillStyle = '#ffeab0'; ctx.fillText('交互', x, by);
    }
    ctx.restore();
  }

  function drawDungeonScene(ctx) {
    var bgKey = (E.room && E.room.bgKey) || (E.dungeon && E.dungeon.bgKey) || 'bg_forest_far';
    var far = A2.img[bgKey] || A2.img.bg_forest_far;
    if (far) {
      var fw = far.naturalWidth || far.width;
      var ox = -(Math.round(E.camX * 0.18) % fw);
      if (ox > 0) ox -= fw;
      for (var x = ox; x < W + fw; x += fw) ctx.drawImage(far, x, -6, fw, H - 24);
    }
    if (E.room && E.room.tint) {
      ctx.fillStyle = E.room.tint; ctx.fillRect(0, 0, W, H);
    }
    var fogG = ctx.createLinearGradient(0, 175, 0, GY + 8);
    fogG.addColorStop(0, 'rgba(38,34,62,0)');
    fogG.addColorStop(1, bgKey === 'bg_abyss_far' ? 'rgba(36,16,52,0.52)' : 'rgba(26,38,48,0.48)');
    ctx.fillStyle = fogG; ctx.fillRect(0, 175, W, GY - 167);

    if (bgKey === 'bg_forest_far' && A2.img.prop_tree) {
      var tree = A2.img.prop_tree, span = 410, tox = -(Math.round(E.camX * 0.55) % span);
      if (tox > 0) tox -= span;
      ctx.save(); ctx.globalAlpha = 0.72;
      for (var tx = tox - 120; tx < W + span; tx += span) ctx.drawImage(tree, tx, GY - 270, 250, 276);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(-Math.round(E.camX), 0);
    if (E.room && E.room.props) {
      for (var pi = 0; pi < E.room.props.length; pi++) {
        var pr = E.room.props[pi], pim = A2.img['prop_' + pr.kind];
        if (!pim) continue;
        var pw = (pim.naturalWidth || pim.width) * pr.s, ph = (pim.naturalHeight || pim.height) * pr.s;
        if (pr.x + pw < E.camX - 40 || pr.x - pw > E.camX + W + 40) continue;
        ctx.drawImage(pim, Math.round(pr.x - pw * 0.5), Math.round(GY - ph + 8), Math.round(pw), Math.round(ph));
      }
    }
    var gr = A2.img.forest_ground;
    if (gr) {
      var gw = gr.naturalWidth || gr.width, startX = Math.floor(E.camX / gw) * gw;
      for (var gx = startX; gx < E.camX + W + gw; gx += gw) ctx.drawImage(gr, gx, GY - 14, gw, 80);
    }
    if (E.room && E.room.platforms) {
      for (var li = 0; li < E.room.platforms.length; li++) {
        var pl = E.room.platforms[li], lim = A2.img[pl.kind === 'stone' ? 'plat_stone' : 'plat_log'];
        if (lim) ctx.drawImage(lim, pl.x, pl.y - 6, pl.w, pl.kind === 'stone' ? 42 : 36);
      }
    }
    if (E.room && !E.room.isBossRoom) drawPortal(ctx, E.room.portalX, GY, E.portalOpen, E.portalOpen ? '下一房间' : '清敌开启');
    ctx.restore();
  }

  function drawPortal(ctx, x, y, open, label) {
    var im = A2.img.prop_portal, rx = Math.round(x);
    ctx.save();
    if (!open) ctx.globalAlpha = 0.35;
    if (im) ctx.drawImage(im, rx - 52, y - 102, 104, 108);
    if (open) {
      ctx.globalCompositeOperation = 'lighter';
      var gr = ctx.createRadialGradient(rx, y - 42, 6, rx, y - 42, 54);
      gr.addColorStop(0, 'rgba(130,255,220,' + (0.25 + 0.18 * Math.sin(E.time * 5)) + ')');
      gr.addColorStop(1, 'rgba(60,200,160,0)');
      ctx.fillStyle = gr; ctx.fillRect(rx - 54, y - 96, 108, 108);
    }
    ctx.restore();
    if (label) {
      ctx.save(); ctx.font = 'bold 9px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = '#041a12'; ctx.strokeText(label, rx, y - 106);
      ctx.fillStyle = open ? '#a8ffe0' : '#96a6a0'; ctx.fillText(label, rx, y - 106);
      ctx.restore();
    }
  }

  function drawShadow(ctx, x, y, w) {
    ctx.save(); ctx.fillStyle = 'rgba(4,12,10,0.44)';
    ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), Math.max(8, w), 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawPlayer(ctx) {
    var P = E.P, sh = sheets();
    var floorY = GY;
    if (E.room && E.room.platforms) {
      for (var i = 0; i < E.room.platforms.length; i++) {
        var pl = E.room.platforms[i];
        if (P.x >= pl.x + 8 && P.x <= pl.x + pl.w - 8 && P.y <= pl.y + 4) floorY = Math.min(floorY, pl.y);
      }
    }
    drawShadow(ctx, P.x, floorY + 1, 22 - Math.min(12, Math.max(0, floorY - P.y) * 0.14));

    var sheet = sh.move, f = 0;
    if (P.state === 'walk') f = 1 + (Math.floor(P.stateT * 7.5) % 3);
    else if (P.state === 'run') f = 1 + (Math.floor(P.stateT * 12.5) % 3);
    else if (P.state === 'jump') f = 4;
    else if (P.state === 'fall') f = 5;
    else if (P.state === 'dash') f = 1;
    else if (P.state === 'atk1') { sheet = sh.atk; f = P.stateT < 0.065 ? 0 : 1; }
    else if (P.state === 'atk2') { sheet = sh.atk; f = P.stateT < 0.06 ? 4 : 2; }
    else if (P.state === 'atk3') { sheet = sh.atk; f = P.stateT < 0.095 ? 0 : 2; }
    else if (P.state === 'air_atk') { sheet = sh.atk; f = P.stateT < 0.07 ? 3 : 1; }
    else if (P.state === 'plunge') { sheet = sh.atk; f = 3; }
    else if (P.state === 'skill1') { sheet = sh.atk; f = P.stateT < 0.26 ? 3 : 4; }
    else if (P.state === 'skill2') { sheet = sh.atk; f = P.stateT < 0.11 ? 3 : 5; }
    else if (P.state === 'ult') { sheet = sh.atk; f = P.stateT < 0.36 ? 3 : 5; }
    else if (P.state === 'hurt') { sheet = sh.hit; f = 0; }
    else if (P.state === 'airborne') { sheet = sh.hit; f = 1; }
    else if (P.state === 'down' || P.state === 'dead') { sheet = sh.hit; f = 2; }
    else if (P.state === 'getup') { sheet = sh.hit; f = 3; }

    var alpha = (P.invul > 0 && P.state !== 'dash' && Math.floor(E.time * 18) % 2 === 0) ? 0.55 : 1.0;
    var breathe = (P.state === 'idle') ? Math.sin(E.time * 3.1) * 0.015 : 0;
    var sq = P.squash * 0.08;

    // 强化等级武器光效（叠合职业主色，绝不糊脸覆盖本体！）
    var wpPlus = (getStats().wpPlus) || 0;
    var tier = (VG.balance && VG.balance.getWeaponAuraTier) ? VG.balance.getWeaponAuraTier(wpPlus) : 0;
    if (tier >= 1) {
      var cas = E.classId === 'castorice', hya = E.classId === 'hyacine', ana = E.classId === 'anaxa';
      var aura5 = cas ? 'rgba(224,132,255,0.62)' : hya ? 'rgba(255,176,220,0.62)' : ana ? 'rgba(78,236,232,0.62)' : 'rgba(255,232,126,0.65)';
      var auraCols = ['', 'rgba(220,235,255,0.28)', 'rgba(138,162,255,0.38)', 'rgba(255,212,96,0.46)', 'rgba(255,112,72,0.52)', aura5];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var rA = 26 + tier * 6 + Math.sin(E.time * (4 + tier)) * 3;
      var gr = ctx.createRadialGradient(P.x, P.y - 40, 4, P.x, P.y - 40, rA);
      gr.addColorStop(0, auraCols[tier]);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(P.x, P.y - 40, rA, 0, Math.PI * 2); ctx.fill();
      if (tier >= 3 && Math.random() < (0.14 * tier * qScale())) {
        E.parts.push({ x: P.x + rnd(-18, 18), y: P.y - rnd(10, 68), vx: rnd(-12, 12), vy: rnd(-38, -16), grav: -10, col: tier >= 5 ? classAccent() : (tier >= 4 ? '#ff8856' : '#ffd86a'), sz: tier >= 5 ? 3 : 2, t: 0, life: 0.42 });
      }
      ctx.restore();
    }

    A2.drawFrame(ctx, sheet, f, P.x, P.y, P.facing, { scaleX: 1 + sq * 0.7 - breathe * 0.4, scaleY: 1 - sq + breathe, alpha: alpha, white: P.flash > 0.02 });
  }

  function drawPet(ctx) {
    var pet = E.pet;
    if (!pet) return;
    drawShadow(ctx, pet.x, GY + 1, 16 - Math.min(10, Math.max(0, GY - pet.y) * 0.1));
    var f = (pet.mode === 'charge' || pet.mode === 'dive') ? 2 : (Math.floor(pet.animT * 6.5) % 4);
    A2.drawFrame(ctx, 'ica_sheet', f, pet.x, pet.y + 24, pet.facing, { scale: pet.mode === 'charge' ? 0.88 : 0.76 });
  }

  function drawHazards(ctx) {
    for (var i = 0; i < E.hazards.length; i++) {
      var h = E.hazards[i];
      var ratio = Math.min(1, h.t / h.warn);
      ctx.save();
      if (!h.fired) {
        ctx.fillStyle = 'rgba(255,68,148,' + (0.14 + ratio * 0.28) + ')';
        ctx.fillRect(h.x - h.r, GY - 8, h.r * 2, 12);
        ctx.strokeStyle = 'rgba(255,156,214,0.92)'; ctx.lineWidth = 2;
        ctx.strokeRect(h.x - h.r, GY - 8, h.r * 2, 12);
        ctx.fillStyle = '#ffd2ee'; ctx.fillRect(h.x - h.r * ratio, GY - 12, h.r * 2 * ratio, 3);
      } else {
        var fp = (h.t - h.warn) / Math.max(0.1, h.life - h.warn);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - fp);
        var fl = A2.img.fx_nether_flame;
        if (fl) {
          ctx.save(); ctx.translate(h.x, GY - 4); ctx.rotate(-Math.PI * 0.5);
          ctx.drawImage(fl, 0, -h.r * 0.9, 130 * (1 - fp * 0.25), h.r * 1.8);
          ctx.restore();
        } else {
          ctx.fillStyle = h.col || '#d866ff';
          ctx.fillRect(h.x - h.r * 0.8, GY - 120 * (1 - fp * 0.4), h.r * 1.6, 124);
        }
      }
      ctx.restore();
    }
  }

  function drawMobs(ctx) {
    for (var i = 0; i < E.mobs.length; i++) {
      var m = E.mobs[i];
      drawShadow(ctx, m.x, GY + 1, (m.def.isElite ? 34 : 22) - Math.min(12, Math.max(0, GY - m.y) * 0.12));
      if (m.alive && m.state === 'wind') {
        var wt = (m.atkMode === 'charge' ? 0.62 : m.def.windTime);
        var ratio = Math.min(1, m.stateT / wt);
        ctx.save();
        var rx = m.def.isBoss ? (m.atkMode === 'charge' ? 220 : 140) : (m.type === 'elite' || m.type === 'charger' ? 190 : (m.type === 'rush' || m.type === 'assassin' || m.type === 'shield' ? 76 : 0));
        if (rx > 0) {
          var x0 = m.facing > 0 ? m.x : m.x - rx;
          ctx.fillStyle = 'rgba(255,58,86,' + (0.14 + ratio * 0.28) + ')'; ctx.fillRect(x0, GY - 8, rx, 10);
          ctx.fillStyle = 'rgba(255,148,162,0.92)'; ctx.fillRect(x0, GY - 8, rx * ratio, 2.5);
        }
        ctx.restore();
      }
      var f = m.state === 'move' ? (Math.floor(m.animT * (m.type === 'rush' || m.type === 'assassin' ? 8 : 3.8)) % 2) : m.state === 'wind' ? 2 : (m.state === 'atk' || m.state === 'rec') ? 3 : 0;
      var alpha = m.alive ? 1 : Math.max(0, m.dyingT / 0.55);
      var shake = m.hitShake > 0 ? Math.sin(E.time * 90) * 2.5 : 0;
      var rot = (!m.alive || m.state === 'down') ? (-m.facing * 0.58) : (m.state === 'airborne' ? -m.facing * 0.25 : 0);
      A2.drawFrame(ctx, m.def.sheet, f, m.x + shake, m.y + ((!m.alive || m.state === 'down') ? -10 : 0), m.facing, { alpha: alpha, white: m.flash > 0.015, rot: rot, scale: m.def.isBoss ? 1.12 : 1.0 });

      if (m.alive && m.def.isDummy) {
        ctx.save(); ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(18,32,26,0.9)'; ctx.fillRect(m.x - 38, m.y - m.def.hh - 20, 76, 14);
        ctx.strokeStyle = '#d8b468'; ctx.lineWidth = 1; ctx.strokeRect(m.x - 38, m.y - m.def.hh - 20, 76, 14);
        ctx.fillStyle = '#ffeeb8'; ctx.fillText('演武重甲木桩', m.x, m.y - m.def.hh - 10);
        ctx.restore();
      } else if (m.alive && !m.def.isElite) {
        var bw = 42, bh = 4, bx = m.x - bw * 0.5, by = m.y - m.def.hh - 10;
        ctx.fillStyle = 'rgba(6,4,12,0.8)'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, bw * (m.hpTrail / m.maxHp), bh);
        ctx.fillStyle = m.slowT > 0 ? '#b88aff' : (m.type === 'caster' ? '#cc7eff' : '#ff647d');
        ctx.fillRect(bx, by, bw * (m.hp / m.maxHp), bh);
      }
      // 那刻夏【弱点分析】青蓝菱形层数标记（1~3 层，清晰不遮脸）
      if (m.alive && (m.weakStacks || 0) > 0) {
        var py = m.y - m.def.hh - (m.def.isDummy ? 30 : 20);
        for (var wi = 0; wi < 3; wi++) {
          var wx = m.x + (wi - 1) * 12;
          ctx.save();
          ctx.translate(wx, py);
          ctx.rotate(Math.PI * 0.25);
          if (wi < m.weakStacks) {
            ctx.fillStyle = '#4de2dc';
            ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
            ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 1;
            ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
          } else {
            ctx.strokeStyle = 'rgba(77,226,220,0.45)'; ctx.lineWidth = 1;
            ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
          }
          ctx.restore();
        }
      }
    }
  }

  /* ---- 职业专属奥义震撼演出（高精精灵素材 + 太阳日轮 / 冥龙有机火焰 + 花海蝶群） ---- */
  function drawUltFx(ctx) {
    if (!E.ultFx) return;
    var u = E.ultFx, p = u.t / u.life;
    ctx.save();
    // 暗幕聚焦（不靠刺眼大白屏！）
    ctx.fillStyle = u.kind === 'dragon_bloom'
      ? 'rgba(18,6,34,' + (Math.sin(Math.min(1, p) * Math.PI) * 0.58) + ')'
      : u.kind === 'alchemy_end'
      ? 'rgba(6,22,28,' + (Math.sin(Math.min(1, p) * Math.PI) * 0.54) + ')'
      : u.kind === 'dawn_heal'
      ? 'rgba(26,20,38,' + (Math.sin(Math.min(1, p) * Math.PI) * 0.36) + ')'
      : 'rgba(18,12,4,' + (Math.sin(Math.min(1, p) * Math.PI) * 0.52) + ')';
    ctx.fillRect(E.camX - 40, -20, W + 80, H + 40);

    if (u.kind === 'alchemy_end') {
      var cxA = u.x + u.facing * 148;
      var circ = A2.img.fx_ana_circle;
      ctx.save(); ctx.translate(cxA, GY - 58); ctx.rotate(u.t * 2.2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.sin(Math.min(1, p) * Math.PI) * 0.92;
      if (circ) ctx.drawImage(circ, -110, -110, 220, 220);
      ctx.restore();
      if (u.t >= 0.2) {
        var bImg = A2.img.fx_ana_beam;
        var aB = Math.max(0, Math.sin(((u.t - 0.2) % 0.2) / 0.2 * Math.PI));
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.68 + aB * 0.3;
        for (var pk = -1; pk <= 1; pk++) {
          var pxA = cxA + pk * 62;
          ctx.save();
          ctx.translate(pxA, GY); ctx.rotate(-Math.PI * 0.5);
          if (bImg) ctx.drawImage(bImg, 0, -28, 290, 56);
          else { ctx.fillStyle = '#4de2dc'; ctx.fillRect(0, -12, 280, 24); }
          ctx.restore();
        }
        ctx.restore();
      }
    } else if (u.kind === 'dawn_heal') {
      var hP = Math.sin(Math.min(1, p) * Math.PI);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var rg = ctx.createRadialGradient(E.P.x, E.P.y - 44, 12, E.P.x, E.P.y - 44, 165);
      rg.addColorStop(0, 'rgba(255,222,240,' + (hP * 0.62) + ')');
      rg.addColorStop(0.55, 'rgba(130,224,255,' + (hP * 0.36) + ')');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.fillRect(E.P.x - 175, E.P.y - 210, 350, 280);
      ctx.strokeStyle = 'rgba(255,204,232,' + (hP * 0.9) + ')'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(E.P.x, GY - 6, 36 + p * 155, 16 + p * 26, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(140,238,255,' + (hP * 0.85) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(E.P.x, GY - 6, 22 + p * 120, 10 + p * 18, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else if (u.kind === 'dawn_sword') {
      var tx = u.x + u.facing * 135;
      // 阶段 1：天空旋转太阳日轮展开
      var sunA = Math.min(1, u.t / 0.25) * Math.max(0, 1 - Math.max(0, p - 0.72) / 0.28);
      ctx.save();
      ctx.translate(tx, 92);
      ctx.rotate(u.t * 1.4);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = sunA * 0.75;
      ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 62 + p * 18, 0, Math.PI * 2); ctx.stroke();
      for (var sr = 0; sr < 12; sr++) {
        var sa = sr * Math.PI / 6;
        ctx.beginPath(); ctx.moveTo(Math.cos(sa) * 42, Math.sin(sa) * 42); ctx.lineTo(Math.cos(sa) * (92 + p * 28), Math.sin(sa) * (92 + p * 28)); ctx.stroke();
      }
      ctx.restore();

      // 阶段 2：高精黎明太阳巨剑俯冲斩落
      var dropT = Math.min(1, u.t / 0.36);
      var sy = -240 + Math.pow(dropT, 2.3) * (GY + 234);
      ctx.save();
      ctx.translate(tx, Math.min(GY + 12, sy));
      ctx.rotate(u.facing * 0.1);
      var swImg = A2.img.fx_dawn_sword;
      if (swImg) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(swImg, -92, -330, 184, 368);
      }
      ctx.restore();

      // 阶段 3：地面裂纹爆裂与金焰扩散环
      if (u.t >= 0.36) {
        var rP = (u.t - 0.36) / 0.68;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,222,120,' + Math.max(0, 0.94 * (1 - rP)) + ')';
        ctx.lineWidth = Math.max(1, 5.5 * (1 - rP));
        for (var cr = -4; cr <= 4; cr++) {
          ctx.beginPath(); ctx.moveTo(tx, GY);
          ctx.lineTo(tx + cr * 44 * rP, GY + (cr % 2 === 0 ? 6 : -14 * (1 - rP * 0.5))); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,244,190,' + Math.max(0, 0.96 * (1 - rP)) + ')';
        ctx.lineWidth = Math.max(1, 8 * (1 - rP));
        ctx.beginPath(); ctx.arc(tx, GY - 6, 22 + rP * 208, Math.PI, 0); ctx.stroke();
        ctx.restore();
      }
    } else {
      // 冥镰使：骸骨巨龙振翅俯冲降临 + 有机流动紫黑龙炎带（彻底告别三角形/圆球！）+ 蝶群飞散
      var drg = A2.img.cas_dragon;
      if (drg) {
        var enter = Math.min(1, u.t / 0.24);
        var exit = Math.max(0, 1 - Math.max(0, (p - 0.78) / 0.22));
        ctx.save();
        ctx.globalAlpha = enter * exit * 0.96;
        ctx.translate(u.x + u.facing * (4 + (1 - enter) * -32), GY - 116 - (1 - enter) * 28 + Math.sin(E.time * 5) * 4);
        ctx.scale(u.facing, 1);
        ctx.drawImage(drg, -136, -94, 272, 174);
        ctx.restore();
      }
      if (u.t >= 0.26) {
        var bP = Math.min(1, (u.t - 0.26) / 0.68);
        var fade = Math.max(0, 1 - Math.max(0, (bP - 0.6) / 0.4));
        var mx = u.x + u.facing * 58;
        var my = GY - 108;
        var flame = A2.img.fx_nether_flame;
        if (flame) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = fade * 0.98;
          ctx.translate(mx, my);
          ctx.scale(u.facing, 1);
          ctx.rotate(0.24);
          var len = 110 + bP * 290;
          ctx.drawImage(flame, 0, -56, len, 112);
          ctx.globalAlpha = fade * 0.75;
          ctx.drawImage(flame, Math.sin(E.time * 18) * 6, -34, len * 0.88, 68);
          ctx.restore();
        }
        // 环绕飞舞的幽紫蝴蝶
        var bf = A2.img.fx_butterfly;
        if (bf) {
          var bFrame = Math.floor(E.time * 12) % 2;
          for (var bi = 0; bi < pCount(8); bi++) {
            var bx = u.x + u.facing * (35 + bi * 38 * bP) + Math.sin(E.time * 6 + bi) * 14;
            var by = GY - 24 - bi * 12 + Math.cos(E.time * 5 + bi * 1.4) * 16;
            ctx.save(); ctx.globalAlpha = fade;
            ctx.drawImage(bf, bFrame * 32, 0, 32, 32, bx - 10, by - 10, 20, 20);
            ctx.restore();
          }
        }
      }
    }
    ctx.restore();
  }

  function drawFlowerZones(ctx) {
    var flImg = A2.img.fx_nether_flower;
    var bfImg = A2.img.fx_butterfly;
    var cycImg = A2.img.fx_hya_cyclone;
    var circImg = A2.img.fx_ana_circle;
    for (var i = 0; i < E.flowerZones.length; i++) {
      var z = E.flowerZones[i];
      var al = Math.min(1, (z.life - z.t) * 1.4) * 0.92;
      if (z.kind === 'cyclone') {
        ctx.save(); ctx.globalAlpha = al * 0.9;
        var cw = 136, ch = 136;
        ctx.translate(z.x, GY - 58);
        ctx.scale(Math.sin(E.time * 12 + i) >= 0 ? 1 : -1, 1);
        if (cycImg) ctx.drawImage(cycImg, -cw * 0.5, -ch * 0.5, cw, ch);
        else { ctx.strokeStyle = '#9aefff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.stroke(); }
        ctx.restore();
        continue;
      }
      if (z.kind === 'alchemy') {
        var growA = Math.min(1, z.t / 0.18);
        ctx.save(); ctx.globalAlpha = al; ctx.globalCompositeOperation = 'lighter';
        ctx.translate(z.x, GY - 36);
        ctx.rotate(z.t * 3.6);
        var rad = 68 + (z.fired ? (z.t - 0.18) * 65 : 0);
        if (circImg) ctx.drawImage(circImg, -rad, -rad, rad * 2, rad * 2);
        else { ctx.strokeStyle = '#4de2dc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, rad * growA, 0, Math.PI * 2); ctx.stroke(); }
        ctx.restore();
        continue;
      }
      var grow = Math.min(1, z.t / 0.45);
      ctx.save(); ctx.globalAlpha = al;
      var gGr = ctx.createRadialGradient(z.x, GY, 8, z.x, GY, z.w * 0.55);
      gGr.addColorStop(0, 'rgba(148,54,218,0.42)'); gGr.addColorStop(1, 'rgba(42,10,64,0)');
      ctx.fillStyle = gGr; ctx.fillRect(z.x - z.w * 0.55, GY - 28, z.w * 1.1, 36);
      var cnt = pCount(7);
      for (var k = 0; k < cnt; k++) {
        var fx = z.x - z.w * 0.44 + (k / Math.max(1, cnt - 1)) * z.w * 0.88;
        var fr = Math.min(3, Math.floor(Math.max(0, grow * 4 - k * 0.12)));
        if (flImg) ctx.drawImage(flImg, fr * 64, 0, 64, 64, fx - 20, GY - 42, 40, 44);
        if (bfImg && k % 2 === 0) {
          var bf = Math.floor(E.time * 10 + k) % 2;
          ctx.drawImage(bfImg, bf * 32, 0, 32, 32, fx - 8 + Math.sin(E.time * 4 + k) * 9, GY - 48 - Math.abs(Math.sin(E.time * 3 + k)) * 22, 16, 16);
        }
      }
      ctx.restore();
    }
  }

  function drawAfters(ctx) {
    for (var i = 0; i < E.afters.length; i++) {
      var a = E.afters[i];
      A2.drawFrame(ctx, a.sheet, a.f, a.x, a.y, a.facing, { alpha: 0.36 * (1 - a.t / a.life), white: true });
    }
  }

  function drawSlashes(ctx) {
    for (var i = 0; i < E.slashes.length; i++) {
      var s = E.slashes[i], p = s.t / s.life, al = Math.max(0, 1 - p);
      ctx.save(); ctx.translate(s.x, s.y); ctx.scale(s.facing, 1);
      ctx.globalAlpha = al; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      if (s.kind === 'horiz') {
        ctx.strokeStyle = s.col; ctx.lineWidth = (1 - p) * 16; ctx.beginPath(); ctx.arc(4, 6, 62 + p * 10, -0.62, 0.58); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = (1 - p) * 6; ctx.beginPath(); ctx.arc(4, 6, 62 + p * 10, -0.45, 0.45); ctx.stroke();
      } else if (s.kind === 'up' || s.kind === 'heavy_up') {
        ctx.strokeStyle = s.col; ctx.lineWidth = (1 - p) * (s.kind === 'heavy_up' ? 22 : 16); ctx.beginPath(); ctx.arc(6, 3, (s.kind === 'heavy_up' ? 74 : 60) + p * 12, 0.82, -1.28, true); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = (1 - p) * 6; ctx.beginPath(); ctx.arc(6, 3, (s.kind === 'heavy_up' ? 74 : 60) + p * 12, 0.65, -1.0, true); ctx.stroke();
      } else if (s.kind === 'slam') {
        ctx.strokeStyle = s.col; ctx.lineWidth = (1 - p) * 20; ctx.beginPath(); ctx.arc(2, 18, 68 + p * 16, -1.55, 0.35); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawWavesFx(ctx) {
    for (var i = 0; i < E.wavesFx.length; i++) {
      var w = E.wavesFx[i], p = w.t / w.life;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, 1 - p);
      var gx0 = w.dir > 0 ? w.x - 16 : w.x - w.w + 16;
      if (w.kind === 'ana_beam') {
        var bm = A2.img.fx_ana_beam;
        ctx.translate(w.x, w.y); ctx.scale(w.dir, 1);
        if (bm) ctx.drawImage(bm, 0, -28 * (1 - p * 0.3), w.w, 56 * (1 - p * 0.3));
        else { ctx.fillStyle = '#4de2dc'; ctx.fillRect(0, -10 * (1 - p), w.w, 20 * (1 - p)); }
      } else if (w.cracks) {
        ctx.strokeStyle = w.isCas ? '#d07aff' : '#ffd966';
        ctx.lineWidth = Math.max(1, 3.5 * (1 - p));
        for (var ci = 0; ci < 5; ci++) {
          var cx0 = gx0 + (ci / 4) * w.w;
          ctx.beginPath(); ctx.moveTo(cx0, w.y); ctx.lineTo(cx0 + (ci - 2) * 14 * p, w.y + (ci % 2 === 0 ? 5 : -4)); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,244,200,' + Math.max(0, 0.9 * (1 - p)) + ')';
        ctx.lineWidth = Math.max(1, 5 * (1 - p));
        ctx.beginPath(); ctx.ellipse(gx0 + w.w * 0.5, w.y - 2, 16 + w.w * 0.52 * p, 12 * (1 - p * 0.4), 0, Math.PI, 0); ctx.stroke();
      } else {
        ctx.fillStyle = w.col;
        for (var k = 0; k < 5; k++) {
          var sx = gx0 + (k / 5) * w.w + (w.dir > 0 ? p * 18 : -p * 18);
          var sh = (1 - p) * (36 - Math.abs(k - 2) * 6);
          ctx.fillRect(sx, w.y - sh, 14, sh + 4);
        }
      }
      ctx.restore();
    }
  }

  function drawProjs(ctx) {
    for (var i = 0; i < E.projs.length; i++) {
      var p = E.projs[i];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (p.from === 'player') {
        ctx.translate(p.x, p.y); ctx.scale(p.vx >= 0 ? 1 : -1, 1);
        if (p.kind === 'dragon') {
          var fl = A2.img.fx_nether_flame;
          if (fl) {
            ctx.drawImage(fl, -64, -36, 124, 72);
            ctx.globalAlpha = 0.72;
            ctx.drawImage(fl, -50, -24 + Math.sin(E.time * 22) * 3, 96, 48);
          } else {
            ctx.fillStyle = '#a83eff'; ctx.beginPath(); ctx.ellipse(0, 0, 32, 18, 0, 0, Math.PI * 2); ctx.fill();
          }
        } else if (p.kind === 'hya_arrow') {
          var fImg = A2.img.fx_hya_feather;
          if (fImg) ctx.drawImage(fImg, -20, -14, 40, 28);
          else { ctx.fillStyle = '#ffb8dc'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2); ctx.fill(); }
        } else if (p.kind === 'ana_bolt' || p.kind === 'ana_bolt_big' || p.kind === 'ana_air') {
          var szB = p.kind === 'ana_bolt_big' ? 1.45 : 1.0;
          var bm2 = A2.img.fx_ana_beam;
          if (bm2) ctx.drawImage(bm2, -26 * szB, -12 * szB, 52 * szB, 24 * szB);
          else {
            ctx.fillStyle = '#4de2dc'; ctx.beginPath(); ctx.moveTo(16 * szB, 0); ctx.lineTo(-10 * szB, -7 * szB); ctx.lineTo(-16 * szB, 0); ctx.lineTo(-10 * szB, 7 * szB); ctx.closePath(); ctx.fill();
          }
        } else {
          var dw = A2.img.fx_dawn_wave;
          if (dw) ctx.drawImage(dw, -46, -42, 92, 84);
          else {
            ctx.strokeStyle = '#ffd95e'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(-10, 0, 26, -0.95, 0.95); ctx.stroke();
          }
        }
      } else if (p.from === 'mob_wave') {
        ctx.translate(p.x, p.y + 8); ctx.scale(p.vx >= 0 ? 1 : -1, 1);
        ctx.fillStyle = '#7e28cc'; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.quadraticCurveTo(4, -28, 22, 0); ctx.quadraticCurveTo(2, -10, -20, 0); ctx.fill();
        ctx.fillStyle = '#e496ff'; ctx.beginPath(); ctx.moveTo(-14, -2); ctx.quadraticCurveTo(4, -21, 17, -2); ctx.quadraticCurveTo(2, -9, -14, -2); ctx.fill();
      } else {
        ctx.fillStyle = p.col || '#c86aff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff0ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawLoots(ctx) {
    for (var i = 0; i < E.loots.length; i++) {
      var l = E.loots[i], by = l.y - 6 + Math.sin(l.bob) * 2.5;
      var bc = l.beam === 'pink' ? 'rgba(255,150,220,0.82)' : l.beam === 'purple' ? 'rgba(186,120,255,0.62)' : 'rgba(120,200,255,0.40)';
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var bh = l.beam === 'pink' ? 170 : l.beam === 'purple' ? 100 : 54;
      var gr = ctx.createLinearGradient(0, l.y - bh, 0, l.y);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, bc);
      ctx.fillStyle = gr; ctx.fillRect(l.x - 8, l.y - bh, 16, bh);
      ctx.restore();
      ctx.fillStyle = '#081814'; ctx.fillRect(l.x - 5, by - 5, 10, 10);
      ctx.fillStyle = l.col; ctx.fillRect(l.x - 4, by - 4, 8, 8);
      ctx.fillStyle = '#fff'; ctx.fillRect(l.x - 2, by - 2, 3, 3);
    }
  }

  function drawParts(ctx) {
    var bf = A2.img.fx_butterfly;
    for (var i = 0; i < E.parts.length; i++) {
      var pt = E.parts[i], al = Math.max(0, 1 - pt.t / pt.life);
      ctx.globalAlpha = al;
      if (pt.kind === 'bfly' && bf) {
        var fr = Math.floor(E.time * 12 + (pt.ph || 0)) % 2;
        ctx.drawImage(bf, fr * 32, 0, 32, 32, Math.round(pt.x - pt.sz * 0.5), Math.round(pt.y - pt.sz * 0.5), pt.sz, pt.sz);
      } else if (pt.kind === 'feather' && A2.img.fx_hya_feather) {
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(Math.sin(E.time * 5 + (pt.ph || 0)) * 0.5);
        ctx.drawImage(A2.img.fx_hya_feather, -pt.sz * 0.6, -pt.sz * 0.4, pt.sz * 1.2, pt.sz * 0.8);
        ctx.restore();
      } else {
        ctx.fillStyle = pt.col; ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.sz, pt.sz);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawTexts(ctx) {
    ctx.save(); ctx.textAlign = 'center';
    for (var i = 0; i < E.texts.length; i++) {
      var tx = E.texts[i]; ctx.globalAlpha = Math.max(0, 1 - Math.pow(tx.t / tx.life, 2));
      ctx.font = 'bold ' + Math.round(11 * tx.s) + 'px "Microsoft YaHei", sans-serif';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(12,6,18,0.9)';
      ctx.strokeText(tx.text, Math.round(tx.x), Math.round(tx.y));
      ctx.fillStyle = tx.col; ctx.fillText(tx.text, Math.round(tx.x), Math.round(tx.y));
    }
    ctx.restore();
  }

  function drawMotes(ctx) {
    for (var i = 0; i < E.motes.length; i++) {
      var m = E.motes[i]; ctx.globalAlpha = 0.3 + 0.4 * Math.sin(E.time * 2.5 + m.ph);
      ctx.fillStyle = m.col; ctx.fillRect(Math.round(m.x), Math.round(m.y), m.sz, m.sz);
    }
    ctx.globalAlpha = 1;
  }
})();
