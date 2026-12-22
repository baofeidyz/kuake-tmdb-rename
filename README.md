# 夸克网盘 TMDB 重命名助手

[English](README.en.md) · [中国移动云盘项目](https://github.com/baofeidyz/139pan-tmdb-rename) · [光鸭网盘项目](https://github.com/baofeidyz/guangyapan-tools)

[![CI](https://github.com/baofeidyz/kuake-tmdb-rename/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/baofeidyz/kuake-tmdb-rename/actions/workflows/ci.yml) [![Latest release](https://img.shields.io/github/v/release/baofeidyz/kuake-tmdb-rename)](https://github.com/baofeidyz/kuake-tmdb-rename/releases/latest) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

一个运行在 Tampermonkey 中的夸克网盘剧集重命名工具。脚本读取当前目录中的视频文件，使用 TMDB 剧集信息生成可审核的重命名预览，并在你确认后执行。支持保留扩展名、手动选择集数、冲突检查、改名结果回查和恢复入口。

同系列工具还支持[中国移动云盘](https://github.com/baofeidyz/139pan-tmdb-rename)和[光鸭网盘](https://github.com/baofeidyz/guangyapan-tools)。

## 快速使用

### 环境要求
- Chrome、Edge 或 Firefox 等现代浏览器
- [Tampermonkey](https://www.tampermonkey.net/)
- [TMDB Read Access Token](https://www.themoviedb.org/settings/api)

### 安装
从 [GitHub Releases](https://github.com/baofeidyz/kuake-tmdb-rename/releases/latest) 下载 `kuake-tmdb-renamer.user.js` 并导入 Tampermonkey。也可以从源码构建：

```bash
git clone https://github.com/baofeidyz/kuake-tmdb-rename.git
cd kuake-tmdb-rename
npm run build
```

构建文件位于 `dist/kuake-tmdb-renamer.user.js`。如果浏览器没有自动打开安装页，在 Tampermonkey 中新建脚本并导入该文件内容。

### 使用
1. 登录[夸克网盘网页版](https://pan.quark.cn/list#/list/all)，打开剧集季度目录，例如 `剧名/S01`。
2. 打开页面上的 **TMDB 重命名** 面板，保存 TMDB Read Access Token。
3. 搜索并确认正确的 TMDB 剧集，检查预览、目标名称和文件勾选项。
4. 确认执行；如需撤销，可使用面板中的恢复入口。

脚本复用当前浏览器的夸克登录会话。TMDB Token 保存在用户脚本管理器的隔离存储中。

## 自动构建与发布
- 每次向 `main` 推送、提交针对 `main` 的 Pull Request 时，GitHub Actions 会运行 `npm run check`，并保存构建文件 14 天供下载。
- 每周一 UTC 09:00 自动运行同一构建检查，也可在 Actions 页面手动触发。
- 推送与 `package.json` 版本一致的 `v*` 标签（例如当前版本 `v0.1.0`），Actions 会运行检查并创建 GitHub Release，附上可安装的用户脚本。

## 开发
需要 Node.js 20 或更新版本。本项目使用 Node.js 内置测试运行器，没有第三方运行时依赖。

```bash
npm test
npm run build
npm run check
```

剧集匹配和预览流程参考自[中国移动云盘 TMDB 重命名助手](https://github.com/baofeidyz/139pan-tmdb-rename)，本仓库负责夸克网盘适配。

## 许可证
[MIT](LICENSE)
