/**
 * The preference model (Bradley-Terry with features, fitted like a logistic regression).
 *
 * Every parameter value has a strength. A variant is as strong as the sum of the strengths of its
 * values, and the chance that A beats B is logistic(strength(A) - strength(B)). Learning strengths
 * of values, not of whole variants, means each vote teaches about many combinations at once.
 */

// how strongly strengths are pulled towards zero while there are few votes
const PRIOR_PRECISION = 1
const ITERATIONS = 200

export const featureNames = (parameters) =>
  Object.entries(parameters).flatMap(([name, values]) => values.map((value) => `${name}=${value}`))

// values that are no longer tried are left out: old votes still count for the rest
const featuresOf = (names, values) =>
  Object.entries(values)
    .map(([name, value]) => names.indexOf(`${name}=${value}`))
    .filter((k) => k >= 0)

const logistic = (x) => 1 / (1 + Math.exp(-x))

/**
 * votes: [{ a, b, score, weight }] where a and b are variant values ({ shading: 'mix', ... }),
 * score is 1 when a won, 0 when b won and 0.5 for "can't tell".
 * Returns { names, mean, variance }, one entry per parameter value.
 */
export function fit(parameters, votes) {
  const names = featureNames(parameters)
  const mean = new Array(names.length).fill(0)
  const rows = votes.map((vote) => {
    // +1 for the values only A has, -1 for the values only B has
    const difference = new Map()
    for (const k of featuresOf(names, vote.a)) difference.set(k, 1)
    for (const k of featuresOf(names, vote.b)) {
      if (difference.has(k)) difference.delete(k)
      else difference.set(k, -1)
    }
    return { difference: [...difference], score: vote.score, weight: vote.weight ?? 1 }
  })

  // Newton steps using only the diagonal of the Hessian, damped so that they cannot overshoot
  let information
  for (let pass = 0; pass < ITERATIONS; pass++) {
    const gradient = mean.map((m) => -PRIOR_PRECISION * m)
    information = mean.map(() => PRIOR_PRECISION)
    for (const { difference, score, weight } of rows) {
      let margin = 0
      for (const [k, sign] of difference) margin += sign * mean[k]
      const p = logistic(margin)
      for (const [k, sign] of difference) {
        gradient[k] += weight * sign * (score - p)
        information[k] += weight * p * (1 - p)
      }
    }
    const damping = 1 / Math.max(2, Object.keys(parameters).length)
    for (let k = 0; k < mean.length; k++) mean[k] += damping * (gradient[k] / information[k])
  }
  return { names, mean, variance: information.map((i) => 1 / i) }
}

export const strength = (model, values, weights = model.mean) =>
  featuresOf(model.names, values).reduce((sum, k) => sum + weights[k], 0)

// a normally distributed random number
const gaussian = (random) =>
  Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())

/**
 * Which two variants to ask about next (dueling Thompson sampling): draw plausible strengths from
 * what is known so far and take the best variant of each draw. Good variants are compared more
 * often, and uncertain ones still get their turn. `differs` rejects pairs that look the same.
 */
export function choosePair(model, variants, differs, random = Math.random) {
  const bestOfADraw = (allowed) => {
    const weights = model.mean.map((m, k) => m + gaussian(random) * Math.sqrt(model.variance[k]))
    let best = null
    let bestStrength = -Infinity
    for (const variant of allowed) {
      const value = strength(model, variant.values, weights)
      if (value > bestStrength) {
        best = variant
        bestStrength = value
      }
    }
    return best
  }
  const first = bestOfADraw(variants)
  const others = variants.filter((v) => v !== first && differs(first, v))
  if (!others.length) return null
  // now and then any variant, so that nothing is ruled out for good
  const second = random() < 0.2 ? others[Math.floor(random() * others.length)] : bestOfADraw(others)
  return random() < 0.5 ? [first, second] : [second, first]
}

/** For each parameter, its values ordered from most to least liked, with a 95% interval. */
export function summarise(parameters, model) {
  return Object.fromEntries(
    Object.entries(parameters).map(([name, values]) => [
      name,
      values
        .map((value) => {
          const k = model.names.indexOf(`${name}=${value}`)
          const margin = 1.96 * Math.sqrt(model.variance[k])
          return {
            value,
            strength: model.mean[k],
            low: model.mean[k] - margin,
            high: model.mean[k] + margin,
          }
        })
        .sort((a, b) => b.strength - a.strength),
    ]),
  )
}
