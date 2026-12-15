// Usage: node to-pdf.cjs page.html out.pdf ["footer label"]   (needs Playwright with Chromium)
const { chromium } = require('playwright');
(async () => {
  const [src, out] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + src, { waitUntil: 'load' });
  await p.pdf({ path: out, format: 'Letter', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: '<div style="width:100%;font:7.5pt Inter,sans-serif;color:#77776f;padding:0 16mm;display:flex;justify-content:space-between"><span>'+(process.argv[4]||'Ari evaluation report · 15 December 2026')+'</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>' });
  console.log('errors', JSON.stringify(errs)); await b.close();
})();
