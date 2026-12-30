/**
 * The community vote API.
 *
 *   GET  /api/vote/pair?group=anime&voter=ID   two conversions to compare, plus a signed token
 *   POST /api/vote   { token, choice }         choice is "a", "b" or "tie"
 *   GET  /api/vote/results                     what the votes say so far (no personal data)
 *
 * A vote is only accepted with a token this server issued, once, so votes cannot be made up.
 * Votes are appended to votes.jsonl. Each one has the date, a random id the browser chose, the two
 * variants with their settings and the version of the engine that drew them; IP addresses are only counted in memory, to limit how fast anyone can vote.
 */

import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { appendFile, mkdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { choosePair, fit, summarise } from '../vote/model.js'

const TOKEN_MINUTES = 30
const REQUESTS_PER_MINUTE = 90
const MAX_FILE_BYTES = 50 * 1024 * 1024
const CHECK_SHARE = 0.08 // how many pairs are attention checks
const MAX_FAILED_CHECKS = 1
const VOTES_COUNTED_PER_VOTER = 200 // beyond this, one person's votes weigh less
const REFIT_EVERY = 10

const VOTER_ID = /^[a-f0-9-]{36}$/

export async function createVoteApi({ variantsFile, dataDirectory, minimumMilliseconds = 700 }) {
  const data = JSON.parse(await readFile(variantsFile, 'utf8'))
  const votesFile = join(dataDirectory, 'votes.jsonl')
  await mkdir(dataDirectory, { recursive: true })
  const secret = randomBytes(32)
  const usedTokens = new Map() // id -> when it expires
  const requests = new Map() // IP address -> requests in the current minute
  setInterval(() => {
    requests.clear()
    for (const [id, expires] of usedTokens) if (expires < Date.now()) usedTokens.delete(id)
  }, 60_000).unref()

  const votes = []
  const models = new Map() // group -> { model, votes it was fitted with }
  const seenPairs = new Set()
  const votesByVoter = new Map()
  const failedChecks = new Map()

  const pairKey = (voter, image, a, b) => `${voter}|${image}|${[a, b].sort().join('|')}`
  const remember = (vote) => {
    votes.push(vote)
    seenPairs.add(pairKey(vote.voter, vote.image, vote.a, vote.b))
    votesByVoter.set(vote.voter, (votesByVoter.get(vote.voter) ?? 0) + 1)
    const failed =
      (vote.a === 'check' && vote.choice === 'a') || (vote.b === 'check' && vote.choice === 'b')
    if (failed) failedChecks.set(vote.voter, (failedChecks.get(vote.voter) ?? 0) + 1)
  }

  for (const line of (await readFile(votesFile, 'utf8').catch(() => '')).split('\n')) {
    try {
      if (line) remember(JSON.parse(line))
    } catch {
      // a line cut short by a crash
    }
  }

  const trusted = (voter) => (failedChecks.get(voter) ?? 0) <= MAX_FAILED_CHECKS

  // the votes of a group that the model learns from
  // Votes carry their settings, so those on variants of earlier generations still count.
  // Attention checks have no settings on one side and are left out.
  function usableVotes(group) {
    return votes
      .filter((v) => v.group === group && v.values?.a && v.values?.b && trusted(v.voter))
      .map((v) => ({
        a: v.values.a,
        b: v.values.b,
        score: v.choice === 'a' ? 1 : v.choice === 'b' ? 0 : 0.5,
        weight: Math.min(1, VOTES_COUNTED_PER_VOTER / votesByVoter.get(v.voter)),
      }))
  }

  function modelOf(group) {
    const known = models.get(group)
    // fitting takes longer as votes pile up, so it is done less often
    const newVotes = Math.max(REFIT_EVERY, votes.length / 100)
    if (known && votes.length - known.votes < newVotes) return known.model
    const model = fit(data.groups[group].parameters, usableVotes(group))
    models.set(group, { model, votes: votes.length })
    return model
  }

  const sign = (text) => createHmac('sha256', secret).update(text).digest('base64url')

  function issueToken(payload) {
    const text = Buffer.from(JSON.stringify(payload)).toString('base64url')
    return `${text}.${sign(text)}`
  }

  function readToken(token) {
    const [text, signature] = String(token).split('.')
    const expected = Buffer.from(sign(text ?? ''))
    const given = Buffer.from(signature ?? '')
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
    return JSON.parse(Buffer.from(text, 'base64url').toString())
  }

  function nextPair(group, voter) {
    const images = data.images.filter((image) => !group || image.group === group)
    // a few tries: this voter may have seen the first pair drawn
    for (let attempt = 0; attempt < 30; attempt++) {
      const image = images[Math.floor(Math.random() * images.length)]
      if (!image) return null
      const { variants } = data.groups[image.group]
      const differs = (a, b) =>
        image.hashes[a.id] !== image.hashes[b.id] &&
        !seenPairs.has(pairKey(voter, image.id, a.id, b.id))
      let pair
      if (Math.random() < CHECK_SHARE) {
        const other = variants[Math.floor(Math.random() * variants.length)].id
        pair = Math.random() < 0.5 ? ['check', other] : [other, 'check']
      } else {
        const chosen = choosePair(modelOf(image.group), variants, differs)
        pair = chosen?.map((v) => v.id)
      }
      if (pair) return { image, a: pair[0], b: pair[1] }
    }
    return null
  }

  // anyone may ask for the results, so they are worked out at most once a minute
  let cached = { at: 0, value: null }
  function results() {
    if (Date.now() - cached.at > 60_000) cached = { at: Date.now(), value: computeResults() }
    return cached.value
  }

  function computeResults() {
    const trustedVotes = votes.filter((v) => trusted(v.voter))
    return {
      votes: trustedVotes.length,
      voters: new Set(trustedVotes.map((v) => v.voter)).size,
      groups: Object.fromEntries(
        Object.entries(data.groups).map(([name, group]) => [
          name,
          {
            votes: usableVotes(name).length,
            current: group.variants[0].values,
            parameters: summarise(group.parameters, fit(group.parameters, usableVotes(name))),
          },
        ]),
      ),
    }
  }

  async function saveVote({ voter, image, a, b, issued, id }, choice) {
    const size = (await stat(votesFile).catch(() => null))?.size ?? 0
    if (size > MAX_FILE_BYTES) return [507, { error: 'The vote file is full' }]
    if (usedTokens.has(id)) return [409, { error: 'Already counted' }]
    if (Date.now() - issued < minimumMilliseconds) return [429, { error: 'Too fast' }]
    usedTokens.set(id, issued + TOKEN_MINUTES * 60_000)
    const { group } = data.images.find((i) => i.id === image)
    const settingsOf = (variant) =>
      data.groups[group].variants.find((v) => v.id === variant)?.values
    const vote = {
      date: new Date().toISOString().slice(0, 10),
      voter,
      image,
      group,
      a,
      b,
      values: { a: settingsOf(a), b: settingsOf(b) },
      engine: data.engine,
      choice,
    }
    await appendFile(votesFile, `${JSON.stringify(vote)}\n`)
    remember(vote)
    return [200, { ok: true }]
  }

  // returns [status, body]
  return async function handle(method, url, body, address) {
    const count = (requests.get(address) ?? 0) + 1
    requests.set(address, count)
    if (count > REQUESTS_PER_MINUTE) return [429, { error: 'Slow down a little' }]

    if (method === 'GET' && url.pathname === '/api/vote/results') return [200, results()]

    if (method === 'GET' && url.pathname === '/api/vote/pair') {
      const voter = url.searchParams.get('voter') ?? ''
      const group = url.searchParams.get('group') ?? ''
      if (!VOTER_ID.test(voter) || (group && !data.groups[group])) {
        return [400, { error: 'Bad request' }]
      }
      const pair = nextPair(group, voter)
      if (!pair) return [404, { error: 'Nothing left to compare here' }]
      const issued = Date.now()
      const token = issueToken({
        voter,
        image: pair.image.id,
        a: pair.a,
        b: pair.b,
        issued,
        id: randomUUID(),
      })
      return [
        200,
        {
          token,
          image: pair.image.id,
          credit: pair.image.credit,
          a: pair.a,
          b: pair.b,
          yours: votesByVoter.get(voter) ?? 0,
          everyone: votes.length,
        },
      ]
    }

    if (method === 'POST' && url.pathname === '/api/vote') {
      let message
      try {
        message = JSON.parse(body)
      } catch {
        return [400, { error: 'Bad request' }]
      }
      const payload = readToken(message?.token)
      if (!payload || !['a', 'b', 'tie'].includes(message.choice)) {
        return [400, { error: 'Bad request' }]
      }
      if (Date.now() - payload.issued > TOKEN_MINUTES * 60_000) {
        return [410, { error: 'This pair expired' }]
      }
      return saveVote(payload, message.choice)
    }

    return [404, { error: 'Not found' }]
  }
}
