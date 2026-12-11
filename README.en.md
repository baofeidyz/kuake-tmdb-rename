# Quark Drive TMDB Renamer

[简体中文](README.md)

A Tampermonkey userscript that previews and applies TMDB-based episode filenames in Quark Drive. It preserves file extensions and supports manual episode selection, conflict checks, server-side verification, and recovery from the current panel.

1. Run `npm run build` and import `dist/kuake-tmdb-renamer.user.js` into Tampermonkey.
2. Sign in to [Quark Drive](https://pan.quark.cn/list#/list/all) and open a season folder such as `Show/S01`.
3. Open **TMDB 重命名**, save a [TMDB Read Access Token](https://www.themoviedb.org/settings/api), and confirm the matching series.
4. Review the preview and selected files, then confirm the rename.

The script uses your existing Quark browser session. The userscript manager stores the TMDB token. Run `npm run check` to test and rebuild with Node.js 20 or later.
