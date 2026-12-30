import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createVoteApi } from '../../deploy/votes.js'
import {
  firstGeneration,
  nextGeneration,
  recommendations,
  variantId,
} from '../../vote/generation.js'
import { choosePair, fit, strength, summarise } from '../../vote/model.js'

const parameters = { shading: ['none', 'dots'], detail: [2, 6] }
const variants = [
  { id: 'current', values: { shading: 'none', detail: 2 } },
  { id: 'v1', values: { shading: 'dots', detail: 2 } },
  { id: 'v2', values: { shading: 'dots', detail: 6 } },
]

describe('preference model', () => {
  it('learns which value people prefer', () => {
    const vote = { a: variants[1].values, b: variants[0].values, score: 1 }
    const model = fit(parameters, Array(40).fill(vote))
    expect(summarise(parameters, model).shading[0].value).toBe('dots')
    expect(strength(model, variants[1].values)).toBeGreaterThan(strength(model, variants[0].values))
    // detail was the same on both sides, so nothing was learned about it
    expect(summarise(parameters, model).detail.map((d) => d.strength)).toEqual([0, 0])
  })

  it('never offers two results that look the same', () => {
    const model = fit(parameters, [])
    expect(choosePair(model, variants, () => false)).toBeNull()
  })
})

describe('generations', () => {
  const space = { shading: ['none', 'dots', 'mix'], detail: [2, 4, 6], saturation: [100, 110] }
  const results = (votes: number) => ({
    votes,
    current: { shading: 'none', detail: 2 },
    parameters: {
      shading: [
        { value: 'mix', strength: 1, low: 0.6, high: 1.4 },
        { value: 'none', strength: -1, low: -1.4, high: -0.6 },
      ],
      detail: [
        { value: 6, strength: 0.1, low: -0.5, high: 0.7 },
        { value: 2, strength: 0, low: -0.6, high: 0.6 },
      ],
    },
  })

  it('names a variant after its settings, in any order', () => {
    expect(variantId({ shading: 'mix', detail: 2 })).toBe(variantId({ detail: 2, shading: 'mix' }))
    expect(variantId({ detail: 2 })).not.toBe(variantId({ detail: 4 }))
  })

  it('keeps the winners and never repeats a variant', () => {
    const next = nextGeneration(space, results(200), firstGeneration(space))
    expect(next[0]).toEqual({ shading: 'mix', detail: 6 })
    expect(new Set(next.map(variantId)).size).toBe(next.length)
    expect(next).toHaveLength(15)
  })

  it('only recommends a change that is clear and has enough votes', () => {
    expect(recommendations(results(20))).toEqual([])
    expect(recommendations(results(200))).toEqual([{ name: 'shading', from: 'none', to: 'mix' }])
  })
})

describe('vote API', () => {
  async function start() {
    const directory = mkdtempSync(join(tmpdir(), 'votes-'))
    const variantsFile = join(directory, 'variants.json')
    const hashes = { current: 'a', v1: 'b', v2: 'c' }
    writeFileSync(
      variantsFile,
      JSON.stringify({
        groups: { anime: { parameters, variants } },
        images: [{ id: 'girl', group: 'anime', credit: '', hashes }],
      }),
    )
    const api = await createVoteApi({
      variantsFile,
      dataDirectory: directory,
      minimumMilliseconds: 0,
    })
    const voter = '01234567-89ab-cdef-0123-456789abcdef'
    const call = (method: string, path: string, body = '') =>
      api(method, new URL(path, 'http://localhost'), body, '1.2.3.4')
    const pair = () => call('GET', `/api/vote/pair?voter=${voter}`)
    return { call, pair, directory }
  }

  it('stores a vote once, without the address', async () => {
    const { call, pair, directory } = await start()
    const [, offered] = await pair()
    const body = JSON.stringify({ token: offered.token, choice: 'a' })
    expect((await call('POST', '/api/vote', body))[0]).toBe(200)
    expect((await call('POST', '/api/vote', body))[0]).toBe(409)
    const saved = readFileSync(join(directory, 'votes.jsonl'), 'utf8')
    expect(saved.trim().split('\n')).toHaveLength(1)
    expect(saved).not.toContain('1.2.3.4')
    // the settings are kept, so the vote still means something after the variants change
    expect(JSON.parse(saved).values.a).toBeDefined()
  })

  it('refuses votes it did not offer', async () => {
    const { call, pair } = await start()
    const [, offered] = await pair()
    const forged = `${offered.token.slice(0, -2)}xx`
    const body = JSON.stringify({ token: forged, choice: 'a' })
    expect((await call('POST', '/api/vote', body))[0]).toBe(400)
    expect((await call('POST', '/api/vote', 'not json'))[0]).toBe(400)
  })

  it('limits how fast one address can ask', async () => {
    const { pair } = await start()
    let status = 200
    for (let i = 0; i < 100; i++) [status] = await pair()
    expect(status).toBe(429)
  })
})
