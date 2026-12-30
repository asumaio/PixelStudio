/**
 * Serves the built site (dist/) and the community vote API on localhost.
 * A reverse proxy adds HTTPS and compression.
 */

import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createVoteApi } from './votes.js'

const ROOT = resolve(fileURLToPath(new URL('../dist/', import.meta.url)))
const PORT = Number(process.env.PORT ?? 4180)
// systemd sets STATE_DIRECTORY; it is the only folder the service may write to
const DATA = process.env.STATE_DIRECTORY ?? fileURLToPath(new URL('../vote-data/', import.meta.url))
const MAX_BODY_BYTES = 2048

// without it the site still works, only voting is unavailable
const voteApi = await createVoteApi({
  variantsFile: join(ROOT, 'vote', 'variants.json'),
  dataDirectory: DATA,
}).catch((error) => {
  console.error('Voting is off:', error.message)
  return null
})

async function readBody(request) {
  let body = ''
  for await (const chunk of request) {
    body += chunk
    if (body.length > MAX_BODY_BYTES) return null
  }
  return body
}

async function answerApi(request, response) {
  let status = 503
  let answer = { error: 'Voting is not available right now' }
  const body = request.method === 'POST' ? await readBody(request) : ''
  if (body === null) {
    status = 413
    answer = { error: 'Too large' }
  } else if (voteApi) {
    // the server only listens on localhost, so the proxy's header can be trusted
    const address = request.headers['x-forwarded-for'] ?? request.socket.remoteAddress
    const url = new URL(request.url, 'http://localhost')
    ;[status, answer] = await voteApi(request.method, url, body, address)
  }
  response.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(JSON.stringify(answer))
}

const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
}

// the file a URL points to, or null when it is missing or outside the site
async function findFile(url) {
  let path
  try {
    path = decodeURIComponent(new URL(url, 'http://localhost').pathname)
  } catch {
    return null
  }
  const file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path)
  if (!file.startsWith(ROOT + sep)) return null
  const info = await stat(file).catch(() => null)
  return info?.isFile() ? { file, size: info.size } : null
}

createServer(async (request, response) => {
  if (request.url.startsWith('/api/')) {
    await answerApi(request, response).catch((error) => {
      console.error(error)
      response.destroy()
    })
    return
  }
  if (request.url === '/vote') {
    response.writeHead(301, { Location: '/vote/' }).end()
    return
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const found = await findFile(request.url)
  if (!found) {
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found')
    return
  }
  // build assets have a hash of their content in the name, so they never change
  const hashed = found.file.startsWith(join(ROOT, 'assets') + sep)
  response.writeHead(200, {
    'Content-Type': CONTENT_TYPES[extname(found.file)] ?? 'application/octet-stream',
    'Content-Length': found.size,
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  })
  if (request.method === 'HEAD') {
    response.end()
    return
  }
  createReadStream(found.file)
    .on('error', () => response.destroy())
    .pipe(response)
}).listen(PORT, '127.0.0.1', () => console.log(`Pixel Studio on http://127.0.0.1:${PORT}`))
