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

    /* 四个完整可玩职业（Q 版底图统一造型） */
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
      },
      hyacine: {
        id: 'hyacine',
        name: '晨昏医师',
        hero: '风堇',
        weaponType: '虹光法杖',
        weaponKey: 'staff',
        sigId: 'w_hyacine',
        sigName: '晨昏虹光杖',
        color: '#ff9ec8',
        avatar: 'assets/v2/ui_avatar_hyacine.png',
        chibiBase: 'assets/v2/chibi/hyacine_base.png',
        portraitHd: 'assets/v2/chibi/hyacine_base.png',
        portraitPx: 'assets/v2/chibi/hyacine_base.png',
        desc: '携彩虹小飞马「小伊卡」协同作战的远程辅助输出，仅限装备法杖类武器。普攻触发小伊卡协战，旋风聚怪，奥义恢复 25% 最大生命（专武冷却 60 秒）。',
        demoCaption: '【极境传承演示 · 终极觉醒姿态】粉发医师高举虹光法杖，小伊卡振翅环绕，柔和的羽光治愈领域铺满整片战场。',
        skills: [
          { key: 'atk', label: '普攻', name: '清风羽箭', icon: 'assets/v2/ui_hya_atk.png' },
          { key: 'dash', label: '闪避', name: '羽影轻步', icon: 'assets/v2/ui_hya_dash.png' },
          { key: 'jump', label: '跳跃', name: '云跃', icon: 'assets/v2/ui_hya_jump.png' },
          { key: 's1', label: '冲锋', name: '小马冲锋', icon: 'assets/v2/ui_hya_s1.png' },
          { key: 's2', label: '旋风', name: '旋风聚集', icon: 'assets/v2/ui_hya_s2.png' },
          { key: 'ult', label: '奥义', name: '晨昏虹光·圣愈', icon: 'assets/v2/ui_hya_ult.png' }
        ]
      },
      anaxa: {
        id: 'anaxa',
        name: '理性术士',
        hero: '那刻夏',
        weaponType: '星轨魔导铳',
        weaponKey: 'gun',
        sigId: 'w_anaxa',
        sigName: '理性星轨魔导铳',
        color: '#4de2dc',
        avatar: 'assets/v2/ui_avatar_anaxa.png',
        chibiBase: 'assets/v2/chibi/anaxa_base.png',
        portraitHd: 'assets/v2/chibi/anaxa_base.png',
        portraitPx: 'assets/v2/chibi/anaxa_base.png',
        desc: '精于弱点分析的远程单体爆发主力，仅限装备魔导铳类武器。普攻叠层弱点标记，穿透射线与炼金法阵可精准引爆标记打出高额伤害。',
        demoCaption: '【极境传承演示 · 终极觉醒姿态】树庭术士展开旋转炼金几何法阵，青蓝星轨贯射交织轰鸣，精准引爆全场弱点标记。',
        skills: [
          { key: 'atk', label: '普攻', name: '魔导点射', icon: 'assets/v2/ui_ana_atk.png' },
          { key: 'dash', label: '闪避', name: '折跃残影', icon: 'assets/v2/ui_ana_dash.png' },
          { key: 'jump', label: '跳跃', name: '轻跃', icon: 'assets/v2/ui_ana_jump.png' },
          { key: 's1', label: '贯射', name: '星轨贯射', icon: 'assets/v2/ui_ana_s1.png' },
          { key: 's2', label: '轰击', name: '炼金轰击', icon: 'assets/v2/ui_ana_s2.png' },
          { key: 'ult', label: '奥义', name: '星轨真理·炼金终局', icon: 'assets/v2/ui_ana_ult.png' }
        ]
      }
    },

    /* 4 部位防具库（头饰/上衣/下装/鞋子，掉落可装备强化，数值统一由 VG.balance 计算） */
    armorPool: [
      { id: 'arm_head_init',  slot: 'head',  name: '初行灰布帽',     rarity: 3,   plus: 0, desc: '哀丽秘榭旅人的遮风布帽。' },
      { id: 'arm_cloth',      slot: 'body',  name: '初行灰布斗篷',   rarity: 3,   plus: 0, desc: '哀丽秘榭旅人的随身斗篷，虽简陋却能挡风。' },
      { id: 'arm_legs_init',  slot: 'legs',  name: '树屋织纹护腿',   rarity: 3,   plus: 0, desc: '结实耐穿的粗麻行旅护腿。' },
      { id: 'arm_boots_init', slot: 'boots', name: '哀丽秘榭行旅靴', rarity: 3,   plus: 0, desc: '轻便的旧皮靴，适合长途林地奔走。' },
      { id: 'arm_oak',        slot: 'head',  name: '树屋织纹发冠',   rarity: 3,   plus: 0, desc: '小昔涟赠予的初行护具，带着淡淡麦香。' },
      { id: 'arm_g_head',     slot: 'head',  name: '奥赫玛卫队头冠', rarity: 4,   plus: 0, desc: '前线守卫精钢锻打，护额稳固。' },
      { id: 'arm_guard',      slot: 'body',  name: '奥赫玛卫队胸铠', rarity: 4,   plus: 0, desc: '前线卫队精钢锻打，扎实稳健。' },
      { id: 'arm_g_legs',     slot: 'legs',  name: '奥赫玛卫队胫甲', rarity: 4,   plus: 0, desc: '厚重坚韧的城防制式胫甲。' },
      { id: 'arm_g_boots',    slot: 'boots', name: '奥赫玛卫队战靴', rarity: 4,   plus: 0, desc: '稳固抓地的青铜包头战靴。' },
      { id: 'arm_tide',       slot: 'head',  name: '黑潮蚀晶额环',   rarity: 4,   plus: 0, desc: '剔除污秽后封存的紫晶环，提升暴击直觉。' },
      { id: 'arm_m_head',     slot: 'head',  name: '【粉】黎明秘银冠', rarity: 4.5, plus: 0, desc: '粉色黎明秘银锻就的战冠，晨光微耀。' },
      { id: 'arm_mithril',    slot: 'body',  name: '【粉】黎明秘银铠', rarity: 4.5, plus: 0, desc: '以粉色黎明秘银锻造的稀有护甲，抵御重甲冲击。' },
      { id: 'arm_m_legs',     slot: 'legs',  name: '【粉】黎明秘银护腿', rarity: 4.5, plus: 0, desc: '轻盈且极富韧性的秘银护腿。' },
      { id: 'arm_m_boots',    slot: 'boots', name: '【粉】黎明秘银战靴', rarity: 4.5, plus: 0, desc: '踏行如风的黎明秘银短靴。' },
      { id: 'arm_butterfly',  slot: 'body',  name: '【粉】冥蝶轻纱袍', rarity: 4.5, plus: 0, desc: '幽冥花海中凝就的紫白轻纱，锋芒毕露。' },
      { id: 'arm_b_legs',     slot: 'legs',  name: '【粉】冥蝶长裙',   rarity: 4.5, plus: 0, desc: '如蝶翼般垂落的轻盈暗紫长裙。' },
      { id: 'arm_abyss_head', slot: 'head',  name: '【极境】逐火圣冠', rarity: 5,   plus: 0, desc: '极境深渊沉淀的古老圣冠，蕴含微弱火种。' },
      { id: 'arm_abyss_body', slot: 'body',  name: '【极境】黑潮裂隙圣铠', rarity: 5, plus: 0, desc: '抵御深渊侵蚀的至高甲胄。' },
      { id: 'arm_abyss_legs', slot: 'legs',  name: '【极境】逐火战胫', rarity: 5,   plus: 0, desc: '铭刻月桂纹路的极境下装。' },
      { id: 'arm_abyss_boots', slot: 'boots', name: '【极境】逐火踏星靴', rarity: 5, plus: 0, desc: '踏过虚空断桥的轻灵圣靴。' }
    ],

    /* 扩建版奥赫玛平安主城：3 段无缝相连、涵盖 6 大特色区域 */
    townZones: {
      plaza: {
        id: 'plaza', name: '中央广场 · 工匠街区', short: '广场/工坊',
        width: 1620, spawnX: 250, leftGate: null, rightGate: { x: 1410, to: 'market', label: '商贸长街 ➔' },
        fountainX: 460,
        npcs: [
          {
            id: 'anvil', name: '奥赫玛铁匠', title: '武器与防具强化',
            x: 780, color: '#ffad54', icon: '⚒', portrait: 'por_forge', propKey: 'town_forge',
            line: '把武器或 4 件防具放上铁砧吧！+10 以上失败武器会碎裂、防具会降 1 级，记得先备好【强化保护券】再砸！',
            actionLabel: '打开铁砧工坊', action: 'anvil'
          },
          {
            id: 'gacha', name: '神兵祭坛', title: '逐火神兵祈愿',
            x: 1120, color: '#ffd97a', icon: '✦', portrait: 'por_altar', propKey: 'town_altar',
            line: '星穹祭坛静静悬浮着逐火辉光。三百金币一抽，三千十连；专武基础概率 1%，八十抽必出金，装备本职专武解锁奥义循环。',
            actionLabel: '开启星穹祈愿', action: 'gacha_scene'
          }
        ],
        strollers: [
          { x: 240, minX: 140, maxX: 430, spd: 26, sprKey: 'npc_res_1', bark: '喷泉的水冰冰凉凉的，刚好降降火！' },
          { x: 610, minX: 480, maxX: 730, spd: 22, sprKey: 'npc_res_2', bark: '我就说今天不适合强化……' },
          { x: 960, minX: 850, maxX: 1080, spd: 24, sprKey: 'npc_res_3', bark: '昨晚有人在祭坛一发入魂出专武了！' }
        ]
      },
      market: {
        id: 'market', name: '商贸长街 · 西城门', short: '商贸长街',
        width: 1580, spawnX: 240,
        leftGate: { x: 110, to: 'plaza', label: '← 中央广场' },
        rightGate: { x: 1380, to: 'expedition', label: '出征广场 ➔' },
        npcs: [
          {
            id: 'shop', name: '奇美拉摊主', title: '杂货与补给',
            x: 420, color: '#78f0c0', icon: '🛒', portrait: 'por_shop', propKey: 'town_shop',
            line: '蜜麦疲劳药、强化保护券（每日限购10张）、深渊挑战券全在这儿！副本自带 3 次止血红药，安心出发吧♪',
            actionLabel: '打开奇美拉杂货摊', action: 'shop'
          },
          {
            id: 'auction', name: '迷迷拍卖使', title: '跨城寄售拍卖行',
            x: 780, color: '#ffaad4', icon: '⚖', portrait: 'por_mimi', propKey: 'town_mimi',
            line: '迷~ 缺强化材料可以直接在这里购买寄售货品；刷图采药的收成与【封装粉装】也能挂这里变现哦！',
            actionLabel: '打开迷迷拍卖行', action: 'auction'
          },
          {
            id: 'recycle', name: '物资回收处', title: '旧物折算与收购',
            x: 1110, color: '#9ee0b8', icon: '♻', portrait: 'por_recycle', propKey: 'town_recycle',
            line: '有多余的低阶武器、防具、草药或黑潮材料？交给我按市价折算金币吧。穿戴中与已锁定物品绝不会误收。',
            actionLabel: '打开物资回收处', action: 'recycle'
          }
        ],
        strollers: [
          { x: 575, minX: 465, maxX: 705, spd: 24, sprKey: 'npc_res_4', bark: '十张保护券，怎么一会儿就没了？' },
          { x: 955, minX: 850, maxX: 1060, spd: 22, sprKey: 'npc_res_1', bark: '刚出炉的蜜麦烤饼，迷迷那儿材料挺全！' }
        ]
      },
      expedition: {
        id: 'expedition', name: '城外林地 · 出征广场', short: '出征/采药',
        width: 1580, spawnX: 240,
        leftGate: { x: 110, to: 'market', label: '← 商贸长街' },
        rightGate: null,
        npcs: [
          {
            id: 'gather_gate', name: '城外林地拱门', title: '哀丽秘榭 · 采药安全区',
            x: 340, color: '#86e2b4', icon: '🌿', portrait: 'por_anna', propKey: 'town_gate_gather',
            line: '顺着这座林荫拱门走出去就是溪畔采药区！那里没有敌对怪物，可以悠闲采集止血草、夜露花，运气好还能在树根石缝里摸到【黎明秘银】♪',
            actionLabel: '前往采药安全区', action: 'gather'
          },
          {
            id: 'training_npc', name: '演武木桩场', title: '零消耗连招与 DPS 测试',
            x: 615, color: '#f0cc78', icon: '🎯', portrait: 'por_forge', propKey: 'town_monument',
            line: '想试新职业的连招、武器强化后的实际伤害，或者体验奥义演出？演武木桩不会倒下，也不消耗任何药水、复活币与奥义试用次数！',
            actionLabel: '进入训练场', action: 'training'
          },
          {
            id: 'monument', name: '深渊挑战纪念碑', title: '极境深渊纪录',
            x: 890, color: '#c49eff', icon: '☍', portrait: 'por_monument', propKey: 'town_monument',
            line: '古老石碑铭刻着逐火者踏入【无尽极境深渊】的最高层数与兵刃荣耀。',
            actionLabel: '查看深渊挑战记录', action: 'abyss_records'
          },
          {
            id: 'abyss_gate', name: '极境深渊入口', title: '消耗 1 张深渊挑战券',
            x: 1165, color: '#d084ff', icon: '🌀', portrait: 'por_monument', propKey: 'prop_portal',
            line: '裂隙之外便是无尽极境深渊。每次入场消耗 1 张深渊挑战券，每 5 层迎来 Boss 与休整营地，整次共享 3 次药水。',
            actionLabel: '开启无尽深渊', action: 'abyss_enter'
          }
        ],
        portalX: 1365,
        strollers: [
          { x: 475, minX: 390, maxX: 555, spd: 20, sprKey: 'npc_res_2', bark: '听说有人拿着新手铁剑打进了深渊。' },
          { x: 1020, minX: 950, maxX: 1095, spd: 21, sprKey: 'npc_res_3', bark: '新职业的手感真不错，去木桩那儿试试！' }
        ]
      }
    },

    /* 兼容旧代码引用 */
    town: {
      id: 'okhema_town',
      name: '奥赫玛平安主城',
      sub: '安全主城 · 晨昏霞光广场',
      width: 1620,
      spawnX: 250,
      portalX: 1365,
      npcs: []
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

    /* 怪物模板（含 8 类常驻/深渊怪物 + 3 大多阶段 Boss 原型） */
    mobDefs: {
      rush: {
        name: '黑潮爪兵', sheet: 'mob_rush', ai: 'melee',
        hp: 155, atk: 14, speed: 98, aggroRange: 400, atkRange: 64,
        windTime: 0.36, hitTime: 0.14, recTime: 0.30, cooldown: 1.20,
        hw: 24, hh: 66, armor: 0, knockResist: 1.0
      },
      assassin: {
        name: '暗影突袭者', sheet: 'mob_assassin', ai: 'assassin',
        hp: 135, atk: 17, speed: 148, aggroRange: 460, atkRange: 72,
        windTime: 0.30, hitTime: 0.12, recTime: 0.28, cooldown: 1.05,
        hw: 22, hh: 66, armor: 0, knockResist: 1.15
      },
      shield: {
        name: '黑潮盾卫', sheet: 'mob_shield', ai: 'shield',
        hp: 290, atk: 16, speed: 64, aggroRange: 400, atkRange: 74,
        windTime: 0.48, hitTime: 0.16, recTime: 0.38, cooldown: 1.55,
        hw: 28, hh: 74, armor: 60, knockResist: 0.60, frontGuard: 0.55
      },
      caster: {
        name: '蚀雾法师', sheet: 'mob_caster', ai: 'ranged',
        hp: 130, atk: 17, speed: 68, aggroRange: 460, atkRange: 265,
        windTime: 0.62, hitTime: 0.16, recTime: 0.38, cooldown: 2.05,
        hw: 22, hh: 74, armor: 0, knockResist: 1.05
      },
      summoner: {
        name: '裂隙祭司', sheet: 'mob_summoner', ai: 'summoner',
        hp: 185, atk: 15, speed: 58, aggroRange: 470, atkRange: 290,
        windTime: 0.72, hitTime: 0.18, recTime: 0.44, cooldown: 2.6,
        hw: 24, hh: 78, armor: 0, knockResist: 0.95
      },
      hexer: {
        name: '地裂术士', sheet: 'mob_hexer', ai: 'hexer',
        hp: 160, atk: 21, speed: 62, aggroRange: 460, atkRange: 300,
        windTime: 0.68, hitTime: 0.16, recTime: 0.40, cooldown: 2.35,
        hw: 22, hh: 76, armor: 0, knockResist: 1.0
      },
      charger: {
        name: '黑潮狂奔蛮兽', sheet: 'mob_charger', ai: 'charger', isElite: false,
        hp: 265, atk: 22, speed: 82, aggroRange: 450, atkRange: 220,
        windTime: 0.72, hitTime: 0.42, recTime: 0.75, cooldown: 2.4,
        hw: 30, hh: 72, armor: 40, knockResist: 0.55
      },
      elite: {
        name: '裂甲黑潮重甲兵', sheet: 'mob_elite', ai: 'heavy', isElite: true,
        hp: 620, atk: 24, speed: 58, aggroRange: 460, atkRange: 105,
        windTime: 0.70, hitTime: 0.22, recTime: 0.45, cooldown: 1.85,
        hw: 36, hh: 98, armor: 120, knockResist: 0.42
      },
      boss_warden: {
        name: '黑潮裂甲裁决官', sheet: 'mob_boss_warden', ai: 'boss_warden', isElite: true, isBoss: true,
        hp: 1200, atk: 30, speed: 68, aggroRange: 520, atkRange: 118,
        windTime: 0.66, hitTime: 0.22, recTime: 0.46, cooldown: 1.65,
        hw: 40, hh: 112, armor: 220, knockResist: 0.25
      },
      boss_archon: {
        name: '蚀星双刃代行者', sheet: 'mob_boss_archon', ai: 'boss_archon', isElite: true, isBoss: true,
        hp: 1150, atk: 28, speed: 106, aggroRange: 540, atkRange: 104,
        windTime: 0.50, hitTime: 0.18, recTime: 0.40, cooldown: 1.45,
        hw: 36, hh: 108, armor: 180, knockResist: 0.30
      },
      boss_tyrant: {
        name: '虚空冥炎领主', sheet: 'mob_boss_tyrant', ai: 'boss_tyrant', isElite: true, isBoss: true,
        hp: 1260, atk: 32, speed: 62, aggroRange: 560, atkRange: 250,
        windTime: 0.68, hitTime: 0.22, recTime: 0.48, cooldown: 1.75,
        hw: 42, hh: 116, armor: 240, knockResist: 0.22
      }
    }
  };
  VG.v2data.town.npcs = VG.v2data.townZones.plaza.npcs.concat(VG.v2data.townZones.market.npcs, VG.v2data.townZones.expedition.npcs);
  VG.v2data.forestRooms = VG.v2data.dungeons.dungeon_forest.rooms;
})();
