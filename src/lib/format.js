// pt-BR number formatting for the media kit numbers.
// Trailing ",0" is never shown: Intl drops it because minimumFractionDigits is 0.

const nf = digits => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: digits })

/** 6402 → "6.402" */
export function formatInteger(n) {
  return nf(0).format(Math.round(n))
}

/**
 * Compact, truncated (never rounded up, so numbers are not inflated):
 *   < 100 000      → thousands, ≤1 decimal  (33 700 → "33,7 mil", 9 600 → "9,6 mil")
 *   < 1 000 000    → whole thousands        (360 585 → "360 mil")
 *   ≥ 1 000 000    → millions, ≤2 decimals  (1 350 473 → "1,35 mi")
 * Below 1 000 the plain integer is returned.
 * Integer arithmetic avoids float noise (e.g. 33.7 * 10).
 */
export function formatCompact(n) {
  const v = Math.round(n)
  if (v < 1000) return formatInteger(v)
  if (v < 100_000) return `${nf(1).format(Math.floor(v / 100) / 10)} mil`
  if (v < 1_000_000) return `${nf(0).format(Math.floor(v / 1000))} mil`
  return `${nf(2).format(Math.floor(v / 10_000) / 100)} mi`
}

/** 0.117 → "11,7%", 0.24 → "24%" (≤1 decimal, rounded) */
export function formatPercent(x) {
  return `${nf(1).format(Math.round(x * 1000) / 10)}%`
}

/** 0.31 → "+31%" (negative keeps its minus sign) */
export function formatGrowth(x) {
  return `${x > 0 ? '+' : ''}${formatPercent(x)}`
}

const byKind = {
  integer: formatInteger,
  compact: formatCompact,
  percent: formatPercent,
  growth: formatGrowth,
}

/** Formats a Stat by its `kind`. Throws on an unknown kind. */
export function formatStat(stat) {
  const fn = byKind[stat.kind]
  if (!fn) throw new Error(`unknown stat kind: ${stat.kind}`)
  return fn(stat.value)
}
