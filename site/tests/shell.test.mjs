// Checks the page shell in a real browser (Playwright + Chromium).
// Run: npm run build && npm test
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const PORT = 4180;
const URL = `http://localhost:${PORT}/`;
const CHAPTERS = 12; // 11 steps + the glossary
const STEPS = 11; // only steps get a tick box

// Start Vite directly (not through npx) so killing it really stops the server.
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
// Always stop the server, even if a check crashes the script.
process.on('exit', () => server.kill());
process.on('uncaughtException', (e) => {
  console.error(e);
  process.exit(1);
});
await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => String(d).includes(String(PORT)) && resolve());
  server.on('exit', (c) => reject(new Error(`preview exited ${c}`)));
  setTimeout(() => reject(new Error('preview did not start')), 15000);
});

const browser = await chromium.launch();
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}\n       ${e.message.split('\n')[0]}`);
  }
}

async function open(options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(URL);
  await page.evaluate(() => document.fonts.ready);
  return { page, errors, context };
}

// ---------- Desktop ----------
console.log('desktop 1440x900');
{
  const { page, errors, context } = await open({
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
  });

  await check('fonts: headings Bricolage, body Figtree, prompts DM Mono, all loaded', async () => {
    const f = await page.evaluate(() => ({
      h1: getComputedStyle(document.querySelector('h1')).fontFamily,
      body: getComputedStyle(document.body).fontFamily,
      loaded: [...document.fonts].filter((x) => x.status === 'loaded').map((x) => x.family),
    }));
    assert.match(f.h1, /Bricolage Grotesque/);
    assert.match(f.body, /Figtree/);
    for (const fam of ['Bricolage Grotesque Variable', 'Figtree Variable', 'DM Mono'])
      assert.ok(f.loaded.some((l) => l.includes(fam)), `${fam} not loaded (${f.loaded})`);
  });

  await check(`${CHAPTERS} chapters, contents lists them in order`, async () => {
    const r = await page.evaluate(() => ({
      ids: [...document.querySelectorAll('section[data-chapter]')].map((s) => s.id),
      links: [...document.querySelectorAll('.toc-side .toc a[href^="#"]')].map((a) => a.getAttribute('href').slice(1)),
    }));
    assert.equal(r.ids.length, CHAPTERS);
    assert.deepEqual(r.links, r.ids);
  });

  await check('tick a chapter, reload, still ticked; progress text updates', async () => {
    await page.locator('.toc-side .tick').first().check();
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('.toc-side .tick').first().isChecked(), true);
    assert.match(await page.locator('.toc-side .toc-progress').textContent(), new RegExp(`1 of ${STEPS} done`));
    await page.locator('.toc-side .tick').first().uncheck();
  });

  await check('scrolling to a chapter marks it current in the contents', async () => {
    await page.evaluate(() => document.getElementById('parallax').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.toc-side a[href="#parallax"]').getAttribute('aria-current'), 'true');
  });

  await check('design rules: no wide letter spacing, no pills, single-style headings', async () => {
    const bad = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        const size = parseFloat(cs.fontSize);
        const ls = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) / size;
        if (el.childNodes.length && ls > 0.01 && size > 12) out.push(`letter-spacing on ${el.tagName}.${el.className}`);
        if (cs.textTransform === 'uppercase') out.push(`uppercase on ${el.tagName}.${el.className}`);
      }
      for (const b of document.querySelectorAll('button, a.button, .button')) {
        const r = b.getBoundingClientRect();
        const radius = parseFloat(getComputedStyle(b).borderTopLeftRadius);
        if (r.height && radius >= r.height / 2 - 1) out.push(`pill-shaped ${b.className || b.textContent.trim()}`);
      }
      for (const h of document.querySelectorAll('h1, h2, h3')) {
        const colour = getComputedStyle(h).color;
        for (const c of h.querySelectorAll('*')) {
          const cs = getComputedStyle(c);
          if (cs.color !== colour || cs.fontStyle === 'italic') out.push(`styled word in heading: ${h.textContent.trim()}`);
        }
      }
      return out;
    });
    assert.deepEqual(bad, []);
  });

  // ---------- Step 2: the brief and the prompts ----------
  const promptText = (id) => page.locator(`#prompt-${id} .prompt-body .prompt-text`).textContent();

  await check('prompt cards render in their chapters, with the Ramayana filled in', async () => {
    const n = await page.locator('.prompt').count();
    assert.ok(n >= 15, `only ${n} prompt cards`);
    assert.match(await promptText('3-1'), /the Ramayana/);
    assert.ok((await page.locator('#prompt-3-1 .fill').count()) > 0, 'no tinted words from the brief');
  });

  await check('typing in the brief rewrites the prompts live', async () => {
    await page.fill('#brief-subject', 'city birds');
    assert.match(await promptText('3-1'), /storybook about city birds/);
    assert.match(await page.locator('.toc-side .your-book').textContent(), /city birds · 3 spreads/);
  });

  await check('changing the number of spreads changes the master prompt', async () => {
    await page.selectOption('#brief-count', '4');
    await page.fill('#spread-3-title', 'Night Shift');
    const text = await promptText('3-2');
    assert.match(text, /SPREAD 4: "Night Shift"/);
    assert.match(text, /make 20 images/);
  });

  await check('the brief survives a reload', async () => {
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.inputValue('#brief-subject'), 'city birds');
    assert.equal(await page.inputValue('#spread-3-title'), 'Night Shift');
  });

  await check('Copy puts the filled-in prompt on the clipboard', async () => {
    await page.locator('#prompt-3-1 .prompt-head .copy').click();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(clip, /^Create a character reference sheet for a storybook about city birds/);
    assert.equal(await page.locator('#prompt-3-1 .prompt-head .copy').textContent(), 'Copied');
  });

  await check('Download gives one file with every prompt, filled in', async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('.download .button')]);
    assert.equal(download.suggestedFilename(), 'storybook-prompts-city-birds.md');
    const fs = await import('node:fs/promises');
    const text = await fs.readFile(await download.path(), 'utf8');
    assert.match(text, /# Storybook prompts: city birds/);
    assert.match(text, /### 11\.1 /);
    assert.match(text, /SPREAD 4: "Night Shift"/);
    assert.ok(!text.includes('[object'), 'broken template output');
  });

  await check('reset brings back the Ramayana example', async () => {
    await page.click('.brief .link-button');
    assert.equal(await page.inputValue('#brief-subject'), 'the Ramayana');
    assert.equal(await page.inputValue('#brief-count'), '3');
  });

  await check('glossary lists the terms, each linked to its step', async () => {
    const rows = await page.locator('.glossary .term-row').count();
    assert.ok(rows >= 25, `only ${rows} terms`);
    const broken = await page.evaluate(() =>
      [...document.querySelectorAll('.glossary .term-step')].filter((a) => !document.querySelector(a.getAttribute('href'))).length
    );
    assert.equal(broken, 0);
  });


  // ---- The live book in the hero ----
  const currentDot = () =>
    page.locator('.hero-dots button').evaluateAll((ds) => ds.findIndex((d) => d.getAttribute('aria-current') === 'true'));

  await check('the hero book draws the Ramayana, with 3 page dots', async () => {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('.hero-dots button').nth(2).waitFor();
    assert.equal(await page.locator('.hero-dots button').count(), 3);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(800);
    // A blank or one-colour canvas makes a tiny PNG; the painted book makes a big one.
    const png = await page.locator('.hero-book').screenshot();
    assert.ok(png.length > 60000, `canvas screenshot is only ${png.length} bytes`);
  });

  await check('the next arrow turns the page; first page has no back arrow', async () => {
    assert.equal(await page.locator('.hero-prev').isDisabled(), true);
    await page.locator('.hero-next').click();
    assert.equal(await currentDot(), 1);
    assert.equal(await page.locator('.hero-prev').isDisabled(), false);
    await page.waitForTimeout(1400); // let the turn finish
    await page.locator('.hero-dots button').first().click();
    assert.equal(await currentDot(), 0);
    await page.waitForTimeout(1400);
  });

  await check('arrow keys turn the book only when it has focus', async () => {
    await page.locator('h1').click();
    await page.keyboard.press('ArrowRight');
    assert.equal(await currentDot(), 0, 'arrow key turned the book while reading');
    await page.locator('.hero-book').focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await currentDot(), 1);
    await page.waitForTimeout(1400);
    await page.keyboard.press('ArrowLeft');
    assert.equal(await currentDot(), 0);
    await page.waitForTimeout(1400);
  });

  await check('the full-screen link goes to /book/', async () =>
    assert.equal(await page.locator('.hero-full').getAttribute('href'), '/book/'));

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/desktop.png`, fullPage: true });
  await check('no console errors (desktop)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ---------- Phone ----------
console.log('phone (iPhone 13)');
{
  const { page, errors, context } = await open({ ...devices['iPhone 13'] });

  await check('side contents hidden, top bar visible', async () => {
    assert.equal(await page.locator('.toc-side').isVisible(), false);
    assert.equal(await page.locator('.topbar').isVisible(), true);
  });

  await check('Contents opens the list; picking a chapter closes it and goes there', async () => {
    await page.locator('.topbar-toggle').click();
    assert.equal(await page.locator('.topbar-toggle').getAttribute('aria-expanded'), 'true');
    await page.locator('.drawer a[href="#curl"]').click();
    assert.equal(await page.locator('.topbar-toggle').getAttribute('aria-expanded'), 'false');
    // The jump is a smooth scroll: wait for it to arrive (it should land just under the top bar).
    await page
      .waitForFunction(() => Math.abs(document.getElementById('curl').getBoundingClientRect().top) < 120, null, { timeout: 4000 })
      .catch(async () => {
        const top = await page.evaluate(() => document.getElementById('curl').getBoundingClientRect().top);
        throw new Error(`curl chapter top is at ${top}px`);
      });
  });

  await check('Escape closes the list', async () => {
    await page.locator('.topbar-toggle').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.topbar-toggle').getAttribute('aria-expanded'), 'false');
  });

  await page.evaluate(() => window.scrollTo(0, 0));
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/phone.png` });
  await check('no console errors (phone)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ---------- The full-screen book ----------
console.log('full-screen book (/book/)');
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(`${URL}book/`);

  await check('the book fills the screen, with arrows, 3 dots and a way back', async () => {
    await page.locator('.dots button').nth(2).waitFor();
    const box = await page.locator('#scene').boundingBox();
    assert.equal(Math.round(box.width), 1440);
    assert.equal(Math.round(box.height), 900);
    assert.equal(await page.locator('.back').getAttribute('href'), '/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(800);
    const png = await page.locator('#scene').screenshot();
    assert.ok(png.length > 60000, `canvas screenshot is only ${png.length} bytes`);
  });

  await check('arrow keys turn the page anywhere on this page', async () => {
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('.dots button').nth(1).getAttribute('aria-current'), 'true');
  });

  await page.waitForTimeout(1400);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/book.png` });
  await check('no console errors or missing files (/book/)', async () => assert.deepEqual(errors, []));
  await context.close();
}

await browser.close();
server.kill();
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
