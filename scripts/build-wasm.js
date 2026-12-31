// Compiles src/engine/wasm/kernels.c (needs clang with its wasm-ld):  npm run build:wasm
// The result is committed, so building and testing the app needs no C compiler.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const folder = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'src',
  'engine',
  'wasm',
)
const binary = path.join(os.tmpdir(), 'pixel-studio-kernels.wasm')

execFileSync(
  process.env.CLANG ?? 'clang',
  [
    '--target=wasm32',
    '-O3',
    '-msimd128',
    '-mbulk-memory',
    // never fuse or reorder float operations: the results must match bit for bit
    '-ffp-contract=off',
    '-fno-fast-math',
    '-nostdlib',
    '-Wl,--no-entry',
    '-Wl,--strip-all',
    '-o',
    binary,
    path.join(folder, 'kernels.c'),
  ],
  { stdio: 'inherit' },
)

const bytes = fs.readFileSync(binary).toString('base64')
fs.writeFileSync(
  path.join(folder, 'kernels.wasm.ts'),
  `/** Generated from kernels.c by \`npm run build:wasm\`: do not edit. */\nexport const KERNELS =\n  '${bytes}'\n`,
)
console.log(`kernels.wasm.ts: ${bytes.length} characters`)
