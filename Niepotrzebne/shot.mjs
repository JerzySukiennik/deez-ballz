// Deez Ballz: headless screenshots. node shot.mjs <out.png> <w> <h> <dpr> "<async js run in page>" [mobile]
import { createRequire } from 'node:module';
const require = createRequire('/Users/jurek/openclaw/node_modules/');
const { chromium } = require('playwright-core');
const [out, w = '1440', h = '900', dpr = '1', script = '', mobile = ''] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, isMobile: !!mobile, hasTouch: !!mobile });
const logs = [];
page.on('console', m => m.type() !== 'log' && logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`));
await page.exposeFunction('shot', async name => {
  await page.screenshot({ path: `${out.replace(/\.png$/, '')}-${name}.png` });
});
await page.goto(process.env.URL || 'http://localhost:8862/', { waitUntil: 'load' });
await page.waitForTimeout(900);
if (script) {
  const res = await page.evaluate(`(async () => { const sleep = ms => new Promise(r => setTimeout(r, ms)); const until = async (f, t = 15000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > t) throw new Error('timeout ' + f); await sleep(50); } }; ${script} })()`);
  if (res !== undefined) console.log('result:', JSON.stringify(res));
}
await page.screenshot({ path: out });
console.log(logs.filter(l => !l.includes('404')).join('\n'));
await browser.close();
