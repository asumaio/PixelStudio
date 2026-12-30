/** How the community votes turn into new variants to vote on, and into preset changes. */

import { createHash } from 'node:crypto'

export const VARIANTS_PER_GENERATION = 15 // the preset itself is added when rendering
export const VOTES_PER_GENERATION = 150 // new votes a group needs before its variants change
export const VOTES_TO_PROMOTE = 100 // votes a group needs before its preset may change

const sorted = (values) => Object.fromEntries(Object.entries(values).sort())

// a variant is named after its settings, so that a vote means the same in every generation
export const variantId = (values) =>
  `v${createHash('sha1')
    .update(JSON.stringify(sorted(values)))
    .digest('hex')
    .slice(0, 10)}`

export function unique(variants) {
  const byId = new Map(variants.map((values) => [variantId(values), values]))
  return [...byId.values()]
}

const pick = (list, random) => list[Math.floor(random() * list.length)]

const randomVariant = (parameters, random) =>
  Object.fromEntries(
    Object.entries(parameters).map(([name, values]) => [name, pick(values, random)]),
  )

// Fills `variants` up to the generation size, with whatever `create` gives that is not there yet.
function fill(variants, create) {
  const seen = new Set(variants.map(variantId))
  // the number of attempts is limited: a small group may not have enough combinations
  for (let attempt = 0; attempt < 500 && variants.length < VARIANTS_PER_GENERATION; attempt++) {
    const values = create()
    if (seen.has(variantId(values))) continue
    seen.add(variantId(values))
    variants.push(values)
  }
  return variants
}

export const firstGeneration = (parameters, random = Math.random) =>
  fill([], () => randomVariant(parameters, random))

// what one group of the results says about a variant
const strengthOf = (parameters, values) =>
  Object.entries(values).reduce(
    (sum, [name, value]) => sum + (parameters[name]?.find((v) => v.value === value)?.strength ?? 0),
    0,
  )

// the most liked value of every parameter, combined
export const champion = (parameters) =>
  Object.fromEntries(Object.entries(parameters).map(([name, values]) => [name, values[0].value]))

/**
 * The next generation: the champion, the best third of the previous one, changes of one or two
 * settings of those, and a few random ones so that nothing is ruled out for good.
 * `results` is one group of /api/vote/results, `space` the values that may be tried.
 */
export function nextGeneration(space, results, previous, random = Math.random) {
  const best = [...previous]
    .sort((a, b) => strengthOf(results.parameters, b) - strengthOf(results.parameters, a))
    .slice(0, Math.floor(VARIANTS_PER_GENERATION / 3))
  const variants = unique([champion(results.parameters), ...best])
  const parents = [...variants]
  const mutate = () => {
    const values = { ...pick(parents, random) }
    const names = Object.keys(space)
    for (let change = 0; change <= Math.floor(random() * 2); change++) {
      const name = pick(names, random)
      values[name] = pick(space[name], random)
    }
    return values
  }
  let made = 0
  return fill(variants, () => (made++ % 4 === 3 ? randomVariant(space, random) : mutate()))
}

/**
 * The settings of one group that people clearly prefer to what the preset does today:
 * [{ name, from, to }]. "Clearly" means enough votes, and the whole 95% interval of the new value
 * above the strength of the current one.
 */
export function recommendations(results) {
  if (results.votes < VOTES_TO_PROMOTE) return []
  return Object.entries(results.parameters).flatMap(([name, values]) => {
    const [best] = values
    const now = values.find((v) => v.value === results.current[name])
    const clear = best !== now && best.low > (now?.strength ?? 0)
    return clear ? [{ name, from: results.current[name], to: best.value }] : []
  })
}
