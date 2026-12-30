/* 《翁法罗斯战记 2.0》纯 2D 横版卷轴动作引擎（X 左右移动 + 跳跃 + 分层视差 + 精灵关键帧 + 连招判定） */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});
  var A2 = VG.v2assets;
  var D = VG.v2data;
  var W = D.VIEW_W, H = D.VIEW_H, GY = D.GROUND_Y;

  var E = (VG.v2 = {
    mode: 'title',     // title | town | dungeon | clear | dead
    roomIdx: 0,
    room: null,
    worldW: 1360,
    camX: 0,
    camShakeT: 0,
    camShakeAmp: 0,
    hitstop: 0,
    slowmoT: 0,
    time: 0,
    paused: false,
    showDmgNums: true,

    /* 玩家 */
    P: null,
    /* 输入 */
    keys: {},
    buf: { atk: 0, jump: 0, s1: 0, s2: 0, ult: 0, dash: 0 },
    tapLast: { left: 0, right: 0 },
    sprintDir: 0,
    jumpHeld: false,

    /* 实体 */
    mobs: [],
    wavesTriggered: [],
    projs: [],
    slashes: [],
    wavesFx: [],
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

  /* ---------------- 初始化环境浮尘/萤火 ---------------- */
  function seedMotes(isTown) {
    E.motes = [];
    var n = isTown ? 22 : 28;
    for (var i = 0; i < n; i++) {
      E.motes.push({
        x: Math.random() * W,
        y: Math.random() * (GY - 12),
        vx: rnd(-10, 12),
        vy: isTown ? rnd(4, 12) : rnd(-6, 6),
        ph: Math.random() * 6.28,
        sz: Math.random() < 0.3 ? 2 : 1,
        col: isTown
          ? (Math.random() < 0.45 ? '#ffd4e4' : '#ffe49e')
          : (Math.random() < 0.6 ? '#7dffcf' : '#c99eff')
      });
    }
  }

  function makePlayer(spawnX) {
    return {
      x: spawnX || 160,
      y: GY,
      vx: 0, vy: 0,
      facing: 1,
      grounded: true,
      coyote: 0,
      dropTimer: 0,
      hp: 150, maxHp: 150,
      rage: 0,
      state: 'idle',     // idle | walk | run | jump | fall | atk1 | atk2 | atk3 | air_atk | plunge | skill1 | skill2 | ult | dash | hurt | airborne | down | getup | dead
      stateT: 0,
      stepT: 0,
      stepHalf: 0,
      squash: 0,
      invul: 0,
      flash: 0,
      atkHitIds: {},
      atkDidActive: false,
      atkWaveFired: false,
      cd1: 0, cd2: 0, cdDash: 0,
      dashDir: 1,
      plungeHit: false,
      comboWin: 0,
      lastRoomHp: 150,
      hw: 18, hh: 76
    };
  }

  /* ---------------- 场景切换 ---------------- */
  E.startTitle = function () {
    E.mode = 'title';
    E.worldW = D.town.width;
    E.camX = 0;
    E.P = makePlayer(320);
    E.P.facing = 1;
    E.mobs = []; E.projs = []; E.loots = []; E.slashes = []; E.parts = []; E.texts = []; E.afters = []; E.wavesFx = [];
    E.activeDialog = null;
    E.portalOpen = true;
    seedMotes(true);
    notify();
  };

  E.enterTown = function () {
    E.mode = 'town';
    E.room = null;
    E.worldW = D.town.width;
    E.P = makePlayer(D.town.spawnX);
    if (VG.v11 && VG.v11.s) {
      var bonus = VG.v11.getCombatBonus();
      E.P.maxHp = Math.round(150 + (bonus.atkBonus || 0) * 1.2);
      E.P.hp = E.P.maxHp;
    }
    E.camX = 0;
    E.mobs = []; E.projs = []; E.loots = []; E.slashes = []; E.parts = []; E.texts = []; E.afters = []; E.wavesFx = [];
    E.portalOpen = true;
    E.activeDialog = null;
    E.nearNpc = null;
    E.roomFade = 0.45;
    E.paused = false;
    seedMotes(true);
    if (VG.sfx) VG.sfx.portal();
    notify();
  };

  E.startForest = function (roomIndex) {
    if (roomIndex == null) roomIndex = 0;
    if (roomIndex === 0) {
      // 扣除少量疲劳值（安全容错：即使疲劳不足也提示但不死锁试玩）
      if (VG.v11 && VG.v11.s) {
        if ((VG.v11.s.fatigue || 0) >= 8) {
          VG.v11.s.fatigue = Math.max(0, VG.v11.s.fatigue - 8);
          VG.v11.save();
        }
      }
      E.combo = 0; E.comboT = 0; E.maxCombo = 0; E.killsTotal = 0;
      E.clearStats = { coins: 0, shards: 0, potions: 0, mithril: 0, pink: null, time: 0 };
      E.P = makePlayer(110);
      if (VG.v11) {
        var b = VG.v11.getCombatBonus();
        E.P.maxHp = Math.round(150 + (b.atkBonus || 0) * 1.2);
        E.P.hp = E.P.maxHp;
      }
    } else {
      var oldHp = E.P ? E.P.hp : 150;
      var oldMax = E.P ? E.P.maxHp : 150;
      var oldRage = E.P ? E.P.rage : 0;
      E.P = makePlayer(105);
      E.P.maxHp = oldMax;
      E.P.hp = Math.min(oldMax, oldHp + Math.round(oldMax * 0.22));
      E.P.rage = oldRage;
    }

    E.mode = 'dungeon';
    E.roomIdx = roomIndex;
    E.room = D.forestRooms[roomIndex];
    E.worldW = E.room.width;
    E.camX = 0;
    E.mobs = [];
    E.wavesTriggered = E.room.waves.map(function () { return false; });
    E.projs = []; E.slashes = []; E.wavesFx = []; E.parts = []; E.texts = []; E.afters = []; E.loots = [];
    E.portalOpen = false;
    E.portalAnim = 0;
    E.roomFade = 0.5;
    E.activeDialog = null;
    E.nearNpc = null;
    E.paused = false;
    seedMotes(false);

    // 预生成第一波怪物在视野右侧不远处，开局即有画面层次
    triggerWave(0);
    if (VG.sfx) VG.sfx.portal();
    notify();
  };

  function triggerWave(idx) {
    if (!E.room || E.wavesTriggered[idx]) return;
    E.wavesTriggered[idx] = true;
    var w = E.room.waves[idx];
    for (var i = 0; i < w.mobs.length; i++) {
      var md = w.mobs[i];
      var def = D.mobDefs[md.type];
      var mob = {
        id: Math.random().toString(36).slice(2, 9),
        type: md.type,
        def: def,
        name: md.name || def.name,
        x: md.x, y: GY,
        vx: 0, vy: 0,
        facing: -1,
        hp: def.hp, maxHp: def.hp, hpTrail: def.hp,
        armor: def.armor || 0, maxArmor: def.armor || 0, brokenT: 0,
        state: 'idle', // idle | move | wind | atk | rec | hurt | airborne | down | getup | die
        stateT: 0,
        atkCd: rnd(0.5, 1.1),
        atkMode: 'cleave', // elite: cleave | charge
        didHit: false,
        flash: 0,
        hitShake: 0,
        grounded: true,
        dyingT: 0,
        alive: true,
        squash: 0,
        animT: Math.random() * 6
      };
      E.mobs.push(mob);
      spawnBurst(mob.x, mob.y - 34, 8, '#a06aff', 70);
    }
  }

  function notify() {
    if (E.onStateChange) E.onStateChange(E.mode);
  }

  /* ---------------- 玩家攻击与伤害计算 ---------------- */
  function getPlayerAtkBase() {
    var bonus = (VG.v11 && VG.v11.getCombatBonus) ? VG.v11.getCombatBonus() : { dmgMul: 1, critRate: 0.16, atkBonus: 0 };
    return {
      atk: 26 + (bonus.atkBonus || 0) * 0.85,
      mul: bonus.dmgMul || 1,
      crit: bonus.critRate || 0.18
    };
  }

  function hasSigWeapon() {
    return VG.v11 && VG.v11.canUseUltimate ? VG.v11.canUseUltimate('phainon') : false;
  }

  function addShake(amp, dur) {
    E.camShakeAmp = Math.max(E.camShakeAmp, amp);
    E.camShakeT = Math.max(E.camShakeT, dur);
  }

  function spawnText(x, y, txt, col, scale, life) {
    if (!E.showDmgNums && /^\d/.test(txt)) return;
    E.texts.push({ x: x + rnd(-8, 8), y: y, vy: -46, text: txt, col: col || '#fff5c8', s: scale || 1, t: 0, life: life || 0.72 });
  }

  function spawnBurst(x, y, n, col, spd, grav) {
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2;
      var sp = rnd(spd * 0.35, spd);
      E.parts.push({
        x: x, y: y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - rnd(10, 45),
        grav: grav != null ? grav : 280,
        col: col,
        sz: Math.random() < 0.35 ? 3 : 2,
        t: 0, life: rnd(0.24, 0.56)
      });
    }
  }

  function spawnSlashSpark(x, y, dir, col, n) {
    for (var i = 0; i < n; i++) {
      var ang = (dir > 0 ? 0 : Math.PI) + rnd(-0.85, 0.85);
      var sp = rnd(80, 220);
      E.parts.push({
        x: x, y: y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 20,
        grav: 180,
        col: i % 3 === 0 ? '#ffffff' : col,
        sz: i % 2 === 0 ? 3 : 2,
        t: 0, life: rnd(0.14, 0.30)
      });
    }
  }

  function addSlashArc(x, y, facing, kind, color) {
    E.slashes.push({ x: x, y: y, facing: facing, kind: kind, col: color || '#ffd97a', t: 0, life: kind === 'slam' ? 0.30 : 0.24 });
  }

  function checkMeleeHit(box, opts) {
    var P = E.P;
    var base = getPlayerAtkBase();
    var hitCount = 0;
    for (var i = 0; i < E.mobs.length; i++) {
      var m = E.mobs[i];
      if (!m.alive || opts.hitSet[m.id]) continue;
      // 怪物矩形框
      var mx0 = m.x - m.def.hw, mx1 = m.x + m.def.hw;
      var my0 = m.y - m.def.hh, my1 = m.y;
      if (box.x1 >= mx0 && box.x0 <= mx1 && box.y1 >= my0 && box.y0 <= my1) {
        opts.hitSet[m.id] = true;
        hitCount++;
        applyHitToMob(m, base, opts);
      }
    }
    if (hitCount > 0) {
      P.rage = Math.min(100, P.rage + hitCount * (opts.rageGain || 6));
      if (VG.sfx) VG.sfx.hitSlash(opts.isCounterHit ? 4 : (opts.heavy ? 3 : 1));
      E.hitstop = Math.max(E.hitstop, opts.hitstop || 0.048);
      addShake(opts.shake || 2.5, opts.shakeDur || 0.11);
    }
    return hitCount;
  }

  function applyHitToMob(m, base, opts) {
    var P = E.P;
    var isCounter = (m.state === 'wind' || m.state === 'atk');
    var isAirJuggle = !m.grounded;
    var isDownHit = (m.state === 'down');
    var mul = base.mul * (opts.dmgMul || 1.0);
    if (isCounter) mul *= 1.28;
    if (isAirJuggle) mul *= 1.15;
    if (m.brokenT > 0) mul *= 1.3;
    var isCrit = Math.random() < base.crit || (isCounter && Math.random() < 0.45);
    if (isCrit) mul *= 1.5;

    var dmg = Math.max(1, Math.round(base.atk * mul * rnd(0.94, 1.06)));
    m.hp = Math.max(0, m.hp - dmg);
    m.flash = 0.075;
    m.hitShake = 0.12;
    m.facing = P.x < m.x ? -1 : 1;

    E.combo++;
    E.comboT = 3.0;
    if (E.combo > E.maxCombo) E.maxCombo = E.combo;

    var dir = P.x <= m.x ? 1 : -1;
    var hitX = m.x - dir * 6;
    var hitY = m.y - m.def.hh * 0.56;
    spawnSlashSpark(hitX, hitY, dir, isCounter ? '#ff8ca8' : '#ffd97a', opts.heavy ? 12 : 7);

    // 霸体判定
    var armored = m.armor > 0 && m.brokenT <= 0;
    if (armored) {
      var aDmg = (opts.armorDmg || 22) * (isCounter ? 1.5 : 1.0);
      m.armor = Math.max(0, m.armor - aDmg);
      if (m.armor <= 0) {
        m.brokenT = 4.2;
        armored = false;
        spawnText(m.x, m.y - m.def.hh - 14, '破甲！BREAK', '#7df0ff', 1.25, 0.95);
        spawnBurst(m.x, m.y - m.def.hh * 0.5, 18, '#ffd97a', 150);
        if (VG.sfx) VG.sfx.armorBreak();
        E.hitstop = Math.max(E.hitstop, 0.11);
        addShake(5.5, 0.22);
      } else {
        if (VG.sfx) VG.sfx.armorClang();
      }
    }

    if (isCounter) spawnText(m.x, m.y - m.def.hh - 2, '破招!', '#ff98b8', 0.95, 0.72);
    else if (isAirJuggle) spawnText(m.x, m.y - m.def.hh - 2, '凌空!', '#98ffe0', 0.85, 0.62);
    else if (isDownHit) spawnText(m.x, m.y - m.def.hh - 2, '追击', '#ffe69a', 0.8, 0.55);

    spawnText(
      hitX, hitY - 12,
      dmg + (isCrit ? '!' : ''),
      isCrit ? '#ffd95e' : (isCounter ? '#ff9bb4' : '#ffffff'),
      isCrit ? 1.22 : (opts.heavy ? 1.05 : 0.9),
      0.72
    );

    if (m.hp <= 0) {
      killMob(m, dir);
      return;
    }

    // 击退 / 浮空 / 硬直
    if (!armored) {
      var kr = m.def.knockResist || 1.0;
      m.vx = dir * (opts.knockX || 85) * kr;
      if (opts.launchY) {
        m.vy = opts.launchY * Math.max(0.75, kr);
        m.grounded = false;
        m.state = 'airborne';
        m.stateT = 0;
        m.didHit = false;
      } else if (!m.grounded) {
        // 空中追击小幅托起！
        m.vy = Math.min(m.vy, -145);
        m.state = 'airborne';
        m.stateT = 0;
      } else if (m.state !== 'down') {
        m.state = 'hurt';
        m.stateT = 0;
        m.didHit = false;
      }
    } else {
      m.vx = dir * 18;
    }
  }

  function killMob(m, dir) {
    m.alive = false;
    m.state = 'die';
    m.dyingT = 0.55;
    m.vx = dir * 130;
    m.vy = -170;
    m.grounded = false;
    E.killsTotal++;
    spawnBurst(m.x, m.y - 32, 16, '#9f60ea', 135);
    spawnBurst(m.x, m.y - 32, 8, '#ffd97a', 90);
    if (VG.sfx) VG.sfx.enemyDie();

    // 掉宝（金币 / 晶屑 / 红药 / 精英必掉丰厚奖励 + 概率粉光秘银）
    if (m.def.isElite) {
      E.slowmoT = 0.55;
      addShake(6.5, 0.30);
      spawnLoot(m.x - 16, m.y - 24, 'coins', '金币 +380', '#ffd95e', 380);
      spawnLoot(m.x + 12, m.y - 28, 'shard', '黑潮晶屑 ×4', '#c59cff', 4);
      spawnLoot(m.x, m.y - 34, 'potion', '止血红药 ×1', '#ff809a', 1);
      if (Math.random() < 0.45) {
        spawnLoot(m.x + 26, m.y - 36, 'mithril', '【粉】黎明秘银', '#ff9ad6', 1, true);
      }
    } else {
      var coinVal = m.type === 'caster' ? 68 : 52;
      spawnLoot(m.x, m.y - 22, 'coins', '+' + coinVal, '#ffd95e', coinVal);
      if (Math.random() < 0.36) spawnLoot(m.x + 10, m.y - 26, 'shard', '晶屑', '#c59cff', 1);
      if (Math.random() < 0.16) spawnLoot(m.x - 10, m.y - 24, 'potion', '红药', '#ff809a', 1);
    }
  }

  function spawnLoot(x, y, kind, label, col, val, pinkBeam) {
    E.loots.push({
      x: x, y: y, vx: rnd(-55, 55), vy: rnd(-210, -140),
      kind: kind, label: label, col: col, val: val,
      pinkBeam: !!pinkBeam,
      life: 30, bob: Math.random() * 6
    });
  }

  /* ---------------- 输入接口（键盘 + 触屏共用） ---------------- */
  E.setKey = function (name, down) {
    if (name === 'left' || name === 'right') {
      if (down && !E.keys[name]) {
        var now = performance.now();
        if (now - E.tapLast[name] < 270) {
          E.sprintDir = name === 'left' ? -1 : 1;
        }
        E.tapLast[name] = now;
      }
      if (!down && E.sprintDir === (name === 'left' ? -1 : 1)) {
        E.sprintDir = 0;
      }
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

  E.clearInputs = function () {
    E.keys = {};
    E.jumpHeld = false;
    E.sprintDir = 0;
  };

  E.drinkPotion = function () {
    if (E.mode !== 'dungeon' || !E.P || E.P.state === 'dead') return false;
    if (!VG.v11 || (VG.v11.s.items.red_potion || 0) <= 0) {
      if (VG.ui) VG.ui.toast('止血红药用完了，回奥赫玛找奇美拉摊主购买', 1800, 'pink');
      return false;
    }
    if (E.P.hp >= E.P.maxHp) return false;
    VG.v11.s.items.red_potion--;
    VG.v11.save();
    var heal = Math.round(E.P.maxHp * 0.45);
    E.P.hp = Math.min(E.P.maxHp, E.P.hp + heal);
    spawnText(E.P.x, E.P.y - 84, '+' + heal, '#78ffbe', 1.15, 0.85);
    spawnBurst(E.P.x, E.P.y - 40, 10, '#78ffbe', 90);
    if (VG.sfx) VG.sfx.loot();
    return true;
  };

  E.useFatiguePotion = function () {
    if (!VG.v11) return false;
    var ok = VG.v11.useItem('honey_fatigue');
    if (ok && VG.sfx) VG.sfx.portal();
    return ok;
  };

  E.revive = function () {
    if (!E.P || E.mode !== 'dead') return;
    if (VG.v11 && (VG.v11.s.items.revive_coin || 0) > 0) {
      VG.v11.s.items.revive_coin--;
      VG.v11.save();
      E.mode = 'dungeon';
      E.P.hp = E.P.maxHp;
      E.P.state = 'getup';
      E.P.stateT = 0;
      E.P.invul = 2.0;
      spawnBurst(E.P.x, E.P.y - 40, 22, '#ffd97a', 150);
      if (VG.sfx) VG.sfx.clear();
      notify();
    } else {
      E.enterTown();
    }
  };

  /* ---------------- 动作触发 helper ---------------- */
  function startAttack(name) {
    var P = E.P;
    P.state = name;
    P.stateT = 0;
    P.atkHitIds = {};
    P.atkDidActive = false;
    P.atkWaveFired = false;
    P.plungeHit = false;
    if (E.keys.left) P.facing = -1;
    else if (E.keys.right) P.facing = 1;
    if (name === 'atk1' && VG.sfx) VG.sfx.swingHeavy(1.0);
    if (name === 'atk2' && VG.sfx) VG.sfx.swingHeavy(1.14);
    if (name === 'atk3' && VG.sfx) VG.sfx.swingHeavy(0.84);
    if (name === 'air_atk' && VG.sfx) VG.sfx.swingHeavy(1.1);
    if (name === 'skill1') {
      P.cd1 = 4.6;
      P.vy = -255;
      P.grounded = false;
      P.vx = P.facing * 125;
      if (VG.sfx) VG.sfx.swingHeavy(0.72);
    }
    if (name === 'skill2') {
      P.cd2 = 3.6;
      P.vx = -P.facing * 35;
      if (VG.sfx) VG.sfx.swingHeavy(0.95);
    }
    if (name === 'ult') {
      P.rage = 0;
      P.invul = Math.max(P.invul, 1.0);
      P.vx = 0;
      if (VG.sfx) VG.sfx.ult();
      addShake(6, 0.45);
    }
  }

  function startDash() {
    var P = E.P;
    P.state = 'dash';
    P.stateT = 0;
    P.cdDash = 0.58;
    P.invul = Math.max(P.invul, 0.24);
    P.dashDir = E.keys.left ? -1 : E.keys.right ? 1 : P.facing;
    P.facing = P.dashDir;
    P.vx = P.dashDir * 345;
    P.vy = Math.min(P.vy, 0);
    spawnBurst(P.x, P.y - 10, 6, '#c8fff0', 65, 60);
    if (VG.sfx) VG.sfx.dash();
  }

  function isActionState(st) {
    return st === 'atk1' || st === 'atk2' || st === 'atk3' || st === 'air_atk' || st === 'plunge' ||
           st === 'skill1' || st === 'skill2' || st === 'ult' || st === 'dash';
  }

  /* ---------------- 主循环 Update ---------------- */
  E.update = function (rawDt) {
    var dt = Math.min(0.05, Math.max(0.001, rawDt));
    E.time += dt;

    // 浮尘始终飘动
    for (var mi = 0; mi < E.motes.length; mi++) {
      var mt = E.motes[mi];
      mt.x += mt.vx * dt;
      mt.y += (mt.vy + Math.sin(E.time * 1.6 + mt.ph) * 5) * dt;
      if (mt.x < 0) mt.x += W; if (mt.x > W) mt.x -= W;
      if (mt.y < 0) mt.y += GY - 14; if (mt.y > GY - 10) mt.y -= GY - 14;
    }

    if (E.roomFade > 0) E.roomFade = Math.max(0, E.roomFade - dt * 1.8);
    if (E.camShakeT > 0) {
      E.camShakeT = Math.max(0, E.camShakeT - dt);
      if (E.camShakeT <= 0) E.camShakeAmp = 0;
    }

    if (E.mode === 'title') {
      E.camX = (Math.sin(E.time * 0.22) * 0.5 + 0.5) * 260;
      E.P.x = E.camX + 210;
      return;
    }

    if (E.paused || E.activeDialog) return;

    // 慢动作 / 顿帧
    if (E.slowmoT > 0) {
      E.slowmoT = Math.max(0, E.slowmoT - dt);
      dt *= 0.36;
    }
    if (E.hitstop > 0) {
      E.hitstop = Math.max(0, E.hitstop - rawDt);
      updateFxOnly(dt * 0.3);
      return;
    }

    if (E.mode === 'dungeon' && E.clearStats) E.clearStats.time += dt;
    if (E.comboT > 0) {
      E.comboT -= dt;
      if (E.comboT <= 0) E.combo = 0;
    }

    // 冷却 & 缓冲倒计时
    var P = E.P;
    if (P.cd1 > 0) P.cd1 = Math.max(0, P.cd1 - dt);
    if (P.cd2 > 0) P.cd2 = Math.max(0, P.cd2 - dt);
    if (P.cdDash > 0) P.cdDash = Math.max(0, P.cdDash - dt);
    if (P.invul > 0) P.invul = Math.max(0, P.invul - dt);
    if (P.flash > 0) P.flash = Math.max(0, P.flash - dt);
    if (P.squash > 0) P.squash = Math.max(0, P.squash - dt * 6);
    if (P.dropTimer > 0) P.dropTimer = Math.max(0, P.dropTimer - dt);
    if (P.comboWin > 0) P.comboWin = Math.max(0, P.comboWin - dt);
    for (var bk in E.buf) if (E.buf[bk] > 0) E.buf[bk] = Math.max(0, E.buf[bk] - dt);

    updatePlayer(dt);
    if (E.mode === 'dungeon') {
      updateWaves();
      updateMobs(dt);
      updateLoots(dt);
      updatePortal(dt);
    } else if (E.mode === 'town') {
      updateTownInteract();
    }
    updateProjs(dt);
    updateFxOnly(dt);

    // 平滑镜头跟随（朝面向略微前瞻！）
    var lookAhead = P.facing * 42;
    var targetCam = clamp(P.x - W * 0.44 + lookAhead, 0, Math.max(0, E.worldW - W));
    E.camX += (targetCam - E.camX) * Math.min(1, dt * 7.5);
  };

  function getFloorAt(x, oldY, newY, ignorePlat) {
    if (newY >= GY) return GY;
    if (!ignorePlat && E.room && E.room.platforms && newY >= oldY) {
      for (var i = 0; i < E.room.platforms.length; i++) {
        var pl = E.room.platforms[i];
        if (x >= pl.x + 8 && x <= pl.x + pl.w - 8) {
          if (oldY <= pl.y + 4 && newY >= pl.y) return pl.y;
        }
      }
    }
    return null;
  }

  function updatePlayer(dt) {
    var P = E.P;
    P.stateT += dt;
    if (P.grounded) P.coyote = 0.11;
    else P.coyote = Math.max(0, P.coyote - dt);

    var moveInput = (E.keys.right ? 1 : 0) - (E.keys.left ? 1 : 0);
    var running = (moveInput !== 0) && (E.keys.shift || E.sprintDir === moveInput);

    // ---- 死亡 ----
    if (P.state === 'dead') {
      P.vy += 1100 * dt;
      P.y += P.vy * dt;
      if (P.y >= GY) { P.y = GY; P.vy = 0; P.vx *= 0.8; }
      return;
    }

    // ---- 受击 / 浮空 / 倒地 / 起身 ----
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
      if (Math.random() < 0.65) {
        E.afters.push({ sheet: 'hero_move', f: 1, x: P.x, y: P.y, facing: P.facing, col: '#8dffd4', t: 0, life: 0.16 });
      }
      if (P.stateT >= 0.19) {
        P.vx *= 0.45;
        P.state = P.grounded ? (moveInput ? 'run' : 'idle') : 'fall';
        P.stateT = 0;
      }
    } else if (P.state === 'atk1' || P.state === 'atk2' || P.state === 'atk3') {
      updateComboState(dt, moveInput);
    } else if (P.state === 'air_atk') {
      P.vy = Math.min(P.vy + 780 * dt, 160);
      if (P.stateT >= 0.05 && !P.atkDidActive) {
        P.atkDidActive = true;
        addSlashArc(P.x + P.facing * 26, P.y - 42, P.facing, 'up', '#ffe69a');
        checkMeleeHit({ x0: P.x + (P.facing > 0 ? -6 : -92), x1: P.x + (P.facing > 0 ? 92 : 6), y0: P.y - 96, y1: P.y + 8 },
          { hitSet: P.atkHitIds, dmgMul: 1.05, knockX: 70, launchY: -195, hitstop: 0.055, shake: 2.5, rageGain: 6 });
      }
      if (P.grounded || P.stateT >= 0.28) {
        P.state = P.grounded ? 'idle' : 'fall'; P.stateT = 0;
      }
    } else if (P.state === 'plunge') {
      P.vy = 520;
      P.vx = P.facing * 45;
      if (Math.random() < 0.7) {
        E.afters.push({ sheet: 'hero_atk', f: 3, x: P.x, y: P.y, facing: P.facing, col: '#ffd97a', t: 0, life: 0.14 });
      }
      if (P.grounded) {
        P.state = 'skill1';
        P.stateT = 0.28; // 直接进入落地重劈帧
        P.plungeHit = true;
        spawnSlamImpact(112, 1.35);
      }
    } else if (P.state === 'skill1') {
      if (P.stateT < 0.26) {
        P.vy += 1160 * dt;
        if (Math.random() < 0.5) {
          E.afters.push({ sheet: 'hero_atk', f: 3, x: P.x, y: P.y, facing: P.facing, col: '#ffd97a', t: 0, life: 0.14 });
        }
        if (P.grounded && P.stateT > 0.08) {
          P.stateT = 0.28;
          spawnSlamImpact(136, 2.05);
        }
      } else {
        if (!P.atkDidActive && !P.plungeHit) {
          spawnSlamImpact(136, 2.05);
        }
        P.vx *= Math.pow(0.03, dt);
        if (P.stateT >= 0.52) { P.state = 'idle'; P.stateT = 0; }
      }
    } else if (P.state === 'skill2') {
      P.vx *= Math.pow(0.06, dt);
      if (P.stateT >= 0.11 && !P.atkWaveFired) {
        P.atkWaveFired = true;
        addSlashArc(P.x + P.facing * 32, P.y - 42, P.facing, 'horiz', '#ffe99a');
        E.projs.push({
          from: 'player', x: P.x + P.facing * 36, y: P.y - 42,
          vx: P.facing * 450, vy: 0, r: 22, life: 1.05,
          dmgMul: 1.65, pierce: true, hitSet: {}, col: '#ffd97a'
        });
        spawnBurst(P.x + P.facing * 34, P.y - 42, 10, '#fff0b8', 110, 60);
        if (VG.sfx) VG.sfx.wave();
      }
      if (P.stateT >= 0.36) { P.state = 'idle'; P.stateT = 0; }
    } else if (P.state === 'ult') {
      P.vx = 0;
      var hasSig = hasSigWeapon();
      if (P.stateT >= 0.22 && !P.atkDidActive) {
        P.atkDidActive = true;
        var span = hasSig ? 270 : 185;
        addShake(hasSig ? 8 : 5, 0.32);
        E.wavesFx.push({ x: P.x + P.facing * 48, y: GY, dir: P.facing, w: span, t: 0, life: 0.52, col: hasSig ? '#ffd95e' : '#9ef7d4', pillar: hasSig });
        spawnBurst(P.x + P.facing * 95, P.y - 52, hasSig ? 34 : 20, '#ffd95e', 230, 120);
        checkMeleeHit(
          { x0: P.x + (P.facing > 0 ? -40 : -span), x1: P.x + (P.facing > 0 ? span : 40), y0: P.y - 160, y1: P.y + 12 },
          { hitSet: P.atkHitIds, dmgMul: hasSig ? 4.2 : 2.6, knockX: 190, launchY: -310, armorDmg: 140, heavy: true, hitstop: 0.11, shake: 8, shakeDur: 0.3, rageGain: 0 }
        );
        if (VG.sfx) VG.sfx.slam();
      }
      if (P.stateT >= 0.62) { P.state = 'idle'; P.stateT = 0; }
    } else {
      // ---- 自由移动状态 ----
      if (moveInput !== 0) {
        P.facing = moveInput;
        var spd = running ? 242 : 146;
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
        P.vx *= Math.pow(P.grounded ? 0.0008 : 0.15, dt);
        if (Math.abs(P.vx) < 4) P.vx = 0;
        if (P.grounded) P.state = 'idle';
      }

      // 技能/动作入口
      if (E.mode === 'town') {
        if (E.buf.atk > 0 && E.nearNpc) {
          E.buf.atk = 0;
          E.openNpcDialog(E.nearNpc);
          return;
        }
      }
      if (E.buf.dash > 0 && P.cdDash <= 0) { E.buf.dash = 0; startDash(); }
      else if (E.buf.ult > 0 && P.rage >= 100) { E.buf.ult = 0; startAttack('ult'); }
      else if (E.buf.s1 > 0 && P.cd1 <= 0 && E.mode === 'dungeon') { E.buf.s1 = 0; startAttack('skill1'); }
      else if (E.buf.s2 > 0 && P.cd2 <= 0 && E.mode === 'dungeon') { E.buf.s2 = 0; startAttack('skill2'); }
      else if (E.buf.atk > 0 && E.mode === 'dungeon') {
        E.buf.atk = 0;
        if (!P.grounded) {
          startAttack(E.keys.down ? 'plunge' : 'air_atk');
        } else {
          startAttack('atk1');
        }
      }
      // 跳跃（含下台阶 S+K、土狼时间）
      if (E.buf.jump > 0) {
        if (E.keys.down && P.grounded && P.y < GY - 4) {
          E.buf.jump = 0;
          P.dropTimer = 0.22;
          P.grounded = false;
          P.y += 4;
          P.vy = 70;
        } else if (P.coyote > 0) {
          E.buf.jump = 0;
          P.coyote = 0;
          P.grounded = false;
          P.vy = -402;
          P.squash = 0.7;
          P.state = 'jump';
          spawnBurst(P.x, P.y, 5, '#b8d4be', 55, 110);
          if (VG.sfx) VG.sfx.jump();
        }
      }
    }

    // 变高跳跃（提前松键截断上升速度）
    if (!P.grounded && !E.jumpHeld && P.vy < -175 && P.state === 'jump') {
      P.vy *= Math.pow(0.06, dt);
    }

    // 物理积分与落地
    var prevY = P.y;
    if (!isGravitySuppressed(P.state)) {
      P.vy += 1180 * dt;
    }
    P.x = clamp(P.x + P.vx * dt, 26, E.worldW - 26);
    var nextY = P.y + P.vy * dt;
    var floor = getFloorAt(P.x, prevY, nextY, P.dropTimer > 0);
    if (floor !== null && P.vy >= 0) {
      if (!P.grounded && P.vy > 190) {
        P.squash = Math.min(1.0, P.vy / 500);
        spawnBurst(P.x, floor, 6, '#9cb59a', 60, 140);
        if (VG.sfx) VG.sfx.land();
      }
      P.y = floor;
      P.vy = 0;
      P.grounded = true;
    } else if (floor === null) {
      P.grounded = false;
      P.y = nextY;
    }

    if (!isActionState(P.state) && P.state !== 'hurt' && P.state !== 'airborne' && P.state !== 'down' && P.state !== 'getup') {
      if (!P.grounded) P.state = P.vy < 0 ? 'jump' : 'fall';
    }
  }

  function isGravitySuppressed(st) {
    return st === 'dash' || st === 'air_atk' || st === 'plunge' || st === 'skill1' || st === 'airborne' || st === 'dead';
  }

  function spawnSlamImpact(range, dmgMul) {
    var P = E.P;
    P.atkDidActive = true;
    P.squash = 0.9;
    addShake(6.5, 0.24);
    addSlashArc(P.x + P.facing * 26, P.y - 34, P.facing, 'slam', '#ffd95e');
    E.wavesFx.push({ x: P.x + P.facing * 32, y: P.y, dir: P.facing, w: range, t: 0, life: 0.36, col: '#ffd95e', pillar: false });
    spawnBurst(P.x + P.facing * 42, P.y - 4, 22, '#ffd97a', 175, 320);
    spawnBurst(P.x + P.facing * 36, P.y - 2, 12, '#8b7252', 140, 380);
    checkMeleeHit(
      { x0: P.x + (P.facing > 0 ? -18 : -range), x1: P.x + (P.facing > 0 ? range : 18), y0: P.y - 102, y1: P.y + 10 },
      { hitSet: P.atkHitIds, dmgMul: dmgMul, knockX: 140, launchY: -265, armorDmg: 58, heavy: true, hitstop: 0.088, shake: 6, shakeDur: 0.22, rageGain: 10 }
    );
    if (VG.sfx) VG.sfx.slam();
  }

  function updateComboState(dt, moveInput) {
    var P = E.P;
    P.vx *= Math.pow(0.025, dt);
    if (P.state === 'atk1') {
      if (P.stateT >= 0.065 && !P.atkDidActive) {
        P.atkDidActive = true;
        P.vx = P.facing * 165;
        addSlashArc(P.x + P.facing * 26, P.y - 42, P.facing, 'horiz', '#ffe9a8');
        checkMeleeHit(
          { x0: P.x + (P.facing > 0 ? -4 : -98), x1: P.x + (P.facing > 0 ? 98 : 4), y0: P.y - 76, y1: P.y + 2 },
          { hitSet: P.atkHitIds, dmgMul: 1.0, knockX: 85, armorDmg: 22, hitstop: 0.045, shake: 2.2, rageGain: 6 }
        );
      }
      if (P.stateT >= 0.16) {
        if (E.buf.dash > 0 && P.cdDash <= 0) { E.buf.dash = 0; startDash(); return; }
        if (E.buf.ult > 0 && P.rage >= 100) { E.buf.ult = 0; startAttack('ult'); return; }
        if (E.buf.s1 > 0 && P.cd1 <= 0) { E.buf.s1 = 0; startAttack('skill1'); return; }
        if (E.buf.s2 > 0 && P.cd2 <= 0) { E.buf.s2 = 0; startAttack('skill2'); return; }
        if (E.buf.atk > 0) { E.buf.atk = 0; startAttack('atk2'); return; }
        if (E.buf.jump > 0 && P.coyote > 0) { E.buf.jump = 0; P.grounded = false; P.vy = -396; P.state = 'jump'; return; }
      }
      if (P.stateT >= 0.30) { P.state = moveInput ? 'walk' : 'idle'; P.stateT = 0; }
    } else if (P.state === 'atk2') {
      if (P.stateT >= 0.06 && !P.atkDidActive) {
        P.atkDidActive = true;
        P.vx = P.facing * 150;
        addSlashArc(P.x + P.facing * 26, P.y - 46, P.facing, 'up', '#fff0b8');
        checkMeleeHit(
          { x0: P.x + (P.facing > 0 ? -4 : -96), x1: P.x + (P.facing > 0 ? 96 : 4), y0: P.y - 96, y1: P.y + 4 },
          { hitSet: P.atkHitIds, dmgMul: 1.18, knockX: 92, launchY: -120, armorDmg: 26, hitstop: 0.052, shake: 2.8, rageGain: 7 }
        );
      }
      if (P.stateT >= 0.16) {
        if (E.buf.dash > 0 && P.cdDash <= 0) { E.buf.dash = 0; startDash(); return; }
        if (E.buf.ult > 0 && P.rage >= 100) { E.buf.ult = 0; startAttack('ult'); return; }
        if (E.buf.s1 > 0 && P.cd1 <= 0) { E.buf.s1 = 0; startAttack('skill1'); return; }
        if (E.buf.s2 > 0 && P.cd2 <= 0) { E.buf.s2 = 0; startAttack('skill2'); return; }
        if (E.buf.atk > 0) { E.buf.atk = 0; startAttack('atk3'); return; }
        if (E.buf.jump > 0 && P.coyote > 0) { E.buf.jump = 0; P.grounded = false; P.vy = -396; P.state = 'jump'; return; }
      }
      if (P.stateT >= 0.32) { P.state = moveInput ? 'walk' : 'idle'; P.stateT = 0; }
    } else if (P.state === 'atk3') {
      if (P.stateT >= 0.095 && !P.atkDidActive) {
        P.atkDidActive = true;
        P.vx = P.facing * 185;
        P.vy = -125; P.grounded = false;
        addSlashArc(P.x + P.facing * 30, P.y - 52, P.facing, 'heavy_up', '#ffd95e');
        spawnBurst(P.x + P.facing * 42, P.y - 36, 12, '#ffd95e', 130, 140);
        checkMeleeHit(
          { x0: P.x + (P.facing > 0 ? -6 : -112), x1: P.x + (P.facing > 0 ? 112 : 6), y0: P.y - 114, y1: P.y + 4 },
          { hitSet: P.atkHitIds, dmgMul: 1.55, knockX: 118, launchY: -285, armorDmg: 42, heavy: true, hitstop: 0.075, shake: 4.5, shakeDur: 0.18, rageGain: 10 }
        );
      }
      if (P.stateT >= 0.24) {
        if (E.buf.dash > 0 && P.cdDash <= 0) { E.buf.dash = 0; startDash(); return; }
        if (E.buf.ult > 0 && P.rage >= 100) { E.buf.ult = 0; startAttack('ult'); return; }
        if (E.buf.s1 > 0 && P.cd1 <= 0) { E.buf.s1 = 0; startAttack('skill1'); return; }
        if (E.buf.s2 > 0 && P.cd2 <= 0) { E.buf.s2 = 0; startAttack('skill2'); return; }
        if (E.buf.jump > 0 && P.coyote > 0) { E.buf.jump = 0; P.grounded = false; P.vy = -396; P.state = 'jump'; return; }
      }
      if (P.stateT >= 0.42) { P.state = P.grounded ? 'idle' : 'fall'; P.stateT = 0; }
    }
  }

  /* ---------------- 怪物 AI（纯 2D 横版适配） ---------------- */
  function updateWaves() {
    if (!E.room) return;
    for (var i = 0; i < E.room.waves.length; i++) {
      if (!E.wavesTriggered[i] && E.P.x >= E.room.waves[i].triggerX) {
        triggerWave(i);
      }
    }
  }

  function updateMobs(dt) {
    var P = E.P;
    for (var i = E.mobs.length - 1; i >= 0; i--) {
      var m = E.mobs[i];
      m.animT += dt;
      if (m.flash > 0) m.flash = Math.max(0, m.flash - dt);
      if (m.hitShake > 0) m.hitShake = Math.max(0, m.hitShake - dt);
      if (m.hpTrail > m.hp) m.hpTrail = Math.max(m.hp, m.hpTrail - m.maxHp * dt * 1.15);
      if (m.brokenT > 0) {
        m.brokenT = Math.max(0, m.brokenT - dt);
        if (m.brokenT <= 0 && m.alive) m.armor = m.maxArmor;
      }

      if (!m.alive) {
        m.dyingT -= dt;
        m.vy += 900 * dt;
        m.x += m.vx * dt; m.y += m.vy * dt;
        if (m.y >= GY) { m.y = GY; m.vy = 0; m.vx *= 0.7; }
        if (m.dyingT <= 0) E.mobs.splice(i, 1);
        continue;
      }

      m.stateT += dt;
      if (m.atkCd > 0) m.atkCd = Math.max(0, m.atkCd - dt);
      var dx = P.x - m.x;
      var adx = Math.abs(dx);
      var dirP = dx >= 0 ? 1 : -1;

      if (m.state === 'hurt') {
        m.vx *= Math.pow(0.03, dt);
        if (m.stateT >= 0.28) { m.state = 'idle'; m.stateT = 0; }
      } else if (m.state === 'airborne') {
        m.vy += 980 * dt;
        if (m.y >= GY && m.vy >= 0 && m.stateT > 0.08) {
          m.y = GY;
          if (m.vy > 210) { m.vy = -m.vy * 0.32; m.vx *= 0.6; spawnBurst(m.x, GY, 5, '#8c7e98', 55, 160); }
          else { m.vy = 0; m.grounded = true; m.state = 'down'; m.stateT = 0; m.vx *= 0.3; }
        }
      } else if (m.state === 'down') {
        m.vx *= Math.pow(0.02, dt);
        if (m.stateT >= 0.55) { m.state = 'idle'; m.stateT = 0; }
      } else if (m.state === 'wind') {
        m.vx *= Math.pow(0.04, dt);
        var wt = (m.type === 'elite' && m.atkMode === 'charge') ? 0.56 : m.def.windTime;
        if (m.stateT >= wt) {
          m.state = 'atk'; m.stateT = 0; m.didHit = false;
          if (m.type === 'rush') m.vx = m.facing * 215;
          if (m.type === 'elite' && m.atkMode === 'charge') m.vx = m.facing * 285;
        }
      } else if (m.state === 'atk') {
        if (m.type === 'caster') {
          if (!m.didHit) {
            m.didHit = true;
            E.projs.push({
              from: 'mob', x: m.x + m.facing * 32, y: m.y - 44,
              vx: m.facing * 215, vy: 0, r: 10, life: 3.0, dmg: m.def.atk, col: '#c87aff'
            });
          }
        } else if (m.type === 'rush') {
          m.vx *= Math.pow(0.18, dt);
          if (!m.didHit && m.stateT >= 0.03) {
            m.didHit = true;
            tryHitPlayer(m.x + m.facing * 34, m.y - 34, 42, 34, m.def.atk, m.facing, false);
          }
        } else if (m.type === 'elite') {
          if (m.atkMode === 'charge') {
            if (!m.didHit && Math.abs(P.x - m.x) < 48 && Math.abs(P.y - m.y) < 58) {
              m.didHit = true;
              tryHitPlayer(m.x, m.y - 40, 48, 46, m.def.atk, m.facing, true);
            }
          } else {
            m.vx *= Math.pow(0.02, dt);
            if (!m.didHit && m.stateT >= 0.04) {
              m.didHit = true;
              addShake(5.5, 0.22);
              spawnBurst(m.x + m.facing * 54, GY - 4, 16, '#b06aff', 150, 320);
              if (VG.sfx) VG.sfx.slam();
              // 近身重劈判定 + 低矮可跳跃躲避的紫黑冲击波！
              tryHitPlayer(m.x + m.facing * 52, m.y - 36, 58, 42, m.def.atk, m.facing, true);
              E.projs.push({
                from: 'mob_wave', x: m.x + m.facing * 54, y: GY - 10,
                vx: m.facing * 225, vy: 0, r: 14, life: 2.2, dmg: Math.round(m.def.atk * 0.8), col: '#c06aff'
              });
            }
          }
        }
        var ht = (m.type === 'elite' && m.atkMode === 'charge') ? 0.34 : m.def.hitTime;
        if (m.stateT >= ht) { m.state = 'rec'; m.stateT = 0; m.atkCd = m.def.cooldown * rnd(0.85, 1.15); }
      } else if (m.state === 'rec') {
        m.vx *= Math.pow(0.04, dt);
        if (m.stateT >= m.def.recTime) { m.state = 'idle'; m.stateT = 0; }
      } else {
        // 游走与索敌
        m.facing = dirP;
        if (adx < m.def.aggroRange) {
          if (m.type === 'caster') {
            if (adx < 120) {
              m.vx = -dirP * m.def.speed * 1.15; m.state = 'move';
            } else if (adx > 250) {
              m.vx = dirP * m.def.speed; m.state = 'move';
            } else {
              m.vx *= Math.pow(0.05, dt); m.state = 'idle';
            }
            if (adx <= m.def.atkRange && adx >= 80 && m.atkCd <= 0) {
              m.state = 'wind'; m.stateT = 0; m.vx = 0;
            }
          } else {
            if (adx <= m.def.atkRange && m.atkCd <= 0) {
              m.state = 'wind'; m.stateT = 0; m.vx = 0;
              if (m.type === 'elite') m.atkMode = (adx > 78 && Math.random() < 0.42) ? 'charge' : 'cleave';
            } else if (m.type === 'elite' && adx < 220 && adx > 110 && m.atkCd <= 0 && Math.random() < 0.03) {
              m.state = 'wind'; m.stateT = 0; m.vx = 0; m.atkMode = 'charge';
            } else {
              m.vx = dirP * m.def.speed; m.state = 'move';
            }
          }
        } else {
          m.vx *= Math.pow(0.08, dt); m.state = 'idle';
        }
      }

      // 防止小怪完全叠成一团（轻柔横向分离）
      if (m.grounded && m.state !== 'down') {
        for (var j = 0; j < E.mobs.length; j++) {
          if (j === i) continue;
          var o = E.mobs[j];
          if (!o.alive || !o.grounded) continue;
          var sep = m.x - o.x;
          var minD = (m.def.hw + o.def.hw) * 0.72;
          if (Math.abs(sep) < minD && Math.abs(sep) > 0.01) {
            m.vx += (sep > 0 ? 1 : -1) * (minD - Math.abs(sep)) * 3.8;
          }
        }
      }

      m.x = clamp(m.x + m.vx * dt, 34, E.worldW - 34);
      if (!m.grounded) {
        m.y += m.vy * dt;
        if (m.y >= GY) { m.y = GY; m.vy = 0; m.grounded = true; }
      }
    }
  }

  function tryHitPlayer(cx, cy, hx, hy, dmg, dir, launch) {
    var P = E.P;
    if (P.invul > 0 || P.state === 'dead') return;
    if (Math.abs(P.x - cx) < hx && Math.abs((P.y - 36) - cy) < hy + 28) {
      var actual = Math.max(4, Math.round(dmg * rnd(0.9, 1.1)));
      P.hp = Math.max(0, P.hp - actual);
      P.flash = 0.14;
      P.invul = launch ? 0.85 : 0.58;
      P.facing = -dir;
      E.hitstop = Math.max(E.hitstop, 0.06);
      addShake(launch ? 5.5 : 3.2, 0.18);
      spawnText(P.x, P.y - 78, '-' + actual, '#ff687c', launch ? 1.2 : 1.0, 0.8);
      spawnBurst(P.x, P.y - 38, 10, '#ff708c', 120);
      if (VG.sfx) VG.sfx.hurt();

      if (P.hp <= 0) {
        P.state = 'dead'; P.stateT = 0; P.vx = dir * 130; P.vy = -210; P.grounded = false;
        E.mode = 'dead';
        notify();
        return;
      }
      if (launch) {
        P.state = 'airborne'; P.stateT = 0; P.vx = dir * 165; P.vy = -240; P.grounded = false;
      } else {
        P.state = 'hurt'; P.stateT = 0; P.vx = dir * 95;
      }
    }
  }

  /* ---------------- 投射物 / 掉落 / 传送门 ---------------- */
  function updateProjs(dt) {
    var P = E.P;
    for (var i = E.projs.length - 1; i >= 0; i--) {
      var p = E.projs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.from === 'player') {
        var base = getPlayerAtkBase();
        for (var j = 0; j < E.mobs.length; j++) {
          var m = E.mobs[j];
          if (!m.alive || p.hitSet[m.id]) continue;
          if (Math.abs(p.x - m.x) < m.def.hw + p.r && p.y >= m.y - m.def.hh - 14 && p.y <= m.y + 12) {
            p.hitSet[m.id] = true;
            applyHitToMob(m, base, { dmgMul: p.dmgMul, knockX: 110, launchY: -120, armorDmg: 30, heavy: true, hitstop: 0.03 });
            E.P.rage = Math.min(100, E.P.rage + 5);
            if (VG.sfx) VG.sfx.hitSlash(2);
          }
        }
      } else {
        if (P.invul <= 0 && P.state !== 'dead') {
          var py = P.y - 36;
          if (p.from === 'mob_wave') {
            // 低矮冲击波：起跳即可轻松跳过！
            if (Math.abs(p.x - P.x) < p.r + 10 && P.y > GY - 28) {
              tryHitPlayer(p.x, p.y, p.r + 10, 20, p.dmg, p.vx >= 0 ? 1 : -1, false);
              p.life = 0;
            }
          } else {
            if (Math.abs(p.x - P.x) < p.r + 12 && Math.abs(p.y - py) < p.r + 24) {
              tryHitPlayer(p.x, p.y, p.r + 12, p.r + 14, p.dmg, p.vx >= 0 ? 1 : -1, false);
              p.life = 0;
            }
          }
        }
      }
      if (p.life <= 0 || p.x < -80 || p.x > E.worldW + 80) E.projs.splice(i, 1);
    }
  }

  function updateLoots(dt) {
    var P = E.P;
    for (var i = E.loots.length - 1; i >= 0; i--) {
      var l = E.loots[i];
      l.life -= dt; l.bob += dt * 4;
      l.vy += 860 * dt;
      l.x = clamp(l.x + l.vx * dt, 30, E.worldW - 30);
      l.y += l.vy * dt;
      if (l.y >= GY) {
        l.y = GY;
        if (Math.abs(l.vy) > 90) { l.vy = -l.vy * 0.42; l.vx *= 0.6; }
        else { l.vy = 0; l.vx = 0; }
      }
      // 自动磁吸拾取
      var d = Math.abs(P.x - l.x);
      if (d < 62 && P.y > GY - 48) {
        l.x += (P.x - l.x) * Math.min(1, dt * 11);
      }
      if (d < 24 && Math.abs(P.y - l.y) < 38) {
        collectLoot(l);
        E.loots.splice(i, 1);
        continue;
      }
      if (l.life <= 0) E.loots.splice(i, 1);
    }
  }

  function collectLoot(l) {
    if (VG.sfx) VG.sfx.loot();
    if (!E.clearStats) E.clearStats = { coins: 0, shards: 0, potions: 0, mithril: 0, pink: null, time: 0 };
    if (l.kind === 'coins') {
      E.clearStats.coins += l.val;
      if (VG.v11) VG.v11.s.coins += l.val;
    } else if (l.kind === 'shard') {
      E.clearStats.shards += l.val;
      if (VG.v11) VG.v11.s.mats.blacktide_shard = (VG.v11.s.mats.blacktide_shard || 0) + l.val;
    } else if (l.kind === 'potion') {
      E.clearStats.potions += l.val;
      if (VG.v11) VG.v11.s.items.red_potion = (VG.v11.s.items.red_potion || 0) + l.val;
    } else if (l.kind === 'mithril') {
      E.clearStats.mithril += l.val;
      if (VG.v11) VG.v11.s.mats.dawn_mithril = (VG.v11.s.mats.dawn_mithril || 0) + l.val;
    }
    if (VG.v11) VG.v11.save();
    spawnText(l.x, l.y - 32, l.label, l.col, l.pinkBeam ? 1.15 : 0.9, 0.85);
  }

  function updatePortal(dt) {
    var allWavesDone = true;
    for (var i = 0; i < E.wavesTriggered.length; i++) if (!E.wavesTriggered[i]) allWavesDone = false;
    var aliveMobs = 0;
    for (var j = 0; j < E.mobs.length; j++) if (E.mobs[j].alive) aliveMobs++;

    if (!E.portalOpen && allWavesDone && aliveMobs === 0) {
      if (E.room.isBossRoom) {
        // 通关！自动收拢地面残留战利品
        for (var k = E.loots.length - 1; k >= 0; k--) { collectLoot(E.loots[k]); E.loots.splice(k, 1); }
        E.portalOpen = true;
        E.mode = 'clear';
        if (VG.v11) {
          VG.v11.s.stats.bossClears = (VG.v11.s.stats.bossClears || 0) + 1;
          VG.v11.s.coins += 240;
          E.clearStats.coins += 240;
          VG.v11.save();
        }
        if (VG.sfx) VG.sfx.clear();
        notify();
        return;
      } else {
        E.portalOpen = true;
        if (VG.sfx) VG.sfx.portal();
        if (VG.ui) VG.ui.toast('区域清空！向右走入翡翠光门进入下一房间 →', 2400, 'jade');
      }
    }
    if (E.portalOpen) {
      E.portalAnim += dt;
      if (E.room && !E.room.isBossRoom && Math.abs(E.P.x - E.room.portalX) < 34 && E.P.grounded) {
        // 进入下一房间！
        E.startForest(E.roomIdx + 1);
      }
    }
  }

  function updateTownInteract() {
    var near = null, bd = 68;
    for (var i = 0; i < D.town.npcs.length; i++) {
      var n = D.town.npcs[i];
      var d = Math.abs(E.P.x - n.x);
      if (d < bd) { bd = d; near = n; }
    }
    E.nearNpc = near;
    // 走入城镇最右端翡翠传送门 -> 直入密林地下城
    if (Math.abs(E.P.x - D.town.portalX) < 36 && E.P.grounded) {
      E.startForest(0);
    }
  }

  E.openNpcDialog = function (npc) {
    if (!npc) return;
    E.activeDialog = npc;
    E.clearInputs();
    notify();
  };

  E.closeDialog = function () {
    E.activeDialog = null;
    notify();
  };

  function updateFxOnly(dt) {
    for (var i = E.slashes.length - 1; i >= 0; i--) {
      E.slashes[i].t += dt; if (E.slashes[i].t >= E.slashes[i].life) E.slashes.splice(i, 1);
    }
    for (var w = E.wavesFx.length - 1; w >= 0; w--) {
      E.wavesFx[w].t += dt; if (E.wavesFx[w].t >= E.wavesFx[w].life) E.wavesFx.splice(w, 1);
    }
    for (var p = E.parts.length - 1; p >= 0; p--) {
      var pt = E.parts[p]; pt.t += dt; pt.vy += pt.grav * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      if (pt.t >= pt.life) E.parts.splice(p, 1);
    }
    for (var t = E.texts.length - 1; t >= 0; t--) {
      var tx = E.texts[t]; tx.t += dt; tx.y += tx.vy * dt; tx.vy *= Math.pow(0.08, dt);
      if (tx.t >= tx.life) E.texts.splice(t, 1);
    }
    for (var a = E.afters.length - 1; a >= 0; a--) {
      E.afters[a].t += dt; if (E.afters[a].t >= E.afters[a].life) E.afters.splice(a, 1);
    }
  }

  /* ---------------- 渲染 Draw ---------------- */
  E.draw = function (ctx) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 震屏偏移
    var shX = 0, shY = 0;
    if (E.camShakeT > 0) {
      var decay = Math.min(1, E.camShakeT * 5);
      shX = Math.round((Math.random() * 2 - 1) * E.camShakeAmp * decay);
      shY = Math.round((Math.random() * 2 - 1) * E.camShakeAmp * decay);
    }
    ctx.translate(shX, shY);

    if (E.mode === 'town' || E.mode === 'title') {
      drawTownScene(ctx);
    } else {
      drawForestScene(ctx);
    }

    // 画面世界层特效（残影 / 角色 / 怪物 / 刀光 / 冲击波 / 粒子 / 飘字）
    ctx.save();
    ctx.translate(-Math.round(E.camX), 0);

    drawAfters(ctx);
    if (E.mode !== 'town' && E.mode !== 'title') {
      drawMobs(ctx);
    }
    if (E.mode !== 'title') {
      drawPlayer(ctx);
    } else {
      drawPlayer(ctx);
    }
    drawProjs(ctx);
    drawSlashes(ctx);
    drawWavesFx(ctx);
    drawLoots(ctx);
    drawParts(ctx);
    drawTexts(ctx);

    ctx.restore();

    // 屏幕层氛围微尘
    drawMotes(ctx);

    // 场景过渡淡入
    if (E.roomFade > 0) {
      ctx.fillStyle = 'rgba(4,18,14,' + E.roomFade.toFixed(2) + ')';
      ctx.fillRect(-10, -10, W + 20, H + 20);
    }
    // GO 方向引导箭头
    if (E.mode === 'dungeon' && E.portalOpen && E.room && !E.room.isBossRoom) {
      var pulse = 0.55 + 0.45 * Math.sin(E.time * 7);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#041a13';
      var gx = W - 22 + Math.sin(E.time * 8) * 5;
      ctx.strokeText('GO ➔', gx, 165);
      ctx.fillStyle = '#9dffdc';
      ctx.fillText('GO ➔', gx, 165);
      ctx.restore();
    }
    ctx.restore();
  };

  /* ---- 城镇场景（奥赫玛平安街市） ---- */
  function drawTownScene(ctx) {
    var bg = A2.img.bg_okhema;
    if (bg) {
      var tw = bg.naturalWidth || bg.width;
      var ox = -(Math.round(E.camX * 0.65) % tw);
      if (ox > 0) ox -= tw;
      for (var x = ox; x < W + tw; x += tw) ctx.drawImage(bg, x, 0, tw, H);
    } else {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#ffd4a0'); g.addColorStop(1, '#c99b72');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }

    // 地面明暗衔接线（让人物站立位置更扎实）
    ctx.save();
    ctx.translate(-Math.round(E.camX), 0);
    ctx.fillStyle = 'rgba(65,38,18,0.22)';
    ctx.fillRect(0, GY + 1, E.worldW, 3);

    // 绘制精致像素 NPC 摊位与人物（标题界面隐藏标签保持画面纯净）
    for (var i = 0; i < D.town.npcs.length; i++) {
      drawTownNpc(ctx, D.town.npcs[i]);
    }

    // 右端出征翡翠光门
    drawPortal(ctx, D.town.portalX, GY, true, '哀丽秘榭密林');
    ctx.restore();
  }

  function drawTownNpc(ctx, n) {
    var x = Math.round(n.x), y = GY;
    var isNear = (E.mode === 'town') && E.nearNpc && E.nearNpc.id === n.id;
    var bob = Math.sin(E.time * 2.6 + x * 0.03) * 1.4;

    drawShadow(ctx, x, y + 1, n.id === 'anvil' || n.id === 'shop' ? 46 : 26);

    if (n.id === 'anvil') {
      // 精致石砌锻造炉（分层石砖纹理 + 烟囱 + 跳跃炉火 + 铁砧 + 武器架）
      ctx.fillStyle = '#241a16'; ctx.fillRect(x - 42, y - 58, 40, 58); // 炉体深描边
      ctx.fillStyle = '#4e3f38'; ctx.fillRect(x - 40, y - 56, 36, 54);
      ctx.fillStyle = '#6b584f'; ctx.fillRect(x - 40, y - 56, 36, 6);  // 炉檐高光
      ctx.fillStyle = '#362a25'; ctx.fillRect(x - 32, y - 70, 14, 14); // 烟囱
      ctx.fillStyle = '#5c4b43'; ctx.fillRect(x - 30, y - 68, 10, 12);
      // 砖缝
      ctx.fillStyle = '#382c27';
      ctx.fillRect(x - 40, y - 42, 36, 1); ctx.fillRect(x - 40, y - 28, 36, 1);
      ctx.fillRect(x - 24, y - 50, 1, 8); ctx.fillRect(x - 16, y - 42, 1, 14);
      // 炉膛拱洞与跃动火焰
      ctx.fillStyle = '#1b100d'; ctx.fillRect(x - 33, y - 25, 22, 20);
      ctx.fillStyle = '#d94d1a'; ctx.fillRect(x - 31, y - 16, 18, 11);
      var fH = (Math.sin(E.time * 12) > 0) ? 11 : 8;
      ctx.fillStyle = '#ff982b'; ctx.fillRect(x - 28, y - 5 - fH, 12, fH);
      ctx.fillStyle = '#ffe97a'; ctx.fillRect(x - 25, y - 5 - Math.max(4, fH - 3), 6, Math.max(4, fH - 3));
      // 烟尘粒子感
      var smY = y - 74 - ((E.time * 16) % 18);
      ctx.fillStyle = 'rgba(220,210,200,' + (0.35 - ((E.time * 16) % 18) / 52) + ')';
      ctx.fillRect(x - 26 + Math.sin(E.time * 4) * 3, smY, 6, 4);
      // 钢制双角铁砧
      ctx.fillStyle = '#1b1d24'; ctx.fillRect(x + 12, y - 20, 22, 20);
      ctx.fillStyle = '#3f4554'; ctx.fillRect(x + 14, y - 18, 18, 16);
      ctx.fillStyle = '#6f798f'; ctx.fillRect(x + 8, y - 24, 30, 8);
      ctx.fillStyle = '#b4bfd6'; ctx.fillRect(x + 9, y - 24, 26, 2);
      // 铁匠角色（胡须皮裙铁匠 + 挥锤微动）
      drawDetailedNpc(ctx, x + 2, y + Math.round(bob * 0.2), { cloak: '#6d3926', apron: '#3a2a22', skin: '#e8b992', hair: '#4a3529', beard: true, tool: 'hammer' });
    } else if (n.id === 'shop') {
      // 奇美拉杂货摊（双柱木亭 + 翡翠奶白条纹斜篷 + 挂灯 + 红药/蜜麦/卷轴）
      ctx.fillStyle = '#2e1d12'; ctx.fillRect(x - 39, y - 54, 6, 54); ctx.fillRect(x + 33, y - 54, 6, 54);
      ctx.fillStyle = '#6e472b'; ctx.fillRect(x - 37, y - 52, 3, 52); ctx.fillRect(x + 35, y - 52, 3, 52);
      // 木质柜台 + 高光描边
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(x - 42, y - 24, 84, 24);
      ctx.fillStyle = '#754b2d'; ctx.fillRect(x - 40, y - 22, 80, 20);
      ctx.fillStyle = '#a36f45'; ctx.fillRect(x - 41, y - 25, 82, 4);
      ctx.fillStyle = '#52321c'; ctx.fillRect(x - 40, y - 10, 80, 2);
      // 精致货品：红药瓶 / 蜜麦罐 / 翡翠晶屑瓶 / 卷轴
      ctx.fillStyle = '#ffeef2'; ctx.fillRect(x - 28, y - 34, 4, 3);
      ctx.fillStyle = '#e83e62'; ctx.fillRect(x - 30, y - 31, 8, 6);
      ctx.fillStyle = '#fff5cf'; ctx.fillRect(x - 16, y - 34, 6, 3);
      ctx.fillStyle = '#f2b838'; ctx.fillRect(x - 17, y - 31, 8, 6);
      ctx.fillStyle = '#d4fff0'; ctx.fillRect(x - 3, y - 33, 4, 2);
      ctx.fillStyle = '#4ad49f'; ctx.fillRect(x - 4, y - 31, 6, 6);
      ctx.fillStyle = '#f0dec0'; ctx.fillRect(x + 8, y - 29, 10, 4);
      ctx.fillStyle = '#c43e3e'; ctx.fillRect(x + 12, y - 29, 2, 4);
      // 弧边条纹篷顶
      for (var s = 0; s < 7; s++) {
        var isJ = s % 2 === 0;
        ctx.fillStyle = isJ ? '#186e54' : '#f4ece0';
        ctx.fillRect(x - 43 + s * 12, y - 62, 12, 13);
        ctx.fillStyle = isJ ? '#0e4937' : '#d6cab6';
        ctx.fillRect(x - 42 + s * 12, y - 49, 10, 4);
      }
      ctx.fillStyle = '#1b2622'; ctx.fillRect(x - 44, y - 63, 88, 2);
      // 摊主小人
      drawDetailedNpc(ctx, x + 22, y - 22 + Math.round(bob * 0.3), { cloak: '#247a5e', apron: '#e6d8c0', skin: '#f5cfb2', hair: '#5c4134', half: true });
      // 挂灯
      ctx.fillStyle = '#ffe58f'; ctx.fillRect(x - 34, y - 44, 5, 6);
    } else if (n.id === 'gacha') {
      // 神兵祭坛（多层大理石台阶 + 金边铭文柱 + 悬浮发光巨剑）
      ctx.fillStyle = '#756654'; ctx.fillRect(x - 30, y - 8, 60, 8);
      ctx.fillStyle = '#c9b89c'; ctx.fillRect(x - 28, y - 7, 56, 6);
      ctx.fillStyle = '#9c8c76'; ctx.fillRect(x - 22, y - 28, 44, 21);
      ctx.fillStyle = '#ede2cc'; ctx.fillRect(x - 20, y - 26, 40, 19);
      ctx.fillStyle = '#e6b845'; ctx.fillRect(x - 20, y - 27, 40, 3);
      ctx.fillStyle = '#e6b845'; ctx.fillRect(x - 14, y - 18, 28, 2);
      // 悬浮黎明金剑
      var sy = y - 60 + Math.sin(E.time * 3.5) * 4;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var gr = ctx.createRadialGradient(x, sy, 2, x, sy, 26);
      gr.addColorStop(0, 'rgba(255,232,140,0.6)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - 26, sy - 26, 52, 52);
      ctx.restore();
      ctx.fillStyle = '#4a3514'; ctx.fillRect(x - 3, sy - 16, 6, 30);
      ctx.fillStyle = '#f2f7ff'; ctx.fillRect(x - 2, sy - 15, 4, 22);
      ctx.fillStyle = '#ffcf54'; ctx.fillRect(x - 9, sy + 6, 18, 3);
      ctx.fillRect(x - 1, sy + 9, 2, 7);
    } else if (n.id === 'auction') {
      // 迷迷拍卖使（青铜书案 + 浮游粉白长耳团子精灵 + 羽毛笔）
      ctx.fillStyle = '#332419'; ctx.fillRect(x - 24, y - 26, 48, 26);
      ctx.fillStyle = '#755336'; ctx.fillRect(x - 22, y - 24, 44, 22);
      ctx.fillStyle = '#e0af5a'; ctx.fillRect(x - 24, y - 28, 48, 4);
      ctx.fillStyle = '#f7ebd4'; ctx.fillRect(x - 12, y - 32, 24, 4);
      // 迷迷本体（粉白圆耳浮游灵 + 柔光翅膀）
      var my = y - 54 + Math.sin(E.time * 4.2) * 4;
      var wFlap = Math.sin(E.time * 12) * 2;
      ctx.fillStyle = '#ffb5d8'; ctx.fillRect(x - 16, my - 3 + wFlap, 6, 8); ctx.fillRect(x + 10, my - 3 + wFlap, 6, 8);
      ctx.fillStyle = '#4a2b3d'; ctx.fillRect(x - 11, my - 11, 22, 18);
      ctx.fillStyle = '#ffe0f0'; ctx.fillRect(x - 10, my - 10, 20, 16);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 8, my - 8, 16, 11);
      ctx.fillStyle = '#ff98c8'; ctx.fillRect(x - 11, my - 18, 6, 9); ctx.fillRect(x + 5, my - 18, 6, 9);
      ctx.fillStyle = '#3a1f32'; ctx.fillRect(x - 5, my - 3, 2, 4); ctx.fillRect(x + 3, my - 3, 2, 4);
      ctx.fillStyle = '#ff9ec2'; ctx.fillRect(x - 7, my + 1, 2, 1); ctx.fillRect(x + 5, my + 1, 2, 1);
    } else {
      // 秦什长（木制告示牌 + 披红甲士持枪）
      ctx.fillStyle = '#2d1c12'; ctx.fillRect(x - 36, y - 52, 34, 34);
      ctx.fillStyle = '#6b4527'; ctx.fillRect(x - 34, y - 50, 30, 30);
      ctx.fillStyle = '#f2e3c2'; ctx.fillRect(x - 30, y - 46, 22, 22);
      ctx.fillStyle = '#b53a2f'; ctx.fillRect(x - 20, y - 45, 4, 4); // 红蜡封
      ctx.fillStyle = '#6b4527'; ctx.fillRect(x - 32, y - 18, 5, 18); ctx.fillRect(x - 10, y - 18, 5, 18);
      drawDetailedNpc(ctx, x + 16, y, { cloak: '#a82e2a', apron: '#4c5264', skin: '#ebbf98', hair: '#2c2e38', tool: 'spear' });
    }

    // 标题界面隐藏浮标，保持画面清爽
    if (E.mode === 'title') return;

    // 名称标签
    ctx.save();
    ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20,12,8,0.88)';
    var ly = y - 74 + (n.id === 'gacha' ? -10 : 0);
    ctx.strokeText(n.icon + ' ' + n.name, x, ly);
    ctx.fillStyle = isNear ? '#fff6b8' : n.color;
    ctx.fillText(n.icon + ' ' + n.name, x, ly);

    if (isNear) {
      var by = ly - 15 + Math.sin(E.time * 7) * 2;
      ctx.fillStyle = 'rgba(6,28,22,0.92)';
      ctx.fillRect(x - 26, by - 9, 52, 13);
      ctx.strokeStyle = '#7dffcf';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 26, by - 9, 52, 13);
      ctx.fillStyle = '#c8ffee';
      ctx.fillText('[J] 对话', x, by);
    }
    ctx.restore();
  }

  function drawDetailedNpc(ctx, x, y, o) {
    // 轮廓描边层
    ctx.fillStyle = '#1b141a';
    if (!o.half) {
      ctx.fillRect(x - 9, y - 46, 18, 46);
      // 双靴
      ctx.fillStyle = '#36261d'; ctx.fillRect(x - 7, y - 9, 6, 9); ctx.fillRect(x + 1, y - 9, 6, 9);
    } else {
      ctx.fillRect(x - 9, y - 28, 18, 28);
    }
    // 躯干外套与围裙/铠甲
    ctx.fillStyle = o.cloak; ctx.fillRect(x - 8, y - 32, 16, o.half ? 24 : 23);
    ctx.fillStyle = o.apron; ctx.fillRect(x - 5, y - 26, 10, o.half ? 16 : 18);
    // 头部
    ctx.fillStyle = o.skin; ctx.fillRect(x - 6, y - 44, 12, 12);
    ctx.fillStyle = o.hair; ctx.fillRect(x - 7, y - 47, 14, 5); ctx.fillRect(x - 7, y - 43, 2, 5);
    ctx.fillStyle = '#1a1218'; ctx.fillRect(x - 3, y - 38, 2, 2); ctx.fillRect(x + 2, y - 38, 2, 2);
    if (o.beard) { ctx.fillStyle = '#4a3529'; ctx.fillRect(x - 5, y - 35, 10, 4); }
    // 手持工具
    if (o.tool === 'hammer') {
      ctx.fillStyle = '#6b472b'; ctx.fillRect(x + 9, y - 36, 2, 14);
      ctx.fillStyle = '#8b94a8'; ctx.fillRect(x + 6, y - 39, 9, 5);
    } else if (o.tool === 'spear') {
      ctx.fillStyle = '#5e4026'; ctx.fillRect(x + 10, y - 58, 2, 58);
      ctx.fillStyle = '#dce6f2'; ctx.fillRect(x + 9, y - 64, 4, 8);
      ctx.fillStyle = '#d9382e'; ctx.fillRect(x + 11, y - 54, 4, 3);
    }
  }

  /* ---- 森林地下城场景（4 层视差滚动！） ---- */
  function drawForestScene(ctx) {
    // 第 1 层：远景幽暗密林（0.18× 视差）
    var far = A2.img.bg_forest_far;
    if (far) {
      var fw = far.naturalWidth || far.width;
      var ox = -(Math.round(E.camX * 0.18) % fw);
      if (ox > 0) ox -= fw;
      for (var x = ox; x < W + fw; x += fw) ctx.drawImage(far, x, -6, fw, H - 30);
    } else {
      ctx.fillStyle = '#141a2b'; ctx.fillRect(0, 0, W, H);
    }

    // 淡紫雾带过渡（拉开前景战斗主体与远景的对比！）
    var fogG = ctx.createLinearGradient(0, 175, 0, GY + 8);
    fogG.addColorStop(0, 'rgba(38,34,62,0)');
    fogG.addColorStop(1, 'rgba(26,38,48,0.48)');
    ctx.fillStyle = fogG;
    ctx.fillRect(0, 175, W, GY - 167);

    // 第 2 层：中景粗大古树（0.55× 视差）
    var tree = A2.img.prop_tree;
    if (tree) {
      var span = 410;
      var tox = -(Math.round(E.camX * 0.55) % span);
      if (tox > 0) tox -= span;
      ctx.save();
      ctx.globalAlpha = 0.72;
      for (var tx = tox - 120; tx < W + span; tx += span) {
        ctx.drawImage(tree, tx, GY - 270, 250, 276);
      }
      ctx.restore();
    }

    // 第 3 层：世界层道具 + 地面 + 台阶（1.0×）
    ctx.save();
    ctx.translate(-Math.round(E.camX), 0);

    // 场景道具
    if (E.room && E.room.props) {
      for (var pi = 0; pi < E.room.props.length; pi++) {
        var pr = E.room.props[pi];
        var pim = A2.img['prop_' + pr.kind];
        if (!pim) continue;
        var pw = (pim.naturalWidth || pim.width) * pr.s;
        var ph = (pim.naturalHeight || pim.height) * pr.s;
        if (pr.x + pw < E.camX - 40 || pr.x - pw > E.camX + W + 40) continue;
        ctx.drawImage(pim, Math.round(pr.x - pw * 0.5), Math.round(GY - ph + 8), Math.round(pw), Math.round(ph));
      }
    }

    // 地面平铺（无缝苔藓草地 + 泥土岩石断面）
    var gr = A2.img.forest_ground;
    if (gr) {
      var gw = gr.naturalWidth || gr.width;
      var startX = Math.floor(E.camX / gw) * gw;
      for (var gx = startX; gx < E.camX + W + gw; gx += gw) {
        ctx.drawImage(gr, gx, GY - 14, gw, 80);
      }
    } else {
      ctx.fillStyle = '#2d4d2c'; ctx.fillRect(0, GY, E.worldW, 60);
    }

    // 可跳上去的台阶平台（致敬原著 52 章「添上几格台阶」）
    if (E.room && E.room.platforms) {
      for (var li = 0; li < E.room.platforms.length; li++) {
        var pl = E.room.platforms[li];
        var lim = A2.img[pl.kind === 'stone' ? 'plat_stone' : 'plat_log'];
        if (lim) {
          ctx.drawImage(lim, pl.x, pl.y - 6, pl.w, pl.kind === 'stone' ? 42 : 36);
        } else {
          ctx.fillStyle = '#4c6650'; ctx.fillRect(pl.x, pl.y, pl.w, 10);
        }
      }
    }

    // 切房光门
    if (E.room && !E.room.isBossRoom) {
      drawPortal(ctx, E.room.portalX, GY, E.portalOpen, E.portalOpen ? '下一房间' : '清敌开启');
    }

    ctx.restore();
  }

  function drawPortal(ctx, x, y, open, label) {
    var im = A2.img.prop_portal;
    var rx = Math.round(x);
    ctx.save();
    if (!open) ctx.globalAlpha = 0.35;
    if (im) {
      var w = 104, h = 108;
      ctx.drawImage(im, rx - w * 0.5, y - h + 6, w, h);
    } else {
      ctx.fillStyle = open ? '#58e8b8' : '#3a4a44';
      ctx.fillRect(rx - 26, y - 82, 52, 82);
    }
    if (open) {
      ctx.globalCompositeOperation = 'lighter';
      var pulse = 0.25 + 0.18 * Math.sin(E.time * 5);
      var gr = ctx.createRadialGradient(rx, y - 42, 6, rx, y - 42, 54);
      gr.addColorStop(0, 'rgba(130,255,220,' + pulse + ')');
      gr.addColorStop(1, 'rgba(60,200,160,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(rx - 54, y - 96, 108, 108);
    }
    ctx.restore();

    if (label) {
      ctx.save();
      ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = '#041a12';
      ctx.strokeText(label, rx, y - 106);
      ctx.fillStyle = open ? '#a8ffe0' : '#96a6a0';
      ctx.fillText(label, rx, y - 106);
      ctx.restore();
    }
  }

  function drawShadow(ctx, x, y, w) {
    ctx.save();
    ctx.fillStyle = 'rgba(4,12,10,0.44)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y), Math.max(8, w), 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ---- 玩家绘制（16 张精修关键帧 + 落地挤压 + 残影） ---- */
  function drawPlayer(ctx) {
    var P = E.P;
    if (!P) return;
    // 阴影按离地高度缩放，跳跃落点一目了然！
    var floorY = GY;
    if (E.room && E.room.platforms) {
      for (var i = 0; i < E.room.platforms.length; i++) {
        var pl = E.room.platforms[i];
        if (P.x >= pl.x + 8 && P.x <= pl.x + pl.w - 8 && P.y <= pl.y + 4) floorY = Math.min(floorY, pl.y);
      }
    }
    var airH = Math.max(0, floorY - P.y);
    drawShadow(ctx, P.x, floorY + 1, 22 - Math.min(12, airH * 0.14));

    // 无敌闪烁
    var alpha = (P.invul > 0 && P.state !== 'dash' && Math.floor(E.time * 18) % 2 === 0) ? 0.55 : 1.0;
    var sheet = 'hero_move', f = 0;
    if (P.state === 'idle') { sheet = 'hero_move'; f = 0; }
    else if (P.state === 'walk') {
      sheet = 'hero_move';
      f = 1 + (Math.floor(P.stateT * 7.5) % 3);
    } else if (P.state === 'run') {
      sheet = 'hero_move';
      f = 1 + (Math.floor(P.stateT * 12.5) % 3);
    } else if (P.state === 'jump') { sheet = 'hero_move'; f = 4; }
    else if (P.state === 'fall') { sheet = 'hero_move'; f = 5; }
    else if (P.state === 'dash') { sheet = 'hero_move'; f = 1; }
    else if (P.state === 'atk1') {
      sheet = 'hero_atk'; f = P.stateT < 0.065 ? 0 : 1;
    } else if (P.state === 'atk2') {
      sheet = 'hero_atk'; f = P.stateT < 0.06 ? 4 : 2;
    } else if (P.state === 'atk3') {
      sheet = 'hero_atk'; f = P.stateT < 0.095 ? 0 : 2;
    } else if (P.state === 'air_atk') {
      sheet = 'hero_atk'; f = P.stateT < 0.07 ? 3 : 1;
    } else if (P.state === 'plunge') {
      sheet = 'hero_atk'; f = 3;
    } else if (P.state === 'skill1') {
      sheet = 'hero_atk'; f = P.stateT < 0.26 ? 3 : 4;
    } else if (P.state === 'skill2') {
      sheet = 'hero_atk'; f = P.stateT < 0.11 ? 3 : 5;
    } else if (P.state === 'ult') {
      sheet = 'hero_atk'; f = P.stateT < 0.22 ? 3 : 5;
    } else if (P.state === 'hurt') { sheet = 'hero_hit'; f = 0; }
    else if (P.state === 'airborne') { sheet = 'hero_hit'; f = 1; }
    else if (P.state === 'down' || P.state === 'dead') { sheet = 'hero_hit'; f = 2; }
    else if (P.state === 'getup') { sheet = 'hero_hit'; f = 3; }

    var breathe = (P.state === 'idle') ? Math.sin(E.time * 3.1) * 0.016 : 0;
    var sq = P.squash * 0.08;
    var sx = 1 + sq * 0.7 - breathe * 0.4;
    var sy = 1 - sq + breathe;

    A2.drawFrame(ctx, sheet, f, P.x, P.y, P.facing, {
      scaleX: sx, scaleY: sy, alpha: alpha, white: P.flash > 0.02
    });
  }

  /* ---- 怪物绘制（3 套独立外形与动作帧 + 霸体条 + 预警红区） ---- */
  function drawMobs(ctx) {
    for (var i = 0; i < E.mobs.length; i++) {
      var m = E.mobs[i];
      var airH = Math.max(0, GY - m.y);
      drawShadow(ctx, m.x, GY + 1, (m.def.isElite ? 34 : 22) - Math.min(12, airH * 0.12));

      // 精英重劈 / 冲锋前摇红色地面预警带！
      if (m.alive && m.state === 'wind') {
        var wt = (m.type === 'elite' && m.atkMode === 'charge') ? 0.56 : m.def.windTime;
        var ratio = Math.min(1, m.stateT / wt);
        ctx.save();
        if (m.type === 'elite') {
          var rx = m.atkMode === 'charge' ? 190 : 122;
          var x0 = m.facing > 0 ? m.x : m.x - rx;
          ctx.fillStyle = 'rgba(255,58,86,' + (0.14 + ratio * 0.24) + ')';
          ctx.fillRect(x0, GY - 8, rx, 10);
          ctx.fillStyle = 'rgba(255,140,150,0.85)';
          ctx.fillRect(x0, GY - 8, rx * ratio, 2);
        } else if (m.type === 'rush') {
          var x0r = m.facing > 0 ? m.x : m.x - 74;
          ctx.fillStyle = 'rgba(255,80,98,' + (0.16 + ratio * 0.22) + ')';
          ctx.fillRect(x0r, GY - 5, 74, 6);
        }
        ctx.restore();
      }

      var f = 0;
      if (m.state === 'move') f = (Math.floor(m.animT * (m.type === 'rush' ? 7 : 3.5)) % 2);
      else if (m.state === 'wind') f = 2;
      else if (m.state === 'atk') f = 3;
      else if (m.state === 'rec') f = 3;
      else if (m.state === 'hurt' || m.state === 'airborne' || m.state === 'down') f = 2;
      else f = 0;

      var alpha = m.alive ? 1 : Math.max(0, m.dyingT / 0.55);
      var shake = m.hitShake > 0 ? Math.sin(E.time * 90) * 2.5 : 0;
      var bob = (m.type === 'caster' && m.alive) ? Math.sin(m.animT * 3.8) * 3.5 : 0;
      var rot = (!m.alive || m.state === 'down') ? (-m.facing * 0.58) : (m.state === 'airborne' ? -m.facing * 0.25 : 0);
      var dyOff = (!m.alive || m.state === 'down') ? -10 : bob;

      A2.drawFrame(ctx, m.def.sheet, f, m.x + shake, m.y + dyOff, m.facing, {
        alpha: alpha, white: m.flash > 0.015, rot: rot
      });

      // 前摇红/紫闪光提示（破招窗口！）
      if (m.alive && m.state === 'wind') {
        ctx.save();
        ctx.fillStyle = m.type === 'caster' ? '#e59aff' : '#ff687c';
        ctx.globalAlpha = 0.65 + 0.35 * Math.sin(E.time * 32);
        var fy = m.y - m.def.hh - 6;
        ctx.beginPath(); ctx.arc(m.x + m.facing * 12, fy, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 头顶血条 + 霸体条
      if (m.alive && !m.def.isElite) {
        var bw = 42, bh = 4, bx = m.x - bw * 0.5, by = m.y - m.def.hh - 10;
        ctx.fillStyle = 'rgba(6,4,12,0.8)'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, bw * (m.hpTrail / m.maxHp), bh);
        ctx.fillStyle = m.type === 'caster' ? '#cc7eff' : '#ff647d';
        ctx.fillRect(bx, by, bw * (m.hp / m.maxHp), bh);
      }
    }
  }

  /* ---- 刀光 / 残影 / 投射物 / 掉落 / 特效 ---- */
  function drawAfters(ctx) {
    for (var i = 0; i < E.afters.length; i++) {
      var a = E.afters[i];
      var al = 0.38 * (1 - a.t / a.life);
      A2.drawFrame(ctx, a.sheet, a.f, a.x, a.y, a.facing, { alpha: al, white: true });
    }
  }

  function drawSlashes(ctx) {
    for (var i = 0; i < E.slashes.length; i++) {
      var s = E.slashes[i];
      var p = s.t / s.life;
      var al = Math.max(0, 1 - p);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.facing, 1);
      ctx.globalAlpha = al;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      if (s.kind === 'horiz') {
        ctx.strokeStyle = s.col; ctx.lineWidth = (1 - p) * 14;
        ctx.beginPath(); ctx.arc(4, 6, 62 + p * 8, -0.58, 0.56); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (1 - p) * 6;
        ctx.beginPath(); ctx.arc(4, 6, 62 + p * 8, -0.45, 0.45); ctx.stroke();
      } else if (s.kind === 'up') {
        ctx.strokeStyle = s.col; ctx.lineWidth = (1 - p) * 15;
        ctx.beginPath(); ctx.arc(8, 2, 60 + p * 10, 0.72, -1.05, true); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (1 - p) * 6;
        ctx.beginPath(); ctx.arc(8, 2, 60 + p * 10, 0.55, -0.9, true); ctx.stroke();
      } else if (s.kind === 'heavy_up') {
        ctx.strokeStyle = '#ffbf40'; ctx.lineWidth = (1 - p) * 20;
        ctx.beginPath(); ctx.arc(6, 4, 72 + p * 12, 0.9, -1.35, true); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (1 - p) * 8;
        ctx.beginPath(); ctx.arc(6, 4, 72 + p * 12, 0.7, -1.2, true); ctx.stroke();
      } else if (s.kind === 'slam') {
        ctx.strokeStyle = '#ffd95e'; ctx.lineWidth = (1 - p) * 18;
        ctx.beginPath(); ctx.arc(2, 18, 66 + p * 14, -1.5, 0.35); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (1 - p) * 7;
        ctx.beginPath(); ctx.arc(2, 18, 66 + p * 14, -1.2, 0.25); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawWavesFx(ctx) {
    for (var i = 0; i < E.wavesFx.length; i++) {
      var w = E.wavesFx[i];
      var p = w.t / w.life;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, 1 - p);
      if (w.pillar) {
        // 专武极境光柱
        var x0 = w.dir > 0 ? w.x : w.x - w.w;
        var gr = ctx.createLinearGradient(0, 0, 0, GY);
        gr.addColorStop(0, 'rgba(255,235,140,0.0)');
        gr.addColorStop(0.6, w.col);
        gr.addColorStop(1, '#ffffff');
        ctx.fillStyle = gr;
        ctx.fillRect(x0 + (1 - p) * 8, 0, w.w * (0.35 + p * 0.65), GY + 4);
      } else {
        // 地面金色裂地冲击波
        var gx0 = w.dir > 0 ? w.x - 16 : w.x - w.w + 16;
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
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (p.from === 'player') {
        // 黎明剑气（弯月金芒！）
        ctx.translate(p.x, p.y);
        ctx.scale(p.vx >= 0 ? 1 : -1, 1);
        ctx.strokeStyle = '#ffd95e'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(-10, 0, 26, -0.95, 0.95); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(-8, 0, 26, -0.8, 0.8); ctx.stroke();
      } else if (p.from === 'mob_wave') {
        // 精英贴地紫黑月牙震波（清晰锋利，引导跳跃躲避！）
        ctx.translate(p.x, p.y + 8);
        ctx.scale(p.vx >= 0 ? 1 : -1, 1);
        ctx.fillStyle = '#7e28cc';
        ctx.beginPath(); ctx.moveTo(-20, 0); ctx.quadraticCurveTo(4, -28, 22, 0); ctx.quadraticCurveTo(2, -10, -20, 0); ctx.fill();
        ctx.fillStyle = '#e496ff';
        ctx.beginPath(); ctx.moveTo(-14, -2); ctx.quadraticCurveTo(4, -21, 17, -2); ctx.quadraticCurveTo(2, -9, -14, -2); ctx.fill();
        ctx.fillStyle = '#fff5ff';
        ctx.fillRect(-4, -12, 10, 3);
      } else {
        // 蚀雾法师紫球
        ctx.fillStyle = '#c86aff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff0ff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawLoots(ctx) {
    for (var i = 0; i < E.loots.length; i++) {
      var l = E.loots[i];
      var by = l.y - 6 + Math.sin(l.bob) * 2.5;
      if (l.pinkBeam) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var gr = ctx.createLinearGradient(0, l.y - 190, 0, l.y);
        gr.addColorStop(0, 'rgba(255,150,220,0)');
        gr.addColorStop(1, 'rgba(255,150,220,0.85)');
        ctx.fillStyle = gr;
        ctx.fillRect(l.x - 9, l.y - 190, 18, 190);
        ctx.restore();
      }
      ctx.fillStyle = '#081814'; ctx.fillRect(l.x - 5, by - 5, 10, 10);
      ctx.fillStyle = l.col; ctx.fillRect(l.x - 4, by - 4, 8, 8);
      ctx.fillStyle = '#fff'; ctx.fillRect(l.x - 2, by - 2, 3, 3);
    }
  }

  function drawParts(ctx) {
    for (var i = 0; i < E.parts.length; i++) {
      var pt = E.parts[i];
      ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
      ctx.fillStyle = pt.col;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.sz, pt.sz);
    }
    ctx.globalAlpha = 1;
  }

  function drawTexts(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    for (var i = 0; i < E.texts.length; i++) {
      var tx = E.texts[i];
      var al = Math.max(0, 1 - Math.pow(tx.t / tx.life, 2));
      ctx.globalAlpha = al;
      ctx.font = 'bold ' + Math.round(11 * tx.s) + 'px "Microsoft YaHei", sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(12,6,18,0.9)';
      ctx.strokeText(tx.text, Math.round(tx.x), Math.round(tx.y));
      ctx.fillStyle = tx.col;
      ctx.fillText(tx.text, Math.round(tx.x), Math.round(tx.y));
    }
    ctx.restore();
  }

  function drawMotes(ctx) {
    for (var i = 0; i < E.motes.length; i++) {
      var m = E.motes[i];
      ctx.globalAlpha = 0.3 + 0.4 * Math.sin(E.time * 2.5 + m.ph);
      ctx.fillStyle = m.col;
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.sz, m.sz);
    }
    ctx.globalAlpha = 1;
  }
})();
