// Made-up sample data in the shape of the Google Forms export, so a first-time visitor (and the
// tests) can see every chart without a real file. Pure and seeded: the same rows every time.
// Nobody in it is real; the comments are generic sentences.
import { CORE, EXTRA, SAT, NA, mulberry32 } from './survey.js';
import { DEFAULT_LEVELS, exportHeaders } from './form.js';

export const SAMPLE_NAME = 'Sample data (made up).xlsx';

/** The made-up company's own levels and bands: the starting levels a new company sees. */
export const SAMPLE_ORDER = DEFAULT_LEVELS;
const HEAD = exportHeaders();

const SAY = {
  c5: ['Pay keeps the household running, the rest matters too.', 'I stay for interesting projects more than anything.', 'The people here make the difference for me.', 'An even mix: no single thing would make me leave.', ''],
  c7: ['Mostly happy, pay could keep up better with costs.', 'The work is varied and I learn a lot.', 'Good team, but the path to the next level is not clear.', '', 'No complaints at the moment.'],
  c9: ['Time off matters more to me than a bonus.', 'Extra effort should show in pay.', 'A thank-you from management goes a long way.', 'I would like more challenging work as a reward.', ''],
  c11: ['I am not sure what extra effort earns me.', 'Flexible hours help a lot.', '', 'Recognition happens, but not consistently.', 'It is agreed case by case, which feels unclear.'],
};

/** Split `total` tokens over `k` pillars with a lean towards one of them. */
function split(rnd, total, k) {
  const w = Array.from({ length: k }, () => rnd() ** 2 + 0.05), s = w.reduce((a, b) => a + b, 0);
  const t = w.map((x) => Math.floor((x / s) * total));
  for (let left = total - t.reduce((a, b) => a + b, 0); left > 0; left--) t[Math.floor(rnd() * k)]++;
  return t;
}

/** Header row plus `n` response rows, as SheetJS's sheet_to_json({header:1}) would return them. */
export function sampleRows(n = 28, seed = 2026) {
  const rnd = mulberry32(seed), pick = (a) => a[Math.floor(rnd() * a.length)];
  const sat = () => (rnd() < 0.05 ? NA : SAT[Math.min(4, Math.max(0, Math.round(2.6 + (rnd() - 0.45) * 3.4)))]);
  const rows = [HEAD];
  for (let i = 0; i < n; i++) {
    const exp = Math.min(4, Math.floor(rnd() ** 1.3 * 5)), ten = Math.min(3, Math.floor(rnd() * (exp + 1.5)));
    const pos = Math.min(3, exp <= 1 ? 0 : exp === 2 ? 1 : exp === 3 ? 2 : 2 + (rnd() < 0.5));
    rows.push([`2026-06-${String(1 + (i % 9)).padStart(2, '0')}T09:${String(10 + i).padStart(2, '0')}:00`,
      SAMPLE_ORDER.exp[exp], SAMPLE_ORDER.ten[ten], SAMPLE_ORDER.pos[pos],
      ...split(rnd, 10, 3), pick(SAY.c5), ...CORE.map(sat), pick(SAY.c7),
      ...split(rnd, 12, 4), pick(SAY.c9), ...EXTRA.map(sat), pick(SAY.c11)].map((v) => (v === '' ? null : v)));
  }
  return rows;
}
