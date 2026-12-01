/**
 * Automated End-to-End Test for Vikamour Admin Panel & Storefront CMS
 */
const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      let target = path.join(rootDir, cleanPath === '/' ? 'index.html' : cleanPath);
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
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function runAdminE2ETest() {
  console.log('🔐 Starting Vikamour Admin Panel & CMS E2E Test...');
  const { server, baseUrl } = await startStaticServer(__dirname);
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    page.on('pageerror', err => console.log('  [Page Error]', err.message));
    await page.setViewport({ width: 1280, height: 840 });

    // 1. Visit Storefront unauthenticated
    await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 500));

    const hiddenAdminBtnBefore = await page.evaluate(() => {
      const btn = document.getElementById('adminNavBtn');
      return btn && getComputedStyle(btn).display === 'none';
    });
    if (!hiddenAdminBtnBefore) throw new Error('Admin Page button should be hidden before login!');
    console.log('  ✅ Admin Page button is hidden when logged out');

    // 2. Open Account modal and sign in using Admin ID "admin" + Password
    const adminPassword = process.env.VIKAMOUR_ADMIN_PASSWORD;
    if (!adminPassword) {
      throw new Error('Set VIKAMOUR_ADMIN_PASSWORD environment variable before running this test.');
    }
    await page.click('#accountTriggerBtn');
    await new Promise(r => setTimeout(r, 300));
    await page.type('#signInEmail', 'admin');
    await page.type('#signInPassword', adminPassword);
    await page.click('#signInForm button[type="submit"]');

    // Wait for adminNavBtn to appear
    await page.waitForFunction(() => {
      const btn = document.getElementById('adminNavBtn');
      return btn && getComputedStyle(btn).display !== 'none';
    }, { timeout: 15000 });
    console.log('  ✅ Signed in via Admin ID ("admin") and revealed Header "Admin Page" button');

    const profileAdminBtnVisible = await page.evaluate(() => {
      const box = document.getElementById('profileAdminActionBox');
      const btn = document.getElementById('profileGoToAdminBtn');
      return box && getComputedStyle(box).display !== 'none' && btn;
    });
    if (!profileAdminBtnVisible) throw new Error('Profile Admin CTA button did not appear inside Account Modal');
    console.log('  ✅ "Go to Admin Page" button visible inside Account profile pane');

    // 3. Check Shop Page also reveals Admin Page button for active admin session
    await page.goto(`${baseUrl}/shop.html`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => {
      const btn = document.getElementById('adminNavBtn');
      return btn && getComputedStyle(btn).display !== 'none';
    }, { timeout: 10000 });
    console.log('  ✅ Shop Page header also displays "Admin Page" button for active admin');

    // 4. Click "Admin Page" button to navigate to admin.html
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle0' }),
      page.click('#adminNavBtn')
    ]);

    await page.waitForFunction(() => {
      const ws = document.getElementById('adminWorkspace');
      return ws && getComputedStyle(ws).display !== 'none';
    }, { timeout: 15000 });
    console.log('  ✅ Navigated to admin.html and unlocked Admin Studio workspace');

    // 5. Test live Section editing -> Storefront propagation -> Restore original
    await page.waitForSelector('#cms_headline');
    const origHeadline = await page.$eval('#cms_headline', el => el.value);
    await page.$eval('#cms_headline', el => { el.value = 'ROYAL CELEBRATION'; });
    await page.click('#cmsSaveSectionBtn');
    await new Promise(r => setTimeout(r, 1500));
    console.log('  ✅ Published updated Hero Headline to Supabase');

    await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1200));
    const storefrontHeadline = await page.$eval('[data-cms-field="hero.headline"]', el => el.textContent.trim());
    if (storefrontHeadline !== 'ROYAL CELEBRATION') {
      throw new Error(`Expected storefront headline "ROYAL CELEBRATION", got "${storefrontHeadline}"`);
    }
    console.log(`  ✅ Live Storefront dynamically reflected Admin change: "${storefrontHeadline}"`);

    // Restore original headline
    await page.goto(`${baseUrl}/admin.html`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('#cms_headline');
    await page.$eval('#cms_headline', (el, val) => { el.value = val; }, origHeadline || 'HAPPINESS');
    await page.click('#cmsSaveSectionBtn');
    await new Promise(r => setTimeout(r, 1200));
    console.log(`  ✅ Restored original Hero Headline ("${origHeadline || 'HAPPINESS'}")`);

    // 6. Verify Media Library, Catalog Products Table, and Orders tabs render cleanly
    await page.click('[data-admin-tab="media"]');
    await new Promise(r => setTimeout(r, 500));
    const mediaCards = await page.$$eval('.media-asset-card', els => els.length);
    if (mediaCards === 0) throw new Error('Expected media cards in Media Library');
    console.log(`  ✅ Media Library loaded ${mediaCards} active/hosted image cards`);

    await page.click('[data-admin-tab="products"]');
    await new Promise(r => setTimeout(r, 500));
    const productRows = await page.$$eval('#adminProductsTableBody tr', els => els.length);
    if (productRows === 0) throw new Error('Expected product rows in Admin Catalog Manager');
    console.log(`  ✅ Catalog Manager loaded ${productRows} garments`);

    // 7. Check mobile responsiveness on admin.html (375px)
    await page.setViewport({ width: 375, height: 812 });
    await new Promise(r => setTimeout(r, 300));
    const adminOverflow = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth
    }));
    if (adminOverflow.scrollWidth > adminOverflow.clientWidth) {
      throw new Error(`Horizontal overflow on admin.html (375px): ${adminOverflow.scrollWidth} > ${adminOverflow.clientWidth}`);
    }
    console.log(`  ✅ Admin Panel 375px mobile responsiveness: clientWidth=${adminOverflow.clientWidth}, scrollWidth=${adminOverflow.scrollWidth}`);

    // 8. Sign out and verify gate & storefront state
    await page.click('#adminSignOutBtn');
    await page.waitForFunction(() => {
      const gate = document.getElementById('adminLoginGate');
      return gate && getComputedStyle(gate).display !== 'none';
    }, { timeout: 10000 });
    console.log('  ✅ Admin Sign Out locked Admin Studio back behind login gate');

    console.log('\n🎉 ALL ADMIN PANEL & STOREFRONT CMS E2E TESTS PASSED!');
  } finally {
    await browser.close();
    server.close();
  }
}

runAdminE2ETest().catch(err => {
  console.error('❌ Admin E2E test failed:', err);
  process.exit(1);
});
