// Release check engine: runs one set of eval results through Prompt Diff, Golden Set Gaps and Handoff Point,
// and turns what they find into a single call: don't release, not enough evidence, or ready.
(function () {
  const node = typeof module !== 'undefined';
  const Diff = node ? require('./prompt-diff.js') : window.PromptDiff;
  const Gaps = node ? require('./engine.js') : window.Gaps;
  const Handoff = node ? require('./handoff.js') : window.Handoff;

  const DEFAULTS = { total: 80, minCoverage: 0.8, minRight: 0.9, costs: { wrong: 400, human: 80, ai: 5 }, handoff: null };
  // A high-risk mistake this close under the handoff point was caught by luck, not by margin.
  const MARGIN = 0.05;
  const PASS = /^(pass|passed|true|yes|1)$/i, FAIL = /^(fail|failed|false|no|0)$/i;
  const tidy = (s) => s.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();
  const pct = (x) => Math.round(x * 100) + '%';
  // Never round a miss up to the mark it missed.
  const pctDown = (x) => Math.floor(x * 100 + 1e-9) + '%';
  const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
  const list = (xs) => (xs.length > 5 ? [...xs.slice(0, 5), `${xs.length - 5} more`] : xs).join(', ');

  // A short code for a prompt, so results can say which version they came from.
  function fingerprint(text) {
    let h = 0x811c9dc5;
    for (const ch of text.replace(/\r\n?/g, '\n').trim()) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193) >>> 0;
    return h.toString(16).padStart(8, '0');
  }

  // One CSV line, with "quoted, cells" and "" for a quote inside one. Null when a quote is never closed.
  function cells(line) {
    const out = [];
    let cell = '', quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c !== '"') cell += c;
        else if (line[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
      else if (c === ',') { out.push(cell.trim()); cell = ''; }
      else cell += c;
    }
    out.push(cell.trim());
    return quoted ? null : out;
  }

  function confidence(s) {
    if (!s) return null;
    if (!/^\d*\.?\d+\s*%?$/.test(s)) return NaN;
    const n = parseFloat(s), v = s.includes('%') || n > 1 ? n / 100 : n;
    return v <= 1 ? v : NaN;
  }

  // Eval results as CSV with a header. Needs id, intent, kind and result; confidence, before and rule are optional.
  // A line starting "# prompt: <code>" says which prompt the results came from.
  function parseResults(text, intents) {
    const rows = [], errors = [], ids = new Set();
    const known = new Map(intents.map((i) => [tidy(i.name), i.name]));
    let head = null, prompt = null;
    text.replace(/^\uFEFF/, '').split(/\r\n?|\n/).forEach((line, i) => {
      if (!line.trim()) return;
      if (/^\s*#/.test(line)) {
        const m = line.match(/^\s*#\s*prompt:\s*([0-9a-f]{8})\s*,*\s*$/i);
        if (m) prompt = m[1].toLowerCase();
        return;
      }
      const bad = (why) => errors.push(`Line ${i + 1}: ${why}`);
      const got = cells(line);
      if (!got) return bad('a quote is opened but never closed');
      if (!head) {
        head = got.map(tidy);
        const missing = ['id', 'intent', 'kind', 'result'].filter((c) => !head.includes(c));
        if (missing.length) bad(`the first line needs a column called ${missing.join(', ')}`);
        return;
      }
      if (got.length > head.length) return bad('more cells than columns. Put quotes around text that has a comma');
      const r = Object.fromEntries(head.map((h, k) => [h, got[k] || '']));
      const conf = confidence(r.confidence), kind = tidy(r.kind || '');
      if (!r.id) return bad('no id');
      if (ids.has(tidy(r.id))) return bad(`“${r.id}” is listed twice`);
      if (!known.has(tidy(r.intent || ''))) return bad(`“${r.intent || ''}” isn’t in what people ask`);
      if (!Gaps.KINDS.includes(kind)) return bad('kind should be typical, edge or adversarial');
      if (!PASS.test(r.result) && !FAIL.test(r.result)) return bad('result should be pass or fail');
      if (r.before && !PASS.test(r.before) && !FAIL.test(r.before)) return bad('before should be pass, fail or empty');
      if (Number.isNaN(conf)) return bad('confidence should be between 0 and 1, or a percentage');
      ids.add(tidy(r.id));
      rows.push({ id: r.id, intent: known.get(tidy(r.intent)), kind, right: PASS.test(r.result), conf, before: r.before ? PASS.test(r.before) : null, rule: r.rule || '' });
    });
    return { rows, errors, prompt };
  }

  // Tie each case to the prompt rule it tests, by a phrase copied from that rule.
  function linkRules(diffRows, cases) {
    const links = diffRows.map(() => []), loose = [];
    for (const c of cases) {
      if (!c.rule) continue;
      const phrase = tidy(c.rule);
      const hits = diffRows.map((r, i) => i).filter((i) => [diffRows[i].before, diffRows[i].after].some((t) => t && tidy(t).includes(phrase)));
      if (phrase.split(' ').length >= 2 && hits.length === 1) links[hits[0]].push(c);
      else loose.push({ id: c.id, why: hits.length > 1 ? 'fits more than one rule' : hits.length ? 'is only one word' : 'isn’t in either prompt' });
    }
    return { links, loose };
  }

  // Handoff Point on real results. Each intent is worked out alone and then weighted by its traffic,
  // because an eval set deliberately holds more risky cases than customers send.
  function economics(intents, cases, costs) {
    const groups = intents.map((i) => ({ share: i.share, data: cases.filter((c) => c.intent === i.name).map((c) => ({ conf: c.conf === null ? 1 : c.conf, right: c.right })) }))
      .filter((g) => g.data.length && g.share > 0);
    const all = groups.reduce((n, g) => n + g.share, 0);
    if (!all) return null;
    const blend = (threshold) => {
      const p = { threshold, each: 0, share: 0, wrong: 0 };
      for (const g of groups) {
        const w = g.share / all, a = Handoff.at(threshold, g.data, costs);
        p.each += w * a.each; p.share += w * a.share; p.wrong += (w * a.wrong) / g.data.length;
      }
      p.right = p.share ? 1 - p.wrong / p.share : null;
      return p;
    };
    const points = Handoff.sweep([{ conf: 1, right: true }], costs).map((p) => blend(p.threshold));
    return { points, best: Handoff.best(points), at: blend };
  }

  const ruleKey = (r) => JSON.stringify([r.type, r.before || '', r.after || '']);

  // input: { oldPrompt, newPrompt, intents (text), results (text), accepted: { ruleKey: reason }, settings }
  function assess(input) {
    const set = { ...DEFAULTS, ...input.settings, costs: { ...DEFAULTS.costs, ...(input.settings || {}).costs } };
    const accepted = input.accepted || {};
    const checks = [];
    const add = (step, status, title, detail, todo) => checks.push({ step, status, title, detail, todo });

    const { intents, errors: intentErrors } = Gaps.parseIntents(input.intents);
    const parsed = parseResults(input.results, intents);
    const cases = parsed.rows, code = fingerprint(input.newPrompt);
    const riskOf = new Map(intents.map((i) => [i.name, i.risk]));
    const errors = [...intentErrors.map((e) => 'What people ask. ' + e), ...parsed.errors.map((e) => 'Eval results. ' + e)];
    const hasPrompts = Boolean(input.oldPrompt.trim() && input.newPrompt.trim());
    const current = Boolean(input.newPrompt.trim()) && parsed.prompt === code;

    // Where the agent hands over decides which wrong answers a customer would see.
    const money = economics(intents, cases, set.costs);
    const noConf = cases.filter((c) => c.conf === null).length;
    const point = money && (set.handoff === null ? money.best : money.at(set.handoff));
    const seen = (c) => !point || (c.conf === null ? 1 : c.conf) >= point.threshold;

    // Can the results be trusted for this decision?
    if (errors.length) add('results', 'missing', `${many(errors.length, 'line')} couldn’t be read`, 'A line that’s skipped could be a failure.', 'Correct the lines listed under the inputs.');
    if (!cases.length) add('results', 'missing', 'No eval results yet', 'There’s nothing to base a release on.', 'Run your evals on the new prompt and paste the results.');
    else if (!current) {
      add('results', 'missing', parsed.prompt ? 'These results are from a different prompt' : 'The results don’t say which prompt they came from',
        parsed.prompt ? `They’re marked ${parsed.prompt}, and the new prompt is ${code}.` : 'Results from an earlier version say nothing about this one.',
        parsed.prompt ? 'Run the evals again on the new prompt.' : `Confirm they came from the new prompt, or add the line “# prompt: ${code}” to the file.`);
      checks[checks.length - 1].first = true;
    }

    // 1. Prompt Diff: every risky change needs a test or a reason.
    const diff = Diff.diff(input.oldPrompt, input.newPrompt);
    const { links, loose } = linkRules(diff.rows, cases);
    const rules = diff.rows.map((row, i) => ({ row, key: ruleKey(row), tests: links[i] })).filter((r) => r.row.notes.some((n) => n.risk)).map((r) => {
      const failed = r.tests.filter((c) => !c.right && seen(c));
      const caught = r.tests.filter((c) => !c.right && !seen(c));
      const reason = (accepted[r.key] || '').trim();
      const state = failed.length ? 'failed' : r.tests.length ? 'tested' : reason ? 'accepted' : 'untested';
      return { ...r, failed, caught, reason, state };
    });
    const by = (s) => rules.filter((r) => r.state === s);
    if (!hasPrompts) add('prompt', 'missing', 'Both prompts are needed', 'Without the old one, there’s no way to see what changed.', 'Paste the live prompt and the new one.');
    else if (!rules.length) add('prompt', 'ok', 'No rule was lost, softened or flipped', `${diff.counts.same} rules are the same.`);
    for (const r of by('failed')) add('prompt', 'stop', 'A changed rule is now being broken', `“${r.row.after || r.row.before}” failed in ${list(r.failed.map((c) => c.id))}.`, `Put the old wording back, or fix the new one: “${r.row.before}”`);
    for (const r of by('untested')) add('prompt', 'missing', r.row.type === 'lost' ? 'A lost rule has no test' : 'A changed rule has no test', `“${r.row.before}” ${r.row.type === 'lost' ? 'is gone' : `is now “${r.row.after}”`}, and no case checks it.`, `Write a case for “${r.row.before}”, or accept the change and say why.`);
    if (by('tested').length) add('prompt', 'ok', `${many(by('tested').length, 'risky rule change')} tested`, by('tested').some((r) => r.caught.length) ? 'Some cases failed, but the agent would have handed them to a person.' : 'Every case tied to a changed rule passed.');
    if (by('accepted').length) add('prompt', 'note', `${many(by('accepted').length, 'rule change')} accepted without a test`, by('accepted').map((r) => `“${r.row.before}”: ${r.reason}`).join(' '));
    if (loose.length) add('prompt', 'note', `${many(loose.length, 'case')} couldn’t be tied to a rule`, list(loose.map((l) => `${l.id} (the phrase ${l.why})`)) + '.');

    // 2. Golden Set Gaps: is enough tested, and are the risky requests tested in full?
    const gaps = intents.length ? Gaps.analyse(intents, cases.map((c) => ({ intent: c.intent, kind: c.kind, count: 1 })), set.total) : null;
    if (!gaps) add('coverage', 'missing', 'No list of what people ask', 'Without it, there’s no way to see what isn’t tested.', 'List each request with its share of traffic and its risk.');
    else {
      const thin = gaps.rows.filter((r) => r.risk === 'high' && r.gap);
      const todo = (rows) => 'Write ' + rows.map((r) => `${r.cells.filter((c) => c.gap).map((c) => `${c.gap} ${c.kind}`).join(', ')} for ${r.name}`).join('; ') + '.';
      if (thin.length) add('coverage', 'missing', `${many(thin.length, 'high-risk request')} ${thin.length === 1 ? 'isn’t' : 'aren’t'} fully tested`, thin.map((r) => `${r.name} is short by ${r.gap}`).join(', ') + '.', todo(thin));
      else if (gaps.rows.some((r) => r.risk === 'high')) add('coverage', 'ok', 'Every high-risk request is fully tested', 'Typical, edge and adversarial cases are all there.');
      const blank = gaps.rows.filter((r) => !r.have && r.risk !== 'high');
      if (blank.length && cases.length) add('coverage', 'missing', `${many(blank.length, 'request')} ${blank.length === 1 ? 'has' : 'have'} no cases at all`, `${list(blank.map((r) => r.name))}. The cost and pass rate leave ${blank.length === 1 ? 'it' : 'them'} out.`, `Write at least a few cases for ${list(blank.map((r) => r.name))}.`);
      if (gaps.coverage < set.minCoverage) add('coverage', 'missing', `${pctDown(gaps.coverage)} of the planned cases exist`, `The mark is ${pct(set.minCoverage)}. That’s ${gaps.met} of ${gaps.need}.`, thin.length ? null : todo(gaps.rows.filter((r) => r.gap)));
      else add('coverage', 'ok', `${pctDown(gaps.coverage)} of the planned cases exist`, `The mark is ${pct(set.minCoverage)}. That’s ${gaps.met} of ${gaps.need}.`);
    }

    // 3. Eval results: judged on the wrong answers a customer would see.
    const wrong = cases.filter((c) => !c.right), reach = wrong.filter(seen), handed = wrong.filter((c) => !seen(c));
    const compared = cases.filter((c) => c.before !== null);
    const worse = compared.filter((c) => c.before && !c.right), better = compared.filter((c) => !c.before && c.right);
    if (cases.length) {
      const grave = reach.filter((c) => riskOf.get(c.intent) === 'high');
      const safe = cases.filter((c) => riskOf.get(c.intent) === 'high' && seen(c)).length;
      if (grave.length) add('results', 'stop', `${many(grave.length, 'wrong answer')} would reach customers on high-risk requests`, list(grave.map((c) => c.id)) + '. The mark is none.', `Fix ${list(grave.map((c) => c.id))} and run the evals again.`);
      else if (safe) add('results', 'ok', 'No high-risk wrong answer would reach a customer', `The agent answered ${safe} high-risk cases itself. Even so, the real failure rate could be up to ${pct(Gaps.hiddenFailure(safe))}.`);
      if (point && point.right !== null) {
        const ok = point.right >= set.minRight;
        add('results', ok ? 'ok' : 'stop', `${pctDown(point.right)} of the answers customers see are right`, `The mark is ${pct(set.minRight)}. This is weighted by traffic.`, ok ? null : `Fix the most common failures: ${list(reach.map((c) => c.id))}.`);
      }
      if (handed.length) add('results', 'note', `${many(handed.length, 'wrong answer')} would go to a person instead`, list(handed.map((c) => c.id)) + '. This only holds if the handoff is switched on.');
      const close = handed.filter((c) => riskOf.get(c.intent) === 'high' && point.threshold <= 1 && point.threshold - c.conf < MARGIN - 1e-9);
      if (close.length) add('handoff', 'missing', 'A high-risk mistake only just went to a person', `${list(close.map((c) => `${c.id} was ${pct(c.conf)} sure`))}, and the agent hands over below ${pct(point.threshold)}.`, `Set the handoff point to at least ${pct(Math.min(1, Math.max(...close.map((c) => c.conf)) + MARGIN))}, or test more cases like ${list(close.map((c) => c.id))}.`);
      if (!compared.length) add('results', 'note', 'No earlier results to compare with', 'Add a “before” column to see whether this change made anything worse.');
      else if (worse.length > better.length) add('results', 'stop', 'The new prompt does worse than the old one', `${many(worse.length, 'case')} newly failed and ${better.length} newly passed: ${list(worse.map((c) => c.id))}.`, `Look at what broke: ${list(worse.map((c) => c.id))}.`);
      else add('results', 'ok', 'The new prompt does at least as well as the old one', `${many(better.length, 'case')} newly passed and ${worse.length} newly failed${worse.length ? `: ${list(worse.map((c) => c.id))}` : ''}.`);
    }

    // 4. Handoff Point: does the agent pay for itself where it hands over?
    if (point) {
      const people = set.costs.human;
      if (point.share === 0) add('handoff', 'stop', 'The agent would hand over everything', 'At these costs or this handoff point, it never answers.', 'Improve the answers or the confidence, or don’t release the agent.');
      else if (point.each >= people) add('handoff', 'stop', 'The agent costs more than people alone', `${point.each.toFixed(1)} a conversation, against ${people} without it.`, 'Cut wrong answers, or move the handoff point.');
      else add('handoff', 'ok', point.threshold > 0 ? `Hand over below ${pct(point.threshold)} sure` : 'The agent can answer everything', `The agent answers ${pct(point.share)} of conversations, at ${point.each.toFixed(1)} each. People alone cost ${people}.`);
      if (noConf) add('handoff', 'note', `${many(noConf, 'case')} ${noConf === 1 ? 'has' : 'have'} no confidence`, 'They’re treated as answered by the agent, so their failures count in full.');
    } else if (cases.length) add('handoff', 'missing', 'No traffic to weigh the costs by', 'Every request with cases has a 0% share.', 'Give each request its share of traffic.');

    const has = (s) => checks.some((c) => c.status === s);
    // Results from another prompt can’t prove this one good or bad.
    const verdict = cases.length && !current ? 'missing' : has('stop') ? 'stop' : has('missing') ? 'missing' : 'ready';
    const order = { stop: 0, missing: 1 };
    const todo = checks.filter((c) => c.todo).map((c, i) => ({ c, i }))
      .sort((a, b) => Number(b.c.first || 0) - Number(a.c.first || 0) || order[a.c.status] - order[b.c.status] || a.i - b.i).map(({ c }) => c.todo);
    return { verdict, checks, todo, errors, code, current, settings: set, diff, rules, gaps, money, point, cases, wrong, reach, handed, worse, better };
  }

  const VERDICT = { stop: 'Don’t release', missing: 'Not enough evidence', ready: 'Ready to release' };
  function headline(r) {
    if (r.verdict !== 'ready') return VERDICT[r.verdict];
    return r.point && r.point.threshold > 0 ? `${VERDICT.ready}, if it hands over below ${pct(r.point.threshold)} sure` : VERDICT.ready;
  }

  const STEPS = { prompt: 'Prompt change', coverage: 'Test coverage', results: 'Eval results', handoff: 'Handoff and cost' };
  const WORD = { stop: 'Stop', missing: 'Missing', ok: 'OK', note: 'Note' };

  // The record to keep with the release. The last line is for a person: this tool recommends, it doesn't decide.
  function record(r, date) {
    const cell = (s) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
    const s = r.settings;
    return [
      `# Release record: ${headline(r)}`, '',
      `Checked ${date}. New prompt \`${r.code}\`, ${r.cases.length} eval cases${r.current ? '' : ' (not confirmed as from this prompt)'}.`, '',
      '| Step | Status | Finding |', '|---|---|---|',
      ...Object.keys(STEPS).flatMap((k) => r.checks.filter((c) => c.step === k).map((c) => `| ${STEPS[k]} | ${WORD[c.status]} | ${cell(`${c.title}. ${c.detail}`)} |`)), '',
      ...(r.todo.length ? ['## Before release', '', ...r.todo.map((t) => `- [ ] ${t}`), ''] : []),
      '## Marks used', '',
      `- Planned cases: ${s.total}, with at least ${pct(s.minCoverage)} written`,
      '- High-risk requests: tested in full, with no wrong answer reaching a customer',
      `- Answers customers see: at least ${pct(s.minRight)} right`,
      `- Costs: ${s.costs.wrong} for a wrong answer, ${s.costs.human} for a person’s reply, ${s.costs.ai} for an AI answer`, '',
      '**Decision and who made it:** ', '',
    ].join('\n');
  }

  const api = { assess, headline, record, parseResults, fingerprint, linkRules, economics, ruleKey, DEFAULTS, STEPS };
  if (node) module.exports = api; else window.Release = api;
})();
