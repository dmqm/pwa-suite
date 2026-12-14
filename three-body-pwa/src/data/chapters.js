/**
 * 章节与场景内容：序章 + 五个纪元，共 6 章 16 个场景。
 * 叙事为原创概述与改写，只保留概念性名词，不复制原著段落。
 */

export const CHAPTERS = [
  {
    id: 'prologue',
    name: '序章 · 红岸往事',
    shortName: '红岸往事',
    period: '1969 — 1979',
    tagline: '人类第一次听见宇宙的回声',
    intro:
      '大兴安岭的雷达峰上，一座对外保密的监听站日复一日搜索着宇宙。某个深夜，一段来自半人马座方向的信号被记录下来。',
    scenes: [
      {
        id: 'p1-red-coast',
        title: '雷达峰上的信号',
        place: '红岸基地 · 大兴安岭',
        time: '1979 年 · 深夜',
        cutscene: 'red-coast',
        paragraphs: [
          '雷达峰上的红岸基地，对外是一座军事设施，对内是一只朝向宇宙的耳朵。八年来，它监听着背景噪声里所有可疑的窄带信号。',
          '这个深夜，监听屏上出现了一串规律的脉冲。它来自半人马座方向，距离地球 4.22 光年。解码后的内容很短，短到不需要第二遍就能记住。',
          '值班室里只有你一个人。信号还在重复，像是在等一个回答。',
        ],
        interaction: {
          type: 'text',
          prompt: '三体监听员发回的第一句话是什么？',
          answers: ['不要回答'],
          hint: '只有四个字。对方在警告人类：一旦回应，坐标就会暴露。',
          success:
            '你在值班日志里写下这句话，也写下了信号的方向与时间。人类与三体世界的第一次接触，就这样被一份手写记录固定下来。',
        },
        codex: ['red-coast', 'ye-wenjie', 'do-not-answer'],
      },
    ],
  },
  {
    id: 'crisis',
    name: '危机纪元',
    shortName: '危机纪元',
    period: '201X — 2208',
    tagline: '当敌人已经在路上',
    intro:
      '三体舰队的航向被确认，人类第一次知道末日有具体的时间。面壁计划、太空军与一场注定失败的舰队决战，都在这个纪元里发生。',
    scenes: [
      {
        id: 'c1-three-body-game',
        title: '乱纪元的太阳',
        place: '三体游戏 · 虚拟世界',
        time: '危机纪元元年',
        paragraphs: [
          '你戴上 V 装具，进入一款没有说明书的游戏。荒原中央立着巨大的单摆，远处的人群在乱纪元与恒纪元之间迁徙。',
          '这一次，地平线上升起三个太阳。岩石开始发红，空气像被点燃。系统提示：文明存续倒计时已经启动。',
          '你必须替这个文明做出第一个决定。',
        ],
        interaction: {
          type: 'choice',
          prompt: '乱纪元来临，三体人最先采取的行动是？',
          answer: 'dehydrate',
          options: [
            { id: 'dehydrate', label: '脱水，把身体变成一张皮' },
            {
              id: 'soak',
              label: '浸泡，让身体恢复人形',
              feedback: '浸泡需要稳定的水和温和的气候，乱纪元里这两样都不可靠。',
            },
            {
              id: 'bunker',
              label: '躲进地下城',
              feedback: '地下城能挡住严寒，却挡不住三日凌空的高温。',
            },
            {
              id: 'flee',
              label: '发射飞船逃向太空',
              feedback: '飞船不是每个普通人都能登上的。',
            },
          ],
          hint: '他们能把身体里的水分排干，变成一张可以卷起来的皮。',
          success:
            '平原上的人依次倒下，变成一张张干燥的皮，被卷起、收进仓库。三个太阳继续炙烤大地，文明暂时活了下来。',
        },
        codex: ['three-body-game', 'chaotic-stable-era', 'dehydration'],
      },
      {
        id: 'c2-guzheng',
        title: '运河上的琴弦',
        place: '巴拿马 · 盖拉德运河',
        time: '危机纪元 3 年',
        cutscene: 'guzheng',
        paragraphs: [
          '审判日号逆流而上。它是一艘普通的巨轮，船舱里却藏着地球三体组织最重要的东西。',
          '运河两岸，几根肉眼几乎看不见的细丝横在晨雾里，角度低而平，像一根等待被拨动的琴弦。',
          '行动指挥官在通讯里问你：我们到底要拿到什么？',
        ],
        interaction: {
          type: 'choice',
          prompt: '古筝行动真正的目标是什么？',
          answer: 'data',
          options: [
            {
              id: 'sink',
              label: '击沉审判日号',
              feedback: '击沉只会让船和证据一起沉进运河。',
            },
            { id: 'data', label: '夺取船载硬盘中的三体信息' },
            {
              id: 'capture',
              label: '活捉伊文斯',
              feedback: '伊文斯只是组织领袖，真正的情报在设备里。',
            },
            {
              id: 'destroy',
              label: '摧毁纳米丝',
              feedback: '纳米丝是行动手段，不是目标。',
            },
          ],
          hint: '船会沉，但比船更重要的是船上的数据。',
          success:
            '巨轮在无声中被切开，像一摞被推倒的纸。人类从残骸里取出了硬盘，也第一次读到了三体世界发来的完整信息。',
        },
        codex: ['guzheng-operation', 'judgment-day', 'nano-material'],
      },
      {
        id: 'c3-wallfacer',
        title: '四个不被看穿的人',
        place: '联合国 · 纽约',
        time: '危机纪元 3 年',
        paragraphs: [
          '智子可以看见人类的一切，监听每一句话、每一条电波。只有人的思维，是它读不到的深渊。',
          '于是人类选出了四位面壁者，允许他们不解释地调动资源，把真实计划藏在心里。',
          '其中一位面壁者，在雪地上写下一串公式，然后向宇宙广播了一颗恒星的坐标。',
        ],
        interaction: {
          type: 'choice',
          prompt: '罗辑的「咒语」实验是什么？',
          answer: 'broadcast',
          options: [
            { id: 'broadcast', label: '向宇宙广播一颗恒星的坐标' },
            {
              id: 'bomb',
              label: '用核弹摧毁智子',
              feedback: '智子是微观粒子，核弹无法覆盖。',
            },
            {
              id: 'transparent',
              label: '让全人类思维透明',
              feedback: '那等于把最后的秘密交给智子。',
            },
            {
              id: 'elevator',
              label: '建造太空电梯',
              feedback: '太空电梯是工程计划，与诅咒无关。',
            },
          ],
          hint: '他在雪地上画出的公式，指向一颗编号 187J3X1 的恒星。',
          success:
            '广播发出的那一刻，没有人相信一颗遥远恒星会因此消失。罗辑只是平静地说：等着看。',
        },
        codex: ['wallfacer-plan', 'luo-ji', 'dark-forest-law'],
      },
      {
        id: 'c4-droplet',
        title: '水滴',
        place: '太阳系边缘 · 联合舰队阵列',
        time: '危机纪元 208 年',
        cutscene: 'doomsday',
        paragraphs: [
          '两千艘恒星级战舰排成阵列，等待一个只有卡车大小的探测器。它表面光滑得像一滴水银，没有武器，也没有减速。',
          '舰队通讯频道里，有人把它称作「和平的礼物」。也有人悄悄让自己的战舰灌满深海液。',
          '接触前最后一刻，你所在的指挥屏上跳出一串异常的加速度曲线。',
        ],
        interaction: {
          type: 'choice',
          prompt: '哪艘战舰因提前进入「深海状态」躲过了水滴？',
          answer: 'blue',
          options: [
            { id: 'blue', label: '蓝色空间号' },
            {
              id: 'natural',
              label: '自然选择号',
              feedback: '自然选择号在更早之前就已离开舰队。',
            },
            {
              id: 'quantum',
              label: '量子号',
              feedback: '量子号没有来得及进入深海状态。',
            },
            {
              id: 'bronze',
              label: '青铜时代号',
              feedback: '青铜时代号幸存是因为它在远处巡逻，不是因为深海状态。',
            },
          ],
          hint: '章北海在战前反复强调过：先让战舰灌满深海液，再谈胜负。',
          success:
            '水滴穿过阵列，像穿过一张纸。两千艘战舰在几分钟内熄灭，只有少数几艘逃向深空。你记住了那个提前灌满深海液的舰名。',
        },
        codex: ['droplet', 'doomsday-battle', 'zhang-beihai'],
      },
    ],
  },
  {
    id: 'deterrence',
    name: '威慑纪元',
    shortName: '威慑纪元',
    period: '2208 — 2270',
    tagline: '用同归于尽换来的和平',
    intro:
      '罗辑把整个三体世界按在赌桌上。半个世纪里，人类享受着从未有过的和平，也把命运交给了一个人手里的开关。',
    scenes: [
      {
        id: 'd1-spell',
        title: '迟到的回信',
        place: '深空观测站',
        time: '威慑纪元初年',
        paragraphs: [
          '多年以后，观测站收到一条迟到的消息：187J3X1 消失了。',
          '没有爆炸，没有残骸，只有一道近乎光速的痕迹穿过恒星，然后一切归于安静。',
          '控制室里没有人说话。人类第一次直观地看见，宇宙对暴露者的回应可以如此简单。',
        ],
        interaction: {
          type: 'choice',
          prompt: '摧毁 187J3X1 的是什么？',
          answer: 'photoid',
          options: [
            { id: 'photoid', label: '光粒' },
            {
              id: 'foil',
              label: '二向箔',
              feedback: '二向箔会让空间二维化，而不是抹掉一颗恒星。',
            },
            {
              id: 'droplet',
              label: '水滴',
              feedback: '水滴是探测器，无法摧毁恒星。',
            },
            {
              id: 'blackhole',
              label: '黑洞',
              feedback: '观测中没有黑洞形成的迹象。',
            },
          ],
          hint: '它小得几乎无法观测，却携带了恒星质量级别的能量。',
          success:
            '你把这颗恒星的编号写进报告。黑暗森林法则不再只是罗辑的猜想，而是一次可以被观测验证的处决。',
        },
        codex: ['spell', 'star-187j3x1', 'photoid'],
      },
      {
        id: 'd2-deterrence',
        title: '执剑人的筹码',
        place: '地下威慑控制中心',
        time: '威慑纪元',
        paragraphs: [
          '罗辑没有军队，也没有超级武器。他只有一条随时可以启动的广播链路。',
          '只要按下开关，三体世界的坐标就会暴露给整个宇宙。三体舰队因此停在太阳系外，半个世纪没有前进。',
          '一位年轻军官问你：我们凭什么相信这套威慑有效？',
        ],
        interaction: {
          type: 'choice',
          prompt: '黑暗森林威慑的核心筹码是什么？',
          answer: 'antenna',
          options: [
            { id: 'antenna', label: '向宇宙广播三体坐标的引力波发射系统' },
            {
              id: 'nukes',
              label: '太阳轨道上的核弹链',
              feedback: '核弹只能威慑人类自己。',
            },
            {
              id: 'sophon',
              label: '智子封锁',
              feedback: '智子是三体世界的工具，不是人类的筹码。',
            },
            {
              id: 'speed',
              label: '光速飞船',
              feedback: '威慑纪元还没有可用的光速飞船。',
            },
          ],
          hint: '真正的武器不是爆炸，而是暴露。',
          success:
            '你在值班表上签下名字。威慑不是和平，而是两个文明同时把手指放在扳机上。',
        },
        codex: ['dark-forest-deterrence', 'gravitational-antenna'],
      },
      {
        id: 'd3-swordholder',
        title: '交接',
        place: '威慑控制中心',
        time: '威慑纪元末期',
        paragraphs: [
          '罗辑老了。执剑人的权柄被交给一个更温和的人。',
          '她接过开关的那一刻，三体世界的舰队开始转向。监测屏上的光点缓慢却坚定地压向太阳系。',
          '控制室里有人低声问：她真的会按下去吗？',
        ],
        interaction: {
          type: 'choice',
          prompt: '程心接任执剑人后发生了什么？',
          answer: 'drop',
          options: [
            { id: 'drop', label: '威慑度骤降，三体世界发动攻击' },
            {
              id: 'retreat',
              label: '三体世界主动撤退',
              feedback: '事实正好相反。',
            },
            {
              id: 'rise',
              label: '威慑度上升',
              feedback: '新执剑人的威慑度远低于罗辑。',
            },
            {
              id: 'treaty',
              label: '双方签订和约',
              feedback: '三体世界没有谈判的打算。',
            },
          ],
          hint: '威慑不是善意，而是让对手相信你真的会按下按钮。',
          success:
            '警报响起时，你终于明白：执剑人交出的不是权力，而是人类最后的底牌。',
        },
        codex: ['swordholder', 'cheng-xin', 'deterrence-value'],
      },
    ],
  },
  {
    id: 'broadcast',
    name: '广播纪元',
    shortName: '广播纪元',
    period: '2270 — 2332',
    tagline: '坐标一旦说出，就再也收不回',
    intro:
      '三体坐标被广播，三体星系在光粒中熄灭。人类终于相信黑暗森林，却只剩下掩体与逃亡两种选择。',
    scenes: [
      {
        id: 'b1-broadcast',
        title: '黑暗里的广播',
        place: '太阳系外 · 万有引力号',
        time: '广播纪元',
        paragraphs: [
          '万有引力号在黑暗里航行，舰上的引力波天线像一只沉默的眼睛。',
          '另一艘逃逸战舰靠了过来。两艘船的人在气闸里对视，没有人先开口。',
          '广播按钮就在控制台上。按下它，三体世界的坐标会被整个宇宙听见。',
        ],
        interaction: {
          type: 'choice',
          prompt: '三体坐标最终由谁广播？',
          answer: 'blue',
          options: [
            { id: 'blue', label: '蓝色空间号船员夺取万有引力号后广播' },
            {
              id: 'luoji',
              label: '罗辑',
              feedback: '罗辑在威慑纪元已经交出执剑人身份。',
            },
            {
              id: 'chengxin',
              label: '程心',
              feedback: '程心没有执行这次广播。',
            },
            {
              id: 'un',
              label: '联合国',
              feedback: '联合国早已失去对深空舰队的控制。',
            },
          ],
          hint: '两艘逃逸的战舰在太阳系外相遇，后来者接管了前者。',
          success:
            '天线启动的瞬间，舰体轻轻震动。几光年外，三体星系的命运被写进了一条无法撤回的电波。',
        },
        codex: ['gravity-ship', 'gravitational-broadcast', 'dark-forest-strike'],
      },
      {
        id: 'b2-fairy-tales',
        title: '深水王子的画笔',
        place: '情报分析室',
        time: '广播纪元',
        paragraphs: [
          '云天明从三体舰队发回三个童话。故事里有会画画的公主、无故事王国和深水王子。',
          '每一句话都可能是被智子允许通过的密语。分析员把童话拆成词，再拼回句子，寻找藏在隐喻里的技术。',
          '故事里，公主的画笔在船帆后面画出一串肥皂泡。船没有帆，却开始移动。',
        ],
        interaction: {
          type: 'choice',
          prompt: '三个童话里隐藏的关键技术是？',
          answer: 'curvature',
          options: [
            { id: 'curvature', label: '曲率驱动' },
            {
              id: 'mindseal',
              label: '思想钢印',
              feedback: '思想钢印是面壁计划时期的技术。',
            },
            {
              id: 'elevator',
              label: '太空电梯',
              feedback: '太空电梯与童话里的船无关。',
            },
            {
              id: 'shield',
              label: '智子屏蔽',
              feedback: '童话没有提到屏蔽智子的方法。',
            },
          ],
          hint: '公主的画笔能让船帆后面出现肥皂泡一样的尾迹。',
          success:
            '分析组在报告上写下「曲率驱动」。人类终于知道，逃出太阳系的钥匙一直藏在一个讲故事的人手里。',
        },
        codex: ['yun-tianming', 'three-fairy-tales', 'curvature-drive'],
      },
      {
        id: 'b3-bunker',
        title: '巨行星的背面',
        place: '联合国 · 掩体计划听证会',
        time: '广播纪元',
        paragraphs: [
          '三体星系毁灭后，人类终于相信黑暗森林打击会来。',
          '主流方案不是逃离太阳系，而是把城市建到巨行星的背面，用行星本身挡住打击。',
          '听证会上，有人问：如果打击来自更高维度呢？会场沉默了很长时间。',
        ],
        interaction: {
          type: 'choice',
          prompt: '掩体计划的核心是什么？',
          answer: 'shadow',
          options: [
            { id: 'shadow', label: '在巨行星背后建造太空城' },
            {
              id: 'lightspeed',
              label: '建造光速飞船',
              feedback: '光速飞船是少数派方案，不是掩体计划。',
            },
            {
              id: 'dig',
              label: '挖空地球',
              feedback: '地下同样挡不住降维打击。',
            },
            {
              id: 'surrender',
              label: '向三体投降',
              feedback: '三体世界已经自顾不暇。',
            },
          ],
          hint: '木星、土星、天王星、海王星，四颗巨行星的背面。',
          success:
            '太空城在巨行星的阴影里一座座建成。人类把最后的安全感交给了四颗行星的背面。',
        },
        codex: ['bunker-plan', 'space-city'],
      },
    ],
  },
  {
    id: 'bunker',
    name: '掩体纪元',
    shortName: '掩体纪元',
    period: '2333 — 2400',
    tagline: '躲进巨行星的阴影',
    intro:
      '太空城在巨行星背后建成，人类以为找到了安全的角落。直到一片透明的小纸片飘进太阳系。',
    scenes: [
      {
        id: 'y1-foil',
        title: '透明的小纸片',
        place: '太阳系边缘',
        time: '掩体纪元',
        cutscene: 'flattening',
        paragraphs: [
          '一片透明的小纸片飘向太阳系。它没有质量，也没有速度，只是安静地展开。',
          '然后，空间开始向它跌落。远处的星光被拉长、压扁，像一幅正在被摊开的画。',
          '警报传遍所有太空城：这不是撞击，这是维度本身在改变。',
        ],
        interaction: {
          type: 'choice',
          prompt: '二向箔的作用是什么？',
          answer: 'flatten',
          options: [
            { id: 'flatten', label: '把三维空间降为二维' },
            {
              id: 'energy',
              label: '把物质转化为能量',
              feedback: '二向箔不释放能量，它改变空间维度。',
            },
            {
              id: 'freeze',
              label: '冻结时间',
              feedback: '时间没有被冻结，空间在跌落。',
            },
            {
              id: 'blackhole',
              label: '制造黑洞',
              feedback: '观测不到黑洞吸积。',
            },
          ],
          hint: '一切都会变成一幅画，连光也逃不出画框。',
          success:
            '你看着舷窗外的星空一点点变薄。二维化的边界正在以光速扩张，太阳系没有地方可以躲。',
        },
        codex: ['dual-vector-foil', 'dimension-strike', 'singer'],
      },
      {
        id: 'y2-flattened',
        title: '冥王星的守望者',
        place: '冥王星 · 地球文明博物馆',
        time: '掩体纪元',
        paragraphs: [
          '冥王星上，罗辑守着一座地球文明博物馆。远处，太阳系正在变成一张无限展开的平面。',
          '他见过红岸、面壁计划、黑暗森林威慑，也见过人类一次次把希望押在错误的地方。',
          '光速飞船是唯一能驶出画框的船。可它来得太晚了。',
        ],
        interaction: {
          type: 'choice',
          prompt: '为什么只有光速飞船能逃过二维化？',
          answer: 'speed',
          options: [
            { id: 'speed', label: '只有接近光速才能驶出二维化边界' },
            {
              id: 'stealth',
              label: '光速飞船可以隐身',
              feedback: '隐身对二维化没有意义。',
            },
            {
              id: 'planets',
              label: '二维化只影响行星',
              feedback: '二维化会吞掉整个空间。',
            },
            {
              id: 'reverse',
              label: '曲率驱动能逆转降维',
              feedback: '曲率驱动只能前进，不能逆转降维。',
            },
          ],
          hint: '二维化的边界以光速扩张。',
          success:
            '你登上最后一艘飞船。回望时，冥王星和太阳一起被压进那幅不断展开的画里。',
        },
        codex: ['solar-system-flattened', 'pluto', 'light-speed-ship'],
      },
      {
        id: 'y3-ring-city',
        title: '失去兽性',
        place: '星环城',
        time: '掩体纪元',
        paragraphs: [
          '维德要在星环城造光速飞船。程心站在他面前，要求停止这项可能引发战争的研究。',
          '维德看着她，提醒她：失去人性会失去很多，失去兽性则会失去一切。',
          '星环城的灯光在两人之间亮着。人类最后一次大规模建造光速飞船的机会，就停在这一刻。',
        ],
        interaction: {
          type: 'choice',
          prompt: '程心最终的选择是？',
          answer: 'stop',
          options: [
            { id: 'stop', label: '要求停止光速飞船研究' },
            {
              id: 'support',
              label: '全力支持维德',
              feedback: '与原著走向相反。',
            },
            {
              id: 'flee',
              label: '独自逃离太阳系',
              feedback: '程心没有独自逃离。',
            },
            {
              id: 'broadcast',
              label: '广播三体坐标',
              feedback: '三体坐标早已被广播。',
            },
          ],
          hint: '她选择了她认为更「人」的那条路。',
          success:
            '星环城的光速飞船计划被叫停。许多年后你会想起这一刻，却分不清那是仁慈还是代价。',
        },
        codex: ['wei-de', 'ring-city'],
      },
    ],
  },
  {
    id: 'galaxy',
    name: '银河纪元',
    shortName: '银河纪元',
    period: '2273 — 宇宙尽头',
    tagline: '在宇宙的尽头，做一个选择',
    intro:
      '太阳系成为一幅二维的画。幸存者穿过死线，进入一个编号 647 的小宇宙，听见归零者的广播。',
    scenes: [
      {
        id: 'g1-647',
        title: '门牌上的数字',
        place: '647 号宇宙',
        time: '银河纪元',
        paragraphs: [
          '程心和关一帆穿过死线，降落在一个小宇宙里。这里有草地、房子和永远温和的光，像宇宙尽头的一座农庄。',
          '房子的门牌上只有三个数字，没有名字，也没有坐标。',
          '关一帆说，每一个小宇宙都是从大宇宙里带走的质量。门牌号，就是它在大宇宙里的编号。',
        ],
        interaction: {
          type: 'number',
          prompt: '这个小宇宙的编号是多少？',
          answer: 647,
          tolerance: 0,
          hint: '门牌上只有三个数字。',
          success: '你把编号记进档案。647 号宇宙，宇宙尽头的一处田园。',
        },
        codex: ['universe-647', 'guan-yifan'],
      },
      {
        id: 'g2-zero',
        title: '归零者的广播',
        place: '647 号宇宙',
        time: '宇宙尽头',
        paragraphs: [
          '宇宙的膨胀正在把一切撕开。归零者向所有小宇宙发出广播，请求归还从大宇宙带走的质量。',
          '广播里没有威胁，也没有承诺，只有一个简单的判断：只有归还，宇宙才可能重新坍缩、重启。',
          '程心看着窗外的草地。她知道，交出去的东西可能再也拿不回来。',
        ],
        interaction: {
          type: 'choice',
          prompt: '归零者的呼吁是什么？',
          answer: 'return',
          options: [
            { id: 'return', label: '归还小宇宙的质量，让宇宙重启' },
            {
              id: 'build',
              label: '建造更多小宇宙',
              feedback: '那只会让宇宙膨胀得更快。',
            },
            {
              id: 'broadcast',
              label: '向黑暗森林广播',
              feedback: '广播坐标只会招来打击。',
            },
            {
              id: 'escape',
              label: '逃离本宇宙',
              feedback: '没有宇宙之外的去处。',
            },
          ],
          hint: '他们不要战争，只要质量。',
          success:
            '你合上档案。宇宙会不会重启，没有人知道；但归还质量，是这些幸存者最后能做的一件事。',
        },
        codex: ['zeroer', 'universe-zero'],
      },
    ],
  },
];

/** 场景平铺，附带所属章节信息 */
export const SCENES = CHAPTERS.flatMap((chapter) =>
  chapter.scenes.map((scene, index) => ({
    ...scene,
    chapterId: chapter.id,
    chapterName: chapter.name,
    chapterShortName: chapter.shortName,
    index,
    total: chapter.scenes.length,
  }))
);

export const SCENES_BY_ID = new Map(SCENES.map((scene) => [scene.id, scene]));

export const CHAPTERS_BY_ID = new Map(CHAPTERS.map((chapter) => [chapter.id, chapter]));

/** 档案 → 来源场景/章节，用于图鉴详情 */
export const CODEX_SOURCE = new Map();
for (const scene of SCENES) {
  for (const codexId of scene.codex) {
    if (!CODEX_SOURCE.has(codexId)) {
      CODEX_SOURCE.set(codexId, {
        sceneId: scene.id,
        chapterId: scene.chapterId,
        chapterName: scene.chapterName,
      });
    }
  }
}
