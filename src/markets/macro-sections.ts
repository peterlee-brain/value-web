import {
  formatMacro,
  macroLatest,
  macroRows,
  macroQuarters,
  type MacroPoint,
} from './macro-data'
import type { MacroSeriesSpec } from './macro-chart'
export type ChartSpec = {
  title: string
  note?: string
  rows: MacroPoint[]
  xKey?: string
  reference?: number
  series: MacroSeriesSpec[]
}

export const sections: Array<{
  id: string
  title: string
  note: string
  charts: ChartSpec[]
}> = [
  {
    id: 'macro-erp',
    title: '股债利差',
    note: '股票盈利收益率减国债收益率。利差越高，股票相对债券越便宜。',
    charts: [
      {
        title: '沪深300股债利差',
        note: `盈利收益率 ${formatMacro(macroLatest('csiEy'), 2, '%')} 减 10 年国债 ${formatMacro(macroLatest('cn10'), 2, '%')}，对应市盈率约 ${formatMacro(100 / macroLatest('csiEy'), 1)} 倍。虚线是这三年示例的均值。`,
        rows: macroRows,
        series: [
          {
            key: 'csiErp',
            name: '股债利差',
            tone: 'steel',
            unit: '%',
            digits: 2,
          },
          {
            key: 'csiErpMean',
            name: '三年均值',
            tone: 'gold',
            unit: '%',
            digits: 2,
            dashed: true,
            percentile: false,
          },
        ],
      },
      {
        title: '标普500股债利差',
        note: `盈利收益率 ${formatMacro(macroLatest('usEy'), 2, '%')} 减 10 年美债 ${formatMacro(macroLatest('us10'), 2, '%')}，对应市盈率约 ${formatMacro(100 / macroLatest('usEy'), 1)} 倍。虚线是这三年示例的均值。`,
        rows: macroRows,
        series: [
          {
            key: 'usErp',
            name: '股债利差',
            tone: 'steel',
            unit: '%',
            digits: 2,
          },
          {
            key: 'usErpMean',
            name: '三年均值',
            tone: 'gold',
            unit: '%',
            digits: 2,
            dashed: true,
            percentile: false,
          },
        ],
      },
    ],
  },
  {
    id: 'macro-liquidity',
    title: '流动性',
    note: '政策利率、社融和美元流动性。风险资产通常先跟着这一组走。',
    charts: [
      {
        title: '中国政策利率',
        rows: macroRows,
        series: [
          {
            key: 'repo',
            name: '7天逆回购',
            tone: 'steel',
            unit: '%',
            digits: 2,
          },
          { key: 'lpr1', name: '1年LPR', tone: 'gold', unit: '%', digits: 2 },
          { key: 'lpr5', name: '5年LPR', tone: 'green', unit: '%', digits: 2 },
        ],
      },
      {
        title: '存款准备金率',
        rows: macroRows,
        series: [
          {
            key: 'rrr',
            name: '存款准备金率',
            tone: 'plum',
            unit: '%',
            digits: 2,
          },
        ],
      },
      {
        title: '货币与信用',
        rows: macroRows,
        series: [
          { key: 'm2', name: 'M2同比', tone: 'steel', unit: '%', digits: 1 },
          {
            key: 'sfStock',
            name: '社融存量同比',
            tone: 'gold',
            unit: '%',
            digits: 1,
          },
          {
            key: 'creditImpulse',
            name: '信贷脉冲',
            tone: 'green',
            unit: '个百分点',
            digits: 1,
            axis: 'right',
          },
        ],
      },
      {
        title: '社融当月增量',
        rows: macroRows,
        series: [
          {
            key: 'sfFlow',
            name: '社融增量',
            tone: 'steel',
            unit: '万亿元',
            digits: 2,
            kind: 'bar',
            percentile: false,
          },
        ],
      },
      {
        title: '美联储账户',
        rows: macroRows,
        series: [
          {
            key: 'fedBs',
            name: '资产负债表',
            tone: 'steel',
            unit: '万亿美元',
            digits: 2,
          },
          {
            key: 'tga',
            name: '财政部一般账户',
            tone: 'gold',
            unit: '十亿美元',
            digits: 0,
            axis: 'right',
          },
          {
            key: 'rrp',
            name: '隔夜逆回购',
            tone: 'green',
            unit: '十亿美元',
            digits: 0,
            axis: 'right',
          },
        ],
      },
      {
        title: '净流动性',
        note: '净流动性 = 美联储资产 − 财政部一般账户 − 隔夜逆回购。',
        rows: macroRows,
        series: [
          {
            key: 'fedFunds',
            name: '联邦基金利率',
            tone: 'steel',
            unit: '%',
            digits: 2,
          },
          {
            key: 'netLiq',
            name: '净流动性',
            tone: 'gold',
            unit: '十亿美元',
            digits: 0,
            axis: 'right',
          },
        ],
      },
      {
        title: '央行资产',
        note: '起点设为 100。主要央行合计是示例指数。',
        rows: macroRows,
        series: [
          {
            key: 'fedIdx',
            name: '美联储资产',
            tone: 'steel',
            unit: '',
            digits: 1,
          },
          {
            key: 'cbIdx',
            name: '主要央行合计',
            tone: 'gold',
            unit: '',
            digits: 1,
          },
        ],
      },
    ],
  },
  {
    id: 'macro-growth',
    title: '增长',
    note: '景气和实物量。看连续几个月的方向。',
    charts: [
      {
        title: '中国 PMI',
        note: '虚线是荣枯线。',
        rows: macroRows,
        reference: 50,
        series: [
          {
            key: 'pmi',
            name: '官方制造业',
            tone: 'steel',
            unit: '',
            digits: 1,
          },
          {
            key: 'pmiNon',
            name: '官方非制造业',
            tone: 'gold',
            unit: '',
            digits: 1,
          },
          {
            key: 'caixin',
            name: '财新制造业',
            tone: 'green',
            unit: '',
            digits: 1,
          },
        ],
      },
      {
        title: '美国景气',
        note: '虚线是荣枯线，只对照左边的 ISM。',
        rows: macroRows,
        reference: 50,
        series: [
          {
            key: 'ism',
            name: 'ISM 制造业',
            tone: 'steel',
            unit: '',
            digits: 1,
          },
          {
            key: 'ismSvc',
            name: 'ISM 服务业',
            tone: 'gold',
            unit: '',
            digits: 1,
          },
          {
            key: 'retailUs',
            name: '零售销售同比',
            tone: 'green',
            unit: '%',
            digits: 1,
            axis: 'right',
          },
        ],
      },
      {
        title: '中国实物量',
        rows: macroRows,
        series: [
          {
            key: 'ip',
            name: '工业增加值',
            tone: 'steel',
            unit: '%',
            digits: 1,
          },
          { key: 'retail', name: '社零', tone: 'gold', unit: '%', digits: 1 },
          { key: 'exports', name: '出口', tone: 'green', unit: '%', digits: 1 },
          {
            key: 'fai',
            name: '固定资产投资',
            tone: 'plum',
            unit: '%',
            digits: 1,
          },
        ],
      },
      {
        title: 'GDP 同比',
        rows: macroQuarters,
        xKey: 'quarter',
        series: [
          {
            key: 'cnGdp',
            name: '中国',
            tone: 'steel',
            unit: '%',
            digits: 1,
            kind: 'bar',
          },
          {
            key: 'usGdp',
            name: '美国',
            tone: 'gold',
            unit: '%',
            digits: 1,
            kind: 'bar',
          },
        ],
      },
      {
        title: '美国就业',
        rows: macroRows,
        series: [
          {
            key: 'nfp',
            name: '非农新增',
            tone: 'steel',
            unit: '千人',
            digits: 0,
            kind: 'bar',
            percentile: false,
          },
          {
            key: 'claims',
            name: '初请失业金',
            tone: 'gold',
            unit: '千人',
            digits: 0,
            axis: 'right',
          },
        ],
      },
      {
        title: '领先指标',
        note: '铜金比是铜价（美元/吨）除以金价（美元/盎司）。',
        rows: macroRows,
        series: [
          {
            key: 'oecd',
            name: 'OECD 领先指标',
            tone: 'steel',
            unit: '',
            digits: 1,
          },
          {
            key: 'copperGold',
            name: '铜金比',
            tone: 'gold',
            unit: '',
            digits: 2,
            axis: 'right',
          },
        ],
      },
    ],
  },
  {
    id: 'macro-inflation',
    title: '通胀与实际利率',
    note: '这一组决定长久期资产的估值中枢。',
    charts: [
      {
        title: '中国物价',
        note: '虚线是零。',
        rows: macroRows,
        reference: 0,
        series: [
          { key: 'cpi', name: 'CPI', tone: 'steel', unit: '%', digits: 1 },
          {
            key: 'coreCpi',
            name: '核心 CPI',
            tone: 'gold',
            unit: '%',
            digits: 1,
          },
          { key: 'ppi', name: 'PPI', tone: 'green', unit: '%', digits: 1 },
        ],
      },
      {
        title: '美国物价',
        rows: macroRows,
        series: [
          { key: 'usCpi', name: 'CPI', tone: 'steel', unit: '%', digits: 1 },
          {
            key: 'usCoreCpi',
            name: '核心 CPI',
            tone: 'gold',
            unit: '%',
            digits: 1,
          },
          { key: 'pce', name: 'PCE', tone: 'green', unit: '%', digits: 1 },
          {
            key: 'corePce',
            name: '核心 PCE',
            tone: 'plum',
            unit: '%',
            digits: 1,
          },
        ],
      },
      {
        title: '实际利率与盈亏平衡通胀',
        rows: macroRows,
        series: [
          {
            key: 'real10',
            name: '10年实际利率',
            tone: 'steel',
            unit: '%',
            digits: 2,
          },
          {
            key: 'be5',
            name: '5年盈亏平衡',
            tone: 'gold',
            unit: '%',
            digits: 2,
          },
          {
            key: 'be10',
            name: '10年盈亏平衡',
            tone: 'green',
            unit: '%',
            digits: 2,
          },
        ],
      },
      {
        title: '原油、铜、黄金',
        note: `起点设为 100。现价原油 ${formatMacro(macroLatest('brent'), 1, '美元/桶')}，铜 ${formatMacro(macroLatest('copper'), 0, '美元/吨')}，黄金 ${formatMacro(macroLatest('gold'), 0, '美元/盎司')}。`,
        rows: macroRows,
        series: [
          { key: 'brentIdx', name: '原油', tone: 'steel', unit: '', digits: 1 },
          { key: 'copperIdx', name: '铜', tone: 'gold', unit: '', digits: 1 },
          { key: 'goldIdx', name: '黄金', tone: 'green', unit: '', digits: 1 },
        ],
      },
    ],
  },
  {
    id: 'macro-fx',
    title: '汇率与跨境资金',
    note: '这一组把 A 股、港股和美股串在一起。',
    charts: [
      {
        title: '人民币与美元',
        rows: macroRows,
        series: [
          {
            key: 'usdcny',
            name: '美元兑在岸人民币',
            tone: 'steel',
            unit: '',
            digits: 2,
          },
          {
            key: 'usdcnh',
            name: '美元兑离岸人民币',
            tone: 'gold',
            unit: '',
            digits: 2,
          },
          {
            key: 'dxy',
            name: '美元指数',
            tone: 'green',
            unit: '',
            digits: 1,
            axis: 'right',
          },
        ],
      },
      {
        title: '外汇储备',
        rows: macroRows,
        series: [
          {
            key: 'fxReserves',
            name: '外汇储备',
            tone: 'steel',
            unit: '万亿美元',
            digits: 2,
          },
        ],
      },
      {
        title: '互联互通',
        rows: macroRows,
        series: [
          {
            key: 'northbound',
            name: '北向净流入',
            tone: 'steel',
            unit: '亿元',
            digits: 0,
            kind: 'bar',
            percentile: false,
          },
          {
            key: 'southbound',
            name: '南向净流入',
            tone: 'gold',
            unit: '亿元',
            digits: 0,
            kind: 'bar',
            percentile: false,
          },
        ],
      },
      {
        title: '外资持有中国国债',
        rows: macroRows,
        series: [
          {
            key: 'foreignCgb',
            name: '持仓',
            tone: 'steel',
            unit: '万亿元',
            digits: 2,
          },
        ],
      },
    ],
  },
  {
    id: 'macro-risk',
    title: '信用与风险偏好',
    note: '宏观转成市场敢不敢加仓。',
    charts: [
      {
        title: '信用利差',
        rows: macroRows,
        series: [
          {
            key: 'hy',
            name: '高收益债',
            tone: 'steel',
            unit: 'bp',
            digits: 0,
          },
          {
            key: 'ig',
            name: '投资级',
            tone: 'gold',
            unit: 'bp',
            digits: 0,
            axis: 'right',
          },
        ],
      },
      {
        title: '波动率',
        rows: macroRows,
        series: [
          { key: 'vix', name: 'VIX', tone: 'steel', unit: '', digits: 1 },
          {
            key: 'move',
            name: 'MOVE',
            tone: 'gold',
            unit: '',
            digits: 0,
            axis: 'right',
          },
        ],
      },
      {
        title: '金融条件指数',
        note: '零线以下偏松，以上偏紧。',
        rows: macroRows,
        reference: 0,
        series: [
          { key: 'fci', name: '金融条件', tone: 'steel', unit: '', digits: 2 },
        ],
      },
      {
        title: '稳定币供给',
        note: 'USDT 与 USDC 合计，当作币圈的流动性代理。',
        rows: macroRows,
        series: [
          {
            key: 'stablecoin',
            name: '稳定币',
            tone: 'steel',
            unit: '十亿美元',
            digits: 0,
          },
        ],
      },
    ],
  },
  {
    id: 'macro-china',
    title: '地产与财政',
    note: '直接打到 A 股和港股里的银行、地产和消费。',
    charts: [
      {
        title: '30 城新房成交',
        rows: macroRows,
        series: [
          {
            key: 'sales30',
            name: '成交面积',
            tone: 'steel',
            unit: '万平方米',
            digits: 0,
          },
        ],
      },
      {
        title: '房价与新开工',
        rows: macroRows,
        series: [
          {
            key: 'price70',
            name: '70城房价同比',
            tone: 'steel',
            unit: '%',
            digits: 2,
          },
          {
            key: 'starts',
            name: '新开工同比',
            tone: 'gold',
            unit: '%',
            digits: 1,
            axis: 'right',
          },
        ],
      },
      {
        title: '房企债券利差',
        rows: macroRows,
        series: [
          {
            key: 'developerSpread',
            name: '利差',
            tone: 'steel',
            unit: 'bp',
            digits: 0,
          },
        ],
      },
      {
        title: '专项债发行',
        rows: macroRows,
        series: [
          {
            key: 'specialBond',
            name: '当月发行',
            tone: 'steel',
            unit: '亿元',
            digits: 0,
            kind: 'bar',
            percentile: false,
          },
        ],
      },
      {
        title: '土地出让',
        rows: macroRows,
        series: [
          {
            key: 'landSales',
            name: '政府性基金收入',
            tone: 'gold',
            unit: '亿元',
            digits: 0,
          },
        ],
      },
      {
        title: '广义财政赤字',
        note: '近 12 个月滚动。',
        rows: macroRows,
        series: [
          {
            key: 'deficit',
            name: '赤字',
            tone: 'steel',
            unit: '万亿元',
            digits: 2,
          },
        ],
      },
      {
        title: '调查失业率',
        rows: macroRows,
        series: [
          {
            key: 'unemployment',
            name: '城镇调查失业率',
            tone: 'steel',
            unit: '%',
            digits: 2,
          },
        ],
      },
      {
        title: '居民中长期贷款',
        rows: macroRows,
        series: [
          {
            key: 'householdLoan',
            name: '当月新增',
            tone: 'gold',
            unit: '亿元',
            digits: 0,
            kind: 'bar',
            percentile: false,
          },
        ],
      },
    ],
  },
]
