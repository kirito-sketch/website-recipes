// The poem: one long column that scrolls like a normal page. The title, every
// stanza and the ending are real text, one after another.
//
// Each line fades in and comes into focus (from blurred to sharp) as it rises
// from the bottom of the screen, and fades away again near the top. This
// follows the scroll exactly ("scrubbed"): stop scrolling and the words stop.
//
// It also tells main.js where each stanza sits on the page, so the right
// scene can be painted behind it.

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t); // gentle start and finish

export function setupPoem({ reducedMotion = false } = {}) {
  const parts = [...document.querySelectorAll('.title, .stanza, .ending')].map((el) => ({
    el,
    nodes: [...el.querySelectorAll('.line, .stanza-num, h1, .title-by, .title-hint, p')]
      // Only the innermost ones: a stanza's <p> holds its lines, so the lines fade, not the <p>.
      .filter((node, i, all) => !all.some((other) => other !== node && node.contains(other)))
      .map((node) => ({ node, y: 0, last: -1 })),
    wash: -1,
  }));
  const stanzas = parts.filter((p) => p.el.classList.contains('stanza'));

  // Where every line sits on the page (its middle, from the top of the page).
  // Measured again when the window changes size or the fonts arrive.
  function measure() {
    const top = window.scrollY;
    for (const p of parts) {
      for (const n of p.nodes) {
        n.node.style.transform = ''; // measure where it really sits, not where it's nudged
        n.last = -1;
        const r = n.node.getBoundingClientRect();
        n.y = r.top + top + r.height / 2;
      }
      const r = p.el.getBoundingClientRect();
      p.middle = r.top + top + r.height / 2;
    }
  }

  function style(n, shown, rising) {
    // Only touch the page when something changed: cheaper, smoother.
    const v = Math.round(shown * 100) / 100;
    if (n.last === v) return;
    n.last = v;
    n.node.style.opacity = v;
    if (reducedMotion) return;
    n.node.style.filter = v >= 1 ? 'none' : `blur(${((1 - v) * 6).toFixed(1)}px)`;
    n.node.style.transform = v >= 1 ? 'none' : `translateY(${(rising * 14).toFixed(1)}px)`;
  }

  function update(scroll, vh) {
    for (const p of parts) {
      let most = 0;
      for (const n of p.nodes) {
        const y = n.y - scroll; // where the line is on the screen now
        const arrive = ease(clamp01((vh * 0.94 - y) / (vh * 0.2))); // rises in from the bottom
        const leave = ease(clamp01((y - vh * 0.05) / (vh * 0.17))); // fades out at the top
        const shown = arrive * leave;
        most = Math.max(most, shown);
        style(n, shown, 1 - arrive);
      }
      // The soft wash of paper behind the words comes and goes with them.
      const wash = Math.round(most * 100) / 100;
      if (p.wash !== wash) { p.wash = wash; p.el.style.setProperty('--wash', wash); }
    }
  }

  return { measure, update, stanzas };
}
