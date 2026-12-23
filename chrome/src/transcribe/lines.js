/* From words with times to lines: short enough to read along with, broken where the speaker breaks.
   A line is { a, b, t, w }: from, to (seconds in the recording), what is said, and when each word starts (hundredths of a
   second after a). Lectures written out before 0.6.5 have no w. */
const LONG = 84, LASTS = 8, PAUSE = 0.9; // characters, seconds, seconds of silence
const END = /[.?!…]["'”’)\]]*$/, HALF = /[,;:–]["'”’)\]]*$/, TITLE = /^(prof|dr|drs|mr|mevr|dhr|ir|ing|nr|st|vs|cf)\.$/i;
const cs = (n) => Math.round(n * 100) / 100;
const size = (ws) => ws.reduce((n, w) => n + w.t.length + 1, -1);

/** gives every word of the text its time. Words the recogniser could not place share the room between their neighbours. */
export function timed(text, words, sec) {
  const out = []; let k = 0;
  for (const t of text.normalize('NFKC').split(/\s+/).filter(Boolean)) {
    const n = words.slice(k, k + 4).findIndex((w) => w.text === t);
    out.push(n < 0 ? { t } : { t, a: words[k + n].start, b: words[k + n].end }); if (n >= 0) k += n + 1;
  }
  for (let i = 0; i < out.length; i++) {
    if (out[i].a !== undefined) continue;
    let j = i, at = i ? out[i - 1].b : 0; while (j < out.length && out[j].a === undefined) j++;
    const step = Math.max(0, (j < out.length ? out[j].a : sec) - at) / (size(out.slice(i, j)) + 1);
    for (; i < j; i++) { out[i].a = at; at += step * (out[i].t.length + 1); out[i].b = at; }
  }
  return out;
}

/** a long sentence in parts of about the same length, preferably after a comma or where the speaker takes a breath */
function parts(ws) {
  const all = size(ws), n = Math.max(Math.ceil(all / LONG), Math.ceil((ws[ws.length - 1].b - ws[0].a) / LASTS));
  if (n < 2 || ws.length < 2) return [ws];
  let cut = 1, best = Infinity, x = 0;
  for (let i = 1; i < ws.length; i++) {
    x += ws[i - 1].t.length + 1; if (x > LONG + 1) break;
    const s = Math.abs(x / all - 1 / n) * n - (HALF.test(ws[i - 1].t) ? 0.35 : 0) - Math.min(0.35, Math.max(0, ws[i].a - ws[i - 1].b));
    if (s < best) { best = s; cut = i; }
  }
  return [ws.slice(0, cut), ...parts(ws.slice(cut))];
}

/** lines of the words of one piece, which starts at `from` in the recording */
export function toLines(words, from = 0) {
  const said = [[]];
  words.forEach((w, i) => {
    const cur = said[said.length - 1], next = words[i + 1]; cur.push(w); if (!next) return;
    const still = next.a - w.b, end = END.test(w.t) && !TITLE.test(w.t) && !/^\p{Ll}/u.test(next.t);
    if (still > PAUSE || (end && (size(cur) > 24 || still > 0.5))) said.push([]);
  });
  return said.filter((s) => s.length).flatMap(parts).map((ws) => ({ a: cs(from + ws[0].a), b: cs(from + ws[ws.length - 1].b), t: ws.map((w) => w.t).join(' '), w: ws.map((w) => Math.round((w.a - ws[0].a) * 100)) }));
}

/** adds new lines at the end. A line stays half a second longer when nothing follows, so it can be read as a subtitle. */
export function add(lines, more) {
  for (const l of more) {
    const prev = lines[lines.length - 1];
    if (prev) { const a = cs(Math.max(l.a, prev.a + 0.1)), late = Math.round((a - l.a) * 100); l.a = a; if (late && l.w) l.w = l.w.map((x) => Math.max(0, x - late)); prev.b = cs(Math.min(prev.b + 0.5, l.a)); }
    l.b = cs(Math.max(l.b, l.a + 0.3)); lines.push(l);
  }
  return lines;
}
