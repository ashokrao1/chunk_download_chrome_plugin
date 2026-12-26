# Chunk Download Chrome Plugin

A Chrome extension that downloads a file in chunks using HTML5 Web Workers, originally built as a job interview assignment.

How it works: it checks `Range` support with a HEAD request, splits the file across worker threads (5 threads, ~20% each; thread count configurable via `thread_count` in enums), each worker requests its byte range (`Range: bytes=0-100` style, expecting HTTP 206 Partial Content), then the chunks are merged and a download is triggered.

## Live demo (GitHub Pages)

Demo URL after Pages is enabled: https://ashokrao1.github.io/chunk_download_chrome_plugin/

A `gh-pages` branch is already prepared. To switch Pages on (one-time, repo owner):
Settings -> Pages -> Deploy from a branch -> `gh-pages` / `/ (root)` -> Save.
Settings link: https://github.com/ashokrao1/chunk_download_chrome_plugin/settings/pages

Note: GitHub Pages can only serve the demo/readme page (`index.html`). The extension itself must be loaded unpacked as below.

## Run / test (load unpacked)

1. Clone this repo.
2. Open `chrome://extensions/`, enable **Developer mode**.
3. Click **Load unpacked** and select `chromefiledownload/WebContent`.
4. Do **not** use the old `download.crx` binary in the repo — it is outdated.

## Security fixes (Dec 2026)

- Manifest V2 -> **Manifest V3**.
- Host permissions narrowed to HTTPS only (was `http://*/` + `https://*/`).
- Download URL validated to be HTTPS before use.
- jQuery 2.1.4 -> 3.7.1.

## Limitations

- Old assignment code; only works for servers that support `Range` requests and allow the cross-origin fetch.
- Bootstrap 3.3.5 CSS is still referenced in the popup (its JS is not loaded).
- The old `download.crx` binary remains in the repo for history — do not install it.
