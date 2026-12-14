// Shared by every scroll chapter: the text scrolls, the pinned demo follows.
//
// A chapter has a few "stages", each a stretch of the scroll (from/to, 0 to 1).
// This file follows the scroll, works out the stage and how far into it we are
// ("local", 0 to 1), and calls update() so the demo can draw itself. It also
// wires the stage buttons (they scroll the page to that stage, so the text and
// the picture never disagree) and the caption under the demo.
//
// Reduced motion: no in-between movement. Each stage is shown at one fixed
// moment (its "rest" point) and the demo jumps between them.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function scrollChapter(section, { stages, update }) {
  const plate = section.querySelector('.scrolly-plate');
  const buttons = [...plate.querySelectorAll('.scrolly-steps button')];
  const caption = plate.querySelector('.scrolly-caption');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rest = (s) => s.rest ?? 0.5;

  const find = (p) => stages.find((s) => p < s.to) || stages[stages.length - 1];
  function emit(p) {
    const stage = find(p);
    const local = reduced.matches ? rest(stage) : Math.min(1, Math.max(0, (p - stage.from) / (stage.to - stage.from)));
    update({ p, stage: stage.name, local, reduced: reduced.matches });
    setStage(stage);
  }

  let current = null;
  function setStage(stage) {
    if (stage === current) return;
    current = stage;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stage === stage.name)));
    if (caption && stage.caption) caption.textContent = stage.caption;
    plate.dataset.stage = stage.name;
  }

  // The scroll position is smoothed a little, so a jerky scroll wheel still
  // gives a smooth picture.
  const smooth = { p: 0 };
  const trigger = ScrollTrigger.create({
    trigger: section.querySelector('.beats'),
    start: 'top 55%',
    end: 'bottom 90%', // finish while the demo is still pinned
    onUpdate(self) {
      if (reduced.matches) {
        smooth.p = self.progress;
        emit(self.progress);
      } else {
        gsap.to(smooth, { p: self.progress, duration: 0.5, ease: 'power2.out', overwrite: true, onUpdate: () => emit(smooth.p) });
      }
    },
  });
  emit(0);

  buttons.forEach((b) =>
    b.addEventListener('click', () => {
      const s = stages.find((x) => x.name === b.dataset.stage);
      const p = s.from + (s.to - s.from) * rest(s);
      window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * p, behavior: reduced.matches ? 'auto' : 'smooth' });
    })
  );

  return {
    trigger,
    get stage() {
      return current.name;
    },
    refresh: () => emit(smooth.p),
  };
}
