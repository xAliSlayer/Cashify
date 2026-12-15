import { homedir } from 'node:os'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import tauri from '@tauri-apps/cli'

// Rust embeds Cargo source paths even in stripped binaries. The encoded form
// keeps a profile with spaces in one argument and affects only this build.
const env = process.env
// Tauri switches the process directory to src-tauri during the build.
const root = resolve(import.meta.dirname, '..')
const output = resolve(root, 'src-tauri', env.CARGO_TARGET_DIR || 'target')
const flags = env.CARGO_ENCODED_RUSTFLAGS ?? env.RUSTFLAGS?.trim().split(/\s+/).join('\x1f')
const profile = homedir()
env.CARGO_ENCODED_RUSTFLAGS = [flags, `--remap-path-prefix=${profile}=/build`]
  .filter(Boolean).join('\x1f')

await tauri.run(['build', '--bundles', 'nsis', '--', '--locked'], 'npm run installer')

const exe = readFileSync(resolve(output, 'release/cashify.exe'))
for (const path of [profile, profile.replaceAll('\\', '/')]) {
  if (exe.includes(path) || exe.includes(path, 0, 'utf16le')) {
    throw new Error('The Windows executable still contains the local profile path.')
  }
}
for (const name of ['FRONTEND-NOTICES.txt', 'NATIVE-NOTICES.txt']) {
  const notice = readFileSync(resolve(root, name))
  if (!notice.length || !exe.includes(notice)) throw new Error(`Missing embedded resource: ${name}`)
}
