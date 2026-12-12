// Content and layout checks for deck.md. Run with: npm run check
// 1. Text rules (no em or en dashes).
// 2. Every image referenced in the deck exists.
// 3. Every Essentials for OT action ID is covered by the coverage tables, and no unknown IDs appear there.
// 4. No slide overflows (Marp does not shrink content, so this is the check that catches it).
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const deck = readFileSync('deck.md', 'utf8');
let failed = false;
const fail = (m) => { console.error('FAIL  ' + m); failed = true; };
const ok = (m) => console.log('ok    ' + m);

// Slides, without the front matter.
const body = deck.replace(/^---\n[\s\S]*?\n---\n/, '');
const slides = body.split(/\n---\n/);
ok(`${slides.length} slides`);

// 1. Text rules
if (/[\u2014\u2013]/.test(deck)) fail('deck.md contains an em or en dash. Use a comma, colon, brackets or a full stop.');
else ok('no em or en dashes');

// 2. Images
for (const m of deck.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
  if (!existsSync(m[1])) fail(`missing image ${m[1]}`);
}
ok('image links resolve');

// 3. Action coverage
const EXPECTED = ['GOV-01','GOV-04','GOV-07','GOV-08','GOV-10','GOV-11','GOV-14','PRO-14','PRO-20','IDE-01','IDE-02','IDE-04','IDE-05','IDE-06','RES-01','RES-02','RES-03','RES-05','REC-02','PRO-01','PRO-16','PRO-13','PRO-12','PRO-05','PRO-04','PRO-06','PRO-07','PRO-10','PRO-18','PRO-19','PRO-15','DET-01','DET-02','DET-04'];
const coverText = slides.filter((s) => /^# Coverage check/m.test(s)).join('\n');
const found = new Set(coverText.match(/\b(?:GOV|PRO|IDE|RES|REC|DET)-\d\d\b/g) || []);
const missing = EXPECTED.filter((id) => !found.has(id));
const unknown = [...found].filter((id) => !EXPECTED.includes(id));
if (missing.length) fail(`actions missing from the coverage tables: ${missing.join(', ')}`);
if (unknown.length) fail(`unknown action IDs in the coverage tables: ${unknown.join(', ')}`);
if (!missing.length && !unknown.length) ok(`all ${EXPECTED.length} actions covered`);

// 4. Overflow
mkdirSync('dist', { recursive: true });
execFileSync('npx', ['marp', 'deck.md', '--template', 'bare', '-o', 'dist/check.html'], { stdio: 'ignore' });
const { default: puppeteer } = await import('puppeteer-core');
const exe = process.env.CHROME_PATH || [
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find(existsSync);
if (!exe) { fail('no Chrome or Chromium found. Set CHROME_PATH.'); process.exit(1); }
const browser = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--allow-file-access-from-files'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
await page.goto('file://' + process.cwd() + '/dist/check.html', { waitUntil: 'networkidle0' });
const rows = await page.evaluate(() => [...document.querySelectorAll('section')].map((s, i) => {
  const sb = s.getBoundingClientRect();
  let bottom = 0, right = 0;
  s.querySelectorAll('*').forEach((el) => {
    if (el.closest('header, footer')) return;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return;
    bottom = Math.max(bottom, r.bottom - sb.top);
    right = Math.max(right, r.right - sb.left);
  });
  return { n: i + 1, bottom: bottom / sb.height, right: right / sb.width };
}));
await browser.close();
for (const r of rows) {
  // Content must end above the footer zone (about 92% of the slide height) and inside the right margin.
  if (r.bottom > 0.92) fail(`slide ${r.n} overflows the bottom (content ends at ${(r.bottom * 100).toFixed(0)}% of height, limit 92%)`);
  else if (r.right > 0.97) fail(`slide ${r.n} overflows the right edge`);
}
if (!failed) ok(`no overflow on ${rows.length} slides (tightest: ${Math.max(...rows.map((r) => r.bottom * 100)).toFixed(0)}% of height)`);
process.exit(failed ? 1 : 0);
