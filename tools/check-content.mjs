// Lists everything still missing in content.json and the asset folders.
//   node tools/check-content.mjs

import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = JSON.parse(await readFile(path.join(root, 'content.json'), 'utf8'));
const empty = (v) => typeof v !== 'string' || v.trim() === '';
const exists = (p) => access(path.join(root, p)).then(() => true, () => false);

const missing = [];
const problems = [];

Object.entries(C.copy || {}).forEach(([k, v]) => { if (empty(v)) missing.push(k); });
(C.gifts || []).forEach((g, i) => {
  [['askLine', 'ASK'], ['madLine', 'MAD'], ['noLine', 'NO']].forEach(([f, s]) => { if (empty(g[f])) missing.push(`GIFT_${i + 1}_${s}`); });
});
(C.cities || []).forEach((c, i) => {
  [['askLine', 'ASK'], ['madLine', 'MAD'], ['noLine', 'NO']].forEach(([f, s]) => { if (empty(c[f])) missing.push(`CITY_${i + 1}_${s}`); });
});
(C.quiz || []).forEach((q, i) => {
  const n = i + 1;
  if (empty(q.question)) missing.push(`QUIZ_${n}_QUESTION`);
  (q.options || []).forEach((o, k) => { if (empty(o)) missing.push(`QUIZ_${n}_OPTION_${k + 1}`); });
  if (empty(q.retryLine)) missing.push(`QUIZ_${n}_RETRY`);
  if (empty(q.rightLine)) missing.push(`QUIZ_${n}_RIGHT`);
  const len = (q.options || []).length;
  if (len < 3 || len > 4) problems.push(`Quiz ${n} has ${len} options (needs 3 or 4).`);
  if (!(q.rightOption >= 1 && q.rightOption <= len)) problems.push(`Quiz ${n}: rightOption must be 1 to ${len}.`);
});
if (!empty(C.copy?.VOUCHER_BODY) && !C.copy.VOUCHER_BODY.includes('{DATES}')) problems.push('VOUCHER_BODY does not contain {DATES} (the dates are then added at the end).');

const assets = [];
for (const [name, spec] of Object.entries(C.audio?.songs || {})) {
  const url = typeof spec === 'string' ? spec : spec?.file;
  if (url && url !== 'builtin' && !(await exists(url))) assets.push(`${name}: ${url} (chiptune placeholder plays instead)`);
}
for (const [i, g] of (C.gifts || []).entries()) if (g.image && !g.image.startsWith('pixel:') && !(await exists(g.image))) assets.push(`gift ${i + 1}: ${g.image}`);
const photos = C.hotel?.photos || [];
if (photos.length < 2) problems.push(`hotel.photos has ${photos.length} entries (needs at least 2).`);
for (const p of photos.map((x) => (typeof x === 'string' ? x : x.src))) if (!(await exists(p))) assets.push(`hotel photo: ${p}`);
const bg = C.voucher?.background;
if (bg && bg !== 'generated' && !(await exists(bg))) assets.push(`voucher background: ${bg} (built-in pixel background is used, with a [VOUCHER_BACKGROUND] tag)`);
if (C.voucher?.photo && !(await exists(C.voucher.photo))) assets.push(`voucher photo: ${C.voucher.photo}`);

const drafts = C.drafts || {};
const drafted = missing.filter((k) => !empty(drafts[k]));
const bare = missing.filter((k) => empty(drafts[k]));
console.log(`\nStill a draft (stand-in text shows in the app, ${drafted.length}):`);
console.log(drafted.length ? drafted.map((k) => `  ${k}`).join('\n') : '  none');
console.log(`\nCopy missing with no draft (shows as [KEY], ${bare.length}):`);
console.log(bare.length ? bare.map((k) => `  [${k}]`).join('\n') : '  none');
console.log(`\nAssets still missing (${assets.length}):`);
console.log(assets.length ? assets.map((a) => `  ${a}`).join('\n') : '  none');
if (problems.length) console.log(`\nProblems:\n${problems.map((p) => `  ${p}`).join('\n')}`);
console.log('');
