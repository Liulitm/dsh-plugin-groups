import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')

// ---------------------------------------------------------------------------
// Minimal stateful hook runtime with per-component-instance hook scopes
// ---------------------------------------------------------------------------
let currentScope = null
const scopeCache = new Map()

function createMiniReact() {
  return {
    createElement(type, props, ...children) {
      const flat = children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false && c !== true)
      const p = { ...(props || {}) }
      if (flat.length === 1) p.children = flat[0]
      else if (flat.length > 1) p.children = flat
      else p.children = undefined
      return { __el: true, type, props: p }
    },
    createPortal(node) { return node },
    useState(initial) {
      const scope = currentScope
      const i = scope.idx++
      if (!(i in scope.hooks)) {
        const box = { kind: 'state', value: typeof initial === 'function' ? initial() : initial }
        const setState = (next) => {
          box.value = typeof next === 'function' ? next(box.value) : next
        }
        box.setState = setState
        scope.hooks[i] = box
      }
      const box = scope.hooks[i]
      return [box.value, box.setState]
    },
    useRef(initial) {
      const scope = currentScope
      const i = scope.idx++
      if (!(i in scope.hooks)) scope.hooks[i] = { kind: 'ref', ref: { current: initial } }
      return scope.hooks[i].ref
    },
    useMemo(fn) {
      currentScope.idx++
      return fn()
    },
    useCallback(fn) {
      currentScope.idx++
      return fn
    },
    useEffect(fn, deps) {
      const scope = currentScope
      const i = scope.idx++
      const prev = scope.hooks[i]
      let changed = !prev
      if (prev && deps && prev.deps) {
        changed = deps.length !== prev.deps.length || deps.some((d, k) => !Object.is(d, prev.deps[k]))
      }
      if (changed) {
        scope.pending.push(() => {
          if (prev && typeof prev.cleanup === 'function') prev.cleanup()
          const cleanup = fn()
          scope.hooks[i] = { kind: 'effect', deps, cleanup: typeof cleanup === 'function' ? cleanup : null }
        })
      }
    },
  }
}

function renderComponent(scopeKey, comp, props) {
  const prevScope = currentScope
  const scope = scopeCache.get(scopeKey) || { hooks: [], idx: 0, pending: [] }
  scope.idx = 0
  scope.pending = []
  scopeCache.set(scopeKey, scope)
  currentScope = scope
  let out
  try {
    out = comp(props)
  } finally {
    currentScope = prevScope
  }
  const pend = scope.pending.slice()
  scope.pending.length = 0
  // React commit order: render tree and bind refs BEFORE flushing effects
  const rendered = renderTree(out, scopeKey)
  for (const p of pend) p()
  return rendered
}

function renderTree(node, parentKey) {
  if (node === null || node === undefined || node === false || node === true) return null
  if (Array.isArray(node)) return node.map((c, i) => renderTree(c, `${parentKey}[${i}]`)).filter(c => c !== null)
  if (typeof node !== 'object' || !node.__el) return node
  const { type, props } = node
  const compKey = `${parentKey}>${typeof type === 'function' ? (type.name || 'fn') : type}:${props.key ?? ''}`
  if (typeof type === 'function') return renderComponent(compKey, type, props)
  if (node.props && node.props.ref && typeof node.props.ref === 'object') {
    node.props.ref.current = {
      ownerDocument: globalThis.document,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: (t, fn) => globalThis.document.addEventListener(t, fn),
      removeEventListener: (t, fn) => globalThis.document.removeEventListener(t, fn),
      contains: () => false,
      focus() {},
      appendChild() {},
      removeChild() {},
    }
  }
  const outChildren = node.props.children === undefined
    ? []
    : (Array.isArray(node.props.children) ? node.props.children : [node.props.children])
  return {
    __node: true,
    type,
    props: node.props,
    children: outChildren.map((c, i) => renderTree(c, `${compKey}/${i}`)).filter(c => c !== null),
  }
}

function walk(node, visit) {
  if (node === null || node === undefined || typeof node !== 'object') return
  if (Array.isArray(node)) { for (const c of node) walk(c, visit); return }
  visit(node)
  if (Array.isArray(node.children)) for (const c of node.children) walk(c, visit)
}

function textOf(node) {
  const parts = []
  walk(node, (n) => {
    if (typeof n === 'string' || typeof n === 'number') parts.push(String(n))
  })
  return parts.join('')
}

function collectText(node) {
  const texts = []
  const visit = (v) => {
    if (v === null || v === undefined) return
    if (typeof v === 'string' || typeof v === 'number') { texts.push(String(v)); return }
    if (Array.isArray(v)) { for (const x of v) visit(x); return }
    if (v.children) visit(v.children)
  }
  visit(node)
  return texts.join(' ')
}

function findAll(node, pred) {
  const hits = []
  const visit = (v) => {
    if (!v || typeof v !== 'object') return
    if (Array.isArray(v)) { for (const x of v) visit(x); return }
    if (v.__node && pred(v)) hits.push(v)
    if (v.children) visit(v.children)
  }
  visit(node)
  return hits
}

// ---------------------------------------------------------------------------
// Browser DOM stubs
// ---------------------------------------------------------------------------
const styleTags = new Map()
const keydownHandlers = new Set()
const appendedNodes = []
const downloaded = []
globalThis.document = {
  getElementById: id => styleTags.get(id) || null,
  createElement: (tag) => {
    const el = {
      tagName: String(tag).toUpperCase(),
      id: '',
      textContent: '',
      href: '',
      download: '',
      clicked: false,
      setAttribute() {},
      remove() { if (el.id) styleTags.delete(el.id) },
      click() { el.clicked = true; downloaded.push({ href: el.href, download: el.download }) },
    }
    return el
  },
  head: {
    appendChild(el) { styleTags.set(el.id, el); appendedNodes.push(el); return el },
  },
  addEventListener(type, fn) { if (type === 'keydown') keydownHandlers.add(fn) },
  removeEventListener(type, fn) { if (type === 'keydown') keydownHandlers.delete(fn) },
  activeElement: null,
}
globalThis.URL.createObjectURL = () => 'blob:mock-export'
globalThis.URL.revokeObjectURL = () => {}

const store = new Map()
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)) },
  removeItem: k => { store.delete(k) },
}

// ---------------------------------------------------------------------------
// Module load via window.__ModuleLoader__.load
// ---------------------------------------------------------------------------
let factory = null
const windowObj = {
  __ModuleLoader__: {
    load(entry) { factory = entry.factory },
  },
}
const src = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
const miniReact = createMiniReact()
const requireFn = (id) => {
  if (id === 'react') return miniReact
  throw new Error('unexpected require: ' + id)
}
new Function('window', 'require', src)(windowObj, requireFn)
assert.equal(typeof factory, 'function')

// ---------------------------------------------------------------------------
// Host service mocks & events
// ---------------------------------------------------------------------------
const NS = 'dshPluginGroups'
let activeLocale = 'zh'
let activeLocaleDict = null
const eventListeners = new Map() // ctx.on listeners
const remoteHandlers = new Map() // ctx.remote.$on listeners
const managerEventListeners = []

const SAMPLE_BUNDLES = [
  { name: '@deepseek-ai/dsh-base', version: '0.3.0-rc.4', installed: false, enabled: true, removable: false, availability: 'installation', readOnlyReason: 'management-required', rows: [], overrides: [] },
  { name: '@deepseek-ai/dsh-web-app', version: '0.3.0-rc.4', installed: false, enabled: true, removable: false, availability: 'installation', rows: [], overrides: [] },
  { name: 'dsh-alpha', version: '1.2.0', installed: true, enabled: true, removable: true, availability: 'profile', description: 'Alpha | pipe test', rows: [{ rowId: 'a', moduleName: 'dsh-alpha' }], overrides: [] },
  { name: 'dsh-beta', version: '0.5.1', installed: true, enabled: false, removable: true, availability: 'profile', description: 'Beta plugin', rows: [], overrides: [] },
  { name: '@guowenzhang/dsh-web-design', version: '1.4.0', installed: true, enabled: false, removable: true, availability: 'profile', error: { code: 'incompatible-version' }, rows: [], overrides: [] },
]
let bundleCalls = 0
const enabledCalls = []
const pluginCalls = []
let resolveToggle = null
const effectDisposers = []

const listBundlesImpl = async () => ({ ok: true, value: SAMPLE_BUNDLES.map(b => ({ ...b })) })
const ctx = {
  remote: {
    $on(event, fn) {
      if (!remoteHandlers.has(event)) remoteHandlers.set(event, new Set())
      remoteHandlers.get(event).add(fn)
      return () => remoteHandlers.get(event)?.delete(fn)
    },
    pluginManager: {
      listBundles: listBundlesImpl,
      listPlugins: async () => ({ ok: true, value: [] }),
      setBundleEnabled(name, enabled) {
        enabledCalls.push([name, enabled])
        return new Promise((res) => {
          resolveToggle = () => {
            const target = SAMPLE_BUNDLES.find(b => b.name === name)
            target.enabled = enabled
            res({ ok: true, value: { target: name, enabled, changed: true, application: 'applied', stage: 'enable', warnings: [] } })
          }
        })
      },
      removeBundle: async name => ({ ok: true, value: { target: name, enabled: false, changed: true, application: 'applied', stage: 'remove', warnings: [] } }),
    },
  },
  effect(fn) {
    const off = fn()
    if (typeof off === 'function') effectDisposers.push(off)
    return off
  },
  on(event, fn) {
    if (!eventListeners.has(event)) eventListeners.set(event, new Set())
    eventListeners.get(event).add(fn)
    return () => eventListeners.get(event)?.delete(fn)
  },
  get(name) { return undefined },
  locale: {
    register(ns, dicts) { activeLocaleDict = dicts.zh; return () => { activeLocaleDict = null } },
    bind(ns) {
      return (key, params) => {
        const raw = activeLocaleDict[key]
        if (!raw) throw new Error('missing locale key ' + key)
        return params ? raw.replace(/\{(\w+)\}/g, (_, k) => String(params[k])) : raw
      }
    },
  },
  slots: {
    inject(slotName, fn) { return fn() },
    register(opts, component) {
      globalThis.__capturedSlot = { opts, component }
      return () => { globalThis.__capturedSlot = null }
    },
  },
}

const mod = factory(requireFn)
const apply = mod.apply
assert.equal(typeof apply, 'function')
apply(ctx)
const { opts, component } = globalThis.__capturedSlot
const t = ctx.locale.bind(NS)

// Wait helper for async loads
const tick = (ms = 25) => new Promise(r => setTimeout(r, ms))

const run = async () => {
  const openedPkgs = []
  const render = () => renderComponent('root-tab', component, { t, openPackage: name => openedPkgs.push(name) })

  let tree = render()
  await tick(40)
  tree = render()

  // 1. Only profile-installed bundles are listed; official installation bundles hidden
  const allText = collectText(tree)
  assert(allText.includes('未分组'), 'ungrouped section rendered')
  assert(allText.includes('dsh-alpha'), 'installed dsh-alpha rendered')
  assert(allText.includes('dsh-beta'), 'disabled installed dsh-beta rendered')
  assert(allText.includes('@guowenzhang/dsh-web-design'), 'incompatible installed bundle rendered with package name')
  assert(!allText.includes('@deepseek-ai/dsh-base'), 'installation-only bundle NOT rendered')
  assert(!allText.includes('@deepseek-ai/dsh-web-app'), 'installation-only bundle web-app NOT rendered')

  // Titles show package name in the open button (official detail opener)
  const openButtons = findAll(tree, n => n.props && n.props.className === 'dsh-pg-cardTitle' || (n.props && typeof n.props.className === 'string' && n.props.className.includes('dsh-pg-cardTitle')))
  assert(openButtons.length === 3, `expected 3 card open buttons, got ${openButtons.length}`)

  const cards = {}
  for (const name of ['dsh-alpha', 'dsh-beta', '@guowenzhang/dsh-web-design']) {
    const li = findAll(tree, n => n.type === 'li' && n.props && n.props['data-dsh-pg-card'] === name)[0]
    assert(li, `card li for ${name} exists`)
    cards[name] = li
  }
  const swOf = name => findAll(cards[name], n => n.type === 'button' && n.props.role === 'switch')[0]
  assert.equal(swOf('dsh-alpha').props.disabled, false, 'dsh-alpha switch enabled')
  assert.equal(swOf('dsh-beta').props.disabled, false, 'dsh-beta switch enabled')
  assert.equal(swOf('@guowenzhang/dsh-web-design').props.disabled, true, 'incompatible version bundle switch disabled like official')

  // 3. Card click -> openPackage exact name
  const alphaOpen = findAll(cards['dsh-alpha'], n => n.type === 'button' && typeof n.props.className === 'string' && n.props.className.includes('dsh-pg-cardOpen'))[0]
  alphaOpen.props.onClick({ stopPropagation() {} })
  assert.deepEqual(openedPkgs, ['dsh-alpha'])

  // 4. Toggle switch on dsh-beta -> calls official setBundleEnabled and busy dot appears
  swOf('dsh-beta').props.onClick({ stopPropagation() {} })
  assert.deepEqual(enabledCalls, [['dsh-beta', true]])
  tree = render()
  assert(findAll(tree, n => n.props && n.props['aria-busy'] === 'true').length >= 1, 'busy aria-busy shown while change pending')
  resolveToggle()
  await tick(40)
  tree = render()
  const betaLiAfter = findAll(tree, n => n.type === 'li' && n.props['data-dsh-pg-card'] === 'dsh-beta')[0]
  const betaSwAfter = findAll(betaLiAfter, n => n.type === 'button' && n.props.role === 'switch')[0]
  assert.equal(betaSwAfter.props['aria-checked'], true, 'switch flips to checked after applied setBundleEnabled')
  assert.equal(betaSwAfter.props.disabled, false, 'switch re-enabled after busy finishes')

  // 5. Create group via real GroupNameDialog state flow
  const toolbarButtons = findAll(tree, n => n.type === 'button')
  const newGroupBtn = toolbarButtons.find(b => collectText(b).includes('新建分组'))
  assert(newGroupBtn, '新建分组 button exists')
  newGroupBtn.props.onClick()
  tree = render()
  let dialog = findAll(tree, n => n.props && n.props.role === 'dialog')[0]
  assert(dialog, 'create group dialog opened')
  const input = findAll(dialog, n => n.type === 'input')[0]
  assert(input, 'dialog has name input')
  input.props.onChange({ target: { value: '视觉与绘图' } })
  tree = render()
  dialog = findAll(tree, n => n.props && n.props.role === 'dialog')[0]
  const dialogBtns = findAll(dialog, n => n.type === 'button')
  const okBtn = dialogBtns[dialogBtns.length - 1]
  assert(okBtn && !okBtn.props.disabled, 'confirm button enabled after typing group name')
  okBtn.props.onClick()
  tree = render()
  assert(findAll(tree, n => n.props && n.props.role === 'dialog').length === 0, 'dialog closed after submit')
  assert(collectText(tree).includes('视觉与绘图'), 'new group heading rendered')

  // 6. Move dsh-beta into 视觉与绘图 via keyboard ArrowLeft on handle (ordered after custom group, before ungrouped? sections order: g_custom then 未分组 -> ArrowRight from custom moves to ungrouped; from ungrouped ArrowLeft moves into custom!)
  const ugHandles = findAll(tree, n => n.props && n.props.role === 'button' && n.props.draggable === true)
  assert.equal(ugHandles.length, 3)
  // Handle for dsh-beta (second installed ungrouped item)
  const handleBeta = ugHandles.find(h => collectText(h).includes('拖动分组或排序'))
  // Find handle belonging to dsh-beta li
  const betaLi = findAll(tree, n => n.type === 'li' && n.props['data-dsh-pg-card'] === 'dsh-beta')[0]
  const betaHandle = findAll(betaLi, n => n.props && n.props.draggable === true)[0]
  betaHandle.props.onKeyDown({ key: 'ArrowLeft', preventDefault() {}, stopPropagation() {} })
  tree = render()
  const customSections = findAll(tree, n => n.type === 'section' && n.props && n.props['data-dsh-pg-group'] && n.props['data-dsh-pg-group'] !== '__ungrouped__')
  assert.equal(customSections.length, 1, 'one custom group section rendered')
  assert(collectText(customSections[0]).includes('dsh-beta'), 'ArrowLeft keyboard move placed dsh-beta into 视觉与绘图 group')

  // 7. Open Export dialog and check Markdown preview & pipe escaping
  tree = render()
  const exportBtn = findAll(tree, n => n.type === 'button').find(b => collectText(b).includes('导出 Markdown'))
  assert(exportBtn, '导出 Markdown button exists')
  exportBtn.props.onClick()
  tree = render()
  const dialogs = findAll(tree, n => n.props && n.props.role === 'dialog')
  assert(dialogs.length === 1, 'export dialog open')
  const ta = findAll(dialogs[0], n => n.type === 'textarea')[0]
  assert(ta, 'markdown preview textarea present')
  const mdText = String(ta.props.value || '')
  assert(mdText.includes('| 分组 | 包名 | 版本 | 状态 |'), 'markdown header row present')
  assert(mdText.includes('| 视觉与绘图 | dsh-beta | 0.5.1 | 启用 |'), 'package row contains group, plain name, version, and status after toggle')
  assert(!mdText.includes('dsh-base'), 'non-installed bundle excluded from markdown')

  // 8. Escape closes modal via document keydown handler
  assert(keydownHandlers.size > 0, 'modal keydown listener attached')
  for (const fn of keydownHandlers) fn({ key: 'Escape', preventDefault() {}, stopPropagation() {} })
  tree = render()
  assert.equal(findAll(tree, n => n.props && n.props.role === 'dialog').length, 0, 'Escape closed export dialog')

  // 9. Unload cleanup: remove style tag and detach event listeners
  const slotDisposer = globalThis.__capturedSlot ? null : null
  // Simulate unmount by running cleanups on root scope and child scopes
  for (const [, sc] of scopeCache) {
    for (const h of sc.hooks) if (h && typeof h.cleanup === 'function') h.cleanup()
  }
  assert.equal(keydownHandlers.size, 0, 'all keydown listeners cleaned up on unmount')

  // Unload plugin context effects: style tag removed from document.head
  for (const off of effectDisposers) off()
  assert.equal(styleTags.size, 0, 'plugin style tag removed when plugin unloads')

  console.log('All headless render & interaction smoke tests passed.')
}

run().catch((err) => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
