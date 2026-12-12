# PDF.js (vendored)

Mozilla PDF.js **3.11.174**, legacy build, copied unchanged from the npm package `pdfjs-dist@3.11.174`
(`legacy/build/pdf.min.js` and `legacy/build/pdf.worker.min.js`). Licensed under Apache-2.0, see `LICENSE`.

Why vendored and why this version: the site must run from `file://` with classic `<script>` tags and no CDN.
PDF.js 4.x and later ship only ES modules, which browsers block over `file://`. The 3.x legacy build is a
classic script. Loading `pdf.worker.min.js` as a normal script makes PDF.js run its parser on the page
("fake worker"), so no Web Worker file needs to be fetched.

Used only by `holdings/` to open password-protected CAS statements in the browser. The password and the file
never leave the device.

To update: `npm pack pdfjs-dist@3.11.174`, copy the two files above, and run the browser check in
`docs/ARCHITECTURE.md`.
