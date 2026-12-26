/**
 * Build the merged browser half:
 *   OFM client.js (from the installed @ebony-vinyl/dsh-our-free-model package)
 *   + the WorkBuddy page/tab patch stored in patch/workbuddy-page.js.gz.b64
 *   + module id rewritten to this package's name.
 *
 * Run by `npm install` (postinstall) and by the GitHub workflow. The generated
 * client.js is committed so users installing the repository do not need a build.
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const require = createRequire(import.meta.url)

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const moduleId = manifest.name

const ofmRoot = path.dirname(require.resolve('@ebony-vinyl/dsh-our-free-model/package.json'))
const sourcePath = path.join(ofmRoot, 'client.js')
const outPath = path.join(root, 'client.js')

let source = fs.readFileSync(sourcePath, 'utf8')

const MARK_BEGIN = '/* OFM_WORKBUDDY_PAGE_BEGIN */'
const MARK_END = '/* OFM_WORKBUDDY_PAGE_END */'
if (source.includes(MARK_BEGIN)) {
  console.log('OFM client already contains WorkBuddy code; rebuilding from scratch is not needed')
} else {
  const replaceOnce = (from, to, label) => {
    const count = source.split(from).length - 1
    if (count !== 1) {
      throw new Error(`anchor failed for ${label}: expected 1 match, got ${count}`)
    }
    source = source.replace(from, to)
  }

  const packed = fs.readFileSync(path.join(root, 'patch', 'workbuddy-page.js.gz.b64'), 'utf8').trim()
  const snippet = zlib.gunzipSync(Buffer.from(packed, 'base64')).toString('utf8').trimEnd()

  const registrationAnchor = '    // ── registration ──────────────────────────────────────────────────────────'
  replaceOnce(registrationAnchor, `${MARK_BEGIN}\n${snippet}\n    ${MARK_END}\n\n${registrationAnchor}`, 'insert page')

  // Append 'workbuddy' to the TABS array whatever upstream pages it currently lists.
  const tabsMatch = source.match(/const TABS = \[[^\]]*\]/)
  if (!tabsMatch) throw new Error('anchor failed for TABS: const TABS = [...] not found')
  const tabsDeclaration = tabsMatch[0]
  if (tabsDeclaration.includes("'workbuddy'")) throw new Error('anchor failed for TABS: workbuddy already listed')
  const tabsPatched = tabsDeclaration.replace(/\]$/, ", 'workbuddy']")
  replaceOnce(tabsDeclaration, tabsPatched, 'TABS')

  replaceOnce(
    "        ['picks', t('nav.tab.picks'), null],\n",
    "        ['picks', t('nav.tab.picks'), null],\n        ['workbuddy', 'WorkBuddy', null],\n",
    'tabs array',
  )

  replaceOnce(
    "        ['about', t('nav.group.about'), ['picks', 'feedback']],\n",
    "        ['about', t('nav.group.about'), ['picks', 'feedback']],\n        ['workbuddy', 'WorkBuddy', ['workbuddy']],\n",
    'tabGroups',
  )

  replaceOnce(
    "            setGroupId(next.gid)\n            setDockOpen(true)\n            if (!next.items.includes(tab)) setTab(next.items[0])\n            groupRefs.current[next.gid]?.focus?.()",
    "            setGroupId(next.gid)\n            if (next.gid === 'workbuddy') {\n              setTab('workbuddy')\n              setDockOpen(false)\n            } else {\n              setDockOpen(true)\n              if (!next.items.includes(tab)) setTab(next.items[0])\n            }\n            groupRefs.current[next.gid]?.focus?.()",
    'keyboard group nav',
  )

  replaceOnce(
    "              key: group.gid, type: 'button', role: 'tab', className: 'ofm_navgroup',",
    "              key: group.gid, type: 'button', role: 'tab', className: 'ofm_navgroup' + (group.gid === 'workbuddy' ? ' ofm_navwb' : ''),",
    'group class',
  )

  replaceOnce(
    "              onMouseEnter: () => { cancelDockClose(); setGroupId(group.gid); setDockOpen(true) },\n              onFocus: () => { cancelDockClose(); setGroupId(group.gid); setDockOpen(true) },\n              onClick: () => {\n                cancelDockClose()\n                const same = group.gid === activeGroup.gid\n                setGroupId(group.gid)\n                if (!group.items.includes(tab)) {\n                  setTab(group.items[0])\n                  setDockOpen(true)\n                } else {\n                  setDockOpen(same ? !dockOpen : true)\n                }\n              },",
    "              onMouseEnter: () => { cancelDockClose(); setGroupId(group.gid); setDockOpen(group.gid !== 'workbuddy') },\n              onFocus: () => { cancelDockClose(); setGroupId(group.gid); setDockOpen(group.gid !== 'workbuddy') },\n              onClick: () => {\n                cancelDockClose()\n                if (group.gid === 'workbuddy') {\n                  setGroupId(group.gid)\n                  setTab('workbuddy')\n                  setDockOpen(false)\n                  setCmdOpen(false)\n                  return\n                }\n                const same = group.gid === activeGroup.gid\n                setGroupId(group.gid)\n                if (!group.items.includes(tab)) {\n                  setTab(group.items[0])\n                  setDockOpen(true)\n                } else {\n                  setDockOpen(same ? !dockOpen : true)\n                }\n              },",
    'group handlers',
  )

  // The page switch moved to a ternary chain: prepend the workbuddy branch
  // before whatever page condition upstream starts that chain with.
  const pageSwitchAnchor = "      const page = tab === 'guide' ? h(GuidePage, { t, data, go: jumpTo, goStudio })"
  replaceOnce(
    pageSwitchAnchor,
    "      const page = tab === 'workbuddy'\n        ? h(WorkBuddyPage, { t })\n        : tab === 'guide' ? h(GuidePage, { t, data, go: jumpTo, goStudio })",
    'page switch',
  )
}

const idFrom = "  id: '@ebony-vinyl/dsh-our-free-model',"
if (!source.includes(idFrom)) {
  throw new Error('module id anchor not found in OFM client')
}
source = source.replace(idFrom, `  id: '${moduleId}',`)

fs.writeFileSync(outPath, source, 'utf8')
console.log(`built ${outPath} (${Buffer.byteLength(source, 'utf8')} bytes, module id ${moduleId})`)
