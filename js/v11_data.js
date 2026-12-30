/* 《翁法罗斯战记 1.1 · 三国首更》核心配置数据 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});

  VG.v11Data = {
    version: '2.5.0',
    versionName: '2.5.0 四职业集结 · 演武与面板',
    updateNotes: [
      '【双新职业开放】风堇（晨昏医师·小伊卡协战治愈）与那刻夏（理性术士·远程弱点分析）正式登场！',
      '【人物属性与装备面板】点击左上角头像打开横屏三栏面板，支持换装绿红属性对比与直跳铁砧强化。',
      '【城镇HUD与居民升级】城镇隐藏战斗技能栏并新增四大快捷图标；更新 Q 版迷迷与城镇居民。',
      '【奥赫玛演武训练场】新增零污染训练木桩与 10 秒平均 DPS 统计，自由测试四职业连招与奥义。'
    ],
    borderWarning: '前路雾气正浓，请先在奥赫玛周边历练一番吧♪',

    /* 五大职业专武（5★，明确武器类型/适用职业/奥义解锁效果） */
    sigWeapons: [
      {
        id: 'w_phainon', classId: 'phainon', allowedClasses: ['phainon'], weaponType: 'sword',
        name: '负世黎明大剑', rarity: 5, isSignature: true,
        ultEffect: '解锁【负世·黎明裁决】怒气冷却循环（10s）',
        atk: 114, theme: '#F5C451',
        fxDesc: '局内挥剑附带金色黎明剑弧，重击触发太阳碎芒。',
        lore: '白发剑士高举巨剑引落黎明时的记忆凝形。'
      },
      {
        id: 'w_hyacine', classId: 'hyacine', allowedClasses: ['hyacine'], weaponType: 'staff',
        name: '晨昏虹光杖', rarity: 5, isSignature: true,
        ultEffect: '解锁【晨昏虹光·圣愈】怒气冷却循环（60s）',
        atk: 106, theme: '#F48FB1',
        fxDesc: '挥杖洒落七彩光雨，与小伊卡共同释放 25% 生命治愈领域。',
        lore: '七彩光雨落在残破战场，令旅人精神一振。'
      },
      {
        id: 'w_anaxa', classId: 'anaxa', allowedClasses: ['anaxa'], weaponType: 'gun',
        name: '理性星轨魔导铳', rarity: 5, isSignature: true,
        ultEffect: '解锁【星轨真理·炼金终局】怒气冷却循环（10s）',
        atk: 120, theme: '#4DD0E1',
        fxDesc: '魔导弹道附带青蓝星轨解析环，奥义引爆全场弱点标记。',
        lore: '精密构筑的炼金魔导杰作，弹道精确到毫厘。'
      },
      {
        id: 'w_tribbie', classId: 'tribbie', allowedClasses: ['tribbie'], weaponType: 'chime',
        name: '百界星辉门铃', rarity: 5, isSignature: true,
        ultEffect: '预留：门径祭司专武',
        atk: 24, theme: '#FF7043',
        fxDesc: '施法附带红金星门涟漪。',
        lore: '摇动间似有百座门扉齐鸣，星火自天穹倾泻。'
      },
      {
        id: 'w_castorice', classId: 'castorice', allowedClasses: ['castorice'], weaponType: 'scythe',
        name: '幽冥龙息巨镰', rarity: 5, isSignature: true,
        ultEffect: '解锁【骸骨龙息·冥花葬】怒气冷却循环（10s）',
        atk: 116, theme: '#B388FF',
        fxDesc: '唤出紫黑冥花与骸骨巨龙咆哮，挥镰拖曳幽冥残光。',
        lore: '幽冥花海与骨龙吐息凝成的死境巨镰。'
      }
    ],

    /* 4★ / 3★ 祈愿陪跑与进阶副本掉落武器池（完整标注职业武器分类） */
    pool4: [
      { id: 'w4_dawn', name: '奥赫玛精钢重剑', rarity: 4, weaponType: 'sword', classId: 'phainon', allowedClasses: ['phainon'], isSignature: false, atk: 80, coinsBack: 120 },
      { id: 'w4_staff', name: '晨露微光木杖', rarity: 4, weaponType: 'staff', classId: 'hyacine', allowedClasses: ['hyacine'], isSignature: false, atk: 74, coinsBack: 120 },
      { id: 'w4_hya_wind', name: '晴空羽纹杖', rarity: 4, weaponType: 'staff', classId: 'hyacine', allowedClasses: ['hyacine'], isSignature: false, atk: 76, coinsBack: 120 },
      { id: 'w4_gun', name: '黄铜炼金魔铳', rarity: 4, weaponType: 'gun', classId: 'anaxa', allowedClasses: ['anaxa'], isSignature: false, atk: 84, coinsBack: 120 },
      { id: 'w4_ana_alch', name: '树庭解析魔铳', rarity: 4, weaponType: 'gun', classId: 'anaxa', allowedClasses: ['anaxa'], isSignature: false, atk: 86, coinsBack: 120 },
      { id: 'w4_scythe', name: '冥河铁骨镰', rarity: 4, weaponType: 'scythe', classId: 'castorice', allowedClasses: ['castorice'], isSignature: false, atk: 82, coinsBack: 120 }
    ],
    pool3: [
      { id: 'w3_pick', name: '破铁镐', rarity: 3, coinsBack: 35 },
      { id: 'w3_stick', name: '防身木棍', rarity: 3, coinsBack: 35 },
      { id: 'w3_blade', name: '生锈短剑', rarity: 3, coinsBack: 35 },
      { id: 'w3_shard', name: '碎裂黑潮石', rarity: 3, coinsBack: 40 }
    ],

    /* 奇美拉杂货摊商品（保护券统一 4800 金币且全存档每日限购 10 张，无低价漏洞） */
    shopItems: [
      { id: 'honey_fatigue', name: '蜜麦疲劳药', icon: '🍯', price: 180, desc: '立即恢复 35% 每日疲劳值，哀丽秘榭麦香特酿。' },
      { id: 'protect_charm', name: '强化保护券', icon: '🛡', price: 4800, dailyLimit: 10, desc: '奥赫玛铁砧 +10 以上失败时保护武器不归零、防具不降级（全存档跨商店每日限购 10 张）。' },
      { id: 'abyss_ticket', name: '深渊挑战券', icon: '🎫', price: 3000, desc: '开启一次【无尽极境深渊】挑战的凭证，从第 1 层连续闯关。' },
      { id: 'blacktide_shard', name: '黑潮晶屑 ×5', icon: '💎', price: 1000, qty: 5, matId: 'blacktide_shard', desc: '奥赫玛铁砧强化基础耗材（单价 200 金币，与拍卖行一致）。' },
      { id: 'abyss_core', name: '深渊蚀核', icon: '🔮', price: 750, qty: 1, matId: 'abyss_core', desc: '+11 以上高阶装备强化所需的极境结晶。' }
    ],

    /* 封装粉装库（未解封可挂拍卖行高价变现，解封后严格受职业武器类型限制） */
    pinkWeapons: [
      { id: 'wp_dawn_greatsword', name: '【粉】裂地黎明重剑', weaponType: 'sword', classId: 'phainon', allowedClasses: ['phainon'], isSignature: false, atk: 21, rarity: 4.5, theme: '#ff94c8' },
      { id: 'wp_rainbow_rod', name: '【粉】晨露虹彩法杖', weaponType: 'staff', classId: 'hyacine', allowedClasses: ['hyacine'], isSignature: false, atk: 20, rarity: 4.5, theme: '#ff94c8' },
      { id: 'wp_star_rifle', name: '【粉】星轨炼金魔铳', weaponType: 'gun', classId: 'anaxa', allowedClasses: ['anaxa'], isSignature: false, atk: 21, rarity: 4.5, theme: '#ff94c8' },
      { id: 'wp_gate_chime', name: '【粉】百界星辉铃', weaponType: 'chime', classId: 'tribbie', allowedClasses: ['tribbie'], isSignature: false, atk: 20, rarity: 4.5, theme: '#ff94c8' },
      { id: 'wp_nether_scythe', name: '【粉】幽冥骨纹巨镰', weaponType: 'scythe', classId: 'castorice', allowedClasses: ['castorice'], isSignature: false, atk: 22, rarity: 4.5, theme: '#ff94c8' }
    ],

    /* 世界地图：平安地区 × 危险地下城（多房间） */
    stages: [
      {
        id: 'okhema_town',
        zone: 'safe',
        name: '奥赫玛街市 · 可走动平安主城',
        tag: '平安安全区 · 5 大交互 NPC',
        danger: '安全',
        rooms: 1,
        bg: 'okhema',
        fatigueCost: 0,
        photoCost: 0,
        desc: '【零消耗平安主城】自由漫步夕阳大理石广场，走近奥赫玛铁匠、奇美拉摊主、神兵祭坛、迷迷拍卖使与物资回收处直接交互！',
        rewards: '零消耗休整 · 广场 NPC 交互 · 右侧直通地下城'
      },
      {
        id: 'forest_gather',
        zone: 'safe',
        name: '哀丽秘榭 · 溪畔安全采集区',
        tag: '平安采集区 · 安娜 NPC',
        danger: '安全',
        rooms: 1,
        bg: 'safe_camp',
        fatigueCost: 8,
        photoCost: 5,
        desc: '阳光温暖的溪畔采集区！可找 NPC「安娜」领补给红药、采止血草、敲树根石缝爆粉色【黎明秘银】，还有 1 只无害小黑雾练手。',
        rewards: '止血红药 / 黑潮晶屑 / 概率粉光【黎明秘银】'
      },
      {
        id: 'dungeon_forest',
        zone: 'danger',
        name: '幽暗密林外围 · 巡逻道',
        tag: '危险地下城 · 普通 · 2 房',
        danger: '普通',
        rooms: 2,
        bg: 'forest',
        fatigueCost: 10,
        photoCost: 8,
        desc: '【2 房间推进】清理密林外围黑潮巡逻群，打通光门迎战第二房精英小队，适合练手熟悉浮空连招与破招！',
        rewards: '360~480 金币 + 5 晶屑 + 概率深渊挑战券'
      },
      {
        id: 'frontline',
        zone: 'danger',
        name: '奥赫玛前线废墟 · 破城防线',
        tag: '危险地下城 · 困难 · 3 房',
        danger: '困难',
        rooms: 3,
        bg: 'frontline',
        fatigueCost: 15,
        photoCost: 10,
        desc: '【3 房间推进】残破大理石城防！穿越前哨怪群与远程黑雾法阵，第 3 房击溃重甲先遣队，必掉深渊挑战券！',
        rewards: '580~740 金币 + 8 晶屑 + 必掉深渊挑战券×1'
      },
      {
        id: 'boss_armored',
        zone: 'danger',
        name: '裂甲黑潮据点 · 四人演兵团本',
        tag: '极危团本 · 2 房 · AI军阵',
        danger: '极危',
        rooms: 2,
        bg: 'frontline',
        bossBg: 'abyss',
        fatigueCost: 20,
        photoCost: 14,
        desc: '【2 房间团本】清完外围卫队后踏入深渊祭坛，与 3 名守备队友协同斩杀【裂甲重甲斧首领】！',
        rewards: '1050~1350 金币 + 14 晶屑 + 高概率粉矿/封装粉装'
      },
      {
        id: 'dungeon_abyss',
        zone: 'danger',
        name: '黑潮裂隙 · 极境深渊柱',
        tag: '极危深渊 · 砸柱闪光爆装',
        danger: '深渊',
        rooms: 1,
        bg: 'abyss',
        fatigueCost: 18,
        photoCost: 12,
        ticketCost: 1,
        desc: '【黑潮深渊柱】消耗 1 张深渊挑战券！轰碎紫黑深渊祭坛柱，击溃涌出的狂暴深渊守护者，必出冲天粉光与高爆率封装粉装！',
        rewards: '极高概率【封装粉装】+ 粉色【黎明秘银】+ 海量晶屑金币'
      }
    ],

    /* 拍卖行出售基准行价（全部严格低于寄售买入价，杜绝套利） */
    auctionPrices: {
      herb_hemostatic: { name: '止血草', base: 36, hawke: 12, unit: '株' },
      herb_wheat: { name: '黄金蜜麦', base: 48, hawke: 16, unit: '束' },
      herb_nightdew: { name: '夜露花', base: 68, hawke: 22, unit: '朵' },
      herb_starmoss: { name: '星辉苔', base: 86, hawke: 28, unit: '簇' },
      blacktide_shard: { name: '黑潮晶屑', base: 95, hawke: 30, unit: '枚' },
      abyss_core: { name: '深渊蚀核', base: 480, hawke: 140, unit: '枚' },
      abyss_ticket: { name: '深渊挑战券', base: 1100, hawke: 300, unit: '张' },
      dawn_mithril: { name: '粉色【黎明秘银】', base: 920, hawke: 320, unit: '块' }
    },

    /* 梦叶论坛预设剧情热帖 */
    presetPosts: [
      {
        id: 'p_ganyu',
        author: '月海亭夜班文书',
        region: '璃月',
        time: '更新日 · 酉时',
        body: '诚心请教诸位：方才初次十连，侥幸出了两柄【晨昏虹光杖】，不知直接叠炼至专精二稳妥，还是留作备用更佳？',
        likes: 412,
        replies: [
          { author: '石场采矿旅人', text: '？？？看这工整小楷还以为是个老实人，点进来直接捅我两刀？！' },
          { author: '某位路过金发旅人', text: '……千分之七十连双金还问留不留备用？来人，叉出去祭奥赫玛铁砧！' }
        ]
      },
      {
        id: 'p_venti',
        author: '风起地非酋骑士',
        region: '蒙德',
        time: '更新日 · 申时',
        body: '实测抽卡前千万别喊风神名号！！刚喊完巴巴托斯保佑，十连蹦出九把【破铁镐】！',
        likes: 289,
        replies: [
          { author: '卖唱不赊酒', text: '？手黑赖风神' },
          { author: '西风第三小队', text: '三楼这口吻怎么听着那么欠揍呢……' }
        ]
      },
      {
        id: 'p_anvil',
        author: '碎剑第九次的剑士',
        region: '璃月',
        time: '1 时辰前',
        body: '【附手绘：火柴人暴打奥赫玛铁匠】\n+10 冲 +11 连碎我三把剑，还天天弹字“火候差一点，下次一定成”，下次我把铁匠塞进炉子里！',
        likes: 356,
        doodleKind: 'stickman_anvil',
        replies: [
          { author: '爱吃蜜麦面包的桃子♪', text: '哎呀别气别气，奇美拉杂货摊有卖强化保护券哦♪（路过小声）' }
        ]
      },
      {
        id: 'p_okhema_guard',
        author: '前线守备队长',
        region: '奥赫玛',
        time: '2 时辰前',
        body: '黑潮重甲头目别一窝蜂乱撞！盯住它下沉的右肩，二段劈前记得拉开身位或跃起躲避地面震波，等它硬直再集火破甲！',
        likes: 198,
        replies: [
          { author: '城墙值守旅人', text: '照这法子打稳多了！刚才用幽冥花海减速后再闪避，轻松无伤过。' }
        ]
      },
      {
        id: 'p_stele12',
        author: '大巴扎考据茶客',
        region: '须弥',
        time: '半日前',
        body: '新开的第五席【冥镰使】帅呆了！不过大伙发现没有，进奥赫玛后再折返哀丽秘榭树屋还是空的，第十二席【？？？·岁月】也还是裂开的石碑……粉发姑娘到底去哪了？',
        likes: 521,
        replies: [
          { author: '荒崖匿名冥镰使', text: '哼，有失端庄……但骨龙确实不错。' }
        ]
      }
    ],

    /* 排行榜 & 公会预设 */
    leaderboard: [
      { name: '城郊演武老卒', cls: '负世剑士', score: 9850, tag: '千岩演兵营' },
      { name: '月海亭夜班文书', cls: '晨昏医师', score: 9420, tag: '璃月总务司' },
      { name: '荒崖匿名客', cls: '冥镰使', score: 9180, tag: '独行' },
      { name: '西风第三小队', cls: '门径祭司', score: 8640, tag: '西风骑士团' },
      { name: '晨昏守望者', cls: '负世剑士', score: 7820, tag: '逐火旅人会' },
      { name: '安娜', cls: '晨昏医师', score: 7150, tag: '蒙德互助坊' }
    ],

    /* 层岩茶棚歇脚随机偶遇（忠实还原 Ch 53–57，绝不超前剧透） */
    teaEvents: [
      {
        id: 'zhongli_tea',
        title: '玄金长袍的茶客',
        text: '角落那位穿玄金暗纹长袍的先生单沏了一壶雨前石茶，起身时摸遍袖袋和腰侧，手僵在半空。你顺手替他垫了 150 金币茶钱，他温和颔首：“有劳了。”——一阵带麦香的山风拂过，你行囊里多了 3 枚黑潮晶屑，叶片也暖融融的。',
        badge: 'tea_treat',
        delta: { coins: -150, shards: 3, photo: 25, fatigue: 20 }
      },
      {
        id: 'ronova_cliff',
        title: '荒崖上的“端庄”冥镰使',
        text: '你透过梦叶论坛的同城频道，撞见荒崖边一位匿名冥镰使正反复重播骨龙演示，嘴里冷哼着“有失端庄”，手却诚实地按下了确认传承，还顺手给你点了赞（收获 120 金币打赏）。',
        delta: { coins: 120, photo: 20, fatigue: 15 }
      },
      {
        id: 'aether_empty_pouch',
        title: '篝火旁的空钱袋',
        text: '荒野篝火旁，一位金发旅人吃满 160 抽大保底才捞出【负世黎明大剑】，拎起粗布钱袋倒抖了半天，沉默合叶：“……这游戏，真没意思。”旁边的黑衣剑士静静擦剑。你忍笑分享了一块干饼，获赠 1 枚黑潮晶屑。',
        delta: { shards: 1, photo: 20, fatigue: 15 }
      },
      {
        id: 'chensan_laozhou',
        title: '街角旅人的补给互助',
        text: '石棚下热火朝天，几名刚打穿黑潮重甲头目的旅人热情塞给你一包干粮与黑潮晶屑，顺带提醒你多晒晒叶片日光！',
        delta: { shards: 2, photo: 25, fatigue: 20 }
      }
    ]
  };
})();
