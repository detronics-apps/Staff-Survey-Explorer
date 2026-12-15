# Vendored libraries

Served from this site so the page makes no requests to other sites.

| File | Library | Version | Licence | Source |
|---|---|---|---|---|
| `plotly-strict.min.js` | Plotly.js, strict build (no `eval`/`new Function`, works under `script-src 'self'`) | 2.35.2 | MIT (`LICENSE-plotly.txt`) | npm `plotly.js-strict-dist-min` |
| `xlsx.full.min.js` | SheetJS Community Edition | 0.20.3 | Apache-2.0 | https://cdn.sheetjs.com/xlsx-0.20.3/ |

To update: replace the file, bump the version here, run `npm test`, and load the sample data and a
real export in the browser with the console open (a CSP violation shows there).
