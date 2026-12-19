// Golden Set Gaps engine: compares the eval cases you have with the ones your traffic and risk call for.
(function () {
  const KINDS = ['typical', 'edge', 'adversarial'];
  // Of the cases an intent needs, how many should be each kind.
  const MIX = { typical: 0.5, edge: 0.3, adversarial: 0.2 };
  const RISK = { low: 1, medium: 2, high: 4 };
  const FLOOR = 5; // below this, an intent isn't really tested

  // One line per item: "intent, share of traffic %, risk".
  function parseIntents(text) {
    const out = [], errors = [];
    text.split('\n').forEach((line, i) => {
      if (!line.trim()) return;
      const [name, share, risk] = line.split(',').map((s) => (s || '').trim());
      const n = parseFloat(share), r = (risk || '').toLowerCase();
      if (!name || !(n >= 0) || !RISK[r]) errors.push(`Line ${i + 1}: use “intent, traffic %, low/medium/high”`);
      else if (out.some((x) => x.name.toLowerCase() === name.toLowerCase())) errors.push(`Line ${i + 1}: “${name}” is listed twice`);
      else out.push({ name, share: n, risk: r });
    });
    return { intents: out, errors };
  }

  // One line per group of cases: "intent, kind, count".
  function parseCases(text, intents) {
    const out = [], errors = [];
    const known = new Map(intents.map((i) => [i.name.toLowerCase(), i.name]));
    text.split('\n').forEach((line, i) => {
      if (!line.trim()) return;
      const [name, kind, count] = line.split(',').map((s) => (s || '').trim());
      const k = (kind || '').toLowerCase(), n = count === undefined || count === '' ? 1 : parseInt(count, 10);
      if (!known.has((name || '').toLowerCase())) errors.push(`Line ${i + 1}: “${name}” isn’t in your intents`);
      else if (!KINDS.includes(k) || !(n >= 0)) errors.push(`Line ${i + 1}: use “intent, typical/edge/adversarial, count”`);
      else out.push({ intent: known.get(name.toLowerCase()), kind: k, count: n });
    });
    return { cases: out, errors };
  }

  // Share `total` cases out by traffic × risk, with a floor for every intent.
  function plan(intents, total) {
    const weight = (i) => Math.sqrt(Math.max(i.share, 0.5)) * RISK[i.risk];
    const sum = intents.reduce((n, i) => n + weight(i), 0);
    return intents.map((i) => {
      const need = Math.max(FLOOR, Math.round((total * weight(i)) / sum));
      const by = {};
      for (const k of KINDS) by[k] = Math.max(1, Math.round(need * MIX[k]));
      return { ...i, by };
    });
  }

  // If n cases all pass, the true failure rate could still be about this high (95% confidence).
  const hiddenFailure = (n) => (n <= 0 ? 1 : 1 - Math.pow(0.05, 1 / n));

  function analyse(intents, cases, total) {
    const rows = plan(intents, total).map((i) => {
      const have = Object.fromEntries(KINDS.map((k) => [k, 0]));
      for (const c of cases) if (c.intent === i.name) have[c.kind] += c.count;
      const cells = KINDS.map((k) => ({ kind: k, have: have[k], need: i.by[k], gap: Math.max(0, i.by[k] - have[k]) }));
      const n = cells.reduce((a, c) => a + c.have, 0);
      return { name: i.name, share: i.share, risk: i.risk, cells, have: n, gap: cells.reduce((a, c) => a + c.gap, 0), hidden: hiddenFailure(n) };
    });
    const need = rows.reduce((a, r) => a + r.cells.reduce((b, c) => b + c.need, 0), 0);
    const met = rows.reduce((a, r) => a + r.cells.reduce((b, c) => b + Math.min(c.have, c.need), 0), 0);
    return { rows, need, met, coverage: need ? met / need : 0, next: nextCases(rows, 10) };
  }

  // Write the next cases one at a time, always where the gap matters most.
  function nextCases(rows, n) {
    const cells = rows.flatMap((r) => r.cells.map((c) => ({ intent: r.name, risk: r.risk, kind: c.kind, have: c.have, need: c.need, add: 0 })));
    const urgency = (c) => (c.have + c.add >= c.need ? 0 : RISK[c.risk] * (1 - (c.have + c.add) / c.need) * (c.have + c.add === 0 ? 2 : 1));
    for (let i = 0; i < n; i++) {
      const top = cells.reduce((a, b) => (urgency(b) > urgency(a) ? b : a), cells[0]);
      if (!top || urgency(top) === 0) break;
      top.add++;
    }
    return cells.filter((c) => c.add).sort((a, b) => b.add - a.add || RISK[b.risk] - RISK[a.risk])
      .map(({ intent, kind, add, have, risk }) => ({ intent, kind, add, have, risk }));
  }

  const api = { parseIntents, parseCases, plan, analyse, hiddenFailure, KINDS, FLOOR };
  if (typeof module !== 'undefined') module.exports = api; else window.Gaps = api;
})();
