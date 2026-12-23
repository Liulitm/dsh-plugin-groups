import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const clientPath = path.join(root, 'client.js')
const clientCode = fs.readFileSync(clientPath, 'utf8')

// 1. Syntax parse as classic script (ModuleLoader artifact format).
new vm.Script(clientCode, { filename: 'client.js' })

// 2. Load factory without touching DOM at factory time; forbid non-react requires.
let captured = null
const fakeWindow = { __ModuleLoader__: { load(entry) { captured = entry } } }
const loadFn = new Function('window', 'document', 'navigator', clientCode)
loadFn(fakeWindow, {}, {})
assert(captured !== null, 'client.js must call window.__ModuleLoader__.load')
assert.equal(captured.id, '@liulitm/dsh-plugin-groups', 'module loader id must equal package name')

const ReactStub = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
  useRef: initial => ({ current: initial }),
  useMemo: fn => fn(),
  useCallback: fn => fn,
}
const mod = captured.factory((name) => {
  assert.equal(name, 'react', `client module must not require "${name}" (only react allowed)`)
  return ReactStub
})

assert.deepEqual(Object.keys(mod), ['inject', 'apply'], 'module export must expose only inject and apply')
assert(mod.inject.includes('slots') && mod.inject.includes('locale') && mod.inject.includes('remote.pluginManager'))
const p = mod.__pure

// ---------------------------------------------------------------------------
// Locale dictionary parity
// ---------------------------------------------------------------------------
assert.deepEqual(Object.keys(p.zh).sort(), Object.keys(p.en).sort(), 'zh and en dictionaries must have identical keys')

function makeT(dict) {
  return (key, params) => {
    const raw = dict[key]
    assert.equal(typeof raw, 'string', `missing locale key: ${key}`)
    if (!params) return raw
    return raw.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : `{${k}}`))
  }
}
const tZh = makeT(p.zh)

// ---------------------------------------------------------------------------
// CSS rules: only --dsw-alias-* token references, prefixed classes, no body portal
// ---------------------------------------------------------------------------
for (const m of p.CSS.matchAll(/var\(\s*(--[A-Za-z0-9-]+)/g)) {
  assert(m[1].startsWith('--dsw-alias-'), `CSS references non-alias token: ${m[1]}`)
}
assert(!clientCode.includes('createPortal'), 'client must not portal to document.body')
assert(!/document\.body/.test(clientCode), 'client must not touch document.body')
assert(!clientCode.includes("require('@deepseek-ai/"), 'client must not require Harness client packages')

// ---------------------------------------------------------------------------
// Layout normalization & group operations
// ---------------------------------------------------------------------------
const empty = p.defaultLayout()
assert.deepEqual(empty, { groups: [], ungroupedOrder: [], ungroupedCollapsed: false })
assert.deepEqual(p.normalizeLayout(null), empty)
assert.deepEqual(p.normalizeLayout(42), empty)
assert.deepEqual(p.normalizeLayout({ groups: 'nope' }), empty)

const normalized = p.normalizeLayout({
  groups: [
    { id: 'g1', name: '  A组  ', collapsed: true, items: ['a', 'a', 'b', ''] },
    { id: 'g1', name: 'B组', items: ['b', 'c'] },
    { id: '__ungrouped__', name: '坏id组', items: ['z'] },
    { id: 'empty', name: '   ', items: ['ignored'] },
  ],
  ungroupedOrder: ['u1', 'a', 'u1', 'c'],
  ungroupedCollapsed: true,
})
assert.equal(normalized.groups.length, 3)
assert.equal(normalized.groups[0].name, 'A组')
assert.deepEqual(normalized.groups[0].items, ['a', 'b'])
assert.notEqual(normalized.groups[1].id, normalized.groups[0].id, 'duplicate ids must be uniquified')
assert.deepEqual(normalized.groups[1].items, ['c'], 'a package cannot belong to two custom groups')
assert.equal(normalized.groups[2].id, 'g_2', 'reserved ungrouped id is replaced with fallback id')
assert.equal(new Set(normalized.groups.map(g => g.id)).size, 3, 'all group ids unique and none equal reserved ungrouped id')
assert.deepEqual(normalized.ungroupedOrder, ['u1'], 'ungroupedOrder excludes packages already in custom groups')

let l = p.defaultLayout()
assert.equal(p.createGroup(l, '   '), l, 'empty group name is a no-op')
l = p.createGroup(l, '界面工具', 'g_ui')
l = p.createGroup(l, '后端工具', 'g_back')
assert.deepEqual(l.groups.map(g => g.name), ['界面工具', '后端工具'])

l = p.renameGroup(l, 'g_ui', '  UI 增强  ')
assert.equal(l.groups[0].name, 'UI 增强')
assert.equal(p.renameGroup(l, 'g_ui', '   '), l)

l = p.moveGroupOrder(l, 'g_back', -1)
assert.deepEqual(l.groups.map(g => g.id), ['g_back', 'g_ui'])
assert.equal(p.moveGroupOrder(l, 'g_back', -1), l, 'moving first group up is a no-op')

l = p.toggleGroupCollapsed(l, p.UNGROUPED_ID)
assert.equal(l.ungroupedCollapsed, true)
l = p.toggleGroupCollapsed(l, 'g_ui')
assert.equal(l.groups[1].collapsed, true)

// ---------------------------------------------------------------------------
// Drag & drop placement (reorder within group, move across groups, ungrouped)
// ---------------------------------------------------------------------------
const base = p.normalizeLayout({
  groups: [
    { id: 'g1', name: 'G1', items: ['a', 'b', 'c'] },
    { id: 'g2', name: 'G2', items: ['x', 'y'] },
  ],
  ungroupedOrder: ['u1'],
})

assert.deepEqual(p.moveCard(base, 'a', 'g1', 'c', 'after').groups[0].items, ['b', 'c', 'a'])
assert.deepEqual(p.moveCard(base, 'c', 'g1', 'a', 'before').groups[0].items, ['c', 'a', 'b'])

const cross = p.moveCard(base, 'b', 'g2', 'y', 'before')
assert.deepEqual(cross.groups[0].items, ['a', 'c'])
assert.deepEqual(cross.groups[1].items, ['x', 'b', 'y'])
assert.deepEqual(base.groups[0].items, ['a', 'b', 'c'], 'moveCard must not mutate input layout')

const crossEnd = p.moveCard(base, 'b', 'g2', null, 'end')
assert.deepEqual(crossEnd.groups[1].items, ['x', 'y', 'b'])

const toUngrouped = p.moveCard(base, 'x', p.UNGROUPED_ID, 'u1', 'after')
assert.deepEqual(toUngrouped.groups[1].items, ['y'])
assert.deepEqual(toUngrouped.ungroupedOrder, ['u1', 'x'])

assert.equal(p.moveCard(base, 'a', 'g1', 'a', 'before'), base, 'dropping on self with before/after is a no-op')

const fallback = p.moveCard(base, 'a', 'missing-group-id', null, 'end')
assert.deepEqual(fallback.groups[0].items, ['b', 'c'])
assert.deepEqual(fallback.ungroupedOrder, ['u1', 'a'], 'unknown target group falls back to ungrouped')

// Regression (UX review blocker): implicit alphabetical ungrouped items must materialize before moving
{
  const installed = ['d', 'a', 'b', 'c']
  const fresh = p.defaultLayout()
  const ugNames = layout => p.buildSections(layout, installed).find(s => s.isUngrouped).names
  assert.deepEqual(ugNames(fresh), ['a', 'b', 'c', 'd'])
  assert.deepEqual(ugNames(p.moveCard(fresh, 'd', p.UNGROUPED_ID, 'b', 'before', installed)), ['a', 'd', 'b', 'c'])
  assert.deepEqual(ugNames(p.moveCard(fresh, 'b', p.UNGROUPED_ID, 'c', 'after', installed)), ['a', 'c', 'b', 'd'])
  assert.deepEqual(ugNames(p.moveCard(fresh, 'a', p.UNGROUPED_ID, null, 'end', installed)), ['b', 'c', 'd', 'a'])

  const partial = { groups: [], ungroupedOrder: ['c'], ungroupedCollapsed: false }
  assert.deepEqual(ugNames(partial), ['c', 'a', 'b', 'd'])
  assert.deepEqual(ugNames(p.moveCard(partial, 'd', p.UNGROUPED_ID, 'a', 'after', installed)), ['c', 'a', 'd', 'b'])

  // Stale uninstalled entries keep their relative position without corrupting visible order
  const withStale = { groups: [], ungroupedOrder: ['stale1', 'c'], ungroupedCollapsed: false }
  const movedStale = p.moveCard(withStale, 'a', p.UNGROUPED_ID, 'b', 'after', installed)
  assert.deepEqual(ugNames(movedStale), ['c', 'b', 'a', 'd'])
  assert(movedStale.ungroupedOrder.includes('stale1'), 'stale entry kept in storage')
}

// Keyboard handle movement (Up/Down within group, Left/Right across groups)
{
  const installed = ['a', 'b', 'c']
  const l0 = p.normalizeLayout({ groups: [{ id: 'g1', name: 'G1', items: ['a', 'b', 'c'] }], ungroupedOrder: [] })
  const ids = ['g1', p.UNGROUPED_ID]
  assert.deepEqual(p.keyboardMoveCard(l0, 'a', 'g1', 'ArrowDown', ['a', 'b', 'c'], ids, installed).groups[0].items, ['b', 'a', 'c'])
  assert.deepEqual(p.keyboardMoveCard(l0, 'b', 'g1', 'ArrowUp', ['a', 'b', 'c'], ids, installed).groups[0].items, ['b', 'a', 'c'])
  assert.equal(p.keyboardMoveCard(l0, 'a', 'g1', 'ArrowUp', ['a', 'b', 'c'], ids, installed), l0)

  const right = p.keyboardMoveCard(l0, 'b', 'g1', 'ArrowRight', ['a', 'b', 'c'], ids, installed)
  assert.deepEqual(right.groups[0].items, ['a', 'c'])
  assert.deepEqual(p.buildSections(right, installed).find(s => s.isUngrouped).names, ['b'])

  // From ungrouped (last section), ArrowLeft moves to the section to its left
  const ugItem = p.buildSections(right, installed).find(s => s.isUngrouped).names[0]
  const leftBack = p.keyboardMoveCard(right, ugItem, p.UNGROUPED_ID, 'ArrowLeft', [ugItem], ids, installed)
  assert.deepEqual(leftBack.groups[0].items, ['a', 'c', 'b'])
  assert.equal(p.keyboardMoveCard(l0, 'a', 'g1', 'ArrowLeft', ['a', 'b', 'c'], ids, installed), l0, 'first group ArrowLeft is a no-op')
}

// ---------------------------------------------------------------------------
// Section building: order, stale items hidden, deleted groups return to ungrouped
// ---------------------------------------------------------------------------
const secLayout = p.normalizeLayout({
  groups: [
    { id: 'g1', name: '工具', items: ['c', 'a', 'uninstalled-later'] },
    { id: 'g2', name: '网络', items: ['b'] },
  ],
  ungroupedOrder: ['u2', 'u1'],
})
const installed = ['a', 'b', 'c', 'u1', 'u2', 'u3']
let sections = p.buildSections(secLayout, installed)
assert.equal(sections.length, 3)
assert.deepEqual(sections[0].names, ['c', 'a'])
assert.deepEqual(sections[1].names, ['b'])
assert.equal(sections[2].isUngrouped, true)
assert.deepEqual(sections[2].names, ['u2', 'u1', 'u3'], 'explicitly ordered ungrouped first, new ungrouped appended alphabetically')

sections = p.buildSections(p.deleteGroup(secLayout, 'g1'), installed)
assert.equal(sections.length, 2)
assert(sections[1].names.includes('a') && sections[1].names.includes('c'), 'deleting a group returns its packages to ungrouped')

// Deleting a group preserves deleted items' relative order at the end of ungrouped
{
  const lDel = p.normalizeLayout({
    groups: [{ id: 'gd', name: 'Del', items: ['d', 'a'] }],
    ungroupedOrder: ['z'],
  })
  const next = p.deleteGroup(lDel, 'gd', ['d', 'a', 'm', 'z'])
  const ug = p.buildSections(next, ['d', 'a', 'm', 'z']).find(s => s.isUngrouped).names
  assert.deepEqual(ug, ['z', 'm', 'd', 'a'], 'existing ungrouped stays put; deleted group items keep relative order at ungrouped end')
}

// localStorage persistence helper return values and corrupted JSON safety
{
  const store = new Map()
  globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)) },
  }
  try {
    const okL = p.createGroup(p.defaultLayout(), '持久化组', 'gp1')
    assert.equal(p.writeStoredLayout(okL), true)
    assert.deepEqual(p.normalizeLayout(p.readStoredLayout()), okL, 'round-trip read from localStorage')
    store.set(p.STORAGE_KEY, '{not-json')
    assert.deepEqual(p.readStoredLayout(), p.defaultLayout(), 'corrupted JSON falls back to default layout')
    globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError') }
    assert.equal(p.writeStoredLayout(okL), false, 'write failure returns false')
  } finally {
    delete globalThis.localStorage
  }
}

assert.equal(p.matchesQuery({ name: '@Scope/Pkg-A', description: 'Demo' }, 'scope/pkg'), true)
assert.equal(p.matchesQuery({ name: '@Scope/Pkg-A', description: 'Demo tool' }, 'demo'), true)
assert.equal(p.matchesQuery({ name: 'pkg', description: 'Demo' }, 'zzz'), false)

// ---------------------------------------------------------------------------
// Markdown export
// ---------------------------------------------------------------------------
assert.equal(p.escapeTableCell('a|b\nc'), 'a\\|b c')
const exportLayout = p.normalizeLayout({
  groups: [{ id: 'g1', name: '工具|组', items: ['pkg-b'] }],
  ungroupedOrder: [],
})
const exportPkgs = [
  { name: 'pkg-a', version: '1.0.0', enabled: true, installed: true },
  { name: 'pkg-b', version: '2.0.0', enabled: false, installed: true },
  { name: 'pkg-c', enabled: true, installed: true },
]
const fixedDate = new Date(2026, 11, 23, 18, 5, 9)
const mdAll = p.buildMarkdown(exportPkgs, exportLayout, {
  scope: 'all',
  now: fixedDate,
  labels: p.exportLabels(tZh),
  ungroupedLabel: tZh('ungroupedName'),
})
const expectedAll = [
  '# DSH 插件清单',
  '',
  '> 导出时间：2026-12-23 18:05:09',
  '> 导出范围：全部已安装',
  '> 数量：3',
  '',
  '| 分组 | 包名 | 版本 | 状态 |',
  '| --- | --- | --- | --- |',
  '| 工具\\|组 | pkg-b | 2.0.0 | 停用 |',
  '| 未分组 | pkg-a | 1.0.0 | 启用 |',
  '| 未分组 | pkg-c |  | 启用 |',
  '',
].join('\n')
assert.equal(mdAll, expectedAll, 'Markdown export must match exact 4-column format and order')

const mdEnabled = p.buildMarkdown(exportPkgs, exportLayout, {
  scope: 'enabled',
  now: fixedDate,
  labels: p.exportLabels(tZh),
  ungroupedLabel: tZh('ungroupedName'),
})
assert(mdEnabled.includes('pkg-a') && !mdEnabled.includes('pkg-b |'), 'enabled scope must exclude disabled bundles')
assert(mdEnabled.includes('> 数量：2'))
assert.equal(p.exportFileName(fixedDate), 'dsh-plugins-20261223-180509.md')

// ---------------------------------------------------------------------------
// Official switch & status parity
// ---------------------------------------------------------------------------
const viewInput = {
  name: 'demo-pkg',
  official: false,
  availability: 'profile',
  installed: true,
  removable: true,
  enabled: true,
  version: '1.2.3',
  rows: [
    { rowId: 'r1', moduleName: 'demo/r1', entryId: 'e1' },
    { rowId: 'r2', moduleName: 'demo/r2' },
  ],
}
const livePlugins = [{ entryId: 'e1', enabled: true, fiberPhase: 'running' }]
const pv = p.packageView(viewInput, livePlugins)
assert.equal(pv.rows[0].phase, 'running')
assert.equal(pv.rows[0].entryId, 'e1')
assert.equal(pv.rows[1].entryId, undefined)
assert.equal(p.packageStatus(pv), 'running')
assert.equal(p.packageStatus({ ...pv, enabled: false }), 'disabled')
assert.equal(p.packageStatus({ ...pv, rows: [{ ...pv.rows[0], phase: 'failed' }] }), 'problem')
assert.equal(p.packageStatus({ ...pv, error: { code: 'operation-error' }, rows: [{ rowId: 'r1', moduleName: 'm' }] }), 'not-running')

const okPkg = { enabled: false, availability: 'profile', rows: [] }
assert.equal(p.isSwitchDisabled(okPkg, false), false)
assert.equal(p.isSwitchDisabled(okPkg, true), true)
assert.equal(p.isSwitchDisabled({ ...okPkg, readOnlyReason: 'management-required' }, false), true)
assert.equal(p.isSwitchDisabled({ ...okPkg, error: { code: 'unsupported-platform' } }, false), true)
assert.equal(p.isSwitchDisabled({ ...okPkg, error: { code: 'not-bundle' } }, false), true)
assert.equal(p.isSwitchDisabled({ ...okPkg, availability: 'missing', installTarget: { spec: 'x', version: '1' }, error: { code: 'not-bundle' } }, false), false, 'matches official: missing bundle with installTarget is switch-enabled')

assert.equal(p.reasonText('management-required', tZh), '插件管理所需，不能停用或卸载')
assert.equal(p.reasonText({ code: 'operation-error', diagnostic: 'pnpm failed' }, tZh), 'pnpm failed')
assert(p.reasonText({ code: 'incompatible-version', incompatible: [{ name: '@a/b', version: '1.0.0', runtimeVersion: '0.3.0-rc.4', requirements: { dsh: '>=1.0.0' } }] }, tZh).includes('@a/b@1.0.0'))
assert.equal(p.restartReasonText('no-hmr', tZh), '这个 profile 只在启动时应用更改。')

// ---------------------------------------------------------------------------
// apply(ctx): registers plugins.tab entry and cleans up on disposal
// ---------------------------------------------------------------------------
const headNodes = []
const fakeDoc = {
  getElementById: id => headNodes.find(n => n.id === id) || null,
  createElement: tag => ({
    tagName: tag.toUpperCase(),
    id: '',
    textContent: '',
    remove() { const i = headNodes.indexOf(this); if (i !== -1) headNodes.splice(i, 1) },
  }),
  head: {
    appendChild(node) { headNodes.push(node); return node },
  },
}
const loadFnWithDoc = new Function('window', 'document', 'navigator', clientCode)
const win2 = { __ModuleLoader__: { load(e) { captured = e } } }
loadFnWithDoc(win2, fakeDoc, {})

const effectCleanups = []
const registeredDicts = new Map()
const eventSubs = []
let slotEntry = null
let slotDisposed = false
let slotDisposer = null
let activeLocale = 'zh'

const mockCtx = {
  effect(fn) {
    const off = fn()
    effectCleanups.push(off)
    return off
  },
  locale: {
    register(ns, dicts) {
      registeredDicts.set(ns, dicts)
      return () => { registeredDicts.delete(ns) }
    },
    bind(ns) {
      return (key, params) => {
        const table = registeredDicts.get(ns)
        const raw = table && table[activeLocale] ? table[activeLocale][key] : undefined
        if (raw === undefined) throw new Error('missing key ' + key)
        if (!params) return raw
        return raw.replace(/\{(\w+)\}/g, (_, k) => String(params[k]))
      }
    },
  },
  slots: {
    inject(name, cb) {
      assert.equal(name, 'plugins.tab')
      const off = cb()
      if (typeof off === 'function') slotDisposer = off
    },
    register(options, component) {
      slotEntry = { options, component }
      return () => { slotDisposed = true }
    },
  },
  remote: {
    pluginManager: {},
    $on(name) {
      const sub = { name, active: true }
      eventSubs.push(sub)
      return () => { sub.active = false }
    },
  },
  on(name) {
    const sub = { name, active: true }
    eventSubs.push(sub)
    return () => { sub.active = false }
  },
}

loadFnWithDoc // reuse same factory reference below
const mod2 = captured.factory(() => ReactStub)
void mod2
const fresh = (() => {
  let c = null
  new Function('window', 'document', 'navigator', clientCode)({ __ModuleLoader__: { load(e) { c = e } } }, fakeDoc, {})
  return c.factory(() => ReactStub)
})()
fresh.apply(mockCtx)

assert(slotEntry !== null, 'apply must register into plugins.tab')
assert.equal(slotEntry.options.name, 'plugins.tab')
assert.equal(slotEntry.options.id, 'plugin-groups')
assert.equal(slotEntry.options.label(), '插件管理')
activeLocale = 'en'
assert.equal(slotEntry.options.label(), 'Plugin manager', 'thunk label follows active locale')
activeLocale = 'zh'
assert.equal(typeof slotEntry.component, 'function')
assert(registeredDicts.has('dshPluginGroups'))
assert.equal(headNodes.length, 1, 'stylesheet inserted on apply')
assert.equal(headNodes[0].id, 'dsh-plugin-groups:style')
assert(headNodes[0].textContent.includes('.dsh-pg-card'))

// Tear down everything registered in apply
if (slotDisposer) slotDisposer()
for (const off of effectCleanups.reverse()) if (typeof off === 'function') off()
assert.equal(slotDisposed, true, 'slot registration disposed')
assert.equal(registeredDicts.size, 0, 'locale dictionaries disposed')
assert.equal(headNodes.length, 0, 'stylesheet removed on disposal')

// ---------------------------------------------------------------------------
// Manifest, locales, icon, patch checks
// ---------------------------------------------------------------------------
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
assert.equal(pkg.name, '@liulitm/dsh-plugin-groups')
assert.equal(pkg.version, '0.1.1')
assert.equal(pkg.engines.dsh, '^0.3.0-rc.4')
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
assert.equal(pkg.dsh.client.platform, 'web')
assert(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-plugin-manager'))
assert.equal(pkg.exports['./client'], './client.js')
assert.equal(pkg.exports['./icon'], './icon.svg')
assert(!pkg.files.some(f => f.startsWith('test') || f.startsWith('docs')), 'test/docs files must not be packed')

for (const file of ['index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'README.md', 'locale/en.json', 'locale/zh.json']) {
  assert(fs.existsSync(path.join(root, file)), `missing required file: ${file}`)
}

for (const lang of ['en', 'zh']) {
  const loc = JSON.parse(fs.readFileSync(path.join(root, 'locale', `${lang}.json`), 'utf8'))
  assert(loc.meta && typeof loc.meta.title === 'string' && loc.meta.title.length > 0)
  assert(loc.meta && typeof loc.meta.description === 'string' && loc.meta.description.length > 20)
  assert(!('detail' in loc.meta), 'meta.detail omitted intentionally so README fallback is used')
}

const iconText = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8')
assert(iconText.trim().startsWith('<svg') && iconText.includes('viewBox="0 0 36 36"'))
assert(!/<script|<style|<text|<image|foreignObject|onload=/.test(iconText))
assert(Buffer.byteLength(iconText, 'utf8') < 256 * 1024)

const patchText = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8')
assert(patchText.includes("- insert:") && patchText.includes("id: dsh-plugin-groups") && patchText.includes("name: '@liulitm/dsh-plugin-groups'"))

console.log('All dsh-plugin-groups offline tests passed.')
