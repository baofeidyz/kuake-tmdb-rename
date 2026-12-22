# Quark Drive TMDB Renamer

[简体中文](README.md) · [China Mobile Cloud Drive project](https://github.com/baofeidyz/139pan-tmdb-rename) · [Guangya Cloud Drive project](https://github.com/baofeidyz/guangyapan-tools)

[![CI](https://github.com/baofeidyz/kuake-tmdb-rename/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/baofeidyz/kuake-tmdb-rename/actions/workflows/ci.yml) [![Latest release](https://img.shields.io/github/v/release/baofeidyz/kuake-tmdb-rename)](https://github.com/baofeidyz/kuake-tmdb-rename/releases/latest) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A Tampermonkey userscript for renaming TV episodes in Quark Drive. It reads video files in the current folder and prepares a reviewable rename preview using TMDB series data. It preserves file extensions and supports manual episode selection, conflict checks, server-side verification, and recovery from the panel.

Related tools are available for [China Mobile Cloud Drive](https://github.com/baofeidyz/139pan-tmdb-rename) and [Guangya Cloud Drive](https://github.com/baofeidyz/guangyapan-tools).

## Quick start

### Requirements
- A modern browser such as Chrome, Edge, or Firefox
- [Tampermonkey](https://www.tampermonkey.net/)
- A [TMDB Read Access Token](https://www.themoviedb.org/settings/api)

### Install
Download `kuake-tmdb-renamer.user.js` from [GitHub Releases](https://github.com/baofeidyz/kuake-tmdb-rename/releases/latest) and import it into Tampermonkey. Or build from source:

```bash
git clone https://github.com/baofeidyz/kuake-tmdb-rename.git
cd kuake-tmdb-rename
npm run build
```

The build output is `dist/kuake-tmdb-renamer.user.js`. If the browser does not open the install page automatically, create a userscript in Tampermonkey and import the file contents.

### Use
1. Sign in to [Quark Drive](https://pan.quark.cn/list#/list/all) and open a season folder such as `Show/S01`.
2. Open **TMDB 重命名** and save your TMDB Read Access Token.
3. Search for and confirm the correct TMDB series. Review the preview, target names, and selected files.
4. Confirm the rename. Use the recovery entry in the panel if you need to undo it.

The userscript uses your current Quark browser session. Your TMDB token is stored in the userscript manager's isolated storage.

## Automated builds and releases
- GitHub Actions runs `npm run check` on pushes to `main` and pull requests targeting `main`. The built userscript is retained as an artifact for 14 days.
- The same check runs every Monday at 09:00 UTC and can also be started manually from the Actions page.
- Push a `v*` tag matching the version in `package.json` (for example, `v0.1.0` for the current version) to run checks and publish a GitHub Release with the installable userscript attached.

## Development
Node.js 20 or later is required. The project uses Node.js's built-in test runner and has no third-party runtime dependencies.

```bash
npm test
npm run build
npm run check
```

Episode matching and preview flows were adapted from the [China Mobile Cloud Drive TMDB Renamer](https://github.com/baofeidyz/139pan-tmdb-rename); this repository provides the Quark Drive integration.

## License
[MIT](LICENSE)
