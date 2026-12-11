# 夸克网盘 TMDB 重命名助手

[English](README.en.md)

在夸克网盘网页版按 TMDB 剧集数据批量重命名文件。脚本保留扩展名，提供改名前预览、手动选择集数、冲突检查、改名结果回查和恢复入口。

## 安装和使用

1. 安装 Tampermonkey，运行 `npm run build`，在脚本管理器中导入 `dist/kuake-tmdb-renamer.user.js`。
2. 登录 [夸克网盘网页版](https://pan.quark.cn/list#/list/all)，进入形如 `剧名/S01` 的季目录。
3. 打开 **TMDB 重命名**，保存 [TMDB Read Access Token](https://www.themoviedb.org/settings/api)，搜索并确认剧集。
4. 检查预览中的目标名称和勾选项，确认后执行。执行结果会根据网盘返回的文件列表校验。需要撤回时，在当前面板使用恢复入口。

夸克请求复用浏览器登录会话，无需手动填写 Cookie。TMDB Token 保存在脚本管理器隔离存储中。

## 开发

需要 Node.js 20 或更新版本。运行 `npm run check` 可执行测试并构建。剧集匹配和预览逻辑移植自 [139pan-tmdb-rename](https://github.com/baofeidyz/139pan-tmdb-rename)。
