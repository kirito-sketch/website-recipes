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
  await page.goto(`${URL}book-flip/`);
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



  // ---- Step 2 demo: the book coming apart ----
  const anatVar = (name) =>
    page.evaluate((n) => parseFloat(document.querySelector('.anat-book').style.getPropertyValue(`--${n}`)), name);
  const waitVar = (name, test, label) =>
    page
      .waitForFunction(
        ([n, t]) => new Function('v', `return ${t}`)(parseFloat(document.querySelector('.anat-book').style.getPropertyValue(`--${n}`))),
        [name, test],
        { timeout: 6000 }
      )
      .catch(async () => {
        throw new Error(`${label}: --${name} is ${await anatVar(name)}`);
      });
  const pressed = () => page.locator('#anatomy .scrolly-steps button[aria-pressed="true"]').getAttribute('data-stage');

  await check('step 2 demo: the book is built from the real pictures', async () => {
    await page.locator('.anat-book').waitFor();
    assert.equal(await page.locator('.anat-left .anat-layer').count(), 4);
    assert.equal(await page.locator('.anat-face.front .anat-layer').count(), 3);
    assert.equal(await page.locator('.anat-face.back .anat-layer').count(), 4);
    await page.locator('#anatomy').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.anat-book img')].every((i) => i.complete && i.naturalWidth > 0));
  });

  await check('step 2 demo: Sheet lifts the sheet, Layers pulls the pages apart', async () => {
    await page.locator('#anatomy .scrolly-steps button[data-stage="sheet"]').click();
    await waitVar('turn', 'v > 0.6', 'sheet');
    assert.equal(await pressed(), 'sheet', 'sheet button pressed');
    await page.locator('#anatomy .scrolly-steps button[data-stage="layers"]').click();
    await waitVar('explode', 'v > 0.95', 'layers');
    assert.ok((await anatVar('turn')) < 0.01, `turn is ${await anatVar('turn')}`);
    assert.equal(await pressed(), 'layers', 'layers button pressed');
    await page.locator('#anatomy .scrolly-steps button[data-stage="spread"]').click();
    // The scroll back passes through "sheet" first, so wait for it to arrive.
    await page.locator('#anatomy .scrolly-steps button[data-stage="spread"][aria-pressed="true"]').waitFor({ timeout: 6000 });
    await waitVar('turn', 'v < 0.01', 'back to spread');
    assert.ok((await anatVar('explode')) < 0.01);
  });

  await check('step 2 demo: the demo stays pinned while its text scrolls', async () => {
    await page.locator('#anatomy .scrolly-steps button[data-stage="sheet"]').click();
    await page.waitForTimeout(1500);
    const a = await page.locator('#anatomy .scrolly-plate').boundingBox();
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);
    const b = await page.locator('#anatomy .scrolly-plate').boundingBox();
    assert.ok(Math.abs(a.y - b.y) < 2, `demo moved from ${a.y} to ${b.y}`);
  });

  await check('step 2: prompts come after the scrolling part', async () => {
    assert.equal(await page.locator('#anatomy .read-after .prompt').count(), 1);
    assert.equal(await page.locator('#anatomy .beats .prompt').count(), 0);
  });


  // ---- Steps 5 to 9: demos on the real 3D book ----
  const goStage = async (ch, stage) => {
    await page.locator(`#${ch} .scrolly-steps button[data-stage="${stage}"]`).click();
    await page.locator(`#${ch} .scrolly-steps button[data-stage="${stage}"][aria-pressed="true"]`).waitFor({ timeout: 6000 });
    await page.waitForTimeout(900); // let the smoothing settle
  };
  const pressedList = (ch) =>
    page.locator(`#${ch} .demo-toggles .demo-toggle`).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-pressed') === 'true'));

  await check('step 5 demo: the page builds up layer by layer as you scroll', async () => {
    await page.evaluate(() => document.getElementById('layers').scrollIntoView({ behavior: 'instant' }));
    await page.locator('#layers .scrolly-plate[data-book="ready"]').waitFor({ timeout: 8000 });
    const beat = await page.evaluate(() => {
      const r = document.querySelector('#layers .beat[data-stage="build"]').getBoundingClientRect();
      return { top: r.top + scrollY, h: r.height };
    });
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), beat.top - 0.55 * 900 + 60);
    await page.waitForTimeout(900);
    const early = (await pressedList('layers')).filter(Boolean).length;
    await goStage('layers', 'build');
    const full = (await pressedList('layers')).filter(Boolean).length;
    assert.ok(early < full, `${early} layers on early, ${full} at the end`);
    assert.equal(full, 6);
  });

  await check('step 5 demo: switching a layer off changes the picture', async () => {
    await goStage('layers', 'toggle');
    const plate = page.locator('#layers .demo-stage');
    const before = await plate.screenshot({ timeout: 15000 });
    await page.locator('#layers .demo-toggle', { hasText: 'characters' }).click();
    assert.deepEqual(await pressedList('layers'), [true, true, false, true, true, true]);
    await page.waitForTimeout(300);
    const after = await plate.screenshot({ timeout: 15000 });
    assert.ok(!before.equals(after), 'the picture did not change');
  });

  await check('step 6 demo: "All the same" switches every layer to one move factor', async () => {
    await page.evaluate(() => document.getElementById('parallax').scrollIntoView({ behavior: 'instant' }));
    await goStage('parallax', 'flat');
    assert.equal(await page.locator('#parallax .demo-tools > .demo-toggle').getAttribute('aria-pressed'), 'true');
    await goStage('parallax', 'slide');
    assert.equal(await page.locator('#parallax .demo-tools > .demo-toggle').getAttribute('aria-pressed'), 'false');
  });

  await check('step 7 demo: each part sets its own curl, and the scroll turns the page', async () => {
    await page.evaluate(() => document.getElementById('curl').scrollIntoView({ behavior: 'instant' }));
    const val = (label) => page.locator('#curl .demo-slider', { hasText: label }).locator('input').inputValue();
    await goStage('curl', 'card');
    assert.equal(await val('Curl'), '0');
    assert.ok(+(await val('Turn')) > 0.3, `turn is ${await val('Turn')}`);
    await goStage('curl', 'arc');
    assert.equal(await val('Curl'), '1.2');
    assert.equal(await page.locator('#curl .demo-tools > .demo-toggle').getAttribute('aria-pressed'), 'true');
  });

  await check('step 8 demo: each part shows its own controls; the ease and Turn button work', async () => {
    await page.evaluate(() => document.getElementById('flip').scrollIntoView({ behavior: 'instant' }));
    await page.locator('#flip .scrolly-plate[data-book="ready"]').waitFor({ timeout: 8000 });
    await goStage('flip', 'timing');
    assert.equal(await page.locator('#flip [data-for="timing"]').isVisible(), true);
    assert.equal(await page.locator('#flip [data-for="riffle"]').isVisible(), false);
    const curve = () => page.locator('#flip .ease-curve path').getAttribute('d');
    const before = await curve();
    await page.locator('#flip .demo-choice', { hasText: 'none' }).click();
    assert.notEqual(await curve(), before, 'the ease curve did not redraw');
    const plate = page.locator('#flip .demo-stage');
    const closed = await plate.screenshot({ timeout: 15000 });
    await page.locator('#flip .demo-action', { hasText: 'Turn the page' }).click();
    await page.waitForTimeout(1800);
    assert.equal(await page.locator('#flip [data-for="timing"] .demo-action').textContent(), 'Turn it back');
    assert.ok(!closed.equals(await plate.screenshot({ timeout: 15000 })), 'the page did not turn');
    await goStage('flip', 'riffle');
    assert.equal(await page.locator('#flip [data-for="riffle"]').isVisible(), true);
  });

  await check('step 9 demo: dragging fills the meter, letting go reports what happened', async () => {
    await page.evaluate(() => document.getElementById('mouse').scrollIntoView({ behavior: 'instant' }));
    await page.locator('#mouse .scrolly-plate[data-book="ready"]').waitFor({ timeout: 8000 });
    await goStage('mouse', 'drag');
    const box = await page.locator('#mouse canvas.demo-book').boundingBox();
    const y = box.y + box.height * 0.5;
    const x0 = box.x + box.width * 0.68;
    // A slow drag past halfway, held still, then let go.
    await page.mouse.move(x0, y);
    await page.mouse.down();
    for (let i = 1; i <= 20; i++) {
      await page.mouse.move(x0 - i * box.width * 0.02, y);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(250);
    assert.match(await page.locator('#mouse .drag-text').textContent(), /turned: let go and it finishes/);
    await page.mouse.up();
    assert.match(await page.locator('#mouse .release-note').textContent(), /not a flick: the page finishes/);
    // Back to the start, then a short fast flick.
    await page.waitForTimeout(1500);
    await page.locator('#mouse .demo-action', { hasText: 'Back to the first spread' }).click();
    await page.waitForTimeout(1800);
    // A real press, then moves fired from inside the page 12 ms apart, so the
    // timing is a real flick's (the test mouse's own moves arrive too far apart).
    await page.mouse.move(x0, y);
    await page.mouse.down();
    await page.evaluate(
      ({ x0, y, step }) => {
        const c = document.querySelector('#mouse canvas.demo-book');
        const fire = (type, x) =>
          c.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', bubbles: true, buttons: 1 }));
        const wait = (ms) => {
          const end = performance.now() + ms;
          while (performance.now() < end); // a busy wait keeps the gaps exact even when frames are slow
        };
        for (let i = 1; i <= 6; i++) {
          wait(12);
          fire('pointermove', x0 - i * step);
        }
        wait(12);
        fire('pointerup', x0 - 6 * step);
      },
      { x0, y, step: box.width * 0.02 },
    );
    await page.mouse.up();
    assert.match(await page.locator('#mouse .release-note').textContent(), /a flick at .* the page finishes/);
  });

  await check('practical chapters (3, 4, 10, 11) have their full text before the prompts', async () => {
    for (const id of ['art', 'setup', 'polish', 'online']) {
      const info = await page.evaluate((i) => {
        const read = document.querySelector(`#${i} .read`);
        const h3s = [...read.querySelectorAll(':scope > h3')];
        const firstCard = read.querySelector('.prompts');
        const last = h3s[h3s.length - 1];
        return {
          h3: h3s.length,
          order: !firstCard || (last.compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING) > 0,
        };
      }, id);
      assert.ok(info.h3 >= 2, `#${id} has ${info.h3} sub-headings`);
      assert.ok(info.order, `#${id}: prompts come before the text`);
    }
  });

  await check('step 3: the checkerboard demo switches between before and after', async () => {
    await page.evaluate(() => document.getElementById('art').scrollIntoView({ behavior: 'instant' }));
    const visible = (cls) => page.locator(`#art .${cls}`).evaluate((img) => getComputedStyle(img).opacity);
    await page.locator('#art .trap-before').evaluate((img) => img.decode());
    assert.equal(await page.locator('#art .trap-before').evaluate((img) => img.naturalWidth), 640);
    assert.equal(await visible('trap-before'), '1');
    await page.locator('#art button[data-show="after"]').click();
    await page.waitForTimeout(500);
    assert.equal(await visible('trap-after'), '1');
    assert.equal(await visible('trap-before'), '0');
    assert.match(await page.locator('#art .trap-caption').textContent(), /real transparency/);
  });

  await check('step 10 demo: switching the paper grain off changes the picture', async () => {
    await page.evaluate(() => document.getElementById('polish').scrollIntoView({ behavior: 'instant' }));
    await page.locator('#polish .polish-plate[data-book="ready"]').waitFor({ timeout: 8000 });
    await page.waitForTimeout(800);
    const stage = page.locator('#polish .demo-stage');
    const before = await stage.screenshot({ timeout: 15000 });
    await page.locator('#polish .demo-toggle', { hasText: 'paper grain' }).click();
    assert.equal(await page.locator('#polish .demo-toggle', { hasText: 'paper grain' }).getAttribute('aria-pressed'), 'false');
    await page.waitForTimeout(300);
    assert.ok(!before.equals(await stage.screenshot({ timeout: 15000 })), 'the picture did not change');
  });

  await check('3D books are only made near the screen (at most 3 at once)', async () => {
    const count = () => page.locator('canvas').count();
    for (const id of ['layers', 'parallax', 'curl', 'flip', 'mouse', 'polish']) {
      await page.evaluate((i) => document.getElementById(i).scrollIntoView({ behavior: 'instant' }), id);
      await page.waitForTimeout(400);
      assert.ok((await count()) <= 3, `${await count()} canvases near #${id}`);
    }
    await page.evaluate(() => document.getElementById('glossary').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.demo-book').count(), 0, 'demo books left behind at the glossary');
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
    const png = await page.locator('.hero-book').screenshot({ timeout: 15000 }); // software 3D in tests can be slow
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

  await check('the full-screen link goes to /book-flip/demo/', async () =>
    assert.equal(await page.locator('.hero-full').getAttribute('href'), '/book-flip/demo/'));

  await check('the site header lists every recipe, with this one marked, and links home', async () => {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const menu = page.locator('.site-header .sh-drop');
    await menu.locator('summary').click();
    const links = menu.locator('.sh-panel a');
    assert.deepEqual(await links.evaluateAll((as) => as.map((a) => a.getAttribute('href'))), ['/book-flip/', '/watercolor-scroll/']);
    assert.equal(await menu.locator('a[aria-current="page"]').getAttribute('href'), '/book-flip/');
    assert.equal(await page.locator('.sh-brand').getAttribute('href'), '/');
    // Escape closes it.
    await page.keyboard.press('Escape');
    assert.equal(await menu.evaluate((d) => d.open), false);
  });

  await check('the site footer is filled in, with the series name and every recipe', async () => {
    assert.match(await page.locator('.site-footer .sf-word').textContent(), /Website Recipes/);
    assert.equal(await page.locator('.site-footer .sf-col a[href="/watercolor-scroll/"]').count(), 1);
  });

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


  await check('step 2 demo sticks under the top bar while its text scrolls', async () => {
    await page.locator('.anat-book').waitFor();
    await page.evaluate(() => window.scrollTo({ top: document.querySelector('#anatomy .beats').offsetTop + 400, behavior: 'instant' }));
    await page.waitForTimeout(300);
    const bar = await page.locator('.topbar').boundingBox();
    const a = await page.locator('#anatomy .scrolly-plate').boundingBox();
    await page.mouse.wheel(0, 250);
    await page.evaluate(() => window.scrollBy({ top: 250, behavior: 'instant' }));
    await page.waitForTimeout(300);
    const b = await page.locator('#anatomy .scrolly-plate').boundingBox();
    assert.ok(a.y >= bar.y + bar.height - 1, `demo is under the top bar (${a.y} < ${bar.y + bar.height})`);
    assert.ok(Math.abs(a.y - b.y) < 2, `demo moved from ${a.y} to ${b.y}`);
  });

  await check('step 7 demo on a phone: Controls opens the sliders', async () => {
    await page.evaluate(() => document.getElementById('curl').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(400);
    assert.equal(await page.locator('#curl .demo-slider').first().isVisible(), false);
    await page.locator('#curl .tools-toggle').click();
    assert.equal(await page.locator('#curl .demo-slider').first().isVisible(), true);
    await page.locator('#curl .tools-toggle').click();
    assert.equal(await page.locator('#curl .demo-slider').first().isVisible(), false);
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/phone.png` });
  await check('practical demos fit the phone screen (nothing wider than the page)', async () => {
    for (const id of ['art', 'setup', 'polish', 'online']) {
      await page.evaluate((i) => document.querySelector(`#${i} .demo`).scrollIntoView({ behavior: 'instant' }), id);
      const over = await page.evaluate(
        (i) => [...document.querySelectorAll(`#${i} .demo *`)].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length,
        id,
      );
      assert.equal(over, 0, `${over} things in #${id} stick out past the screen edge`);
    }
  });

  await check('no console errors (phone)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ---------- Reduced motion ----------
console.log('reduced motion');
{
  const { page, errors, context } = await open({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await check('step 2 demo jumps straight to each view, no in-between', async () => {
    await page.locator('.anat-book').waitFor();
    await page.locator('#anatomy .scrolly-steps button[data-stage="layers"]').click();
    await page.waitForFunction(() => document.querySelector('.anat-book').style.getPropertyValue('--explode') === '1.0000');
  });
  await check('no console errors (reduced motion)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ---------- The full-screen book ----------
console.log('full-screen book (/book-flip/demo/)');
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(`${URL}book-flip/demo/`);

  await check('the book fills the screen, with arrows, 3 dots and a way back', async () => {
    await page.locator('.dots button').nth(2).waitFor();
    const box = await page.locator('#scene').boundingBox();
    assert.equal(Math.round(box.width), 1440);
    assert.equal(Math.round(box.height), 900);
    assert.equal(await page.locator('.back').getAttribute('href'), '/book-flip/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(800);
    const png = await page.locator('#scene').screenshot({ timeout: 15000 });
    assert.ok(png.length > 60000, `canvas screenshot is only ${png.length} bytes`);
  });

  await check('arrow keys turn the page anywhere on this page', async () => {
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('.dots button').nth(1).getAttribute('aria-current'), 'true');
  });

  await page.waitForTimeout(1400);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/book.png` });
  await check('no console errors or missing files (/book-flip/demo/)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ---------- The watercolour recipe page ----------
console.log('watercolour recipe 1440x900');
{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(`${URL}watercolor-scroll/`);
  await page.evaluate(() => document.fonts.ready);
  const promptText = (id) => page.locator(`#prompt-${id} .prompt-body .prompt-text`).textContent();
  const goTo = (id) => page.evaluate((i) => document.getElementById(i).scrollIntoView({ behavior: 'instant' }), id);

  await check('11 steps and the glossary, listed in order in the contents', async () => {
    const ids = await page.locator('section[data-chapter]').evaluateAll((s) => s.map((x) => x.id));
    assert.deepEqual(ids, ['brief', 'anatomy', 'art', 'setup', 'depth', 'paint', 'poem', 'bleed', 'life', 'phones', 'online', 'glossary']);
    assert.equal(await page.locator('.toc-side .tick').count(), 11);
    assert.match(await page.locator('.toc-side .your-book').textContent(), /Ancient Mariner · 6 scenes/);
  });

  await check('every prompt renders, with the Ancient Mariner filled in', async () => {
    assert.equal(await page.locator('.prompt').count(), 16);
    assert.match(await promptText('2-1'), /The Rime of the Ancient Mariner/);
    assert.match(await promptText('3-2'), /1-sky: "The Mariner"/);
    const broken = await page.locator('.prompt-text').evaluateAll((p) => p.filter((x) => /undefined|\[object/.test(x.textContent)).length);
    assert.equal(broken, 0);
  });

  await check('the brief rewrites the prompts, survives a reload, and downloads', async () => {
    await page.fill('#brief-subject', 'a walk along the river');
    await page.selectOption('#brief-count', '3');
    await page.fill('#scene-2-title', 'The weir');
    assert.match(await promptText('2-1'), /tells a walk along the river in 3 watercolour scenes/);
    assert.match(await promptText('3-2'), /3-sky: "The weir"/);
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.inputValue('#scene-2-title'), 'The weir');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('.download .button')]);
    assert.equal(download.suggestedFilename(), 'watercolour-prompts-a-walk-along-the-river.md');
    await page.click('.brief .link-button');
    assert.match(await page.inputValue('#brief-subject'), /Ancient Mariner/);
  });

  await check('glossary links all point at real steps', async () => {
    assert.ok((await page.locator('.glossary .term-row').count()) >= 20);
    const broken = await page.evaluate(() =>
      [...document.querySelectorAll('.glossary .term-step')].filter((a) => !document.querySelector(a.getAttribute('href'))).length,
    );
    assert.equal(broken, 0);
  });

  await check('step 2 demo: the four paintings load, and Pulled apart turns the stack', async () => {
    await goTo('anatomy');
    const stack = page.locator('[data-demo="stack"]');
    await page.waitForFunction(() => [...document.querySelectorAll('[data-demo="stack"] img')].every((i) => i.complete && i.naturalWidth > 0));
    assert.equal(await stack.locator('.wc-layer').count(), 4);
    await stack.locator('button[data-stage="apart"]').click();
    assert.match(await stack.locator('.wc-world').evaluate((w) => w.style.transform), /rotateY/);
    assert.equal(await stack.locator('button[data-stage="apart"]').getAttribute('aria-pressed'), 'true');
  });

  await check('step 5 demo: the mouse moves near paintings further than the sky', async () => {
    await goTo('depth');
    const stage = page.locator('.wc-parallax');
    const box = await stage.boundingBox();
    await stage.hover({ position: { x: box.width / 2, y: box.height / 2 } });
    await page.waitForTimeout(1500);
    const at = () => page.locator('.wc-parallax .wc-layer').evaluateAll((ls) => ls.map((l) => l.getBoundingClientRect().left));
    const before = await at();
    await stage.hover({ position: { x: 4, y: box.height / 2 } });
    await page.waitForTimeout(2000);
    const after = await at();
    const moved = after.map((x, i) => Math.abs(x - before[i]));
    assert.ok(moved[3] > moved[0] * 1.5, `pilings moved ${moved[3]}, sky ${moved[0]}`);
  });

  await check('step 6 demo: the painting paints itself in when you reach it', async () => {
    await goTo('paint');
    await page.waitForFunction(() => document.querySelector('[data-demo="paint"] output').textContent === '1.00', null, { timeout: 10000 });
    await page.locator('[data-demo="paint"] .wc-map').click();
    assert.equal(await page.locator('[data-demo="paint"] .wc-map').getAttribute('aria-pressed'), 'true');
  });

  await check('step 7 demo: lines fade in as they scroll up the box', async () => {
    await goTo('poem');
    const line = page.locator('.wc-lines-inner p:not(.wc-gap)').nth(4);
    const before = Number(await line.evaluate((p) => getComputedStyle(p).opacity));
    await page.locator('.wc-lines').evaluate((b) => b.scrollBy(0, 220));
    await page.waitForTimeout(200);
    const after = Number(await line.evaluate((p) => getComputedStyle(p).opacity));
    assert.ok(after > before, `opacity ${before} then ${after}`);
  });

  await check('step 8 demo: the mix slider and Play work', async () => {
    await goTo('bleed');
    await page.locator('[data-demo="bleed"] input').fill('0.8');
    assert.equal(await page.locator('[data-demo="bleed"] output').textContent(), '0.80');
    await page.locator('[data-demo="bleed"] .wc-replay').click();
    await page.waitForFunction(() => document.querySelector('[data-demo="bleed"] output').textContent === '1.00', null, { timeout: 6000 });
  });

  await check('the hero plays the real scroll in place', async () => {
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator('.wc-play').click();
    assert.equal(await page.locator('.wc-hero-frame').getAttribute('src'), '/watercolor-scroll/demo/');
    const frame = page.frameLocator('.wc-hero-frame');
    await frame.locator('.loading.is-done').waitFor({ state: 'attached', timeout: 30000 });
  });

  await check('no console errors or missing files (watercolour recipe)', async () => assert.deepEqual(errors, []));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await check('on a phone nothing is wider than the page, and the top bar shows', async () => {
    assert.equal(await page.locator('.topbar').isVisible(), true);
    for (const id of ['anatomy', 'paint', 'poem', 'bleed', 'phones']) {
      await goTo(id);
      await page.waitForTimeout(150);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  });
  await context.close();
}

// ---------- The series: home page and the recipe list ----------
console.log('home and recipe list');
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(URL);

  await check('home says what the site is for and lists both recipes', async () => {
    assert.match(await page.locator('h1').textContent(), /Rebuild the websites you love/);
    const cards = page.locator('.recipe-card:not(.recipe-next)');
    assert.equal(await cards.count(), 2);
    assert.equal(await page.locator('.recipe-next').count(), 1);
    assert.deepEqual(await cards.locator('.recipe-link').evaluateAll((as) => as.map((a) => a.getAttribute('href'))), ['/book-flip/', '/watercolor-scroll/']);
    await page.waitForLoadState('networkidle');
    const loaded = await cards.locator('img').evaluateAll((imgs) => imgs.map((i) => i.complete && i.naturalWidth));
    assert.deepEqual(loaded, [960, 960]);
    // The newest recipe has the big spot, with its demo one click away.
    assert.equal(await page.locator('.featured a[href="/watercolor-scroll/demo/"]').count(), 1);
    assert.equal(await page.locator('.featured-pic img').evaluate((i) => i.complete && i.naturalWidth), 1600);
  });

  await check('on a phone the header links move into a Menu panel that opens and closes', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator('.sh-nav').isVisible(), false);
    await page.locator('.sh-menu summary').click();
    assert.equal(await page.locator('.sh-sheet a[href="/watercolor-scroll/"]').isVisible(), true);
    await page.mouse.click(6, 500); // a click outside closes it (in the page margin)
    assert.equal(await page.locator('.sh-menu').evaluate((d) => d.open), false);
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check('the watercolour recipe page opens, with the site header', async () => {
    await page.locator('.recipe-link[href="/watercolor-scroll/"]').click();
    await page.waitForURL(/watercolor-scroll/);
    assert.match(await page.locator('h1').textContent(), /paints itself/);
    assert.equal(await page.locator('.sh-panel a[aria-current="page"]').getAttribute('href'), '/watercolor-scroll/');
    assert.equal(await page.locator('.wc-hero-img').evaluate((i) => i.complete && i.naturalWidth), 1600);
  });

  await check('the watercolour demo opens from it, loads every painting and scrolls to the last scene', async () => {
    await page.locator('.hero-full[href="/watercolor-scroll/demo/"]').click();
    await page.waitForURL(/watercolor-scroll\/demo/);
    await page.waitForSelector('.loading.is-done', { timeout: 30000 });
    const shown = await page.evaluate(() => window.__sea.paintings.filter((p) => p.mesh.visible).length);
    assert.equal(shown, 24);
    // Scene 1 paints itself in on its own, without scrolling.
    await page.waitForFunction(() => window.__sea.paintings.filter((p) => p.scene === 0).every((p) => p.reveal === 1), null, { timeout: 20000 });
    await page.evaluate(() => window.__sea.lenis.scrollTo(document.documentElement.scrollHeight, { immediate: true }));
    await page.waitForFunction(() => window.__sea.getProgress() > 0.99);
    assert.equal(await page.evaluate(() => window.__sea.currentScene()), 5);
    // The last stanza is fully shown, and the first one has scrolled away and faded.
    assert.equal(await page.locator('.stanza[data-scene="5"] .line').last().evaluate((el) => getComputedStyle(el).opacity), '1');
    assert.equal(await page.locator('.stanza[data-scene="0"] .line').first().evaluate((el) => getComputedStyle(el).opacity), '0');
    // Halfway between two verses, the next scene is bleeding in over the last.
    await page.evaluate(() => {
      const s = [...document.querySelectorAll('.stanza')].map((el) => { const b = el.getBoundingClientRect(); return b.top + scrollY + b.height / 2; });
      window.__sea.lenis.scrollTo((s[2] + s[3]) / 2 - innerHeight / 2, { immediate: true });
    });
    await page.waitForFunction(() => window.__sea.view.from === 2 && window.__sea.view.to === 3 && window.__sea.view.mix > 0.3 && window.__sea.view.mix < 0.7);
    await page.evaluate(() => window.__sea.lenis.scrollTo(document.documentElement.scrollHeight, { immediate: true }));
    await page.waitForFunction(() => window.__sea.getProgress() > 0.99);
    // ...and the last scene paints itself in once you get there.
    await page.waitForFunction(() => window.__sea.paintings.filter((p) => p.scene === 5).every((p) => p.reveal === 1), null, { timeout: 20000 });
  });

  await check('no console errors or missing files (home)', async () => assert.deepEqual(errors, []));
  await context.close();
}

await browser.close();
server.kill();
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
