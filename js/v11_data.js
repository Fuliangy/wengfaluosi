/* 《翁法罗斯战记 1.1 · 三国首更》核心配置数据 */
(function () {
  'use strict';
  var VG = (window.VG = window.VG || {});

  VG.v11Data = {
    version: '1.1.5',
    versionName: '1.1.5 三国烟火 · 彩蛋与手感升级',
    updateNotes: [
      '【新职业实装】第五席「冥镰使（极境演示：遐蝶）」开放，配像素/高清双立绘与骸骨巨龙冥火演示。',
      '【专武局内全特效】五把五星专武均实装局内专属光效（黎明光柱 / 小伊卡飞马 / 星轨解析环 / 百界星门 / 骸骨龙翼）。',
      '【战斗手感升级】新增连击 COMBO 计数、黑潮重甲头目 50% 血量二阶段狂暴与快捷喝红药。',
      '【三国烟火彩蛋】新增「层岩茶棚歇脚」偶遇事件（玄金长袍茶客/荒崖冥镰使/空钱袋旅人）、拍卖行「擒奸霍克」与「3000 摩拉拓印新叶」。',
      '【流星十连演出】逐火神兵祈愿新增流星划屏金紫光效，0.7% 出率、80/160 保底、专精五差距不足两成。',
      '【奥赫玛完整闭环】工坊铁砧（+10 以上碎武）、奇美拉杂货摊、拍卖行（5% 税）与手写涂鸦「梦叶论坛」全面就绪。'
    ],
    borderWarning: '您所在的区域暂不支持接引服务，请返回须弥、璃月、蒙德境内重试♪',

    /* 五大职业专武（5★） */
    sigWeapons: [
      {
        id: 'w_phainon', classId: 'phainon', name: '负世黎明大剑', rarity: 5,
        atk: 26, theme: '#F5C451',
        fxDesc: '局内挥剑附带金色黎明剑弧，重击触发太阳碎芒。',
        lore: '白发剑士高举巨剑引落黎明时的记忆凝形。'
      },
      {
        id: 'w_hyacine', classId: 'hyacine', name: '晨昏虹光杖', rarity: 5,
        atk: 24, theme: '#F48FB1',
        fxDesc: '局内施放治疗或虹光骤雨时，身畔浮现圆肚皮小飞马「小伊卡」虚影！',
        lore: '七彩光雨落在残破战场，连最疲惫的文书也忍不住多看两眼。'
      },
      {
        id: 'w_anaxa', classId: 'anaxa', name: '理性星轨魔导铳', rarity: 5,
        atk: 25, theme: '#4DD0E1',
        fxDesc: '弹射魔导阵附带青蓝星轨解析环，破防暴击光效增强。',
        lore: '须弥学者梦寐以求的魔导杰作，弹道精确到毫厘。'
      },
      {
        id: 'w_tribbie', classId: 'tribbie', name: '百界星辉门铃', rarity: 5,
        atk: 24, theme: '#FF7043',
        fxDesc: '百界折跃与门扉星火附带红金星门涟漪，移速光环强化。',
        lore: '摇动间似有百座门扉齐鸣，星火自天穹倾泻。'
      },
      {
        id: 'w_castorice', classId: 'castorice', name: '幽冥龙息巨镰', rarity: 5,
        atk: 27, theme: '#B388FF',
        fxDesc: '释放技能时唤出紫黑冥花与骸骨龙翼虚影，挥镰拖曳幽冥残光。',
        lore: '连某位高天看守都在云崖上反复看了两遍的端庄（划掉）死境巨镰。'
      }
    ],

    /* 4★ / 3★ 祈愿陪跑池（含蒙德破铁镐名梗） */
    pool4: [
      { id: 'w4_dawn', name: '奥赫玛精钢重剑', rarity: 4, coinsBack: 120 },
      { id: 'w4_staff', name: '晨露微光木杖', rarity: 4, coinsBack: 120 },
      { id: 'w4_gun', name: '教令院黄铜魔铳', rarity: 4, coinsBack: 120 },
      { id: 'w4_scythe', name: '冥河铁骨镰', rarity: 4, coinsBack: 120 }
    ],
    pool3: [
      { id: 'w3_pick', name: '破铁镐', rarity: 3, coinsBack: 35 },
      { id: 'w3_stick', name: '防身木棍', rarity: 3, coinsBack: 35 },
      { id: 'w3_blade', name: '生锈短剑', rarity: 3, coinsBack: 35 },
      { id: 'w3_shard', name: '碎裂黑潮石', rarity: 3, coinsBack: 40 }
    ],

    /* 奇美拉杂货摊商品 */
    shopItems: [
      { id: 'red_potion', name: '止血红药', icon: '🧪', price: 60, desc: '战斗中或战前补血（自动生效/回复生命），亦可在拍卖行流转。' },
      { id: 'honey_fatigue', name: '蜜麦疲劳药', icon: '🍯', price: 180, desc: '立即恢复 35% 每日疲劳值，哀丽秘榭麦香特酿。' },
      { id: 'revive_coin', name: '逐火复活币', icon: '🪙', price: 150, desc: '高难首领战阵亡时原地满血再起，免去重开之苦。' },
      { id: 'protect_charm', name: '强化保护符', icon: '🛡', price: 480, desc: '奥赫玛铁砧 +10 以上强化失败时保护武器不碎（消耗 1 张）。' },
      { id: 'blacktide_shard', name: '黑潮晶屑 ×5', icon: '💎', price: 220, qty: 5, matId: 'blacktide_shard', desc: '奥赫玛铁砧强化必备耗材，平民刷图大宗产出。' }
    ],

    /* 三大出征关卡 */
    stages: [
      {
        id: 'forest_gather',
        name: '安全林地 · 采药挖矿',
        tag: '低危搬砖 · 安娜同款',
        fatigueCost: 10,
        photoCost: 6,
        desc: '避开黑雾核心区，在林间采止血草熬红药、敲树根石缝挖黑潮晶屑，极低概率闪出粉色【黎明秘银】！',
        rewards: '止血红药 / 黑潮晶屑 / 概率粉光【黎明秘银】'
      },
      {
        id: 'frontline',
        name: '黑潮前线 · 通道清剿',
        tag: '常规刷图 · 稳赚金币',
        fatigueCost: 15,
        photoCost: 10,
        desc: '迎战两波 5 只黑潮侵蚀怪，稳定收获奥赫玛金币与黑潮晶屑，用来攒抽卡或冲铁砧。',
        rewards: '420~560 奥赫玛金币 + 5~8 黑潮晶屑'
      },
      {
        id: 'boss_armored',
        name: '前线演兵 · 黑潮重甲头目',
        tag: '高难首领 · 四人军阵',
        fatigueCost: 20,
        photoCost: 14,
        desc: '老秦千岩军阵同款！系统配齐 3 名 AI 队友近距共鸣，支持「换防 / 补盾 / 集火」指令，斩杀重甲斧首领！',
        rewards: '900~1200 奥赫玛金币 + 12 黑潮晶屑 + 高概率粉矿'
      }
    ],

    /* 拍卖行基准行价 */
    auctionPrices: {
      red_potion: { name: '止血红药', base: 72, hawke: 30, unit: '瓶' },
      blacktide_shard: { name: '黑潮晶屑', base: 52, hawke: 20, unit: '枚' },
      dawn_mithril: { name: '粉色【黎明秘银】', base: 1850, hawke: 320, unit: '块' }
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
          { author: '层岩矿工老周', text: '？？？看这工整小楷还以为是个老实人，点进来直接捅我两刀？！' },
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
          { author: '爱吃蜜麦面包的桃子♪', text: '哎呀别气别气，奇美拉杂货摊有卖强化保护符哦♪（路过小声）' }
        ]
      },
      {
        id: 'p_laoqin',
        author: '城郊演武老卒',
        region: '璃月',
        time: '2 时辰前',
        body: '黑潮重甲头目别一窝蜂乱撞！盯住它下沉的右肩，二段劈前喊「换防」让前排吃刀，「补盾」跟上，远程盯抬手打断黑雾，稳过！',
        likes: 198,
        replies: [
          { author: '陈三', text: '秦什长威武！照这口令我们茶棚四人一次就过了！' }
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
      { name: '陈三', cls: '负世剑士', score: 7820, tag: '层岩茶棚会' },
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
        title: '陈三与老周的茶棚演兵',
        text: '层岩芦席茶棚里热火朝天，陈三和老周刚跟着秦什长打穿黑潮重甲头目，热情塞给你一瓶熬好的【止血红药】，顺带帮你晒足了叶片日光！',
        delta: { potions: 1, photo: 25, fatigue: 20 }
      }
    ]
  };
})();
