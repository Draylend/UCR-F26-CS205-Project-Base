export const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length

const isConstant = (values) => Math.min(...values) === Math.max(...values)

// Pearson correlation coefficient (-1 to 1), or null when it can't be computed
export function pearson(xs, ys) {
  if (xs.length < 3 || isConstant(xs) || isConstant(ys)) return null
  const mx = mean(xs)
  const my = mean(ys)
  let sxy = 0
  let sxx = 0
  let syy = 0
  xs.forEach((x, i) => {
    sxy += (x - mx) * (ys[i] - my)
    sxx += (x - mx) ** 2
    syy += (ys[i] - my) ** 2
  })
  return Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)))
}

// Simple least-squares line y = intercept + slope * x
export function linearFit(xs, ys) {
  const mx = mean(xs)
  const my = mean(ys)
  const sxx = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0)
  const slope = sxx === 0 ? 0 : xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i] - my), 0) / sxx
  return { slope, intercept: my - slope * mx }
}

// Gauss-Jordan matrix inverse, or null if the matrix is singular
function invert(matrix) {
  const n = matrix.length
  const a = matrix.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r
    }
    if (Math.abs(a[pivot][col]) < 1e-12) return null
    ;[a[col], a[pivot]] = [a[pivot], a[col]]
    a[col] = a[col].map((value) => value / a[col][col])
    for (let r = 0; r < n; r++) {
      if (r !== col) a[r] = a[r].map((value, c) => value - a[r][col] * a[col][c])
    }
  }
  return a.map((row) => row.slice(n))
}

// Multiple linear regression fitted by least squares, which is the exact minimizer of the
// mean squared error (MSE). Features are standardized first so that variables measured in
// very different units (calories vs. mood) stay numerically stable. The tiny ridge term only
// keeps the math solvable when two features carry the same information.
//   rows: one array of feature values per sample, ys: the value to predict for each sample
export function fitLinearModel(rows, ys) {
  const k = rows[0].length
  const means = Array.from({ length: k }, (_, j) => mean(rows.map((row) => row[j])))
  const stds = means.map((m, j) => Math.sqrt(mean(rows.map((row) => (row[j] - m) ** 2))) || 1)
  const Z = rows.map((row) => [1, ...row.map((value, j) => (value - means[j]) / stds[j])])
  const p = k + 1

  const A = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) => Z.reduce((sum, z) => sum + z[i] * z[j], 0) + (i === j ? 1e-6 : 0))
  )
  const inverse = invert(A)
  if (!inverse) return null

  const b = Array.from({ length: p }, (_, i) => Z.reduce((sum, z, r) => sum + z[i] * ys[r], 0))
  const w = inverse.map((row) => row.reduce((sum, value, j) => sum + value * b[j], 0))

  const fitted = Z.map((z) => z.reduce((sum, value, j) => sum + value * w[j], 0))
  const mse = mean(fitted.map((f, i) => (f - ys[i]) ** 2))
  const baselineMse = mean(ys.map((y) => (y - mean(ys)) ** 2)) // always guessing the average

  // Leave-one-out MSE: the error on each day when the model was fitted without that day
  const looMse = mean(Z.map((z, i) => {
    const leverage = z.reduce((sum, value, a) => sum + value * inverse[a].reduce((t, v, c) => t + v * z[c], 0), 0)
    return ((ys[i] - fitted[i]) / Math.max(1 - leverage, 1e-6)) ** 2
  }))

  // Convert back from standardized features to the original units
  const coefs = w.slice(1).map((weight, j) => weight / stds[j])
  const intercept = w[0] - coefs.reduce((sum, coef, j) => sum + coef * means[j], 0)

  return {
    intercept,
    coefs,
    mse,
    rmse: Math.sqrt(mse),
    baselineMse,
    r2: baselineMse === 0 ? 0 : 1 - mse / baselineMse,
    looMse,
    predict: (row) => intercept + coefs.reduce((sum, coef, j) => sum + coef * row[j], 0),
  }
}

// Days since 1970 for an "M/D/YYYY" string, so consecutive days differ by exactly 1
export function dayNumber(dateStr) {
  const [month, day, year] = dateStr.split('/').map(Number)
  return Date.UTC(year, month - 1, day) / 86400000
}

// Current and longest run of consecutive days. A streak is still alive if today isn't done yet,
// so the current run is counted back from yesterday when today isn't in the set.
export function getStreaks(days, today) {
  const numbers = new Set([...days].map(dayNumber))
  const sorted = [...numbers].sort((a, b) => a - b)

  let longest = 0
  let run = 0
  sorted.forEach((n, i) => {
    run = i > 0 && n === sorted[i - 1] + 1 ? run + 1 : 1
    longest = Math.max(longest, run)
  })

  let day = dayNumber(today)
  if (!numbers.has(day)) day -= 1
  let current = 0
  while (numbers.has(day)) {
    current++
    day--
  }
  return { current, longest }
}
