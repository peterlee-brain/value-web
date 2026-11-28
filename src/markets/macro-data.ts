// 示例序列，量级参照常见公开数据，不是真实历史。
// 月份从 2023-11 到 2026-10，共 36 个月。

export type MacroPoint = Record<string, string | number>

const MONTHS = 36

function round(value: number, digits: number) {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function monthLabel(index: number) {
  const date = new Date(2023, 10 + index, 1)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${date.getFullYear()}-${month}`
}

function calendarMonth(index: number) {
  return new Date(2023, 10 + index, 1).getMonth()
}

/** 锚点均匀铺在全样本上，终点钉死，中间带一点起伏。 */
function via(index: number, anchors: number[], amp: number, phase: number) {
  const last = MONTHS - 1
  if (index === last) return anchors[anchors.length - 1]
  const segments = anchors.length - 1
  const pos = (index / last) * segments
  const segment = Math.min(segments - 1, Math.floor(pos))
  const local = pos - segment
  const eased = local * local * (3 - 2 * local)
  const base =
    anchors[segment] + (anchors[segment + 1] - anchors[segment]) * eased
  const fade = 1 - (index / last) ** 2
  return base + Math.sin((index + phase) / 2.1) * amp * fade
}

function repo(index: number) {
  if (index < 6) return 1.8
  if (index < 14) return 1.7
  if (index < 22) return 1.5
  if (index < 30) return 1.4
  return 1.5
}

function lpr1(index: number) {
  if (index < 5) return 3.45
  if (index < 12) return 3.35
  if (index < 20) return 3.1
  return 3.0
}

function lpr5(index: number) {
  if (index < 5) return 4.2
  if (index < 12) return 3.95
  if (index < 20) return 3.6
  return 3.5
}

function rrr(index: number) {
  if (index < 4) return 10.5
  if (index < 10) return 10
  if (index < 18) return 9.5
  if (index < 28) return 9
  return 8.75
}

function fedFunds(index: number) {
  if (index < 9) return 5.33
  if (index < 17) return round(5.33 - 0.25 * (index - 8), 2)
  if (index < 28) return 3.33
  if (index < 33) return 3.58
  return 3.63
}

function socialFinancing(index: number) {
  const seasonal = [5.8, 1.6, 3.4, 1.5, 2.1, 2.4, 1.3, 1.9, 2.6, 1.7, 2.5, 2.2]
  if (index === MONTHS - 1) return 2.35
  const scale = 0.9 + (index / (MONTHS - 1)) * 0.18
  return round(
    seasonal[calendarMonth(index)] * scale + Math.sin(index / 1.8) * 0.12,
    2
  )
}

function nfp(index: number) {
  if (index === MONTHS - 1) return 142
  return round(
    190 - (index / (MONTHS - 1)) * 50 + Math.sin(index / 1.6) * 45,
    0
  )
}

function claims(index: number) {
  if (index === MONTHS - 1) return 224
  return round(212 + (index / (MONTHS - 1)) * 18 + Math.sin(index / 2) * 12, 0)
}

function vix(index: number) {
  if (index === MONTHS - 1) return 16.4
  const spike = index === 8 ? 9 : index === 22 ? 14 : 0
  return round(15.2 + Math.sin(index / 2.4) * 2.4 + spike, 1)
}

function northbound(index: number) {
  if (index === MONTHS - 1) return 160
  return round(
    -420 + (index / (MONTHS - 1)) * 700 + Math.sin(index / 1.7) * 280,
    0
  )
}

function southbound(index: number) {
  if (index === MONTHS - 1) return 640
  return round(
    480 + Math.sin(index / 2.2) * 220 + (index / (MONTHS - 1)) * 200,
    0
  )
}

function specialBond(index: number) {
  const seasonal = [180, 220, 360, 520, 680, 740, 610, 480, 420, 390, 260, 200]
  if (index === MONTHS - 1) return 430
  const scale = 0.85 + (index / (MONTHS - 1)) * 0.3
  return round(seasonal[calendarMonth(index)] * scale, 0)
}

function sales30(index: number) {
  const seasonal = [620, 480, 980, 860, 820, 900, 740, 680, 760, 810, 720, 900]
  if (index === MONTHS - 1) return 780
  const scale = 0.86 + (index / (MONTHS - 1)) * 0.16
  return round(seasonal[calendarMonth(index)] * scale, 0)
}

function householdLoan(index: number) {
  const seasonal = [420, -80, 180, 260, 140, 310, 90, 220, 160, -40, 280, 240]
  if (index === MONTHS - 1) return 190
  const scale = 0.7 + (index / (MONTHS - 1)) * 0.25
  return round(seasonal[calendarMonth(index)] * scale, 0)
}

function buildRows(): MacroPoint[] {
  const draft = Array.from({ length: MONTHS }, (_, index) => {
    const fedBs = round(via(index, [7.85, 7.2, 6.75, 6.62], 0.04, 1), 2)
    const tga = round(via(index, [680, 860, 540, 710], 30, 2), 0)
    const rrp = round(via(index, [1450, 620, 180, 90], 20, 3), 0)
    const brent = round(via(index, [83, 76, 89, 81], 1.4, 1), 1)
    const copper = round(via(index, [8400, 9100, 9800, 9350], 120, 2), 0)
    const gold = round(via(index, [1980, 2320, 2680, 2510], 30, 1), 0)
    const us2 = round(via(index, [4.85, 4.2, 3.55, 3.78], 0.06, 1), 2)
    const us10 = round(via(index, [4.45, 4.25, 3.85, 4.12], 0.05, 2), 2)
    const cn10 = round(via(index, [2.68, 2.2, 1.72, 1.98], 0.04, 1), 2)
    return {
      month: monthLabel(index),
      repo: repo(index),
      lpr1: lpr1(index),
      lpr5: lpr5(index),
      rrr: rrr(index),
      m2: round(via(index, [10, 8.2, 7.6, 8.4], 0.15, 1), 1),
      sfStock: round(via(index, [9.6, 8.1, 8.4, 9.1], 0.12, 2), 1),
      creditImpulse: round(via(index, [-1.2, -0.4, 0.9, 0.6], 0.18, 1), 2),
      sfFlow: socialFinancing(index),
      fedFunds: fedFunds(index),
      fedBs,
      tga,
      rrp,
      cbIdx: round(via(index, [100, 98.2, 96.8, 98.6], 0.3, 2), 1),
      pmi: round(via(index, [49.4, 49.1, 50.4, 49.6], 0.25, 1), 1),
      pmiNon: round(via(index, [50.4, 50.1, 50.8, 50.2], 0.2, 2), 1),
      caixin: round(via(index, [50.2, 49.6, 51.1, 50.4], 0.25, 3), 1),
      ism: round(via(index, [47.2, 48.4, 51.6, 51.2], 0.3, 1), 1),
      ismSvc: round(via(index, [51.4, 50.2, 53.1, 52.4], 0.25, 2), 1),
      retailUs: round(via(index, [3.4, 2.2, 3.1, 2.6], 0.2, 1), 1),
      ip: round(via(index, [5.6, 4.8, 6.2, 5.4], 0.25, 1), 1),
      retail: round(via(index, [7.4, 3.2, 5.1, 4.2], 0.3, 2), 1),
      exports: round(via(index, [0.5, 6.8, 8.4, 5.6], 0.8, 1), 1),
      fai: round(via(index, [3.0, 3.4, 4.1, 3.2], 0.15, 2), 1),
      nfp: nfp(index),
      claims: claims(index),
      oecd: round(via(index, [99.5, 99.0, 100.4, 99.8], 0.12, 1), 2),
      cpi: round(via(index, [0.2, -0.3, 0.6, 0.4], 0.12, 1), 2),
      coreCpi: round(via(index, [0.6, 0.5, 0.8, 0.7], 0.05, 2), 2),
      ppi: round(via(index, [-2.8, -2.2, -0.4, -0.8], 0.2, 1), 2),
      usCpi: round(via(index, [3.2, 2.6, 2.4, 2.7], 0.08, 1), 2),
      usCoreCpi: round(via(index, [3.9, 3.2, 2.6, 2.8], 0.06, 2), 2),
      pce: round(via(index, [2.8, 2.4, 2.3, 2.5], 0.05, 1), 2),
      corePce: round(via(index, [3.4, 2.8, 2.5, 2.6], 0.05, 3), 2),
      real10: round(via(index, [2.15, 1.85, 1.55, 1.72], 0.03, 1), 2),
      be5: round(via(index, [2.28, 2.35, 2.12, 2.18], 0.03, 2), 2),
      be10: round(via(index, [2.32, 2.3, 2.16, 2.24], 0.03, 1), 2),
      brent,
      copper,
      gold,
      us2,
      us10,
      us30: round(via(index, [4.55, 4.48, 4.15, 4.38], 0.04, 2), 2),
      cn1: round(via(index, [2.15, 1.55, 1.28, 1.35], 0.04, 1), 2),
      cn10,
      csiEy: round(via(index, [8.4, 6.2, 7.8, 7.1], 0.18, 2), 2),
      usEy: round(via(index, [5.1, 4.3, 4.7, 4.25], 0.08, 1), 2),
      usdcny: round(via(index, [7.14, 7.28, 7.08, 7.18], 0.02, 1), 3),
      usdcnh: round(via(index, [7.16, 7.3, 7.1, 7.195], 0.02, 2), 3),
      dxy: round(via(index, [104.2, 106.4, 101.6, 104.8], 0.35, 1), 1),
      fxReserves: round(via(index, [3.24, 3.2, 3.27, 3.28], 0.01, 1), 3),
      northbound: northbound(index),
      southbound: southbound(index),
      foreignCgb: round(via(index, [2.12, 2.05, 2.28, 2.41], 0.02, 1), 2),
      hy: round(via(index, [360, 310, 290, 328], 8, 1), 0),
      ig: round(via(index, [108, 92, 82, 96], 2, 2), 0),
      vix: vix(index),
      move: round(via(index, [118, 96, 84, 91], 3, 1), 0),
      fci: round(via(index, [-0.35, -0.15, -0.42, -0.18], 0.04, 2), 2),
      stablecoin: round(via(index, [142, 168, 196, 214], 2, 1), 0),
      sales30: sales30(index),
      price70: round(via(index, [-0.9, -1.4, -0.7, -0.45], 0.06, 1), 2),
      starts: round(via(index, [-22, -28, -14, -16], 1.2, 2), 1),
      developerSpread: round(via(index, [480, 640, 360, 410], 12, 1), 0),
      specialBond: specialBond(index),
      landSales: round(via(index, [3200, 2100, 1800, 1650], 80, 1), 0),
      deficit: round(via(index, [7.2, 8.1, 8.8, 9.4], 0.1, 1), 2),
      unemployment: round(via(index, [5.1, 5.2, 5.1, 5.2], 0.04, 1), 2),
      householdLoan: householdLoan(index),
    }
  })

  const base = draft[0]
  const rows = draft.map((row) => ({
    ...row,
    netLiq: round(
      (row.fedBs as number) * 1000 - (row.tga as number) - (row.rrp as number),
      0
    ),
    fedIdx: round(((row.fedBs as number) / (base.fedBs as number)) * 100, 1),
    brentIdx: round(((row.brent as number) / (base.brent as number)) * 100, 1),
    copperIdx: round(
      ((row.copper as number) / (base.copper as number)) * 100,
      1
    ),
    goldIdx: round(((row.gold as number) / (base.gold as number)) * 100, 1),
    copperGold: round((row.copper as number) / (row.gold as number), 3),
    spread2s10: round(((row.us10 as number) - (row.us2 as number)) * 100, 0),
    cnUsSpread: round(((row.cn10 as number) - (row.us10 as number)) * 100, 0),
    csiErp: round((row.csiEy as number) - (row.cn10 as number), 2),
    usErp: round((row.usEy as number) - (row.us10 as number), 2),
  }))

  const average = (key: 'csiErp' | 'usErp') =>
    round(
      rows.reduce((sum, row) => sum + (row[key] as number), 0) / rows.length,
      2
    )
  const csiErpMean = average('csiErp')
  const usErpMean = average('usErp')
  return rows.map((row) => ({ ...row, csiErpMean, usErpMean }))
}

export const macroRows = buildRows()

export const macroQuarters: MacroPoint[] = [
  { quarter: '2023Q4', cnGdp: 5.2, usGdp: 3.2 },
  { quarter: '2024Q1', cnGdp: 5.3, usGdp: 2.9 },
  { quarter: '2024Q2', cnGdp: 4.7, usGdp: 3.0 },
  { quarter: '2024Q3', cnGdp: 4.6, usGdp: 2.7 },
  { quarter: '2024Q4', cnGdp: 5.4, usGdp: 2.5 },
  { quarter: '2025Q1', cnGdp: 5.4, usGdp: 2.1 },
  { quarter: '2025Q2', cnGdp: 5.1, usGdp: 2.0 },
  { quarter: '2025Q3', cnGdp: 4.8, usGdp: 2.3 },
  { quarter: '2025Q4', cnGdp: 4.9, usGdp: 2.2 },
  { quarter: '2026Q1', cnGdp: 5.0, usGdp: 1.9 },
  { quarter: '2026Q2', cnGdp: 4.7, usGdp: 2.1 },
  { quarter: '2026Q3', cnGdp: 4.6, usGdp: 2.0 },
]

export function macroLatest(key: string) {
  const row = macroRows[macroRows.length - 1]
  return row[key] as number
}

function macroAt(key: string, fromEnd = 0) {
  const row = macroRows[macroRows.length - 1 - fromEnd]
  return row[key] as number
}

function macroPercentile(key: string) {
  const values = macroRows.map((row) => row[key] as number)
  const latest = values[values.length - 1]
  const rank = values.filter((value) => value <= latest).length
  return Math.round((rank / values.length) * 100)
}

export function formatMacro(value: number, digits = 1, unit = '') {
  const text = value.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  if (!unit) return text
  if (unit === '%') return `${text}%`
  if (unit === 'bp') return `${text} bp`
  return `${text} ${unit}`
}

function signed(value: number, digits: number) {
  const text = Math.abs(value).toFixed(digits)
  if (value > 0) return `+${text}`
  if (value < 0) return `-${text}`
  return text
}

function buildRegime() {
  const pmi = macroAt('pmi')
  const ism = macroAt('ism')
  const impulse = macroAt('creditImpulse')
  const funds = macroAt('fedFunds')
  const realDelta = macroAt('real10') - macroAt('real10', 12)
  const dxy = macroAt('dxy')

  const liquidity =
    impulse >= 0.8 && funds <= 4
      ? '松'
      : impulse <= 0 && funds >= 4.5
        ? '紧'
        : '中'
  const growth =
    pmi >= 50 && ism >= 50 ? '上' : pmi < 50 && ism < 50 ? '下' : '平'
  const real = realDelta >= 0.2 ? '上行' : realDelta <= -0.2 ? '下行' : '持平'
  const dollar = dxy >= 104 ? '偏强' : dxy <= 101 ? '偏弱' : '中性'

  return [
    {
      label: '流动性',
      state: liquidity,
      detail: `信贷脉冲 ${formatMacro(impulse, 1, '个百分点')}，联邦基金利率 ${formatMacro(funds, 2, '%')}。社融同比 ${formatMacro(macroAt('sfStock'), 1, '%')}，近三年 ${macroPercentile('sfStock')}% 分位。`,
    },
    {
      label: '增长',
      state: growth,
      detail: `中国制造业 PMI ${formatMacro(pmi, 1)}，美国 ISM ${formatMacro(ism, 1)}。`,
    },
    {
      label: '实际利率',
      state: real,
      detail: `10 年美债实际利率 ${formatMacro(macroAt('real10'), 2, '%')}，近一年 ${signed(realDelta, 2)} 个百分点，近三年 ${macroPercentile('real10')}% 分位。`,
    },
    {
      label: '美元',
      state: dollar,
      detail: `美元指数 ${formatMacro(dxy, 1)}，美元兑人民币 ${formatMacro(macroAt('usdcny'), 2)}。`,
    },
  ]
}

export const macroRegime = buildRegime()
