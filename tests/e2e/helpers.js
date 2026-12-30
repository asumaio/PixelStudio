// Shared by the tests and the README image script.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const CONTENT_TYPES = {
  html: 'text/html',
  js: 'text/javascript',
  map: 'application/json',
  css: 'text/css',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  png: 'image/png',
}

// CHROME=/path/to/chrome uses an installed browser instead of the Playwright one
export const launch = () =>
  chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})

// serves the built site (dist/) on a free port
export const serve = () =>
  new Promise((resolve) => {
    const server = http.createServer((request, response) => {
      let url = decodeURIComponent(request.url.split('?')[0])
      if (url === '/') url = '/index.html'
      try {
        const body = fs.readFileSync(path.join(ROOT, 'dist', path.normalize(url)))
        const type = CONTENT_TYPES[url.split('.').pop()] || 'text/plain'
        response.setHeader('content-type', `${type}; charset=utf-8`)
        response.end(body)
      } catch {
        response.statusCode = 404
        response.end()
      }
    })
    server.listen(0, () =>
      resolve({
        url: `http://localhost:${server.address().port}`,
        close: () => server.close(),
      }),
    )
  })

// opens the studio; page errors are added to `errors` and dialogs are accepted
export async function open(browser, url, errors) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } })
  // the vote pop-up would cover the page in the middle of a long test
  await page.addInitScript(() => {
    localStorage.ps_voteInvite = String(Number.MAX_SAFE_INTEGER)
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'test' : undefined))
  await page.goto(url)
  return page
}

// waits for the conversion to finish
export async function done(page) {
  await page.waitForTimeout(700)
  await page.waitForSelector('#export:not([disabled])', { timeout: 240000 })
  await page.waitForTimeout(300)
}
