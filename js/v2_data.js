/* 《翁法罗斯战记 2.0》横版关卡与城镇配置数据 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});

  VG.v2data = {
    GROUND_Y: 302,
    VIEW_W: 640,
    VIEW_H: 360,

    /* 城镇：奥赫玛平安街市（可左右自由走动，1360px 宽） */
    town: {
      id: 'okhema_town',
      name: '奥赫玛平安街市',
      sub: '安全主城 · 晨昏霞光广场',
      width: 1360,
      spawnX: 190,
      portalX: 1255,
      npcs: [
        {
          id: 'anvil', name: '奥赫玛铁匠', title: '锻造与强化',
          x: 340, color: '#ffad54', icon: '⚒', portrait: 'por_phainon',
          line: '把武器放上铁砧吧！+10 以内稳得很，+10 以上……嘿嘿，记得备好【强化保护符】再砸！',
          actionLabel: '打开铁砧强化', action: 'anvil'
        },
        {
          id: 'shop', name: '奇美拉摊主', title: '药水与杂货',
          x: 560, color: '#78f0c0', icon: '🛒', portrait: 'por_cyrene',
          line: '止血红药、蜜麦疲劳药、深渊挑战券全在这儿！刚出炉的麦香特酿，出征前带两瓶准没错♪',
          actionLabel: '打开奇美拉杂货摊', action: 'shop'
        },
        {
          id: 'gacha', name: '神兵祭坛', title: '逐火专武祈愿',
          x: 780, color: '#ffd97a', icon: '✦', portrait: 'por_phainon',
          line: '千分之七金光，八十抽保底必出！装备【负世黎明大剑】后，战斗中怒气蓄满即可释放极境奥义【O】。',
          actionLabel: '前往神兵祈愿', action: 'gacha'
        },
        {
          id: 'auction', name: '迷迷拍卖使', title: '跨城拍卖行',
          x: 990, color: '#ffaad4', icon: '⚖', portrait: 'por_cyrene',
          line: '迷~ 跨城空间锚点已就绪！刷图爆出的【黎明秘银】和【封装粉装】直接挂这里明码标价，拒当二道贩子霍克冤大头！',
          actionLabel: '打开迷迷拍卖行', action: 'auction'
        },
        {
          id: 'qin', name: '秦什长', title: '军阵与论坛',
          x: 1135, color: '#7df0ff', icon: '🛡', portrait: 'por_phainon',
          line: '小子，眼神不错！进林子先盯紧黑潮爪兵的抬手前摇，跳过去反打或直接破招！右侧光门直通【哀丽秘榭外围密林】。',
          actionLabel: '打开梦叶论坛 & 行囊', action: 'forum'
        }
      ]
    },

    /* 第一阶段样板地下城：哀丽秘榭外围密林（3 房横版推进） */
    forestRooms: [
      {
        id: 1,
        title: '哀丽秘榭外围密林 · 1/3 间',
        quest: '击退黑潮巡逻兵，开启翡翠光门',
        width: 1580,
        portalX: 1475,
        platforms: [
          { x: 520, y: 224, w: 120, kind: 'log' },
          { x: 960, y: 210, w: 136, kind: 'stone' }
        ],
        props: [
          { x: 110, kind: 'tree', s: 1.0 },
          { x: 260, kind: 'lantern', s: 0.9 },
          { x: 480, kind: 'pillar', s: 0.85 },
          { x: 760, kind: 'tree', s: 0.92 },
          { x: 1090, kind: 'pillar', s: 0.95 },
          { x: 1280, kind: 'tree', s: 1.06 }
        ],
        waves: [
          {
            triggerX: 280,
            mobs: [
              { type: 'rush', x: 640 },
              { type: 'rush', x: 760 }
            ]
          },
          {
            triggerX: 760,
            mobs: [
              { type: 'rush', x: 1160 },
              { type: 'caster', x: 1320 },
              { type: 'rush', x: 1240 }
            ]
          }
        ]
      },
      {
        id: 2,
        title: '哀丽秘榭外围密林 · 2/3 间',
        quest: '利用台阶与跳跃规避法球，清剿残敌',
        width: 1760,
        portalX: 1650,
        platforms: [
          { x: 380, y: 222, w: 136, kind: 'stone' },
          { x: 780, y: 196, w: 122, kind: 'log' },
          { x: 1180, y: 220, w: 136, kind: 'stone' }
        ],
        props: [
          { x: 160, kind: 'tree', s: 0.96 },
          { x: 310, kind: 'pillar', s: 0.92 },
          { x: 620, kind: 'tree', s: 1.08 },
          { x: 890, kind: 'lantern', s: 0.92 },
          { x: 1140, kind: 'tree', s: 0.9 },
          { x: 1410, kind: 'pillar', s: 1.0 },
          { x: 1560, kind: 'tree', s: 1.02 }
        ],
        waves: [
          {
            triggerX: 260,
            mobs: [
              { type: 'rush', x: 620 },
              { type: 'caster', x: 820 },
              { type: 'rush', x: 730 }
            ]
          },
          {
            triggerX: 900,
            mobs: [
              { type: 'rush', x: 1260 },
              { type: 'rush', x: 1380 },
              { type: 'caster', x: 1500 },
              { type: 'caster', x: 1120 }
            ]
          }
        ]
      },
      {
        id: 3,
        title: '哀丽秘榭外围密林 · 3/3 间',
        quest: '破除霸体并击败【裂甲黑潮重甲兵】！',
        width: 1640,
        portalX: 1540,
        isBossRoom: true,
        platforms: [
          { x: 540, y: 218, w: 136, kind: 'stone' },
          { x: 1020, y: 218, w: 136, kind: 'stone' }
        ],
        props: [
          { x: 120, kind: 'tree', s: 1.05 },
          { x: 340, kind: 'pillar', s: 0.96 },
          { x: 640, kind: 'lantern', s: 0.9 },
          { x: 820, kind: 'tree', s: 0.95 },
          { x: 1190, kind: 'pillar', s: 1.05 },
          { x: 1460, kind: 'tree', s: 1.0 }
        ],
        waves: [
          {
            triggerX: 220,
            mobs: [
              { type: 'rush', x: 700 },
              { type: 'caster', x: 960 },
              { type: 'elite', x: 870, name: '裂甲黑潮重甲兵' }
            ]
          }
        ]
      }
    ],

    /* 怪物基础数值模板 */
    mobDefs: {
      rush: {
        name: '黑潮爪兵', sheet: 'mob_rush',
        hp: 155, atk: 14, speed: 92, aggroRange: 380, atkRange: 64,
        windTime: 0.38, hitTime: 0.14, recTime: 0.32, cooldown: 1.25,
        hw: 24, hh: 66, armor: 0, knockResist: 1.0
      },
      caster: {
        name: '蚀雾法师', sheet: 'mob_caster',
        hp: 130, atk: 17, speed: 62, aggroRange: 440, atkRange: 255,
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
})();
