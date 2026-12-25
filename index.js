/**
 * OFM × WorkBuddy 融合插件 — host half.
 *
 * 一个 DSH 插件入口同时启动两套上游能力：
 *   - @ebony-vinyl/dsh-our-free-model：模型网关、账号渠道、模型探测与 OFM 设置页。
 *   - @sixzjd/dsh-workbuddy-connect：WorkBuddy 国际版 / 国内版模型路由、账号与签到接口。
 *
 * 浏览器半身 client.js 是构建时给 OFM 客户端注入 WorkBuddy 页面后得到的单文件。
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply as applyOfm } from '@ebony-vinyl/dsh-our-free-model'
import { apply as applyWorkBuddy } from '@sixzjd/dsh-workbuddy-connect'

export const name = 'our-free-model-workbuddy'
export const inject = ['llm']

const PACKAGE_NAME = 'dsh-ofm-workbuddy'
const PKG_ROOT = path.dirname(fileURLToPath(import.meta.url))

/**
 * Keep WorkBuddy's credential/catalog directory inside the DSH profile that
 * declares this fused plugin, so upgrading from the standalone connector keeps
 * the existing login and model settings. Falls back to WorkBuddy's own default.
 */
function ensureWorkBuddyDataDir() {
  if (process.env.DSH_WORKBUDDY_DATA_DIR) return
  const home = process.env.DSH_HOME?.trim() || path.join(os.homedir(), '.dsh')
  const profilesRoot = path.join(home, 'profiles')
  let entries
  try {
    entries = fs.readdirSync(profilesRoot, { withFileTypes: true })
  } catch {
    return
  }
  const candidates = []
  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue
    const profileDir = path.join(profilesRoot, entry.name)
    try {
      const manifest = JSON.parse(fs.readFileSync(path.join(profileDir, 'package.json'), 'utf8'))
      const declared = manifest.dependencies?.[PACKAGE_NAME] ?? manifest.devDependencies?.[PACKAGE_NAME]
      if (typeof declared === 'string') candidates.push(profileDir)
    } catch { /* ignore non-profile folders */ }
  }
  if (candidates.length === 0) return
  let chosen = candidates[0]
  if (candidates.length > 1) {
    try {
      const own = fs.realpathSync(PKG_ROOT)
      const linked = candidates.find(profileDir => {
        try {
          return fs.realpathSync(path.join(profileDir, 'node_modules', PACKAGE_NAME)) === own
        } catch {
          return false
        }
      })
      if (linked) chosen = linked
    } catch { /* keep the first matching profile */ }
  }
  process.env.DSH_WORKBUDDY_DATA_DIR = path.join(chosen, '.dsh-workbuddy-connect')
}

export async function apply(ctx, config = {}) {
  ensureWorkBuddyDataDir()

  const ofmConfig = { ...config, distribution: 'managed' }
  const workbuddyConfig = config?.workbuddy && typeof config.workbuddy === 'object'
    ? config.workbuddy
    : {}

  await Promise.resolve(applyOfm(ctx, ofmConfig))
  await Promise.resolve(applyWorkBuddy(ctx, workbuddyConfig))
}

export default { name, inject, apply }
