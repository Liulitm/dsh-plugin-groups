/**
 * dsh-plugin-groups — Client half.
 *
 * Registers one tab ("插件管理") on the official Plugins page's `plugins.tab` slot.
 * Lists only profile-installed bundles (`installed === true`), titles every card with
 * the full package name, and supports drag-to-group, drag-to-reorder, official
 * bundle switch / uninstall behavior, and Markdown export of package@version.
 */

window.__ModuleLoader__.load({
  id: '@liulitm/dsh-plugin-groups',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useCallback } = React

    const NS = 'dshPluginGroups'
    const TAB_ID = 'plugin-groups'
    const TAB_ORDER = -0.5
    const STYLE_ID = 'dsh-plugin-groups:style'
    const STORAGE_KEY = 'dsh-plugin-groups:layout:v1'
    const UNGROUPED_ID = '__ungrouped__'
    const DND_MIME = 'application/x-dsh-plugin-groups'

    // -----------------------------------------------------------------------
    // Locale dictionaries
    // -----------------------------------------------------------------------

    const zh = {
      tabLabel: '插件管理',
      searchPlaceholder: '搜索包名、描述或来源…',
      newGroup: '新建分组',
      exportMarkdown: '导出 Markdown',
      refresh: '刷新',
      refreshing: '刷新中…',
      addPlugin: '添加插件',
      addPluginTitle: '打开官方添加插件界面',
      addPluginUnavailable: '暂时找不到官方添加插件入口，请切到「已安装」标签使用顶部「添加插件」按钮。',
      loading: '正在读取当前 profile 的插件列表…',
      loadFailedTitle: '读取插件列表失败',
      loadFailed: '读取插件列表失败：{message}',
      retry: '重试',
      summaryHint: '共 {count} 个当前 profile 已安装包 · 拖左侧 ⋮⋮ 手柄分组/排序（聚焦手柄可用方向键移动） · 点卡片进官方详情，左上角返回键回本标签',
      ungroupedName: '未分组',
      emptyGroupHint: '把插件卡片拖到这里的空白处即可加入该分组',
      noMatchInGroup: '该分组下没有匹配的包',
      noMatchAnywhere: '没有匹配的插件包',
      groupCount: '{count} 个',
      groupMatchCount: '{matched} / {total} 个',
      collapseGroup: '折叠分组',
      expandGroup: '展开分组',
      renameGroup: '重命名分组',
      deleteGroup: '删除分组',
      groupUp: '上移分组',
      groupDown: '下移分组',
      createGroupTitle: '新建分组',
      renameGroupTitle: '重命名分组',
      groupNameLabel: '分组名称',
      groupNamePlaceholder: '例如：界面增强、开发工具',
      cancel: '取消',
      create: '创建',
      save: '保存',
      close: '关闭',
      deleteGroupTitle: '删除分组「{name}」？',
      deleteGroupDesc: '只删除分组本身，组内的插件包会回到「未分组」，不会被关闭或卸载。',
      deleteConfirm: '删除分组',
      uninstall: '卸载',
      uninstallTitle: '卸载插件',
      uninstallDesc: '确定卸载 {name} 吗？此操作调用官方 removeBundle 流程，会把该组合包从当前 profile 移除，具体影响以官方结果提示为准。',
      uninstallConfirm: '确认卸载',
      dragHandleTitle: '拖动分组或排序；键盘聚焦后：上下键组内移动，左右键换分组',
      localDevTag: '本地开发',
      localDevTitle: '本地目录链接安装（link: 方式加入当前 profile）',
      enableToggle: '启用 {name}',
      openDetailLabel: '打开 {name} 的官方详情',
      versionText: '版本 {version}',
      statusNotRunning: '未运行',
      statusProblem: '异常',
      noticeDismiss: '关闭提示',
      noticeCancelled: '操作已取消。',
      restartNotice: '请重启 DSH 使更改生效。{reason}',
      overriddenNotice: '{name} 已保存，但被更高优先级的配置覆盖，当前未生效',
      uninstalledNotice: '已卸载 {name}。',
      actionFailed: '操作未完成',
      badResponse: 'Host 返回了无法识别的响应',
      openMissingHint: '该组合包文件尚未就绪，已打开官方详情页，请在详情页完成安装。',
      exportTitle: '导出插件清单',
      exportDesc: '把当前 profile 已安装插件的包名和版本号整理成 Markdown 表格，可下载 .md 文件或复制到剪贴板。固定 4 列（包名、版本、状态、分组），方便后续按文档安装。',
      exportScopeLabel: '导出范围',
      exportInstalledOnly: '导出已安装（{count} 个）',
      scopeAll: '全部已安装（{count} 个，含已停用）',
      scopeEnabled: '仅总开关已开启（{count} 个）',
      scopeAllShort: '全部已安装',
      scopeEnabledShort: '总开关已开启',
      exportPreview: '内容预览',
      downloadMd: '下载 .md 文件',
      copyMarkdown: '复制到剪贴板',
      copiedOk: '已复制到剪贴板。',
      copyFailed: '复制失败，请使用「下载 .md 文件」，或在预览框中手动全选复制。',
      downloadedInfo: '已发起下载：{file}',
      downloadFailed: '下载失败',
      mdTitle: 'DSH 插件清单',
      mdMetaTime: '导出时间：{time}',
      mdMetaScope: '导出范围：{scope}',
      mdMetaCount: '数量：{count}',
      colPackage: '包名',
      colVersion: '版本',
      colStatus: '状态',
      colGroup: '分组',
      statusOn: '启用',
      statusOff: '停用',
      sentenceSeparator: '；',
      platformListSeparator: '、',
      platformListLastSeparator: ' 和 ',
      platformDarwin: 'macOS',
      platformWin32: 'Windows',
      platformLinux: 'Linux',
      platformWsl: 'WSL',
      reasonManagementRequired: '插件管理所需，不能停用或卸载',
      reasonUnaddressable: '当前 profile 的 patch 无法唯一定位这一项',
      reasonUnknownPlugin: '找不到该插件',
      reasonInvalidSpec: '请输入有效的包名或地址',
      reasonAlreadyInstalled: '这个包已经安装；要安装其他版本，请先卸载它',
      reasonAmbiguousInstall: '无法从依赖变更中确定安装了哪一个包',
      reasonNotBundle: '这个包没有声明组合包，不能作为插件管理',
      reasonNotRemovable: '这个包不属于当前 profile，或者是插件管理所需的组件',
      reasonStopProfile: '这个 profile 没有启用 HMR，正在使用的包要停止后用 dsh plugin 卸载',
      reasonBundleInUse: '其他配置仍在使用这个组合包的组件，请先停用它们',
      reasonStaleApproval: '待允许的安装脚本列表已变化，请重新安装以刷新',
      reasonIncompatibleVersion: '{plugin} 与 DSH {runtime} 不兼容（要求 {requirements}），运行它可能导致崩溃或数据丢失。',
      reasonIncompatibleVersionUnnamed: '这个插件与当前 DSH 版本不兼容，运行它可能导致崩溃或数据丢失。',
      reasonUnsupportedPlatform: '此插件不支持当前操作系统',
      reasonUnsupportedPlatformList: '此插件仅支持 {platforms}',
      reasonIncompatibleInstalled: '请卸载后重新安装与当前 DSH 兼容的版本。',
      reasonUnexpectedPackage: '插件来源安装了与所请求不同的包或版本，已撤销这次安装。请向插件发布者或插件索引维护者报告此问题。',
      reasonOperationError: 'Host 报告了一个错误',
      restartReasonNoHmr: '这个 profile 只在启动时应用更改。',
      restartReasonPackageMoved: '已安装的插件包解析到了另一个目录，或者更改替换了 DSH 安装自带的包。从其他位置安装前请先卸载。',
      restartReasonHostModule: '更改涉及 DSH 自身已加载的模块。',
      restartReasonUnmanagedPlugin: '更改涉及一个不受插件列表管理的插件。',
      restartReasonModuleComparison: 'DSH 无法将已加载的插件与磁盘上的文件进行比较。',
      busyStatus: '正在处理 {name}…',
      uninstallingNotice: '正在卸载 {name}…',
      storageUnavailable: '浏览器本地存储不可用或已满，分组与排序在本次页面内有效，但刷新后可能丢失。',
    }

    const en = {
      tabLabel: 'Plugin manager',
      searchPlaceholder: 'Search package name, description, or source…',
      newGroup: 'New group',
      exportMarkdown: 'Export Markdown',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      addPlugin: 'Add plugin',
      addPluginTitle: 'Open the official add-plugin dialog',
      addPluginUnavailable: 'The official add-plugin control is unavailable right now. Use the Add plugin button on the Installed tab instead.',
      loading: 'Loading installed plugins for this profile…',
      loadFailedTitle: 'Could not load plugins',
      loadFailed: 'Could not load plugins: {message}',
      retry: 'Retry',
      summaryHint: '{count} packages installed in this profile · Drag the ⋮⋮ handle to group or reorder (arrow keys when focused) · Click a card for official details (back returns here)',
      ungroupedName: 'Ungrouped',
      emptyGroupHint: 'Drop plugin cards here to add them to this group',
      noMatchInGroup: 'No matching packages in this group',
      noMatchAnywhere: 'No matching plugin packages',
      groupCount: '{count}',
      groupMatchCount: '{matched} / {total}',
      collapseGroup: 'Collapse group',
      expandGroup: 'Expand group',
      renameGroup: 'Rename group',
      deleteGroup: 'Delete group',
      groupUp: 'Move group up',
      groupDown: 'Move group down',
      createGroupTitle: 'New group',
      renameGroupTitle: 'Rename group',
      groupNameLabel: 'Group name',
      groupNamePlaceholder: 'e.g. Interface tools, Developer tools',
      cancel: 'Cancel',
      create: 'Create',
      save: 'Save',
      close: 'Close',
      deleteGroupTitle: 'Delete group "{name}"?',
      deleteGroupDesc: 'Only the group is deleted. Packages in it move back to Ungrouped and stay installed.',
      deleteConfirm: 'Delete group',
      uninstall: 'Uninstall',
      uninstallTitle: 'Uninstall plugin',
      uninstallDesc: 'Uninstall {name}? This runs the official removeBundle flow to remove this bundle from the current profile; see the result notice for details.',
      uninstallConfirm: 'Uninstall',
      dragHandleTitle: 'Drag to group or reorder. Keyboard: Up/Down within group, Left/Right across groups',
      localDevTag: 'Local dev',
      localDevTitle: 'Installed from a local directory link (link: source)',
      enableToggle: 'Enable {name}',
      openDetailLabel: 'Open official details for {name}',
      versionText: 'Version {version}',
      statusNotRunning: 'Not running',
      statusProblem: 'Problem',
      noticeDismiss: 'Dismiss notice',
      noticeCancelled: 'Operation cancelled.',
      restartNotice: 'Restart DSH for this change to take effect. {reason}',
      overriddenNotice: '{name} was saved but is overridden by a higher-priority configuration layer and is not in effect',
      uninstalledNotice: 'Uninstalled {name}.',
      actionFailed: 'Operation did not complete',
      badResponse: 'The Host returned an unrecognized response',
      openMissingHint: 'The bundle files are missing. Opened its official detail page so you can finish installation there.',
      exportTitle: 'Export plugin list',
      exportDesc: 'Build a Markdown table of package names and versions of plugins installed in this profile, to download as .md or copy. Columns are fixed (package, version, status, group) so a later install step can parse it.',
      exportScopeLabel: 'Scope',
      exportInstalledOnly: 'Export installed ({count})',
      scopeAll: 'All installed ({count}, including disabled)',
      scopeEnabled: 'Switch enabled ({count})',
      scopeAllShort: 'All installed',
      scopeEnabledShort: 'Switch enabled',
      exportPreview: 'Preview',
      downloadMd: 'Download .md',
      copyMarkdown: 'Copy Markdown',
      copiedOk: 'Copied to clipboard.',
      copyFailed: 'Could not copy. Use Download .md, or select all text in the preview box manually.',
      downloadedInfo: 'Download started: {file}',
      downloadFailed: 'Download failed',
      mdTitle: 'DSH plugin list',
      mdMetaTime: 'Exported at: {time}',
      mdMetaScope: 'Scope: {scope}',
      mdMetaCount: 'Count: {count}',
      colPackage: 'Package',
      colVersion: 'Version',
      colStatus: 'Status',
      colGroup: 'Group',
      statusOn: 'Enabled',
      statusOff: 'Disabled',
      sentenceSeparator: ' ',
      platformListSeparator: ', ',
      platformListLastSeparator: ' and ',
      platformDarwin: 'macOS',
      platformWin32: 'Windows',
      platformLinux: 'Linux',
      platformWsl: 'WSL',
      reasonManagementRequired: 'Required by plugin management and cannot be disabled or uninstalled',
      reasonUnaddressable: 'The current profile patch cannot uniquely address this item',
      reasonUnknownPlugin: 'Plugin not found',
      reasonInvalidSpec: 'Enter a valid package name or address',
      reasonAlreadyInstalled: 'This package is already installed. Uninstall it first to install a different version.',
      reasonAmbiguousInstall: 'Could not determine which package was installed from the dependency change',
      reasonNotBundle: 'This package does not declare a bundle and cannot be managed as a plugin',
      reasonNotRemovable: 'This package does not belong to the current profile or is required by plugin management',
      reasonStopProfile: 'HMR is not enabled for this profile. Stop and uninstall an in-use package with dsh plugin.',
      reasonBundleInUse: 'Other configuration is still using components from this bundle. Disable them first.',
      reasonStaleApproval: 'The pending build-script approvals changed. Install again to refresh the list.',
      reasonIncompatibleVersion: '{plugin} is incompatible with DSH {runtime} (requires {requirements}) and may crash or lose data.',
      reasonIncompatibleVersionUnnamed: 'This plugin is incompatible with the current DSH version and may crash or lose data.',
      reasonUnsupportedPlatform: 'This plugin does not support the current operating system',
      reasonUnsupportedPlatformList: 'This plugin is only supported on {platforms}',
      reasonIncompatibleInstalled: 'Uninstall it and install a version compatible with this DSH release.',
      reasonUnexpectedPackage: 'The source installed a different package or version than requested; the install was rolled back. Report this to the publisher or index maintainer.',
      reasonOperationError: 'The Host reported an error',
      restartReasonNoHmr: 'This profile only applies changes at startup.',
      restartReasonPackageMoved: 'An installed bundle resolves to a different directory, or the change replaces a package shipped with the DSH installation. Uninstall before installing from another location.',
      restartReasonHostModule: 'The change affects a module already loaded by DSH itself.',
      restartReasonUnmanagedPlugin: 'The change affects a plugin that plugin management does not manage.',
      restartReasonModuleComparison: 'DSH could not compare loaded plugins with files on disk.',
      busyStatus: 'Working on {name}…',
      uninstallingNotice: 'Uninstalling {name}…',
      storageUnavailable: 'Browser local storage is unavailable or full. Group changes last for this page session only and may be lost on reload.',
    }

    const CODE_TO_KEY = {
      'management-required': 'reasonManagementRequired',
      'unaddressable': 'reasonUnaddressable',
      'unknown-plugin': 'reasonUnknownPlugin',
      'invalid-spec': 'reasonInvalidSpec',
      'already-installed': 'reasonAlreadyInstalled',
      'ambiguous-install': 'reasonAmbiguousInstall',
      'not-bundle': 'reasonNotBundle',
      'not-removable': 'reasonNotRemovable',
      'stop-profile': 'reasonStopProfile',
      'bundle-in-use': 'reasonBundleInUse',
      'stale-approval': 'reasonStaleApproval',
      'incompatible-version': 'reasonIncompatibleVersionUnnamed',
      'unsupported-platform': 'reasonUnsupportedPlatform',
      'unexpected-package': 'reasonUnexpectedPackage',
      'operation-error': 'reasonOperationError',
    }

    const PLATFORM_KEYS = {
      darwin: 'platformDarwin',
      win32: 'platformWin32',
      linux: 'platformLinux',
      wsl: 'platformWsl',
    }

    const RESTART_KEYS = {
      'no-hmr': 'restartReasonNoHmr',
      'package-moved': 'restartReasonPackageMoved',
      'host-module': 'restartReasonHostModule',
      'unmanaged-plugin': 'restartReasonUnmanagedPlugin',
      'module-comparison': 'restartReasonModuleComparison',
    }

    // -----------------------------------------------------------------------
    // Pure logic (no DOM, no React) — also unit-tested in test/client.test.mjs
    // -----------------------------------------------------------------------

    function compareStrings(a, b) {
      return a < b ? -1 : a > b ? 1 : 0
    }

    function defaultLayout() {
      return { groups: [], ungroupedOrder: [], ungroupedCollapsed: false }
    }

    function uniqueStrings(list, excluded) {
      const seen = new Set()
      const out = []
      if (!Array.isArray(list)) return out
      for (const item of list) {
        if (typeof item !== 'string' || item === '' || seen.has(item)) continue
        if (excluded && excluded.has(item)) continue
        seen.add(item)
        out.push(item)
      }
      return out
    }

    function normalizeLayout(raw) {
      if (raw === null || typeof raw !== 'object') return defaultLayout()
      const groups = []
      const usedIds = new Set()
      const usedPkgs = new Set()
      const rawGroups = Array.isArray(raw.groups) ? raw.groups : []
      rawGroups.forEach((g, index) => {
        if (g === null || typeof g !== 'object') return
        if (typeof g.name !== 'string' || g.name.trim() === '') return
        let id = typeof g.id === 'string' && g.id !== '' && g.id !== UNGROUPED_ID ? g.id : `g_${index}`
        let suffix = 1
        const baseId = id
        while (usedIds.has(id)) { id = `${baseId}_${suffix++}` }
        usedIds.add(id)
        const items = uniqueStrings(g.items, usedPkgs)
        for (const name of items) usedPkgs.add(name)
        groups.push({ id, name: g.name.trim(), collapsed: g.collapsed === true, items })
      })
      const ungroupedOrder = uniqueStrings(raw.ungroupedOrder, usedPkgs)
      return { groups, ungroupedOrder, ungroupedCollapsed: raw.ungroupedCollapsed === true }
    }

    function readStoredLayout() {
      try {
        const storage = globalThis.localStorage
        if (!storage) return defaultLayout()
        const text = storage.getItem(STORAGE_KEY)
        return text === null ? defaultLayout() : normalizeLayout(JSON.parse(text))
      } catch {
        return defaultLayout()
      }
    }

    function writeStoredLayout(layout) {
      try {
        const storage = globalThis.localStorage
        if (!storage) return false
        storage.setItem(STORAGE_KEY, JSON.stringify(layout))
        return true
      } catch {
        return false
      }
    }

    function createGroup(layout, name, explicitId) {
      const clean = typeof name === 'string' ? name.trim() : ''
      if (clean === '') return layout
      const usedIds = new Set(layout.groups.map(g => g.id))
      let id = explicitId && !usedIds.has(explicitId) ? explicitId : `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
      let suffix = 1
      const baseId = id
      while (usedIds.has(id)) { id = `${baseId}_${suffix++}` }
      return { ...layout, groups: [...layout.groups, { id, name: clean, collapsed: false, items: [] }] }
    }

    function renameGroup(layout, groupId, name) {
      const clean = typeof name === 'string' ? name.trim() : ''
      if (clean === '') return layout
      if (!layout.groups.some(g => g.id === groupId)) return layout
      return { ...layout, groups: layout.groups.map(g => (g.id === groupId ? { ...g, name: clean } : g)) }
    }

    function deleteGroup(layout, groupId, installedNames) {
      const target = layout.groups.find(g => g.id === groupId)
      if (!target) return layout
      const baseOrder = Array.isArray(installedNames)
        ? materializeUngroupedOrder(layout, installedNames)
        : layout.ungroupedOrder.slice()
      const otherGroupItems = new Set()
      for (const g of layout.groups) {
        if (g.id === groupId) continue
        for (const n of g.items) otherGroupItems.add(n)
      }
      const merged = baseOrder.filter(n => !otherGroupItems.has(n))
      const inMerged = new Set(merged)
      for (const n of target.items) {
        if (!inMerged.has(n)) { inMerged.add(n); merged.push(n) }
      }
      return {
        ...layout,
        groups: layout.groups.filter(g => g.id !== groupId),
        ungroupedOrder: merged,
      }
    }

    function toggleGroupCollapsed(layout, groupId) {
      if (groupId === UNGROUPED_ID) return { ...layout, ungroupedCollapsed: !layout.ungroupedCollapsed }
      return {
        ...layout,
        groups: layout.groups.map(g => (g.id === groupId ? { ...g, collapsed: !g.collapsed } : g)),
      }
    }

    function moveGroupOrder(layout, groupId, delta) {
      const index = layout.groups.findIndex(g => g.id === groupId)
      const target = index + delta
      if (index < 0 || target < 0 || target >= layout.groups.length) return layout
      const next = layout.groups.slice()
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return { ...layout, groups: next }
    }

    /**
     * Place `pkgName` into `targetGroupId` (or UNGROUPED_ID) at `position`:
     * - 'before' / 'after' relative to `anchorName` inside the target container
     * - 'end' appended to the end of the target container
     */
    /** Full ungrouped order as currently displayed, plus any stale (uninstalled) explicit entries kept at the end. */
    function materializeUngroupedOrder(layout, installedNames) {
      const sections = buildSections(layout, installedNames)
      const ug = sections.find(s => s.isUngrouped)
      const visible = ug ? ug.names : []
      const visibleSet = new Set(visible)
      const stale = layout.ungroupedOrder.filter(n => !visibleSet.has(n))
      return [...visible, ...stale]
    }

    function insertRelative(arr, pkgName, anchorName, position) {
      if ((position === 'before' || position === 'after') && typeof anchorName === 'string') {
        const idx = arr.indexOf(anchorName)
        if (idx !== -1) {
          const next = arr.slice()
          next.splice(position === 'before' ? idx : idx + 1, 0, pkgName)
          return next
        }
      }
      return [...arr, pkgName]
    }

    function moveCard(layout, pkgName, targetGroupId, anchorName, position, installedNames) {
      if (typeof pkgName !== 'string' || pkgName === '') return layout
      if (position !== 'end' && anchorName === pkgName) return layout

      const baseGroups = layout.groups.map(g => ({
        ...g,
        items: g.items.filter(name => name !== pkgName),
      }))
      const fullUngrouped = Array.isArray(installedNames)
        ? materializeUngroupedOrder(layout, installedNames)
        : layout.ungroupedOrder.slice()
      const baseUngrouped = fullUngrouped.filter(name => name !== pkgName)

      let placed = false
      let nextGroups = baseGroups
      let nextUngrouped = baseUngrouped

      if (targetGroupId !== UNGROUPED_ID) {
        nextGroups = baseGroups.map((g) => {
          if (g.id !== targetGroupId) return g
          placed = true
          return { ...g, items: insertRelative(g.items, pkgName, anchorName, position) }
        })
      }
      if (!placed) nextUngrouped = insertRelative(baseUngrouped, pkgName, anchorName, position)

      return { ...layout, groups: nextGroups, ungroupedOrder: nextUngrouped }
    }

    /** Keyboard movement for a focused drag handle: Up/Down within group, Left/Right across groups. */
    function keyboardMoveCard(layout, pkgName, groupId, key, visibleNamesInGroup, orderedSectionIds, installedNames) {
      const idx = Array.isArray(visibleNamesInGroup) ? visibleNamesInGroup.indexOf(pkgName) : -1
      if (key === 'ArrowUp') {
        if (idx <= 0) return layout
        return moveCard(layout, pkgName, groupId, visibleNamesInGroup[idx - 1], 'before', installedNames)
      }
      if (key === 'ArrowDown') {
        if (idx === -1 || idx >= visibleNamesInGroup.length - 1) return layout
        return moveCard(layout, pkgName, groupId, visibleNamesInGroup[idx + 1], 'after', installedNames)
      }
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        const ids = Array.isArray(orderedSectionIds) ? orderedSectionIds : []
        const secIdx = ids.indexOf(groupId)
        const targetSecIdx = secIdx + (key === 'ArrowLeft' ? -1 : 1)
        if (secIdx === -1 || targetSecIdx < 0 || targetSecIdx >= ids.length) return layout
        return moveCard(layout, pkgName, ids[targetSecIdx], null, 'end', installedNames)
      }
      return layout
    }

    /** Ordered sections with resolved package names; UNGROUPED is always last and always present. */
    function buildSections(layout, installedNames) {
      const installedSet = new Set(installedNames)
      const groupedNames = new Set()
      const sections = layout.groups.map(g => {
        const names = g.items.filter((n) => {
          if (!installedSet.has(n) || groupedNames.has(n)) return false
          groupedNames.add(n)
          return true
        })
        return { id: g.id, name: g.name, isUngrouped: false, collapsed: g.collapsed, names }
      })
      const allUngrouped = installedNames.filter(n => !groupedNames.has(n))
      const ugSet = new Set(allUngrouped)
      const ordered = []
      const seen = new Set()
      for (const n of layout.ungroupedOrder) {
        if (ugSet.has(n) && !seen.has(n)) { seen.add(n); ordered.push(n) }
      }
      const rest = allUngrouped.filter(n => !seen.has(n)).sort(compareStrings)
      sections.push({
        id: UNGROUPED_ID,
        name: null,
        isUngrouped: true,
        collapsed: layout.ungroupedCollapsed,
        names: [...ordered, ...rest],
      })
      return sections
    }

    function matchesQuery(bundle, query) {
      const q = query.trim().toLowerCase()
      if (q === '') return true
      if (bundle.name.toLowerCase().includes(q)) return true
      if (typeof bundle.description === 'string' && bundle.description.toLowerCase().includes(q)) return true
      if (typeof bundle.source === 'string' && bundle.source.toLowerCase().includes(q)) return true
      return false
    }

    function isLocalDevBundle(pkg) {
      return typeof pkg.source === 'string' && /^link:/i.test(pkg.source.trim())
    }

    function escapeTableCell(value) {
      return String(value === undefined || value === null ? '' : value).replace(/\r?\n/g, ' ').replace(/\|/g, '\\|')
    }

    function pad2(n) {
      return n < 10 ? `0${n}` : String(n)
    }

    function formatDateTime(date) {
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
    }

    function exportFileName(date) {
      const stamp = `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
      return `dsh-plugins-${stamp}.md`
    }

    /** Build the deterministic 4-column Markdown table: 包名 | 版本 | 状态 | 分组. */
    function buildMarkdown(packages, layout, opts) {
      const { scope, now, labels, ungroupedLabel } = opts
      const selected = scope === 'enabled' ? packages.filter(b => b.enabled === true) : packages.slice()
      const selectedSet = new Set(selected.map(b => b.name))
      const byName = new Map(selected.map(b => [b.name, b]))
      const sections = buildSections(layout, packages.map(b => b.name))

      const rows = []
      for (const section of sections) {
        const groupName = section.isUngrouped ? ungroupedLabel : section.name
        for (const name of section.names) {
          if (!selectedSet.has(name)) continue
          const b = byName.get(name)
          rows.push([
            escapeTableCell(groupName),
            escapeTableCell(b.name),
            escapeTableCell(b.version === undefined ? '' : b.version),
            escapeTableCell(b.enabled ? labels.statusOn : labels.statusOff),
          ])
        }
      }

      const scopeShort = scope === 'enabled' ? labels.scopeEnabledShort : labels.scopeAllShort
      const lines = [
        `# ${labels.title}`,
        '',
        `> ${labels.metaTime.replace('{time}', formatDateTime(now))}`,
        `> ${labels.metaScope.replace('{scope}', scopeShort)}`,
        `> ${labels.metaCount.replace('{count}', String(rows.length))}`,
        '',
        `| ${labels.headers.map(escapeTableCell).join(' | ')} |`,
        '| --- | --- | --- | --- |',
        ...rows.map(r => `| ${r.join(' | ')} |`),
      ]
      return `${lines.join('\n')}\n`
    }

    function packageView(bundle, plugins) {
      const rows = bundle.rows.map((row) => {
        const live = row.entryId === undefined ? undefined : plugins.find(plugin => plugin.entryId === row.entryId)
        return {
          rowId: row.rowId,
          moduleName: row.moduleName,
          enabled: live !== undefined ? live.enabled : false,
          phase: live !== undefined ? live.fiberPhase : null,
          ...(live !== undefined && live.diagnostic !== undefined ? { diagnostic: live.diagnostic } : {}),
          ...(row.meta !== undefined ? { meta: row.meta } : {}),
          ...(row.entryId !== undefined ? { entryId: row.entryId } : {}),
          ...(live !== undefined && live.readOnlyReason !== undefined ? { readOnlyReason: live.readOnlyReason } : {}),
        }
      })
      return {
        name: bundle.name,
        official: bundle.official,
        availability: bundle.availability,
        ...(bundle.installTarget !== undefined ? { installTarget: bundle.installTarget } : {}),
        installed: bundle.installed,
        ...(bundle.listedByDefault !== undefined ? { listedByDefault: bundle.listedByDefault } : {}),
        optional: bundle.optional,
        removable: bundle.removable,
        enabled: bundle.enabled,
        rows,
        ...(bundle.version !== undefined ? { version: bundle.version } : {}),
        ...(bundle.source !== undefined ? { source: bundle.source } : {}),
        ...(bundle.description !== undefined ? { description: bundle.description } : {}),
        ...(bundle.meta !== undefined ? { meta: bundle.meta } : {}),
        ...(bundle.readOnlyReason !== undefined ? { readOnlyReason: bundle.readOnlyReason } : {}),
        ...(bundle.error !== undefined ? { error: bundle.error } : {}),
      }
    }

    function packageStatus(pkg) {
      if (pkg.enabled && pkg.error !== undefined && pkg.rows.every(row => row.entryId === undefined)) return 'not-running'
      if (pkg.error !== undefined || (pkg.enabled && pkg.rows.some(row => row.phase === 'failed'))) return 'problem'
      return pkg.enabled ? 'running' : 'disabled'
    }

    function isSwitchDisabled(pkg, busy) {
      return Boolean(busy || pkg.readOnlyReason !== undefined || (!pkg.enabled && pkg.error !== undefined
        && (pkg.error.code === 'unsupported-platform' || !(pkg.availability === 'missing' && pkg.installTarget !== undefined))))
    }

    function platformName(id, t) {
      const key = PLATFORM_KEYS[id]
      return key === undefined ? id : t(key)
    }

    function reasonText(errorOrCode, t) {
      if (errorOrCode === undefined || errorOrCode === null) return ''
      const error = typeof errorOrCode === 'string' ? { code: errorOrCode } : errorOrCode
      if (error.code === 'incompatible-version') {
        const named = Array.isArray(error.incompatible) ? error.incompatible : []
        if (named.length === 0) return t('reasonIncompatibleVersionUnnamed')
        const sentences = named.map(plugin => t('reasonIncompatibleVersion', {
          plugin: `${plugin.name}@${plugin.version}`,
          runtime: plugin.runtimeVersion,
          requirements: Object.entries(plugin.requirements || {}).map(([name, range]) => `${name} ${range}`).join(', '),
        }))
        return [...sentences, t('reasonIncompatibleInstalled')].join(t('sentenceSeparator'))
      }
      if (error.code === 'unsupported-platform') {
        const list = Array.isArray(error.platforms) ? error.platforms : []
        if (list.length === 0) return t('reasonUnsupportedPlatform')
        const labels = list.map(p => platformName(p, t))
        const joined = labels.length === 1
          ? labels[0]
          : `${labels.slice(0, -1).join(t('platformListSeparator'))}${t('platformListLastSeparator')}${labels[labels.length - 1]}`
        return t('reasonUnsupportedPlatformList', { platforms: joined })
      }
      const key = CODE_TO_KEY[error.code]
      if (key !== undefined) {
        const text = t(key)
        if (typeof error.diagnostic === 'string' && error.diagnostic !== '' && error.code !== 'operation-error' && !text.includes(error.diagnostic)) {
          return `${text}（${error.diagnostic}）`
        }
        if (error.code === 'operation-error' && typeof error.diagnostic === 'string' && error.diagnostic !== '') return error.diagnostic
        return text
      }
      if (typeof error.diagnostic === 'string' && error.diagnostic !== '') return error.diagnostic
      return String(error.code || t('actionFailed'))
    }

    function restartReasonText(reason, t) {
      if (reason === undefined || reason === null) return ''
      const key = RESTART_KEYS[reason]
      return key !== undefined ? t(key) : String(reason)
    }

    function exportLabels(t) {
      return {
        title: t('mdTitle'),
        metaTime: t('mdMetaTime'),
        metaScope: t('mdMetaScope'),
        metaCount: t('mdMetaCount'),
        scopeAllShort: t('scopeAllShort'),
        scopeEnabledShort: t('scopeEnabledShort'),
        headers: [t('colGroup'), t('colPackage'), t('colVersion'), t('colStatus')],
        statusOn: t('statusOn'),
        statusOff: t('statusOff'),
      }
    }

    /**
     * Locate the official page's Add-plugin (or install-task) button inside its own toolbar.
     * The toolbar stays mounted (hidden) on contributed tabs; clicking its button runs the official openInstall().
     * Skips refresh (`aria-busy`), disabled buttons, and dropdown triggers (`aria-haspopup="menu"`).
     */
    function findOfficialOpenInstallButton(doc) {
      if (!doc || typeof doc.querySelectorAll !== 'function') return null
      const toolbars = doc.querySelectorAll('[data-plugin-toolbar]')
      for (const toolbar of toolbars) {
        if (!toolbar || typeof toolbar.querySelectorAll !== 'function') continue
        const buttons = toolbar.querySelectorAll('button')
        for (const btn of buttons) {
          if (!btn || btn.disabled) continue
          if (typeof btn.hasAttribute === 'function' && btn.hasAttribute('aria-busy')) continue
          if (typeof btn.getAttribute === 'function' && btn.getAttribute('aria-haspopup') === 'menu') continue
          if (typeof btn.click === 'function') return btn
        }
      }
      return null
    }

    // -----------------------------------------------------------------------
    // Stylesheet — plugin-prefixed classes, --dsw-alias-* tokens only
    // -----------------------------------------------------------------------

    const CSS = `
.dsh-pg-root {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 4px 0 48px;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 22px;
}
.dsh-pg-inner {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-width: 960px;
}
.dsh-pg-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.dsh-pg-searchWrap {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 240px;
  max-width: 380px;
  height: 32px;
  padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-tertiary);
}
.dsh-pg-searchWrap:focus-within {
  border-color: var(--dsw-alias-state-business-primary);
}
.dsh-pg-searchInput {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
}
.dsh-pg-searchInput::placeholder {
  color: var(--dsw-alias-label-tertiary);
}
.dsh-pg-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.dsh-pg-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
  white-space: nowrap;
}
.dsh-pg-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}
.dsh-pg-btnPrimary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
}
.dsh-pg-btnDangerPrimary {
  border-color: transparent;
  background: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-label-primary-foreground);
}
.dsh-pg-btn:focus-visible, .dsh-pg-iconBtn:focus-visible, .dsh-pg-closeBtn:focus-visible, .dsh-pg-chevron:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}
.dsh-pg-metaRow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}
.dsh-pg-notice {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  box-sizing: border-box;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 20px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
}
.dsh-pg-notice[data-tone="error"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 25%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.dsh-pg-notice[data-tone="warn"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent);
  color: var(--dsw-alias-label-primary);
}
.dsh-pg-notice[data-tone="success"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 25%, transparent);
}
.dsh-pg-closeBtn, .dsh-pg-iconBtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}
.dsh-pg-iconBtn:disabled {
  cursor: default;
  opacity: 0.4;
}
.dsh-pg-dangerBtn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover-danger, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-error-primary);
}
.dsh-pg-sections {
  display: flex;
  flex-direction: column;
  gap: 22px;
}
.dsh-pg-group {
  display: flex;
  flex-direction: column;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 16px;
  background: var(--dsw-alias-bg-layer-1);
  transition: box-shadow 120ms ease, border-color 120ms ease;
}
.dsh-pg-groupDropActive {
  border-color: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 1.5px var(--dsw-alias-state-business-primary);
}
.dsh-pg-groupHead {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 10px 12px;
}
.dsh-pg-groupHeadOpen {
  border-bottom: 0.5px solid var(--dsw-alias-border-l3);
}
.dsh-pg-groupBody {
  padding: 6px 8px 8px;
}
.dsh-pg-chevron {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-pg-chevronSvg {
  transition: transform 120ms ease;
}
.dsh-pg-chevron[data-open="true"] .dsh-pg-chevronSvg {
  transform: rotate(90deg);
}
.dsh-pg-groupTitle {
  flex: 0 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 14px;
  line-height: 22px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  overflow-wrap: anywhere;
}
.dsh-pg-groupActions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}
.dsh-pg-cards {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dsh-pg-card {
  position: relative;
  min-width: 0;
  margin: 0;
  border-radius: 14px;
  transition: background-color 120ms ease, box-shadow 120ms ease, opacity 120ms ease;
}
.dsh-pg-cardHover:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
.dsh-pg-cardDragging {
  opacity: 0.35;
}
.dsh-pg-dropBefore {
  box-shadow: inset 0 2px 0 var(--dsw-alias-state-business-primary);
}
.dsh-pg-dropAfter {
  box-shadow: inset 0 -2px 0 var(--dsw-alias-state-business-primary);
}
.dsh-pg-cardHead {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
}
.dsh-pg-dragHandle {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 24px;
  height: 36px;
  border-radius: 6px;
  color: var(--dsw-alias-label-tertiary);
  cursor: grab;
  user-select: none;
}
.dsh-pg-dragHandle:active {
  cursor: grabbing;
}
.dsh-pg-dragHandle:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 1px;
  color: var(--dsw-alias-label-primary);
}
.dsh-pg-busyDot {
  display: inline-block;
  flex: none;
  width: 8px;
  height: 8px;
  margin-right: 2px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary);
  animation: dsh-pg-busyPulse 1s ease-in-out infinite;
}
@keyframes dsh-pg-busyPulse {
  0%, 100% { opacity: 0.25; }
  50% { opacity: 1; }
}
.dsh-pg-cardIcon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  overflow: hidden;
}
.dsh-pg-packageImage {
  object-fit: contain;
  display: block;
}
.dsh-pg-cardMain {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dsh-pg-titleRow {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.dsh-pg-cardTitle {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.dsh-pg-cardOpen::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 14px;
}
.dsh-pg-cardOpen:focus-visible {
  outline: none;
}
.dsh-pg-cardOpen:focus-visible::after {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: -2px;
}
.dsh-pg-cardDesc {
  font-size: 13px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  overflow: hidden;
  overflow-wrap: anywhere;
}
.dsh-pg-cardEnd {
  position: relative;
  z-index: 2;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 8px;
}
.dsh-pg-reason {
  margin: 0;
  padding: 0 8px 8px 92px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-state-error-primary);
  overflow-wrap: anywhere;
}
.dsh-pg-reasonMuted {
  color: var(--dsw-alias-label-tertiary);
}
.dsh-pg-tag {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 1px 8px;
  font-size: 11px;
  line-height: 17px;
  font-weight: 500;
  white-space: nowrap;
}
.dsh-pg-tag[data-tone="neutral"] {
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-secondary);
}
.dsh-pg-tag[data-tone="info"] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent);
  color: var(--dsw-alias-state-business-primary);
}
.dsh-pg-tag[data-tone="danger"] {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.dsh-pg-switch {
  box-sizing: border-box;
  position: relative;
  flex: 0 0 auto;
  width: 36px;
  height: 20px;
  padding: 2px;
  border: 0;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3);
  cursor: pointer;
}
.dsh-pg-switch[aria-checked="true"] {
  background: var(--dsw-alias-brand-primary);
}
.dsh-pg-switch:disabled {
  cursor: default;
  opacity: 0.5;
}
.dsh-pg-switch:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}
.dsh-pg-switchThumb {
  display: block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--dsw-alias-switch-thumb);
  transition: transform 120ms ease, background-color 120ms ease;
}
.dsh-pg-switch[aria-checked="true"] .dsh-pg-switchThumb {
  background: var(--dsw-alias-label-primary-foreground);
  transform: translateX(16px);
}
.dsh-pg-emptyGroup {
  box-sizing: border-box;
  margin: 0 -8px;
  padding: 14px 12px 14px 40px;
  border: 0.5px dashed var(--dsw-alias-border-l3);
  border-radius: 12px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}
.dsh-pg-statusBox {
  box-sizing: border-box;
  padding: 28px 16px;
  text-align: center;
  color: var(--dsw-alias-label-tertiary);
  font-size: 13px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.dsh-pg-input {
  box-sizing: border-box;
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: 8px;
  outline: none;
  background: var(--dsw-alias-bg-layer-1);
  font-size: 14px;
  color: var(--dsw-alias-label-primary);
}
.dsh-pg-input:focus {
  border-color: var(--dsw-alias-state-business-primary);
}
.dsh-pg-fieldLabel {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-pg-radioRow {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  cursor: pointer;
  font-size: 13px;
  color: var(--dsw-alias-label-primary);
}
.dsh-pg-preview {
  box-sizing: border-box;
  width: 100%;
  max-height: 260px;
  min-height: 160px;
  margin-top: 12px;
  padding: 10px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
  line-height: 18px;
  resize: vertical;
}
.dsh-pg-feedback {
  margin-top: 10px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-state-success-primary);
}
.dsh-pg-modalRoot {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  box-sizing: border-box;
}
.dsh-pg-modalMask {
  position: absolute;
  inset: 0;
  background: var(--dsw-alias-bg-mask-1);
}
.dsh-pg-modalCard {
  box-sizing: border-box;
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: min(400px, 100%);
  max-height: 100%;
  padding: 0 0 22px;
  overflow: auto;
  border-radius: 16px;
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: 0 12px 36px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
  outline: none;
}
.dsh-pg-modalWide {
  width: min(560px, 100%);
}
.dsh-pg-modalHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 20px 24px 10px;
}
.dsh-pg-modalTitle {
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.dsh-pg-modalBody {
  display: flex;
  flex-direction: column;
  padding: 4px 24px 0;
  color: var(--dsw-alias-label-primary);
}
.dsh-pg-modalDesc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-pg-modalFooter {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 18px 24px 0;
}
@media (hover: hover) {
  .dsh-pg-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
  .dsh-pg-btnPrimary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
  .dsh-pg-btnDangerPrimary:hover:not(:disabled) { background: var(--dsw-alias-state-error-primary); opacity: 0.92; }
  .dsh-pg-closeBtn:hover, .dsh-pg-iconBtn:hover:not(:disabled), .dsh-pg-chevron:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); }
  .dsh-pg-dragHandle:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
}
.dsh-pg-uninstallBtn.dsh-pg-iconBtn { color: var(--dsw-alias-state-error-primary); }
.dsh-pg-uninstallBtn.dsh-pg-iconBtn:hover:not(:disabled) {
  color: var(--dsw-alias-state-error-primary);
  background: var(--dsw-alias-interactive-bg-hover-danger, var(--dsw-alias-interactive-bg-hover));
}
@media (prefers-reduced-motion: reduce) {
  .dsh-pg-card, .dsh-pg-group, .dsh-pg-switchThumb, .dsh-pg-chevronSvg { transition: none; }
  .dsh-pg-busyDot { animation: none; }
}
`

    function ensureStyle() {
      const existing = document.getElementById(STYLE_ID)
      if (existing !== null) {
        existing.textContent = CSS
        return
      }
      const style = document.createElement('style')
      style.id = STYLE_ID
      style.textContent = CSS
      document.head.appendChild(style)
    }

    function removeStyle() {
      document.getElementById(STYLE_ID)?.remove()
    }

    // -----------------------------------------------------------------------
    // Small inline SVG icons (no external icon dependency)
    // -----------------------------------------------------------------------

    function svg(children, size = 16) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        style: { display: 'block' },
      }, ...children)
    }

    const icons = {
      grip: () => h('svg', { width: 12, height: 18, viewBox: '0 0 12 18', fill: 'currentColor', 'aria-hidden': true, style: { display: 'block' } },
        ...[[4, 4], [8, 4], [4, 9], [8, 9], [4, 14], [8, 14]].map(([cx, cy], i) => h('circle', { key: i, cx, cy, r: 1.15 }))),
      chevron: () => h('svg', { className: 'dsh-pg-chevronSvg', width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: 'M6 3.5L10.5 8L6 12.5' })),
      pencil: () => svg([h('path', { key: 'a', d: 'M10.8 2.5l2.7 2.7-8.3 8.3-3.2.5.5-3.2z' })]),
      trash: () => svg([
        h('path', { key: 'a', d: 'M2.5 4h11M6 4V2.5h4V4M4.2 4l.6 9.5h6.4l.6-9.5' }),
        h('path', { key: 'b', d: 'M6.7 6.8v4.2M9.3 6.8v4.2' }),
      ]),
      up: () => svg([h('path', { key: 'a', d: 'M8 12.5v-9M4.5 7L8 3.5 11.5 7' })]),
      down: () => svg([h('path', { key: 'a', d: 'M8 3.5v9M4.5 9L8 12.5 11.5 9' })]),
      plus: () => svg([h('path', { key: 'a', d: 'M8 3v10M3 8h10' })]),
      close: () => svg([h('path', { key: 'a', d: 'M4 4l8 8M12 4l-8 8' })]),
      search: () => svg([
        h('circle', { key: 'a', cx: 7, cy: 7, r: 4.2 }),
        h('path', { key: 'b', d: 'M10.2 10.2L13.5 13.5' }),
      ], 14),
      box: () => h('svg', { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9' })),
    }

    function Switch(props) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': props.checked,
        'aria-label': props.label,
        title: props.title,
        disabled: props.disabled,
        className: 'dsh-pg-switch',
        onClick: (e) => { e.stopPropagation(); props.onChange(!props.checked) },
      }, h('span', { className: 'dsh-pg-switchThumb' }))
    }

    // -----------------------------------------------------------------------
    // Modal — inline fixed layer inside our React tree, Escape + Tab ownership
    // -----------------------------------------------------------------------

    function Modal(props) {
      const ref = useRef(null)
      const closeRef = useRef(props.onClose)
      closeRef.current = props.onClose

      useEffect(() => {
        const el = ref.current
        if (!el) return undefined
        const doc = el.ownerDocument
        const prevFocus = doc.activeElement
        const initial = el.querySelector('[data-pg-autofocus]') || el.querySelector('input:not(:disabled), button:not(:disabled), textarea:not(:disabled)')
        if (initial) {
          try { initial.focus({ preventScroll: true }) } catch { try { initial.focus() } catch {} }
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && !event.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault()
            event.stopPropagation()
            closeRef.current()
            return
          }
          if (event.key !== 'Tab') return
          const items = Array.from(el.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex="0"]'))
            .filter(node => !node.closest('[hidden]'))
          if (items.length === 0) return
          const first = items[0]
          const last = items[items.length - 1]
          const active = doc.activeElement
          if (event.shiftKey && (active === first || !el.contains(active))) {
            event.preventDefault()
            try { last.focus() } catch {}
          } else if (!event.shiftKey && (active === last || !el.contains(active))) {
            event.preventDefault()
            try { first.focus() } catch {}
          }
        }
        doc.addEventListener('keydown', onKeyDown, true)
        return () => {
          doc.removeEventListener('keydown', onKeyDown, true)
          if (prevFocus && typeof prevFocus.focus === 'function' && prevFocus.isConnected !== false) {
            try { prevFocus.focus({ preventScroll: true }) } catch {}
          }
        }
      }, [])

      return h('div', { className: 'dsh-pg-modalRoot', role: 'presentation' },
        h('div', { className: 'dsh-pg-modalMask', 'aria-hidden': true, onClick: props.onClose }),
        h('div', {
          ref,
          className: 'dsh-pg-modalCard' + (props.wide ? ' dsh-pg-modalWide' : ''),
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': props.title,
          tabIndex: -1,
        },
          h('div', { className: 'dsh-pg-modalHeader' },
            h('h2', { className: 'dsh-pg-modalTitle' }, props.title),
            h('button', { type: 'button', className: 'dsh-pg-closeBtn', 'aria-label': props.closeLabel || 'Close', onClick: props.onClose }, icons.close()),
          ),
          h('div', { className: 'dsh-pg-modalBody' },
            props.description ? h('p', { className: 'dsh-pg-modalDesc' }, props.description) : null,
            props.children,
          ),
          props.footer ? h('div', { className: 'dsh-pg-modalFooter' }, props.footer) : null,
        ),
      )
    }

    // -----------------------------------------------------------------------
    // Group name dialog (create / rename)
    // -----------------------------------------------------------------------

    function GroupNameDialog(props) {
      const { t } = props
      const [value, setValue] = useState(props.initialName || '')
      const canSubmit = value.trim().length > 0
      const submit = () => {
        if (!canSubmit) return
        props.onSubmit(value.trim())
      }
      return h(Modal, {
        title: props.title,
        onClose: props.onClose,
        closeLabel: t('close'),
        footer: [
          h('button', { key: 'cancel', type: 'button', className: 'dsh-pg-btn', onClick: props.onClose }, t('cancel')),
          h('button', { key: 'ok', type: 'button', className: 'dsh-pg-btn dsh-pg-btnPrimary', disabled: !canSubmit, onClick: submit }, props.confirmLabel || t('save')),
        ],
      },
        h('label', { className: 'dsh-pg-fieldLabel', htmlFor: 'dsh-pg-group-name-input' }, t('groupNameLabel')),
        h('input', {
          id: 'dsh-pg-group-name-input',
          className: 'dsh-pg-input',
          value,
          placeholder: t('groupNamePlaceholder'),
          'data-pg-autofocus': true,
          onChange: e => setValue(e.target.value),
          onKeyDown: (e) => {
            if (e.key === 'Enter' && !e.nativeEvent?.isComposing && !e.isComposing) {
              e.preventDefault()
              submit()
            }
          },
        }),
      )
    }

    // -----------------------------------------------------------------------
    // Export dialog
    // -----------------------------------------------------------------------

    function ExportDialog(props) {
      const { t, packages, layout, onClose } = props
      const [feedback, setFeedback] = useState('')
      const nowRef = useRef(null)
      if (nowRef.current === null) nowRef.current = new Date()
      const bodyRef = useRef(null)

      const markdown = useMemo(() => buildMarkdown(packages, layout, {
        scope: 'all',
        now: nowRef.current,
        labels: exportLabels(t),
        ungroupedLabel: t('ungroupedName'),
      }), [packages, layout, t])

      useEffect(() => { setFeedback('') }, [markdown])

      const count = packages.length

      const copyFallback = () => {
        const host = bodyRef.current
        if (!host) return false
        const ta = document.createElement('textarea')
        ta.value = markdown
        ta.style.position = 'absolute'
        ta.style.left = '-9999px'
        host.appendChild(ta)
        let ok = false
        try {
          ta.select()
          ok = document.execCommand('copy')
        } catch {
          ok = false
        }
        host.removeChild(ta)
        return ok
      }

      const handleCopy = async () => {
        try {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(markdown)
            setFeedback(t('copiedOk'))
            return
          }
        } catch {
          // Fall through to textarea copy below.
        }
        const ok = copyFallback()
        setFeedback(ok ? t('copiedOk') : t('copyFailed'))
      }

      const handleDownload = () => {
        const name = exportFileName(nowRef.current)
        try {
          const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = name
          a.rel = 'noopener'
          a.click()
          setTimeout(() => { try { URL.revokeObjectURL(url) } catch {} }, 10000)
          setFeedback(t('downloadedInfo', { file: name }))
        } catch (error) {
          setFeedback(`${t('downloadFailed')}: ${error instanceof Error ? error.message : String(error)}`)
        }
      }

      return h(Modal, {
        title: t('exportTitle'),
        description: t('exportDesc'),
        onClose,
        closeLabel: t('close'),
        wide: true,
        footer: [
          h('button', { key: 'close', type: 'button', className: 'dsh-pg-btn', onClick: onClose }, t('close')),
          h('button', { key: 'copy', type: 'button', className: 'dsh-pg-btn', onClick: handleCopy }, t('copyMarkdown')),
          h('button', { key: 'dl', type: 'button', className: 'dsh-pg-btn dsh-pg-btnPrimary', onClick: handleDownload }, t('downloadMd')),
        ],
      },
        h('div', { ref: bodyRef },
          h('div', { className: 'dsh-pg-fieldLabel' }, t('exportScopeLabel')),
          h('div', { className: 'dsh-pg-radioRow', style: { fontWeight: 500 } },
            h('span', null, t('exportInstalledOnly', { count: String(packages.length) })),
          ),
          h('div', { className: 'dsh-pg-fieldLabel', style: { marginTop: 10, marginBottom: 0 } }, `${t('exportPreview')} (${count})`),
          h('textarea', { className: 'dsh-pg-preview', readOnly: true, value: markdown }),
          feedback ? h('div', { className: 'dsh-pg-feedback', role: 'status' }, feedback) : null,
        ),
      )
    }

    // -----------------------------------------------------------------------
    // Plugin tab component factory
    // -----------------------------------------------------------------------

    function createPluginGroupsTab(ctx, fallbackT) {
      function PackageCard(props) {
        const { pkg, busy, t } = props
        const cardRef = useRef(null)
        const [failedIcon, setFailedIcon] = useState(null)
        const iconUrl = pkg.meta && typeof pkg.meta.icon === 'string' && pkg.meta.icon !== '' ? pkg.meta.icon : undefined
        const status = packageStatus(pkg)
        const switchDisabled = isSwitchDisabled(pkg, busy)
        const switchTitle = pkg.readOnlyReason !== undefined
          ? reasonText(pkg.readOnlyReason, t)
          : (!pkg.enabled && pkg.error !== undefined && switchDisabled ? reasonText(pkg.error, t) : undefined)

        const className = [
          'dsh-pg-card',
          'dsh-pg-cardHover',
          props.dragging ? 'dsh-pg-cardDragging' : '',
          props.dropPos === 'before' ? 'dsh-pg-dropBefore' : props.dropPos === 'after' ? 'dsh-pg-dropAfter' : '',
        ].filter(Boolean).join(' ')

        return h('li', {
          ref: cardRef,
          className,
          'aria-busy': busy ? 'true' : undefined,
          'data-dsh-pg-card': pkg.name,
          onDragOver: e => props.onCardDragOver(e, props.groupId, pkg.name),
          onDrop: e => props.onCardDrop(e, props.groupId, pkg.name),
        },
          h('div', { className: 'dsh-pg-cardHead' },
            h('span', {
              className: 'dsh-pg-dragHandle',
              draggable: true,
              tabIndex: 0,
              role: 'button',
              title: t('dragHandleTitle'),
              'aria-label': t('dragHandleTitle'),
              onKeyDown: (e) => {
                if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
                e.preventDefault()
                e.stopPropagation()
                props.onHandleKeyDown(pkg, props.groupId, props.fullNames, e.key)
              },
              onDragStart: (e) => {
                e.stopPropagation()
                if (e.dataTransfer) {
                  e.dataTransfer.effectAllowed = 'move'
                  try {
                    e.dataTransfer.setData(DND_MIME, pkg.name)
                    e.dataTransfer.setData('text/plain', pkg.name)
                  } catch {}
                  try {
                    if (cardRef.current && typeof e.dataTransfer.setDragImage === 'function') {
                      e.dataTransfer.setDragImage(cardRef.current, 24, 28)
                    }
                  } catch {}
                }
                props.onDragBegin(pkg.name)
              },
              onDragEnd: (e) => {
                e.stopPropagation()
                props.onDragEnd()
              },
            }, icons.grip()),
            h('span', { className: 'dsh-pg-cardIcon', 'aria-hidden': true },
              iconUrl === undefined || failedIcon === iconUrl
                ? icons.box()
                : h('img', {
                    className: 'dsh-pg-packageImage',
                    src: iconUrl,
                    width: 36,
                    height: 36,
                    alt: '',
                    draggable: false,
                    onError: () => setFailedIcon(iconUrl),
                  }),
            ),
            h('div', { className: 'dsh-pg-cardMain' },
              h('div', { className: 'dsh-pg-titleRow' },
                h('button', {
                  type: 'button',
                  className: 'dsh-pg-cardTitle dsh-pg-cardOpen',
                  title: t('openDetailLabel', { name: pkg.name }),
                  'aria-label': t('openDetailLabel', { name: pkg.name }),
                  onClick: (e) => { e.stopPropagation(); props.onOpen(pkg.name) },
                }, pkg.name),
                h('span', { className: 'dsh-pg-tag', 'data-tone': 'neutral', title: pkg.version ? t('versionText', { version: pkg.version }) : undefined },
                  pkg.version || '—'),
                isLocalDevBundle(pkg)
                  ? h('span', { className: 'dsh-pg-tag', 'data-tone': 'info', title: t('localDevTitle') }, t('localDevTag'))
                  : null,
                status === 'not-running' ? h('span', { className: 'dsh-pg-tag', 'data-tone': 'danger' }, t('statusNotRunning')) : null,
                status === 'problem' ? h('span', { className: 'dsh-pg-tag', 'data-tone': 'danger' }, t('statusProblem')) : null,
              ),
              pkg.description || pkg.source
                ? h('span', { className: 'dsh-pg-cardDesc', title: pkg.description || pkg.source }, pkg.description || pkg.source)
                : null,
            ),
            h('div', { className: 'dsh-pg-cardEnd' },
              busy
                ? h('span', {
                    className: 'dsh-pg-busyDot',
                    role: 'status',
                    title: t('busyStatus', { name: pkg.name }),
                    'aria-label': t('busyStatus', { name: pkg.name }),
                  })
                : null,
              h(Switch, {
                checked: pkg.enabled,
                disabled: switchDisabled,
                label: t('enableToggle', { name: pkg.name }),
                title: switchTitle,
                onChange: next => props.onToggle(pkg, next),
              }),
              pkg.removable
                ? h('button', {
                    type: 'button',
                    className: 'dsh-pg-iconBtn dsh-pg-dangerBtn dsh-pg-uninstallBtn',
                    disabled: busy,
                    title: t('uninstall'),
                    'aria-label': `${t('uninstall')} ${pkg.name}`,
                    onClick: (e) => { e.stopPropagation(); props.onUninstall(pkg) },
                  }, icons.trash())
                : null,
            ),
          ),
          pkg.readOnlyReason !== undefined
            ? h('p', { className: 'dsh-pg-reason dsh-pg-reasonMuted' }, reasonText(pkg.readOnlyReason, t))
            : pkg.error !== undefined
              ? h('p', { className: 'dsh-pg-reason' }, reasonText(pkg.error, t))
              : null,
        )
      }

      function GroupSection(props) {
        const { section, t } = props
        const visibleBundles = section.bundles
        const totalInGroup = section.totalCount
        const countText = props.searching
          ? t('groupMatchCount', { matched: String(visibleBundles.length), total: String(totalInGroup) })
          : t('groupCount', { count: String(totalInGroup) })

        return h('section', {
          className: 'dsh-pg-group' + (props.bodyDropActive ? ' dsh-pg-groupDropActive' : ''),
          'data-dsh-pg-group': section.id,
          onDragOver: e => props.onSectionDragOver(e, section.id),
          onDrop: e => props.onSectionDrop(e, section.id),
        },
          h('div', { className: 'dsh-pg-groupHead' + (section.collapsed ? '' : ' dsh-pg-groupHeadOpen') },
            h('button', {
              type: 'button',
              className: 'dsh-pg-chevron',
              'data-open': section.collapsed ? 'false' : 'true',
              'aria-expanded': section.collapsed ? 'false' : 'true',
              title: section.collapsed ? t('expandGroup') : t('collapseGroup'),
              'aria-label': section.collapsed ? t('expandGroup') : t('collapseGroup'),
              onClick: () => props.onToggleCollapse(section.id),
            }, icons.chevron()),
            h('h3', { className: 'dsh-pg-groupTitle', onClick: () => props.onToggleCollapse(section.id) }, section.title),
            h('span', { className: 'dsh-pg-tag', 'data-tone': 'neutral' }, countText),
            section.isUngrouped
              ? null
              : h('div', { className: 'dsh-pg-groupActions' },
                  h('button', {
                    type: 'button',
                    className: 'dsh-pg-iconBtn',
                    disabled: !props.canMoveUp,
                    title: t('groupUp'),
                    'aria-label': t('groupUp'),
                    onClick: () => props.onMoveGroup(section.id, -1),
                  }, icons.up()),
                  h('button', {
                    type: 'button',
                    className: 'dsh-pg-iconBtn',
                    disabled: !props.canMoveDown,
                    title: t('groupDown'),
                    'aria-label': t('groupDown'),
                    onClick: () => props.onMoveGroup(section.id, 1),
                  }, icons.down()),
                  h('button', {
                    type: 'button',
                    className: 'dsh-pg-iconBtn',
                    title: t('renameGroup'),
                    'aria-label': t('renameGroup'),
                    onClick: () => props.onRenameStart(section.id, section.title),
                  }, icons.pencil()),
                  h('button', {
                    type: 'button',
                    className: 'dsh-pg-iconBtn dsh-pg-dangerBtn dsh-pg-uninstallBtn',
                    title: t('deleteGroup'),
                    'aria-label': t('deleteGroup'),
                    onClick: () => props.onDeleteStart(section.id, section.title),
                  }, icons.trash()),
                ),
          ),
          section.collapsed
            ? null
            : h('div', { className: 'dsh-pg-groupBody' },
                visibleBundles.length === 0
                  ? h('div', { className: 'dsh-pg-emptyGroup' }, props.searching ? t('noMatchInGroup') : t('emptyGroupHint'))
                  : h('ul', { className: 'dsh-pg-cards' },
                      visibleBundles.map(pkg => h(PackageCard, {
                        key: pkg.name,
                        pkg,
                        groupId: section.id,
                        fullNames: section.fullNames,
                        busy: props.busySet.has(pkg.name),
                        t,
                        dragging: Boolean(props.dragVisual && props.dragVisual.name === pkg.name),
                        dropPos: props.dragVisual && props.dragVisual.anchor === pkg.name && props.dragVisual.groupId === section.id
                          ? props.dragVisual.pos
                          : null,
                        onOpen: props.onOpen,
                        onToggle: props.onToggle,
                        onUninstall: props.onUninstall,
                        onDragBegin: props.onDragBegin,
                        onDragEnd: props.onDragEnd,
                        onCardDragOver: props.onCardDragOver,
                        onCardDrop: props.onCardDrop,
                        onHandleKeyDown: props.onHandleKeyDown,
                      })),
                    ),
              ),
        )
      }

      function TabComponent(props) {
        const t = typeof props.t === 'function' ? props.t : fallbackT
        const tRef = useRef(t)
        tRef.current = t

        const [loadState, setLoadState] = useState({ status: 'loading', packages: [], error: '' })
        const [refreshing, setRefreshing] = useState(false)
        const [busyList, setBusyList] = useState([])
        const busyRef = useRef(new Set())
        const [notice, setNotice] = useState(null)
        const [query, setQuery] = useState('')
        const [layout, setLayout] = useState(() => readStoredLayout())
        const layoutRef = useRef(layout)
        layoutRef.current = layout
        const installedNamesRef = useRef([])
        const allSectionIdsRef = useRef([])
        const persistWarnedRef = useRef(false)
        const [modal, setModal] = useState(null)
        const [dragVisual, setDragVisual] = useState(null)
        const dragNameRef = useRef(null)
        const aliveRef = useRef(true)
        const loadSeqRef = useRef(0)

        const load = useCallback(async (initial) => {
          const seq = ++loadSeqRef.current
          if (initial) setLoadState(prev => (prev.status === 'ready' ? prev : { status: 'loading', packages: [], error: '' }))
          setRefreshing(true)
          try {
            const [bundlesAns, pluginsAns] = await Promise.all([
              ctx.remote.pluginManager.listBundles({}),
              ctx.remote.pluginManager.listPlugins(),
            ])
            if (!aliveRef.current || seq !== loadSeqRef.current) return
            if (!bundlesAns || !bundlesAns.ok || !pluginsAns || !pluginsAns.ok) {
              const err = bundlesAns && !bundlesAns.ok ? bundlesAns.error : pluginsAns && !pluginsAns.ok ? pluginsAns.error : undefined
              const message = err && err.message ? err.message : tRef.current('badResponse')
              setLoadState(prev => prev.status === 'ready'
                ? { ...prev, error: '' }
                : { status: 'error', packages: [], error: message })
              if (!initial) setNotice({ tone: 'error', text: tRef.current('loadFailed', { message }) })
              return
            }
            const packages = bundlesAns.value
              .filter(b => b.installed === true)
              .map(b => packageView(b, pluginsAns.value))
            packages.sort((a, b) => compareStrings(a.name, b.name))
            setLoadState({ status: 'ready', packages, error: '' })
          } catch (error) {
            if (!aliveRef.current || seq !== loadSeqRef.current) return
            const message = error instanceof Error ? error.message : String(error)
            setLoadState(prev => prev.status === 'ready'
              ? { ...prev, error: '' }
              : { status: 'error', packages: [], error: message })
            if (!initial) setNotice({ tone: 'error', text: tRef.current('loadFailed', { message }) })
          } finally {
            if (aliveRef.current && seq === loadSeqRef.current) setRefreshing(false)
          }
        }, [])

        useEffect(() => {
          aliveRef.current = true
          void load(true)
          const disposers = []
          try {
            const off = ctx.remote.$on('plugin-manager/changed', () => { void load(false) })
            if (typeof off === 'function') disposers.push(off)
          } catch {
            // Forwarded events unavailable: manual refresh and post-action reload still work.
          }
          try {
            const off = ctx.on('connection/reset', () => { void load(false) })
            if (typeof off === 'function') disposers.push(off)
          } catch {
            // Optional connection event.
          }
          return () => {
            aliveRef.current = false
            for (const off of disposers) {
              try { off() } catch {}
            }
          }
        }, [load])

        const updateLayout = useCallback((updater) => {
          const prev = layoutRef.current
          const next = updater(prev)
          if (next === prev) return
          layoutRef.current = next
          const saved = writeStoredLayout(next)
          setLayout(next)
          if (!saved && !persistWarnedRef.current) {
            persistWarnedRef.current = true
            setNotice({ tone: 'warn', text: tRef.current('storageUnavailable') })
          } else if (saved) {
            persistWarnedRef.current = false
          }
        }, [])

        const openOfficial = useCallback((name) => {
          if (typeof props.openPackage === 'function') {
            props.openPackage(name)
            return
          }
          const nav = ctx.get ? ctx.get('pluginNavigation') : undefined
          if (nav && typeof nav.openBundle === 'function') nav.openBundle(name)
        }, [props.openPackage])

        const runChange = useCallback(async (key, makeRequest, appliedMessage, pendingMessage) => {
          if (busyRef.current.has(key)) return
          busyRef.current = new Set(busyRef.current).add(key)
          setBusyList([...busyRef.current])
          setNotice(pendingMessage ? { tone: 'info', text: pendingMessage } : null)
          try {
            const ans = await makeRequest()
            if (!ans || typeof ans !== 'object') throw new Error(tRef.current('badResponse'))
            if (!ans.ok) throw new Error(ans.error && ans.error.message ? ans.error.message : tRef.current('actionFailed'))
            const result = ans.value
            switch (result && result.application) {
              case 'applied':
                if (appliedMessage) setNotice({ tone: 'success', text: appliedMessage })
                break
              case 'cancelled':
                setNotice({ tone: 'info', text: tRef.current('noticeCancelled') })
                break
              case 'restart-required':
                setNotice({ tone: 'warn', text: tRef.current('restartNotice', { reason: restartReasonText(result.restartReason, tRef.current) }) })
                break
              case 'overridden':
                setNotice({ tone: 'warn', text: tRef.current('overriddenNotice', { name: key }) })
                break
              case 'failed':
              default:
                setNotice({ tone: 'error', text: reasonText(result && result.error, tRef.current) || tRef.current('actionFailed') })
                break
            }
          } catch (error) {
            setNotice({ tone: 'error', text: error instanceof Error ? error.message : String(error) })
          } finally {
            await load(false)
            if (aliveRef.current) {
              const next = new Set(busyRef.current)
              next.delete(key)
              busyRef.current = next
              setBusyList([...next])
            }
          }
        }, [load])

        const handleAddPlugin = useCallback(() => {
          const doc = typeof document !== 'undefined' ? document : null
          const btn = findOfficialOpenInstallButton(doc)
          if (btn !== null) {
            btn.click()
          } else {
            setNotice({ tone: 'info', text: tRef.current('addPluginUnavailable') })
          }
        }, [])

        const handleToggle = useCallback((pkg, nextEnabled) => {
          if (nextEnabled && pkg.availability === 'missing' && pkg.installTarget !== undefined) {
            openOfficial(pkg.name)
            return
          }
          void runChange(pkg.name, () => ctx.remote.pluginManager.setBundleEnabled(pkg.name, nextEnabled))
        }, [openOfficial, runChange])

        const handleUninstallConfirm = (pkg) => {
          setModal(null)
          void runChange(
            pkg.name,
            () => ctx.remote.pluginManager.removeBundle(pkg.name),
            t('uninstalledNotice', { name: pkg.name }),
            t('uninstallingNotice', { name: pkg.name }),
          )
        }

        // Drag & drop callbacks
        const handleDragBegin = useCallback((name) => {
          dragNameRef.current = name
          setDragVisual({ name })
        }, [])

        const handleDragEnd = useCallback(() => {
          dragNameRef.current = null
          setDragVisual(null)
        }, [])

        const handleCardDragOver = useCallback((e, groupId, pkgName) => {
          const dragged = dragNameRef.current
          if (!dragged) return
          e.preventDefault()
          e.stopPropagation()
          try { if (e.dataTransfer) e.dataTransfer.dropEffect = 'move' } catch {}
          const rect = e.currentTarget.getBoundingClientRect()
          const pos = (e.clientY - rect.top) <= rect.height / 2 ? 'before' : 'after'
          setDragVisual(prev => (prev
            && prev.name === dragged
            && prev.groupId === groupId
            && prev.anchor === pkgName
            && prev.pos === pos
            && prev.bodyGroupId === undefined)
            ? prev
            : { name: dragged, groupId, anchor: pkgName, pos })
        }, [])

        const handleCardDrop = useCallback((e, groupId, pkgName) => {
          const fromRef = dragNameRef.current
          e.preventDefault()
          e.stopPropagation()
          let dragged = fromRef
          if (!dragged && e.dataTransfer) {
            try { dragged = e.dataTransfer.getData(DND_MIME) || e.dataTransfer.getData('text/plain') } catch { dragged = null }
          }
          const rect = e.currentTarget.getBoundingClientRect()
          const pos = (e.clientY - rect.top) <= rect.height / 2 ? 'before' : 'after'
          dragNameRef.current = null
          setDragVisual(null)
          if (!dragged || dragged === pkgName) return
          updateLayout(prev => moveCard(prev, dragged, groupId, pkgName, pos, installedNamesRef.current))
        }, [updateLayout])

        const handleSectionDragOver = useCallback((e, groupId) => {
          const dragged = dragNameRef.current
          if (!dragged) return
          e.preventDefault()
          e.stopPropagation()
          try { if (e.dataTransfer) e.dataTransfer.dropEffect = 'move' } catch {}
          setDragVisual(prev => (prev && prev.name === dragged && prev.bodyGroupId === groupId && prev.anchor === undefined)
            ? prev
            : { name: dragged, bodyGroupId: groupId })
        }, [])

        const handleSectionDrop = useCallback((e, groupId) => {
          e.preventDefault()
          e.stopPropagation()
          let dragged = dragNameRef.current
          if (!dragged && e.dataTransfer) {
            try { dragged = e.dataTransfer.getData(DND_MIME) || e.dataTransfer.getData('text/plain') } catch { dragged = null }
          }
          dragNameRef.current = null
          setDragVisual(null)
          if (!dragged) return
          updateLayout(prev => moveCard(prev, dragged, groupId, null, 'end', installedNamesRef.current))
        }, [updateLayout])

        const handleCardKeyMove = useCallback((pkg, groupId, fullNames, key) => {
          updateLayout(prev => keyboardMoveCard(prev, pkg.name, groupId, key, fullNames, allSectionIdsRef.current, installedNamesRef.current))
        }, [updateLayout])

        // Derived views
        const packages = loadState.packages
        const byName = new Map(packages.map(b => [b.name, b]))
        const installedNames = packages.map(b => b.name)
        installedNamesRef.current = installedNames
        const sections = buildSections(layout, installedNames)
        allSectionIdsRef.current = sections.map(s => s.id)
        const searching = query.trim() !== ''
        const busySet = new Set(busyList)

        const renderedSections = sections.map(sec => {
          const allBundles = sec.names.map(n => byName.get(n)).filter(Boolean)
          const filtered = searching ? allBundles.filter(b => matchesQuery(b, query)) : allBundles
          return {
            id: sec.id,
            title: sec.isUngrouped ? t('ungroupedName') : (sec.name || ''),
            isUngrouped: sec.isUngrouped,
            collapsed: sec.collapsed,
            fullNames: sec.names,
            bundles: filtered,
            totalCount: allBundles.length,
          }
        })

        const totalMatches = renderedSections.reduce((sum, s) => sum + s.bundles.length, 0)

        return h('div', { className: 'dsh-pg-root', 'data-dsh-pg-tab': TAB_ID },
          h('div', { className: 'dsh-pg-inner' },
            // Toolbar
            h('div', { className: 'dsh-pg-toolbar' },
              h('div', { className: 'dsh-pg-searchWrap' },
                icons.search(),
                h('input', {
                  className: 'dsh-pg-searchInput',
                  type: 'text',
                  value: query,
                  placeholder: t('searchPlaceholder'),
                  'aria-label': t('searchPlaceholder'),
                  onChange: e => setQuery(e.target.value),
                }),
                query !== ''
                  ? h('button', {
                      type: 'button',
                      className: 'dsh-pg-closeBtn',
                      style: { width: 20, height: 20 },
                      'aria-label': t('close'),
                      onClick: () => setQuery(''),
                    }, icons.close())
                  : null,
              ),
              h('div', { className: 'dsh-pg-actions' },
                h('button', {
                  type: 'button',
                  className: 'dsh-pg-btn dsh-pg-btnPrimary',
                  onClick: () => setModal({ kind: 'createGroup' }),
                }, icons.plus(), t('newGroup')),
                h('button', {
                  type: 'button',
                  className: 'dsh-pg-btn',
                  disabled: loadState.status !== 'ready',
                  onClick: () => setModal({ kind: 'export' }),
                }, t('exportMarkdown')),
                h('button', {
                  type: 'button',
                  className: 'dsh-pg-btn',
                  disabled: refreshing,
                  onClick: () => void load(false),
                }, refreshing ? t('refreshing') : t('refresh')),
                h('button', {
                  type: 'button',
                  className: 'dsh-pg-btn dsh-pg-btnPrimary',
                  'data-dsh-pg-action': 'add-plugin',
                  title: t('addPluginTitle'),
                  onClick: handleAddPlugin,
                }, icons.plus(), t('addPlugin')),
              ),
            ),
            h('div', { className: 'dsh-pg-metaRow' },
              h('span', null, t('summaryHint', { count: String(packages.length) })),
            ),
            notice
              ? h('div', { className: 'dsh-pg-notice', 'data-tone': notice.tone, role: notice.tone === 'error' ? 'alert' : 'status' },
                  h('span', { style: { flex: 1, overflowWrap: 'anywhere' } }, notice.text),
                  h('button', {
                    type: 'button',
                    className: 'dsh-pg-closeBtn',
                    style: { width: 22, height: 22 },
                    'aria-label': t('noticeDismiss'),
                    onClick: () => setNotice(null),
                  }, icons.close()),
                )
              : null,
            // Main content states
            loadState.status === 'loading'
              ? h('div', { className: 'dsh-pg-statusBox', role: 'status' }, t('loading'))
              : loadState.status === 'error'
                ? h('div', { className: 'dsh-pg-statusBox', role: 'alert' },
                    h('span', null, t('loadFailed', { message: loadState.error })),
                    h('button', { type: 'button', className: 'dsh-pg-btn', onClick: () => void load(true) }, t('retry')),
                  )
                : h('div', { className: 'dsh-pg-sections' },
                    searching && totalMatches === 0
                      ? h('div', { className: 'dsh-pg-statusBox' }, t('noMatchAnywhere'))
                      : null,
                    renderedSections.map((sec, idx) => h(GroupSection, {
                      key: sec.id,
                      section: sec,
                      searching,
                      t,
                      busySet,
                      dragVisual,
                      bodyDropActive: Boolean(dragVisual && (
                        dragVisual.bodyGroupId === sec.id || dragVisual.groupId === sec.id
                      )),
                      canMoveUp: idx > 0 && !sec.isUngrouped,
                      canMoveDown: idx < renderedSections.length - 2 && !sec.isUngrouped,
                      onToggleCollapse: id => updateLayout(l => toggleGroupCollapsed(l, id)),
                      onMoveGroup: (id, delta) => updateLayout(l => moveGroupOrder(l, id, delta)),
                      onRenameStart: (id, name) => setModal({ kind: 'renameGroup', groupId: id, name }),
                      onDeleteStart: (id, name) => setModal({ kind: 'deleteGroup', groupId: id, name }),
                      onOpen: openOfficial,
                      onToggle: handleToggle,
                      onUninstall: pkg => setModal({ kind: 'uninstall', pkg }),
                      onDragBegin: handleDragBegin,
                      onDragEnd: handleDragEnd,
                      onCardDragOver: handleCardDragOver,
                      onCardDrop: handleCardDrop,
                      onSectionDragOver: handleSectionDragOver,
                      onSectionDrop: handleSectionDrop,
                      onHandleKeyDown: handleCardKeyMove,
                    })),
                  ),
          ),
          // Modals (rendered inside our component tree, fixed overlay)
          modal && modal.kind === 'createGroup'
            ? h(GroupNameDialog, {
                t,
                title: t('createGroupTitle'),
                confirmLabel: t('create'),
                onClose: () => setModal(null),
                onSubmit: (name) => {
                  updateLayout(l => createGroup(l, name))
                  setModal(null)
                },
              })
            : null,
          modal && modal.kind === 'renameGroup'
            ? h(GroupNameDialog, {
                t,
                title: t('renameGroupTitle'),
                initialName: modal.name,
                confirmLabel: t('save'),
                onClose: () => setModal(null),
                onSubmit: (name) => {
                  updateLayout(l => renameGroup(l, modal.groupId, name))
                  setModal(null)
                },
              })
            : null,
          modal && modal.kind === 'deleteGroup'
            ? h(Modal, {
                title: t('deleteGroupTitle', { name: modal.name }),
                description: t('deleteGroupDesc', { name: modal.name }),
                onClose: () => setModal(null),
                closeLabel: t('close'),
                footer: [
                  h('button', { key: 'c', type: 'button', className: 'dsh-pg-btn', 'data-pg-autofocus': true, onClick: () => setModal(null) }, t('cancel')),
                  h('button', {
                    key: 'd',
                    type: 'button',
                    className: 'dsh-pg-btn dsh-pg-btnDangerPrimary',
                    onClick: () => {
                      const targetId = modal.groupId
                      updateLayout(l => deleteGroup(l, targetId, installedNamesRef.current))
                      setModal(null)
                    },
                  }, t('deleteConfirm')),
                ],
              })
            : null,
          modal && modal.kind === 'uninstall'
            ? h(Modal, {
                title: t('uninstallTitle'),
                description: t('uninstallDesc', { name: modal.pkg.name }),
                onClose: () => setModal(null),
                closeLabel: t('close'),
                footer: [
                  h('button', { key: 'c', type: 'button', className: 'dsh-pg-btn', 'data-pg-autofocus': true, onClick: () => setModal(null) }, t('cancel')),
                  h('button', {
                    key: 'u',
                    type: 'button',
                    className: 'dsh-pg-btn dsh-pg-btnDangerPrimary',
                    onClick: () => handleUninstallConfirm(modal.pkg),
                  }, t('uninstallConfirm')),
                ],
              })
            : null,
          modal && modal.kind === 'export'
            ? h(ExportDialog, { t, packages, layout, onClose: () => setModal(null) })
            : null,
        )
      }

      return TabComponent
    }

    function apply(ctx) {
      ctx.effect(
        () => ctx.locale.register(NS, { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }),
        'dsh-plugin-groups: dictionaries',
      )
      ctx.effect(() => {
        ensureStyle()
        return removeStyle
      }, 'dsh-plugin-groups: stylesheet')

      const t = ctx.locale.bind(NS)
      const TabComponent = createPluginGroupsTab(ctx, t)

      ctx.slots.inject('plugins.tab', () => ctx.slots.register({
        name: 'plugins.tab',
        id: TAB_ID,
        order: TAB_ORDER,
        locale: NS,
        label: () => t('tabLabel'),
      }, TabComponent))
    }

    const exported = { inject: ['slots', 'locale', 'remote', 'remote.pluginManager'], apply }

    // Non-enumerable hook for offline unit tests; Cordis only sees inject/apply.
    Object.defineProperty(exported, '__pure', {
      enumerable: false,
      value: {
        defaultLayout,
        normalizeLayout,
        readStoredLayout,
        writeStoredLayout,
        createGroup,
        renameGroup,
        deleteGroup,
        toggleGroupCollapsed,
        moveGroupOrder,
        materializeUngroupedOrder,
        moveCard,
        keyboardMoveCard,
        buildSections,
        matchesQuery,
        escapeTableCell,
        formatDateTime,
        exportFileName,
        buildMarkdown,
        packageView,
        findOfficialOpenInstallButton,
        packageStatus,
        isSwitchDisabled,
        reasonText,
        restartReasonText,
        exportLabels,
        UNGROUPED_ID,
        STORAGE_KEY,
        DND_MIME,
        TAB_ID,
        NS,
        CSS,
        zh,
        en,
      },
    })

    return exported
  },
})
