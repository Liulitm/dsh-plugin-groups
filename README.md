# @liulitm/dsh-plugin-groups

在 DSH 官方 **插件** 页的标签栏（**已安装 / 插件市场 / … / 连接器**）中新增一个 **插件管理** 标签页：只列当前 profile 已安装的插件组合包，标题统一显示完整包名，支持把插件拖进独立卡片分组里整理和排序，并一键导出已安装清单为 Markdown。

## 安装

推荐通过官方 npm 源安装（本机 npm 默认源若为 npmmirror，同步可能有延迟）：

```sh
dsh plugin --profile desktop add @liulitm/dsh-plugin-groups --registry=https://registry.npmjs.org/
```

也可以在 DSH 界面「插件 → 添加插件」里直接输入包名 `@liulitm/dsh-plugin-groups` 安装。安装完成后到「插件」页点击 **插件管理** 标签即可使用。

卸载：在本插件页或官方「已安装」页对本插件点卸载按钮，或执行：

```sh
dsh plugin --profile desktop remove @liulitm/dsh-plugin-groups
```

## 功能

- **独立标签入口**：基于官方 `plugins.tab` 插槽注册，不覆盖或修改官方「已安装」等原有页面。禁用或卸载本插件后标签自动消失，官方页面恢复原样。
- **只列当前 profile 已安装的包**：数据源为 `pluginManager.listBundles({})` 中 `installed === true` 的组合包，不会混入官方安装自带但未装进 profile 的包。
- **包名优先的卡片**：卡片标题只显示完整 `pkg.name`，附版本号、图标、单行描述和官方一致的状态标签；`link:` 本地链接安装的包在版本号后额外显示「本地开发」标签。
- **独立卡片分组**：每个分组是一张带边框、底色和标题分割线的独立卡片，分组数量标签紧跟分组名右侧，删除分组按钮标红显示。支持新建、重命名、删除、折叠/展开、上移/下移分组。
- **拖拽分组与排序**：按住卡片左侧 `⋮⋮` 手柄拖到目标分组标题/空白处（追加到组尾），或目标卡片的上/下半区（蓝色插入线精确定位）；拖到分组板块内会把插件归入该组。
- **键盘移动**：Tab 聚焦到拖拽手柄后，`↑`/`↓` 在本分组内上下移动，`←`/`→` 移到相邻分组（含底部「未分组」）。
- **官方一致的开关与卸载**：
  - 总开关调用官方 `pluginManager.setBundleEnabled(name, enabled)`，勾选状态、禁用条件、`readOnlyReason`、错误与重启提示（`restart-required` / `overridden` / `cancelled`）均按官方逻辑处理，不动用户 patch 配置。
  - 卸载按钮在开关右侧，红色垃圾桶图标，仅 `pkg.removable === true` 时显示，二次确认（默认聚焦「取消」）后调用官方 `pluginManager.removeBundle(name)`。
- **点卡片进官方详情页**：点包名调用官方传入的 `openPackage(pkg.name)` 打开官方原版详情页（组件、配置、介绍文档都是官方页面）。左上角 `< 插件` 返回按钮会切回「插件管理」标签。
- **导出已安装 Markdown**：一键把当前 profile 所有已安装组合包导出为固定 4 列 Markdown 表格，支持下载 `.md` 文件或复制到剪贴板。
- **添加插件入口**：工具栏最右侧「+ 添加插件」按钮直接打开官方原版安装弹窗（官方 `InstallDialog`），在当前「插件管理」标签上弹出，可安装 npm / Git / 本地目录包，安装完成后列表随官方变更事件自动刷新。

## 分组数据存储

- 分组结构、卡片顺序和折叠状态保存在当前浏览器 `localStorage`，键名为 `dsh-plugin-groups:layout:v1`（与 profile 的 origin 隔离）。若浏览器禁用 localStorage 或写入失败，页面顶部会提示，分组仅在当前会话内生效。
- 卸载某个插件后重新安装，若包名不变会自动回到原分组和原位置。
- 卸载本插件不会自动清除该 localStorage 键；如需清理可在浏览器 DevTools 中删除 `dsh-plugin-groups:layout:v1`。

## 导出 Markdown 格式

固定表头与列顺序（第 1 列分组、第 2 列包名、第 3 列版本号、第 4 列状态）：

```markdown
# DSH 插件清单

> 导出时间：2026-12-23 18:00:00
> 导出范围：全部已安装
> 数量：2

| 分组 | 包名 | 版本 | 状态 |
| --- | --- | --- | --- |
| 效率工具 | @scope/example | 1.2.3 | 启用 |
| 未分组 | dsh-demo | 0.1.0 | 停用 |
```

单元格中的 `|` 会转义为 `\|`。`状态` 列仅表示官方组合包总开关（`bundle.enabled` 的 `启用` / `停用`），不代表内部组件的实时运行状态。若后续按文档解析安装，按固定列位置取第 2 列包名与第 3 列版本号即可。

## 权限与限制

- 不读写本地文件、不访问凭据、不执行外部命令；只用官方 `pluginManager` 远程接口、`openPackage` 和浏览器 `localStorage` / Blob 下载。
- 开关和卸载的结果以官方 Host 返回为准（部分改动官方会要求重启 DSH 才生效，页面会原样提示）。
- 侧边栏点「插件」默认仍停在官方「已安装」标签，需手动点「插件管理」标签（官方未提供直接跳转到贡献标签的导航接口）。
- 详情页左上角返回按钮文案固定显示 `< 插件`（官方写死），点击后实际回到本插件的「插件管理」标签。

## 开发与测试

全部测试只用 Node 内置模块，在本目录运行：

```sh
node --check client.js
node --check index.js
node test/client.test.mjs
node test/render.test.mjs
```

本地开发链接安装可通过官方 `plugin_manager` 的 `install_bundle` 传入本目录绝对路径完成；回退时对本插件调用 `remove_bundle` 即可，不影响官方页面和其他插件。

## License

MIT
