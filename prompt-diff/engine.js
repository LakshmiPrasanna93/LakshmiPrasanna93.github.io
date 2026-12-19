// Prompt Diff engine: compares two prompts rule by rule instead of line by line.
(function () {
  const STOP = new Set('a an the to of in on for and or is are be it its this that with as at by you your if then from any all can will do'.split(' '));
  // How firmly a rule is worded. Moving down this ladder is how rules get lost without being deleted.
  const FORCE = [
    { level: 3, re: /\b(must|never|always|do not|don't|don’t|required|under no circumstances|only)\b/i },
    { level: 2, re: /\b(should|avoid|ensure|make sure)\b/i },
    { level: 1, re: /\b(try to|prefer|ideally|where possible|if possible|may|can|consider|generally)\b/i },
  ];
  const NEGATIVE = /\b(never|not|don't|don’t|avoid|without|cannot|can't|can’t|no)\b/i;

  function rules(text) {
    const out = [];
    for (const raw of text.split('\n')) {
      const line = raw.replace(/^\s*(?:[-*•]|\d+[.)]|#{1,6})\s+/, '').trim();
      if (!line || /^[-=_*]{3,}$/.test(line)) continue;
      const heading = /^\s*#{1,6}\s/.test(raw);
      if (heading) continue;
      for (const part of line.split(/(?<=[.!?])\s+(?=[A-Z“"])/)) if (/\w/.test(part)) out.push(part.trim());
    }
    return out;
  }

  const stem = (w) => w.replace(/(?:ing|ed|es|s)$/, '').replace(/(.)\1$/, '$1') || w;
  const words = (s) => (s.toLowerCase().replace(/[’']/g, '').match(/[a-z0-9]+/g) || []).filter((w) => !STOP.has(w)).map(stem);

  function likeness(a, b) {
    const A = new Set(words(a)), B = new Set(words(b));
    if (!A.size || !B.size) return a.trim() === b.trim() ? 1 : 0;
    let both = 0;
    for (const w of A) if (B.has(w)) both++;
    // Dice score, so a rule that gained a clause still pairs with its old self.
    return (2 * both) / (A.size + B.size);
  }

  function force(s) {
    // The weakest wording wins: “you should never, if possible” is soft.
    const hits = FORCE.filter((f) => f.re.test(s)).map((f) => f.level);
    return hits.length ? (hits.includes(1) ? 1 : Math.max(...hits)) : 2;
  }
  const numbers = (s) => (s.match(/\d+(?:\.\d+)?%?/g) || []).join(' ');

  function changes(before, after) {
    const notes = [];
    const f1 = force(before), f2 = force(after);
    if (f2 < f1) notes.push({ kind: 'softer', risk: true, text: 'Worded less firmly' });
    if (f2 > f1) notes.push({ kind: 'firmer', risk: false, text: 'Worded more firmly' });
    if (NEGATIVE.test(before) !== NEGATIVE.test(after)) notes.push({ kind: 'flipped', risk: true, text: 'May now mean the opposite' });
    if (numbers(before) !== numbers(after)) notes.push({ kind: 'number', risk: true, text: `Number changed: ${numbers(before) || 'none'} to ${numbers(after) || 'none'}` });
    return notes;
  }

  function diff(oldText, newText) {
    const A = rules(oldText), B = rules(newText);
    const pairs = [];
    A.forEach((a, i) => B.forEach((b, j) => {
      const s = a === b ? 2 : likeness(a, b);
      if (s >= 0.45) pairs.push([s, -Math.abs(i / A.length - j / B.length), i, j]);
    }));
    pairs.sort((x, y) => y[0] - x[0] || y[1] - x[1]);
    const toB = new Map(), toA = new Map();
    for (const [, , i, j] of pairs) if (!toB.has(i) && !toA.has(j)) { toB.set(i, j); toA.set(j, i); }

    const rows = [];
    B.forEach((b, j) => {
      if (!toA.has(j)) return rows.push({ type: 'added', after: b, notes: [], at: j });
      const a = A[toA.get(j)];
      const same = a === b || a.toLowerCase().replace(/\W+/g, ' ').trim() === b.toLowerCase().replace(/\W+/g, ' ').trim();
      rows.push({ type: same ? 'same' : 'changed', before: a, after: b, notes: same ? [] : changes(a, b), at: j });
    });
    // Put each lost rule back where it used to be: after the rule that came before it.
    A.forEach((a, i) => {
      if (toB.has(i)) return;
      let at = -1;
      for (let k = i - 1; k >= 0; k--) if (toB.has(k)) { at = toB.get(k); break; }
      rows.push({ type: 'lost', before: a, notes: force(a) === 3 ? [{ kind: 'firm', risk: true, text: 'This was a firm rule' }] : [], at: at + 0.5 });
    });
    rows.sort((x, y) => x.at - y.at);
    const count = (t) => rows.filter((r) => r.type === t).length;
    return {
      rows,
      counts: { same: count('same'), changed: count('changed'), lost: count('lost'), added: count('added') },
      risks: rows.filter((r) => r.notes.some((n) => n.risk)).length,
      tokens: { before: tokens(oldText), after: tokens(newText) },
    };
  }

  // A rough estimate. Real counts depend on the model’s tokenizer.
  const tokens = (s) => Math.ceil(s.trim().length / 4);

  const api = { rules, likeness, force, diff, tokens };
  if (typeof module !== 'undefined') module.exports = api; else window.PromptDiff = api;
})();
