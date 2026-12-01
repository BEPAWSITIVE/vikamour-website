/**
 * Automated End-to-End Test for Vikamour Search (Header Search + Inline Catalog Search)
 */
const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8'
};

function startServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      const target = path.join(rootDir, cleanPath === '/' ? 'index.html' : cleanPath);
      if (!target.startsWith(rootDir) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(target).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

async function runSearchTests() {
  console.log('🔍 Starting Vikamour Search E2E Test...');
  const { server, baseUrl } = await startServer(__dirname);
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    page.on('pageerror', err => console.log('  [Page Error]', err.message));
    await page.setViewport({ width: 1280, height: 800 });

    // --- 1. HOME PAGE SEARCH ---
    await page.goto(`${baseUrl}/index.html`, { waitUntil: 'domcontentloaded' });
    await new Promise(r => setTimeout(r, 400));

    // Open Header Search Overlay
    await page.click('#searchTriggerBtn');
    await new Promise(r => setTimeout(r, 200));
    const overlayActive = await page.$eval('#globalSearchOverlay', el => el.classList.contains('active'));
    if (!overlayActive) throw new Error('Global search overlay did not open on index.html');
    console.log('  ✅ Header Search icon opens search overlay on index.html');

    // Test multi-word tokenized query "silk dupatta"
    await page.type('#globalSearchInput', 'silk dupatta');
    await new Promise(r => setTimeout(r, 150));
    const headerCardsSilk = await page.$$eval('.global-search-item', els => els.length);
    if (headerCardsSilk === 0) throw new Error('Expected matches for "silk dupatta" in header search');
    console.log(`  ✅ Header Search "silk dupatta" returned ${headerCardsSilk} live preview cards`);

    // Submit header search -> syncs to catalog & closes overlay
    await page.keyboard.press('Enter');
    await new Promise(r => setTimeout(r, 250));
    const overlayClosedAfterSubmit = await page.$eval('#globalSearchOverlay', el => !el.classList.contains('active'));
    if (!overlayClosedAfterSubmit) throw new Error('Global search overlay should close on submit');
    const homeFilteredCount = await page.$$eval('#productsGrid .product-card', els => els.length);
    if (homeFilteredCount === 0) throw new Error('Catalog grid showed 0 results for "silk dupatta"');
    console.log(`  ✅ Submit applied "silk dupatta" to home catalog grid (${homeFilteredCount} items)`);

    // Test inline catalog search for occasion "sangeet" & Flat 999 "999"
    await page.click('#searchClearBtn');
    await page.type('#catalogSearchInput', 'sangeet');
    await new Promise(r => setTimeout(r, 100));
    const sangeetCount = await page.$$eval('#productsGrid .product-card', els => els.length);
    if (sangeetCount === 0) throw new Error('Expected matches for "sangeet" on index.html');
    console.log(`  ✅ Catalog Search "sangeet" matched ${sangeetCount} outfits`);

    await page.click('#searchClearBtn');
    await page.type('#catalogSearchInput', '999');
    await new Promise(r => setTimeout(r, 100));
    const saleCount = await page.$$eval('#productsGrid .product-card', els => els.length);
    if (saleCount < 4) throw new Error(`Expected >= 4 matches for "999", got ${saleCount}`);
    console.log(`  ✅ Catalog Search "999" matched ${saleCount} Flat ₹999 outfits`);

    // --- 2. SHOP PAGE SEARCH (Desktop + Mobile 375px) ---
    await page.goto(`${baseUrl}/shop.html`, { waitUntil: 'domcontentloaded' });
    await new Promise(r => setTimeout(r, 400));

    await page.click('#headerSearchBtn');
    await new Promise(r => setTimeout(r, 200));
    await page.type('#globalSearchInput', 'pink kurta');
    await new Promise(r => setTimeout(r, 150));
    const shopPreviewCount = await page.$$eval('.global-search-item', els => els.length);
    if (shopPreviewCount === 0) throw new Error('Expected matches for "pink kurta" in shop header search');
    console.log(`  ✅ Shop Header Search "pink kurta" returned ${shopPreviewCount} preview items`);

    await page.keyboard.press('Enter');
    await new Promise(r => setTimeout(r, 600));
    const shopGridCount = await page.$$eval('#shopProductsGrid .product-card', els => els.length);
    if (shopGridCount === 0) throw new Error('Shop grid showed 0 results for "pink kurta"');
    console.log(`  ✅ Shop catalog grid filtered to ${shopGridCount} items for "pink kurta"`);

    // Clear search
    await page.click('#shopSearchClear');
    await new Promise(r => setTimeout(r, 200));
    const shopFullCount = await page.$$eval('#shopProductsGrid .product-card', els => els.length);
    if (shopFullCount < 14) throw new Error(`Expected full catalog after clear, got ${shopFullCount}`);
    console.log(`  ✅ Clear button restored full Shop catalog (${shopFullCount} items)`);

    // Mobile 375px check with Global Search Overlay open
    await page.setViewport({ width: 375, height: 800 });
    await page.click('#headerSearchBtn');
    await new Promise(r => setTimeout(r, 200));
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    if (mobileOverflow) throw new Error('Horizontal overflow on 375px mobile when global search overlay is open');
    console.log('  ✅ Mobile 375px search overlay renders cleanly with 0px horizontal overflow');

    console.log('\n🎉 ALL SEARCH E2E TESTS PASSED!');
  } finally {
    await browser.close();
    server.close();
  }
}

runSearchTests().catch(err => {
  console.error('❌ Search test failed:', err);
  process.exit(1);
});
