/* 《翁法罗斯战记 V2.3》核心流程、双职业、武器适配映射、装备掉落、3 副本与奥赫玛配置 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});

  VG.v2data = {
    GROUND_Y: 302,
    VIEW_W: 640,
    VIEW_H: 360,
    RIGHT_SAFE_PAD: 185, // 右侧预留纯景深区，确保传送门与玩家活动区完全避开右侧 6 枚技能按键！

    /* 经济与核心规则 */
    RULES: {
      PULL_SINGLE: 300,
      PULL_TEN: 3000,
      SIG_RATE: 0.01,        // 专属武器基础获取概率 1%
      PITY_HARD: 80,         // 80 抽保底五星
      CLEAR_GOLD: 6000,      // 任意完整副本（含新手本与重复挑战）通关奖励 6000 金币
      POTIONS_PER_RUN: 3,    // 每完整副本限 3 次药水（跨房/复活不刷新）
      INITIAL_REVIVES: 10,   // 新存档唯一一次发放 10 枚复活币，暂无其他获取途径
      SIG_ULT_CD: 10.0       // 获取专武后奥义冷却（配合怒气 100% 释放）
    },

    CLASS_NAMES: {
      phainon: '负世剑士',
      castorice: '冥镰使',
      hyacine: '晨昏医师',
      anaxa: '理性术士',
      tribbie: '门径祭司'
    },
    WEAPON_TYPES: {
      sword: '剑类',
      scythe: '镰刀类',
      staff: '法杖类',
      gun: '魔导铳类',
      chime: '门铃类'
    },

    /* 两个完整可玩职业（Q 版底图统一造型） */
    classes: {
      phainon: {
        id: 'phainon',
        name: '负世剑士',
        hero: '白厄',
        weaponType: '双手重剑',
        weaponKey: 'sword',
        sigId: 'w_phainon',
        sigName: '负世黎明大剑',
        color: '#e8be62',
        avatar: 'assets/v2/ui_avatar_phainon.png',
        chibiBase: 'assets/v2/chibi/phainon_base.png',
        portraitHd: 'assets/classes/class_phainon_hd.png',
        portraitPx: 'assets/classes/class_phainon_pixel.png',
        desc: '攻守均衡的近战主力，仅限装备剑类武器。挥舞重剑大开大合，擅长破甲、挑空与金色黎明重劈。',
        demoCaption: '【极境传承演示 · 终极觉醒姿态】白发剑士高举巨剑引落金色黎明，一剑劈碎整条黑潮防线。',
        skills: [
          { key: 'atk', label: '普攻', name: '重剑连斩', icon: 'assets/v2/ui_btn_atk.png' },
          { key: 'dash', label: '闪避', name: '疾步闪避', icon: 'assets/v2/ui_btn_dash.png' },
          { key: 'jump', label: '跳跃', name: '纵跃', icon: 'assets/v2/ui_btn_jump.png' },
          { key: 's1', label: '重劈', name: '裂地重劈', icon: 'assets/v2/ui_btn_slam.png' },
          { key: 's2', label: '剑气', name: '黎明剑气', icon: 'assets/v2/ui_btn_wave.png' },
          { key: 'ult', label: '奥义', name: '负世·黎明裁决', icon: 'assets/v2/ui_btn_ult.png' }
        ]
      },
      castorice: {
        id: 'castorice',
        name: '冥镰使',
        hero: '遐蝶',
        weaponType: '幽冥巨镰',
        weaponKey: 'scythe',
        sigId: 'w_castorice',
        sigName: '幽冥龙息巨镰',
        color: '#c28cff',
        avatar: 'assets/v2/ui_avatar_castorice.png',
        chibiBase: 'assets/v2/chibi/castorice_base.png',
        portraitHd: 'assets/classes/class_castorice_hd.jpg',
        portraitPx: 'assets/classes/class_castorice_pixel.jpg',
        desc: '挥舞幽冥巨镰大范围收割黑潮，仅限装备镰刀类武器。第 3 击附带吸魂回血，并可唤出骸骨巨龙倾泻冥火。',
        demoCaption: '【极境传承演示 · 终极觉醒姿态】幽冥花海中紫发少女挥动巨镰，背后骸骨巨龙振翅咆哮，紫黑冥火收割黑潮。',
        skills: [
          { key: 'atk', label: '普攻', name: '冥镰连斩', icon: 'assets/v2/ui_cas_atk.png' },
          { key: 'dash', label: '闪避', name: '冥蝶幻步', icon: 'assets/v2/ui_cas_dash.png' },
          { key: 'jump', label: '跳跃', name: '轻盈跃起', icon: 'assets/v2/ui_cas_jump.png' },
          { key: 's1', label: '花海', name: '幽冥花海', icon: 'assets/v2/ui_cas_s1.png' },
          { key: 's2', label: '龙息', name: '骸骨龙息', icon: 'assets/v2/ui_cas_s2.png' },
          { key: 'ult', label: '奥义', name: '骸骨龙息·冥花葬', icon: 'assets/v2/ui_cas_ult.png' }
        ]
      }
    },

    /* 装备库（防具与饰品槽位，真实影响属性） */
    armorPool: [
      { id: 'arm_cloth', name: '初行灰布斗篷', rarity: 3, def: 4, maxHp: 20, crit: 0, slot: 'armor', desc: '哀丽秘榭旅人的随身斗篷，虽简陋却能挡风。' },
      { id: 'arm_oak', name: '树屋织纹护腕', rarity: 3, def: 6, maxHp: 30, crit: 0.02, slot: 'armor', desc: '小昔涟赠予的初行护具，带着淡淡麦香。' },
      { id: 'arm_guard', name: '奥赫玛制式护肩', rarity: 4, def: 12, maxHp: 55, crit: 0.04, slot: 'armor', desc: '前线卫队精钢锻打，扎实稳健。' },
      { id: 'arm_tide', name: '黑潮侵蚀指环', rarity: 4, def: 10, maxHp: 40, crit: 0.08, slot: 'armor', desc: '剔除污秽后封存的紫晶环，提升暴击直觉。' },
      { id: 'arm_mithril', name: '【粉】黎明秘银铠', rarity: 4.5, def: 18, maxHp: 95, crit: 0.09, slot: 'armor', desc: '以粉色黎明秘银锻造的稀有护甲，抵御重甲冲击。' },
      { id: 'arm_butterfly', name: '【粉】冥蝶轻纱袍', rarity: 4.5, def: 16, maxHp: 85, crit: 0.12, slot: 'armor', desc: '幽冥花海中凝就的紫白轻纱，锋芒毕露。' }
    ],

    /* 城镇：奥赫玛平安街市（移除秦什长，改为物资回收处，每座建筑独立对应头像！） */
    town: {
      id: 'okhema_town',
      name: '奥赫玛平安街市',
      sub: '安全主城 · 晨昏霞光广场',
      width: 1660,
      spawnX: 190,
      portalX: 1380,
      npcs: [
        {
          id: 'anvil', name: '奥赫玛铁匠', title: '锻造与强化',
          x: 340, color: '#ffad54', icon: '⚒', portrait: 'por_forge',
          line: '把武器放上铁砧吧！强化不会改动你的穿戴装备，+10 以上记得先备好【强化保护符】再砸！',
          actionLabel: '打开铁砧强化', action: 'anvil'
        },
        {
          id: 'shop', name: '奇美拉摊主', title: '杂货与补给',
          x: 560, color: '#78f0c0', icon: '🛒', portrait: 'por_shop',
          line: '蜜麦疲劳药、强化保护符、深渊挑战券全在这儿！副本自带 3 次止血红药，安心出发吧♪',
          actionLabel: '打开奇美拉杂货摊', action: 'shop'
        },
        {
          id: 'gacha', name: '神兵祭坛', title: '逐火神兵祈愿',
          x: 785, color: '#ffd97a', icon: '✦', portrait: 'por_altar',
          line: '星穹祭坛静静悬浮着逐火辉光。三百金币一抽，三千十连；专武基础概率 1%，八十抽必出金，装备本职专武即可解锁奥义循环。',
          actionLabel: '开启星穹祈愿', action: 'gacha_scene'
        },
        {
          id: 'auction', name: '迷迷拍卖使', title: '跨城拍卖行',
          x: 1005, color: '#ffaad4', icon: '⚖', portrait: 'por_mimi',
          line: '迷~ 刷图爆出的【黎明秘银】和【封装粉装】直接挂这里明码标价，童叟无欺哦！',
          actionLabel: '打开迷迷拍卖行', action: 'auction'
        },
        {
          id: 'recycle', name: '物资回收处', title: '旧物折算与收购',
          x: 1195, color: '#9ee0b8', icon: '♻', portrait: 'por_recycle',
          line: '有多余的低阶装备、护具或黑潮材料？交给我按奥赫玛市价折算成金币吧。穿戴中与已锁定的物品绝对安全，不会误收。',
          actionLabel: '打开物资回收处', action: 'recycle'
        }
      ]
    },

    /* 3 个完整多房间副本 + 新手试炼（每房右侧留足 255px 安全区，传送门绝不被右侧按键遮挡！） */
    dungeons: {
      tutorial_forest: {
        id: 'tutorial_forest',
        name: '哀丽秘榭外围密林',
        tag: '新手试炼 · 2 房',
        bgKey: 'bg_forest_far',
        isTutorial: true,
        clearGold: 6000,
        rooms: [
          {
            id: 1, title: '哀丽秘榭外围密林 · 1/2 间',
            quest: '移动并连击击退黑潮巡逻兵',
            width: 1640, portalX: 1365,
            platforms: [{ x: 520, y: 222, w: 120, kind: 'log' }],
            props: [
              { x: 110, kind: 'tree', s: 0.96 },
              { x: 260, kind: 'lantern', s: 0.9 },
              { x: 640, kind: 'pillar', s: 0.9 },
              { x: 980, kind: 'tree', s: 1.0 }
            ],
            waves: [
              { triggerX: 180, mobs: [{ type: 'rush', x: 520 }, { type: 'rush', x: 660 }, { type: 'rush', x: 780 }] }
            ]
          },
          {
            id: 2, title: '哀丽秘榭外围密林 · 2/2 间',
            quest: '跳跃躲避法球与震波，击败密林首领',
            width: 1780, portalX: 1500, isBossRoom: true,
            platforms: [{ x: 460, y: 218, w: 136, kind: 'stone' }, { x: 940, y: 218, w: 136, kind: 'stone' }],
            props: [
              { x: 130, kind: 'tree', s: 1.0 },
              { x: 380, kind: 'pillar', s: 0.9 },
              { x: 760, kind: 'tree', s: 0.94 },
              { x: 1220, kind: 'tree', s: 1.02 }
            ],
            waves: [
              { triggerX: 200, mobs: [{ type: 'rush', x: 620 }, { type: 'caster', x: 840 }, { type: 'elite', x: 760, name: '密林黑潮头目', hpScale: 0.62 }] }
            ]
          }
        ]
      },

      dungeon_forest: {
        id: 'dungeon_forest',
        name: '哀丽秘榭外围密林',
        tag: '普通 · 3 房',
        bgKey: 'bg_forest_far',
        clearGold: 6000,
        rooms: [
          {
            id: 1, title: '哀丽秘榭外围密林 · 1/3 间',
            quest: '击退黑潮巡逻兵，开启翡翠光门',
            width: 1800, portalX: 1525,
            platforms: [{ x: 520, y: 224, w: 120, kind: 'log' }, { x: 960, y: 210, w: 136, kind: 'stone' }],
            props: [{ x: 110, kind: 'tree', s: 1.0 }, { x: 260, kind: 'lantern', s: 0.9 }, { x: 480, kind: 'pillar', s: 0.85 }, { x: 760, kind: 'tree', s: 0.92 }, { x: 1090, kind: 'pillar', s: 0.95 }, { x: 1280, kind: 'tree', s: 1.06 }],
            waves: [
              { triggerX: 240, mobs: [{ type: 'rush', x: 640 }, { type: 'rush', x: 760 }] },
              { triggerX: 760, mobs: [{ type: 'rush', x: 1160 }, { type: 'caster', x: 1320 }, { type: 'rush', x: 1240 }] }
            ]
          },
          {
            id: 2, title: '哀丽秘榭外围密林 · 2/3 间',
            quest: '利用台阶与跳跃规避法球，清剿残敌',
            width: 1980, portalX: 1705,
            platforms: [{ x: 380, y: 222, w: 136, kind: 'stone' }, { x: 780, y: 196, w: 122, kind: 'log' }, { x: 1180, y: 220, w: 136, kind: 'stone' }],
            props: [{ x: 160, kind: 'tree', s: 0.96 }, { x: 310, kind: 'pillar', s: 0.92 }, { x: 620, kind: 'tree', s: 1.08 }, { x: 890, kind: 'lantern', s: 0.92 }, { x: 1140, kind: 'tree', s: 0.9 }, { x: 1410, kind: 'pillar', s: 1.0 }],
            waves: [
              { triggerX: 240, mobs: [{ type: 'rush', x: 620 }, { type: 'caster', x: 820 }, { type: 'rush', x: 730 }] },
              { triggerX: 880, mobs: [{ type: 'rush', x: 1260 }, { type: 'rush', x: 1380 }, { type: 'caster', x: 1470 }] }
            ]
          },
          {
            id: 3, title: '哀丽秘榭外围密林 · 3/3 间',
            quest: '破除霸体并击败【裂甲黑潮重甲兵】！',
            width: 1860, portalX: 1585, isBossRoom: true,
            platforms: [{ x: 540, y: 218, w: 136, kind: 'stone' }, { x: 1020, y: 218, w: 136, kind: 'stone' }],
            props: [{ x: 120, kind: 'tree', s: 1.05 }, { x: 340, kind: 'pillar', s: 0.96 }, { x: 640, kind: 'lantern', s: 0.9 }, { x: 820, kind: 'tree', s: 0.95 }, { x: 1190, kind: 'pillar', s: 1.05 }, { x: 1460, kind: 'tree', s: 1.0 }],
            waves: [
              { triggerX: 220, mobs: [{ type: 'rush', x: 700 }, { type: 'caster', x: 960 }, { type: 'elite', x: 870, name: '裂甲黑潮重甲兵' }] }
            ]
          }
        ]
      },

      frontline: {
        id: 'frontline',
        name: '奥赫玛前线废墟',
        tag: '困难 · 3 房 · 高掉粉装',
        bgKey: 'bg_frontline_far',
        clearGold: 6000,
        rooms: [
          {
            id: 1, title: '奥赫玛前线废墟 · 1/3 间',
            quest: '突破前哨黑潮防线',
            width: 1840, portalX: 1565,
            platforms: [{ x: 480, y: 220, w: 136, kind: 'stone' }, { x: 980, y: 204, w: 136, kind: 'stone' }],
            props: [{ x: 180, kind: 'pillar', s: 1.05 }, { x: 720, kind: 'pillar', s: 0.95 }, { x: 1280, kind: 'pillar', s: 1.1 }],
            waves: [
              { triggerX: 200, mobs: [{ type: 'rush', x: 640, hpScale: 1.2 }, { type: 'rush', x: 760, hpScale: 1.2 }, { type: 'caster', x: 900, hpScale: 1.15 }] }
            ]
          },
          {
            id: 2, title: '奥赫玛前线废墟 · 2/3 间',
            quest: '击溃废墟法师阵地',
            width: 1920, portalX: 1645,
            platforms: [{ x: 420, y: 218, w: 136, kind: 'stone' }, { x: 840, y: 198, w: 136, kind: 'stone' }, { x: 1220, y: 218, w: 136, kind: 'stone' }],
            props: [{ x: 240, kind: 'pillar', s: 1.0 }, { x: 680, kind: 'pillar', s: 1.1 }, { x: 1120, kind: 'pillar', s: 0.95 }],
            waves: [
              { triggerX: 220, mobs: [{ type: 'rush', x: 620, hpScale: 1.25 }, { type: 'caster', x: 840, hpScale: 1.2 }, { type: 'caster', x: 1020, hpScale: 1.2 }, { type: 'rush', x: 1140, hpScale: 1.25 }] }
            ]
          },
          {
            id: 3, title: '奥赫玛前线废墟 · 3/3 间',
            quest: '击败【前线黑潮百夫长】！',
            width: 1840, portalX: 1565, isBossRoom: true,
            platforms: [{ x: 500, y: 218, w: 136, kind: 'stone' }, { x: 1000, y: 218, w: 136, kind: 'stone' }],
            props: [{ x: 200, kind: 'pillar', s: 1.1 }, { x: 760, kind: 'pillar', s: 1.0 }, { x: 1340, kind: 'pillar', s: 1.1 }],
            waves: [
              { triggerX: 200, mobs: [{ type: 'rush', x: 660, hpScale: 1.3 }, { type: 'caster', x: 960, hpScale: 1.25 }, { type: 'elite', x: 850, name: '前线黑潮百夫长', hpScale: 1.25 }] }
            ]
          }
        ]
      },

      dungeon_abyss: {
        id: 'dungeon_abyss',
        name: '黑潮裂隙 · 极境深渊',
        tag: '极危 · 2 房 · 极高粉矿爆率',
        bgKey: 'bg_abyss_far',
        clearGold: 6000,
        rooms: [
          {
            id: 1, title: '黑潮裂隙 · 1/2 间',
            quest: '肃清裂隙守卫，直面深渊守护者',
            width: 1760, portalX: 1485,
            platforms: [{ x: 520, y: 218, w: 136, kind: 'stone' }, { x: 920, y: 218, w: 136, kind: 'stone' }],
            props: [{ x: 160, kind: 'pillar', s: 1.05 }, { x: 760, kind: 'pillar', s: 1.0 }, { x: 1280, kind: 'pillar', s: 1.1 }],
            waves: [
              { triggerX: 200, mobs: [{ type: 'rush', x: 600, hpScale: 1.35 }, { type: 'caster', x: 840, hpScale: 1.3 }, { type: 'rush', x: 980, hpScale: 1.35 }] }
            ]
          },
          {
            id: 2, title: '黑潮裂隙 · 2/2 间',
            quest: '斩杀【深渊裂甲领主】夺取粉光秘银！',
            width: 1820, portalX: 1545, isBossRoom: true,
            platforms: [{ x: 460, y: 218, w: 136, kind: 'stone' }, { x: 980, y: 218, w: 136, kind: 'stone' }],
            props: [{ x: 160, kind: 'pillar', s: 1.1 }, { x: 780, kind: 'pillar', s: 0.95 }, { x: 1360, kind: 'pillar', s: 1.1 }],
            waves: [
              { triggerX: 200, mobs: [{ type: 'caster', x: 980, hpScale: 1.35 }, { type: 'rush', x: 680, hpScale: 1.35 }, { type: 'elite', x: 840, name: '深渊裂甲领主', hpScale: 1.55 }] }
            ]
          }
        ]
      }
    },

    /* 怪物模板 */
    mobDefs: {
      rush: {
        name: '黑潮爪兵', sheet: 'mob_rush',
        hp: 155, atk: 14, speed: 92, aggroRange: 390, atkRange: 64,
        windTime: 0.38, hitTime: 0.14, recTime: 0.32, cooldown: 1.25,
        hw: 24, hh: 66, armor: 0, knockResist: 1.0
      },
      caster: {
        name: '蚀雾法师', sheet: 'mob_caster',
        hp: 130, atk: 17, speed: 62, aggroRange: 460, atkRange: 255,
        windTime: 0.62, hitTime: 0.16, recTime: 0.38, cooldown: 2.1,
        hw: 22, hh: 74, armor: 0, knockResist: 1.05
      },
      elite: {
        name: '裂甲黑潮重甲兵', sheet: 'mob_elite', isElite: true,
        hp: 620, atk: 24, speed: 56, aggroRange: 460, atkRange: 105,
        windTime: 0.72, hitTime: 0.22, recTime: 0.45, cooldown: 1.85,
        hw: 36, hh: 98, armor: 120, knockResist: 0.42
      }
    }
  };
  VG.v2data.forestRooms = VG.v2data.dungeons.dungeon_forest.rooms;
})();
