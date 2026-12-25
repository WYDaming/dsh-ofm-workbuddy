/**
 * Link this checkout into a DSH profile as `dsh-ofm-workbuddy`.
 * Usage: node scripts/install-profile.mjs [profileName=desktop]
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const packageName = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).name
const profileName = process.argv[2] || 'desktop'
const dshHome = process.env.DSH_HOME?.trim() || path.join(os.homedir(), '.dsh')
const profileDir = path.join(dshHome, 'profiles', profileName)
const manifestPath = path.join(profileDir, 'package.json')

if (!fs.existsSync(manifestPath)) {
  console.error(`DSH profile not found: ${profileDir}`)
  process.exit(1)
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
if (!fs.existsSync(path.join(root, 'node_modules'))) {
  const installed = spawnSync(npm, ['install', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' })
  if (installed.status !== 0) process.exit(installed.status ?? 1)
}
if (!fs.existsSync(path.join(root, 'client.js'))) {
  const built = spawnSync(process.execPath, ['scripts/build-client.mjs'], { cwd: root, stdio: 'inherit' })
  if (built.status !== 0) process.exit(built.status ?? 1)
}

const raw = fs.readFileSync(manifestPath, 'utf8')
const manifest = JSON.parse(raw)
const backup = `${manifestPath}.bak-ofm-workbuddy-${Date.now()}`
fs.writeFileSync(backup, raw)

manifest.dependencies ??= {}
manifest.dependencies[packageName] = `link:${root.replace(/\\/g, '/')}`
manifest.dsh ??= {}
manifest.dsh.profile ??= {}
const replace = new Set(['@ebony-vinyl/dsh-our-free-model', '@sixzjd/dsh-workbuddy-connect'])
const bundles = Array.isArray(manifest.dsh.profile.bundles) ? manifest.dsh.profile.bundles : []
const nextBundles = []
let inserted = false
for (const bundle of bundles) {
  if (replace.has(bundle)) {
    if (!inserted) { nextBundles.push(packageName); inserted = true }
    continue
  }
  if (bundle === packageName) { inserted = true }
  nextBundles.push(bundle)
}
if (!inserted) nextBundles.push(packageName)
manifest.dsh.profile.bundles = nextBundles

for (const old of replace) delete manifest.dependencies[old]
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')

const nodeModules = path.join(profileDir, 'node_modules')
fs.mkdirSync(nodeModules, { recursive: true })
const linkPath = path.join(nodeModules, packageName)
try { fs.rmSync(linkPath, { recursive: true, force: true }) } catch { /* ignore */ }
fs.symlinkSync(root, linkPath, process.platform === 'win32' ? 'junction' : 'dir')

console.log(`installed ${packageName} into profile "${profileName}"`)
console.log(`backup: ${backup}`)
console.log('restart DSH to load the fused plugin.')
