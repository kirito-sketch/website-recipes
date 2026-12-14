// Draws everything that depends on the reader's brief: the brief form, the
// prompt cards in each chapter, the "words that work" panels, the glossary,
// the "Your book" summary and the download button.
import {
  getBrief,
  updateBrief,
  setSpread,
  setSpreadCount,
  resetBrief,
  onBriefChange,
  isExample,
  MIN_SPREADS,
  MAX_SPREADS,
} from './brief.js';
import { PROMPTS, promptsFor, toText, allPromptsMarkdown } from './prompts.js';
import { TERMS, SAY } from './glossary.js';

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c != null));
  return node;
};

// Screen-reader announcements ("Copied", "Saved").
const announcer = el('p', { class: 'visually-hidden', 'aria-live': 'polite' });
document.body.appendChild(announcer);
function announce(msg) {
  announcer.textContent = '';
  requestAnimationFrame(() => (announcer.textContent = msg));
}

// ---------- Copy to clipboard (with a fallback for older browsers) ----------
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = el('textarea', { 'aria-hidden': 'true', style: 'position:fixed;opacity:0' });
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

function copyButton(getText, label = 'Copy') {
  const button = el('button', { type: 'button', class: 'copy', text: label });
  button.addEventListener('click', async () => {
    const ok = await copyText(getText());
    button.textContent = ok ? 'Copied' : 'Select and copy';
    announce(ok ? 'Prompt copied' : 'Could not copy automatically');
    button.classList.toggle('done', ok);
    clearTimeout(button._t);
    button._t = setTimeout(() => {
      button.textContent = label;
      button.classList.remove('done');
    }, 1600);
  });
  return button;
}

// Prompt text as a <pre>, with words from the brief tinted.
function renderParts(pre, parts) {
  pre.replaceChildren(
    ...parts.map((p) => (typeof p === 'string' ? document.createTextNode(p) : el('span', { class: 'fill', text: p.text })))
  );
}

const toolName = (tool, b) => (tool === 'image' ? b.imageTool : b.codeTool) || 'your AI';

// ---------- Prompt cards ----------
const LONG = 22; // lines; longer prompts start folded
const cards = [];

function promptCard(prompt) {
  const pre = el('pre', { class: 'prompt-text', tabindex: '0' });
  const toolLabel = el('span');
  const head = el(
    'header',
    { class: 'prompt-head' },
    el('span', {}, `Prompt ${prompt.id} · paste into `, toolLabel),
    copyButton(() => toText(prompt.text(getBrief())).trim())
  );
  const body = el('div', { class: 'prompt-body' }, pre);
  const card = el('article', { class: 'prompt', id: `prompt-${prompt.id.replace('.', '-')}` }, head, el('h3', { text: prompt.title }), body);

  // Long prompts start folded, with a button to open them.
  const more = el('button', { type: 'button', class: 'more', 'aria-expanded': 'false', text: 'Show the whole prompt' });
  more.addEventListener('click', () => {
    const open = body.classList.toggle('open');
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? 'Fold it again' : 'Show the whole prompt';
  });
  card.appendChild(more);

  card.appendChild(
    el('details', { class: 'why' }, el('summary', { text: 'Why this works' }), el('p', { text: prompt.why }))
  );

  const fixPres = [];
  if (prompt.fixes.length) {
    const list = el('div', { class: 'fixes' });
    for (const fix of prompt.fixes) {
      const fpre = el('pre', { class: 'prompt-text small' });
      fixPres.push([fpre, fix]);
      list.appendChild(
        el(
          'div',
          { class: 'fix' },
          el('p', { class: 'fix-problem', text: fix.problem }),
          el('div', { class: 'fix-row' }, fpre, copyButton(() => toText(fix.text(getBrief())).trim()))
        )
      );
    }
    card.appendChild(el('details', { class: 'goes-wrong' }, el('summary', { text: 'If it goes wrong' }), list));
  }

  function update(b) {
    const parts = prompt.text(b);
    renderParts(pre, parts);
    toolLabel.textContent = toolName(prompt.tool, b);
    const lines = toText(parts).split('\n').length;
    const long = lines > LONG;
    body.classList.toggle('foldable', long);
    more.hidden = !long;
    fixPres.forEach(([fpre, fix]) => renderParts(fpre, fix.text(b)));
  }
  cards.push(update);
  return card;
}

// ---------- "Words that work" panel ----------
function sayPanel(pairs, chapter) {
  return el(
    'aside',
    { class: 'say', 'aria-label': `Words that work: ${chapter}` },
    el('p', { class: 'say-title', text: 'Words that work' }),
    el(
      'dl',
      {},
      ...pairs.flatMap(([say, not]) => [
        el('div', { class: 'say-row' }, el('dt', { text: 'Say' }), el('dd', { class: 'say-yes', text: say })),
        el('div', { class: 'say-row not' }, el('dt', { text: 'Not' }), el('dd', { class: 'say-no', text: not })),
      ])
    )
  );
}

// ---------- The brief form ----------
function field(id, sentenceStart, key, { multiline = false, wide = false, list = null, after = '' } = {}) {
  const input = multiline
    ? el('textarea', { id, rows: '3', class: 'answer' })
    : el('input', { id, type: 'text', class: wide ? 'answer wide' : 'answer', autocomplete: 'off', ...(list ? { list } : {}) });
  input.value = getBrief()[key] ?? '';
  input.addEventListener('input', () => updateBrief({ [key]: input.value }));
  onBriefChange((b) => {
    if (document.activeElement !== input) input.value = b[key] ?? '';
  });
  return el('div', { class: 'q' }, el('label', { for: id, text: sentenceStart }), input, after ? el('span', { class: 'after', text: after }) : null);
}

function briefForm() {
  const spreadsBox = el('div', { class: 'spreads' });
  const count = el('select', { id: 'brief-count', class: 'answer count' });
  for (let n = MIN_SPREADS; n <= MAX_SPREADS; n++) count.appendChild(el('option', { value: String(n), text: String(n) }));

  function drawSpreads(b) {
    count.value = String(b.spreads.length);
    // Rebuild only when the number of spreads changes, so typing never loses focus.
    if (spreadsBox.children.length === b.spreads.length) {
      [...spreadsBox.children].forEach((row, i) => {
        const [t, m] = row.querySelectorAll('input');
        if (document.activeElement !== t) t.value = b.spreads[i].title;
        if (document.activeElement !== m) m.value = b.spreads[i].moment;
      });
      return;
    }
    spreadsBox.replaceChildren(
      ...b.spreads.map((s, i) => {
        const title = el('input', { type: 'text', class: 'answer', id: `spread-${i}-title`, autocomplete: 'off' });
        const moment = el('input', { type: 'text', class: 'answer', id: `spread-${i}-moment`, autocomplete: 'off' });
        title.value = s.title;
        moment.value = s.moment;
        title.addEventListener('input', () => setSpread(i, { title: title.value }));
        moment.addEventListener('input', () => setSpread(i, { moment: moment.value }));
        return el(
          'div',
          { class: 'spread-row' },
          el('span', { class: 'spread-num', text: String(i + 1) }),
          el('div', { class: 'spread-fields' },
            el('label', { for: title.id, class: 'mini', text: `Spread ${i + 1} title` }),
            title,
            el('label', { for: moment.id, class: 'mini', text: 'What happens' }),
            moment
          )
        );
      })
    );
  }
  count.addEventListener('change', () => setSpreadCount(Number(count.value)));
  onBriefChange(drawSpreads);
  drawSpreads(getBrief());

  const status = el('p', { class: 'brief-status' });
  const reset = el('button', { type: 'button', class: 'link-button', text: 'Go back to the Ramayana example' });
  reset.addEventListener('click', () => {
    resetBrief();
    announce('Brief reset to the Ramayana example');
  });
  function drawStatus() {
    status.textContent = isExample() ? 'Showing the Ramayana example. Change anything to make it yours.' : 'Saved in this browser.';
    reset.hidden = isExample();
  }
  onBriefChange(drawStatus);
  drawStatus();

  return el(
    'form',
    { class: 'brief', onsubmit: (e) => e.preventDefault(), 'aria-label': 'Your book' },
    field('brief-subject', 'My book is about', 'subject'),
    field('brief-audience', 'It’s for', 'audience'),
    field('brief-reference', 'I’m inspired by', 'reference', { wide: true }),
    field('brief-style', 'The pictures look like', 'style', { multiline: true }),
    field('brief-mood', 'The mood is', 'mood'),
    field('brief-characters', 'The main characters are', 'characters', { multiline: true }),
    el(
      'div',
      { class: 'q' },
      el('label', { for: 'brief-count', text: 'It has' }),
      count,
      el('span', { class: 'after', text: 'spreads (two facing pages each).' })
    ),
    spreadsBox,
    field('brief-code', 'I write code with', 'codeTool', { list: 'code-tools' }),
    field('brief-image', 'and make pictures with', 'imageTool', { list: 'image-tools' }),
    el('datalist', { id: 'code-tools' }, ...['Claude Code', 'Cursor', 'Claude', 'ChatGPT', 'GitHub Copilot'].map((v) => el('option', { value: v }))),
    el('datalist', { id: 'image-tools' }, ...['ChatGPT', 'Midjourney', 'Gemini', 'Firefly', 'Ideogram'].map((v) => el('option', { value: v }))),
    el('div', { class: 'brief-foot' }, status, reset)
  );
}

// ---------- Live preview beside the brief ----------
// Shows one prompt rewriting itself as you type, so the link between the
// answers and the prompts is obvious.
function livePreview() {
  const prompt = PROMPTS.find((p) => p.id === '3.1');
  const pre = el('pre', { class: 'prompt-text', tabindex: '0', 'aria-label': 'Live preview of the prompt' });
  const box = el(
    'div',
    { class: 'preview' },
    el('p', { class: 'preview-label', text: `Live preview · prompt ${prompt.id}, ${prompt.title.toLowerCase()}` }),
    pre,
    el('p', { class: 'preview-note', text: 'The tinted words come from your answers. Every prompt on the page works the same way.' })
  );
  const draw = (b) => renderParts(pre, prompt.text(b));
  onBriefChange(draw);
  draw(getBrief());
  return box;
}

// ---------- Download ----------
function chapterTitles() {
  return Object.fromEntries([...document.querySelectorAll('section[data-chapter]')].map((s) => [s.id, s.dataset.title]));
}
export function downloadPrompts() {
  const b = getBrief();
  const text = allPromptsMarkdown(b, chapterTitles());
  const slug = (b.subject || 'my-book').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-book';
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const a = el('a', { href: url, download: `storybook-prompts-${slug}.md` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce('Prompts downloaded');
}

// ---------- "Your book" summary (in the contents) ----------
function bookSummary() {
  const text = el('span');
  const box = el('a', { class: 'your-book', href: '#brief' }, el('span', { class: 'your-book-label', text: 'Your book' }), text);
  const draw = (b) => {
    text.textContent = `${b.subject || 'Untitled'} · ${b.spreads.length} spreads`;
  };
  onBriefChange(draw);
  draw(getBrief());
  return box;
}

// ---------- Glossary ----------
function glossary() {
  const titles = chapterTitles();
  const sorted = [...TERMS].sort((a, b) => a.term.localeCompare(b.term));
  return el(
    'dl',
    { class: 'glossary' },
    ...sorted.map((t) =>
      el(
        'div',
        { class: 'term-row', id: `term-${t.term.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` },
        el('dt', { text: t.term }),
        el('dd', {}, t.meaning, ' ', el('a', { href: `#${t.chapter}`, class: 'term-step', text: titles[t.chapter] }))
      )
    )
  );
}

// ---------- Put it all on the page ----------
export function mountCards() {
  // The brief form + download.
  const briefSection = document.querySelector('#brief .read');
  const download = el('button', { type: 'button', class: 'button', text: 'Download all my prompts' });
  download.addEventListener('click', downloadPrompts);
  briefSection.append(
    briefForm(),
    el(
      'div',
      { class: 'download' },
      download,
      el('p', { class: 'download-note', text: `Every prompt on this page (${PROMPTS.length}, plus the fixes), filled in with your answers, as one text file.` })
    )
  );

  document.getElementById('brief').appendChild(el('div', { class: 'demo' }, livePreview()));

  // Prompts and "words that work" in each chapter.
  for (const section of document.querySelectorAll('section[data-chapter]')) {
    // Scroll chapters keep their cards after the scrolling part.
    const read = section.querySelector('.read-after') || section.querySelector('.read');
    if (SAY[section.id]) read.appendChild(sayPanel(SAY[section.id], section.dataset.title));
    const list = promptsFor(section.id);
    if (list.length) read.appendChild(el('div', { class: 'prompts' }, ...list.map(promptCard)));
  }

  // Glossary.
  document.querySelector('#glossary .read').appendChild(glossary());

  // "Your book" in both contents lists.
  document.querySelectorAll('.toc-home').forEach((home) => home.after(bookSummary()));
  document.querySelector('.drawer .toc')?.before(bookSummary());

  onBriefChange((b) => cards.forEach((update) => update(b)));
  cards.forEach((update) => update(getBrief()));
}
