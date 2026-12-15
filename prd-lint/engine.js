// PRD Lint engine: plain rules, no model. Takes text, returns findings with their position.
(function () {
  const VAGUE = {
    'user-friendly': 'Say what a person can do, and in how many steps.',
    'easy to use': 'Say what a person can do, and in how many steps.',
    'intuitive': 'Name the task someone should finish without help.',
    'seamless': 'Describe the hand-off you want and what must not happen.',
    'seamlessly': 'Describe the hand-off you want and what must not happen.',
    'intuitively': 'Name the task someone should finish without help.',
    'robust': 'Name the failure it has to survive.',
    'scalable': 'Give the load: users, requests or records.',
    'fast': 'Give a time, such as “under 2 seconds for 95% of requests”.',
    'quickly': 'Give a time.',
    'real-time': 'Give the longest delay you would accept.',
    'best-in-class': 'Say which product you are comparing with, and on what.',
    'world-class': 'Say which product you are comparing with, and on what.',
    'cutting-edge': 'Cut it, or say what it makes possible.',
    'flexible': 'List what can be changed, and by whom.',
    'optimize': 'Name the number that should move, and which way.',
    'optimise': 'Name the number that should move, and which way.',
    'improve': 'Name the number that should move, and by how much.',
    'enhance': 'Name the number that should move, and by how much.',
    'leverage': 'Use “use”.',
    'as needed': 'Say who decides, and when.',
    'etc': 'Finish the list, or say what is out of scope.',
    'and so on': 'Finish the list, or say what is out of scope.',
    'various': 'List them.',
    'some users': 'Say which users, and how many.',
    'many users': 'Say how many.',
    'most users': 'Give the share, and where it comes from.',
  };
  const ASSUMPTIONS = ['we believe', 'we think', 'we assume', 'we expect', 'users want', 'users need', 'users will', 'customers want', 'customers need', 'customers will', 'everyone knows', 'obviously', 'clearly', 'should be simple', 'it is easy to'];
  const UNDECIDED = ['tbd', 'tbc', 'to be decided', 'to be confirmed', 'to be defined', 'will be decided', 'figure out later', 'somehow'];
  const EVIDENCE = /\d|interview|survey|ticket|research|data|study|test|analytics|according to|source/i;

  const SECTIONS = [
    { id: 'problem', name: 'Problem', match: /\b(problem|pain point|background|why now)\b/i, why: 'Without the problem, nobody can tell if the solution fits.' },
    { id: 'users', name: 'Who it’s for', match: /\b(persona|target user|audience|who it.s for|user segment|users?:)/i, why: 'A feature for everyone gets designed for no one.' },
    { id: 'metrics', name: 'Success metrics', match: /\b(metric|kpi|success criteria|success measure|how we.ll measure|okr)/i, why: 'You won’t be able to say whether it worked.' },
    { id: 'nongoals', name: 'Non-goals', match: /\b(non-?goals?|out of scope|not in scope|won.t do)\b/i, why: 'Scope grows to fill the gap you leave.' },
    { id: 'risks', name: 'Risks', match: /\b(risks?|what could go wrong|mitigation)\b/i, why: 'Someone will ask in the review. Better that you raise it.' },
    { id: 'rollout', name: 'Rollout', match: /\b(roll-?out|launch plan|beta|phased|feature flag|release plan)\b/i, why: 'Say who gets it first, and how you would turn it off.' },
    { id: 'questions', name: 'Open questions', match: /\b(open questions?|unresolved|decisions needed)\b/i, why: 'A PRD with no open questions usually has hidden ones.' },
  ];
  const AI = /\b(ai|llm|gpt|machine learning|ml model|genai|generative|chatbot|copilot|ai agent)\b/i;
  const AI_CHECKS = [
    { id: 'ai-eval', name: 'How you’ll test the AI', match: /\b(evals?|evaluation|golden set|test set|accuracy|precision|recall)\b/i, why: 'It mentions AI but not how you’ll know the answers are good enough.' },
    { id: 'ai-fallback', name: 'What happens when the AI is wrong', match: /\b(fallback|fall back|human review|escalat|hand-?off|undo|confirm|override)/i, why: 'It will be wrong sometimes. Say what the user sees then.' },
  ];
  const WEIGHT = { high: 8, medium: 4, low: 2 };

  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function lint(text) {
    const findings = [];
    const add = (f) => findings.push(f);
    const taken = [];
    const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);

    function scan(phrases, make) {
      const sorted = [...phrases].sort((a, b) => b.length - a.length);
      const re = new RegExp('(?<![\\w-])(' + sorted.map(escape).join('|') + ')(?![\\w-])', 'gi');
      for (const m of text.matchAll(re)) {
        const a = m.index, b = a + m[0].length;
        if (!free(a, b)) continue;
        const f = make(m[0], a);
        if (f) { taken.push([a, b]); add({ start: a, end: b, found: m[0], ...f }); }
      }
    }
    // The sentence around a position. A full stop inside a number doesn't end it.
    const sentenceAt = (i) => {
      const before = text.slice(0, i).split(/\n|[.!?]\s/).pop(), after = text.slice(i).split(/\n|[.!?](?:\s|$)/)[0];
      return before + after;
    };

    scan(UNDECIDED, () => ({ rule: 'undecided', level: 'high', title: 'Not decided', fix: 'Name who will decide and by when, or move it to open questions.' }));
    scan(ASSUMPTIONS, (_, i) => EVIDENCE.test(sentenceAt(i)) ? null : { rule: 'assumption', level: 'high', title: 'Untested assumption', fix: 'Add the evidence, or say how you’ll test it.' });
    scan(Object.keys(VAGUE), (w, i) => {
      // “Improve activation from 40% to 55%” is already specific.
      if (/^(improve|enhance|optimi[sz]e|fast|quickly|real-time|scalable)$/i.test(w) && /\d/.test(sentenceAt(i))) return null;
      return { rule: 'vague', level: 'medium', title: 'Vague', fix: VAGUE[w.toLowerCase()] };
    });

    // Goals and metrics with no number in them.
    let inMetrics = false, pos = 0;
    for (const line of text.split('\n')) {
      // A heading can be "# Goals", "**Goals**", "Goals" on its own, or a label such as "Risks: the checklist is skipped".
      const label = (line.match(/^\s*(?:#{1,6}\s+(.+)|\*\*([^*]+)\*\*:?\s*$|([A-Z][\w’' -]{2,30}):\s|([A-Z][^.!?:]{2,40}):?\s*$)/) || []).slice(1).find(Boolean);
      if (label) inMetrics = /metric|kpi|goal|success|okr/i.test(label) && !/non-?goal/i.test(label);
      else if (inMetrics && /\w{3}/.test(line) && !/\d/.test(line)) {
        add({ start: pos, end: pos + line.length, found: line.trim().replace(/^[-*•]\s+/, ''), rule: 'no-number', level: 'high', title: 'Goal with no number', fix: 'Add where it is today, where it should be, and by when.', wide: true });
      }
      pos += line.length + 1;
    }

    const missing = text.trim() ? SECTIONS.filter((s) => !s.match.test(text)) : [];
    if (AI.test(text)) missing.push(...AI_CHECKS.filter((s) => !s.match.test(text)));

    findings.sort((a, b) => a.start - b.start || b.end - a.end);
    const words = (text.match(/\S+/g) || []).length;
    return { findings, missing, words, score: score(findings, missing, words) };
  }

  // Starts at 100. Wording costs less in a longer document; a missing section always costs the same.
  function score(findings, missing, words) {
    if (!words) return null;
    const wording = findings.reduce((n, f) => n + WEIGHT[f.level], 0) * Math.min(1, 300 / Math.max(words, 100));
    return Math.max(0, Math.round(100 - wording - missing.length * 6));
  }

  function report(r) {
    const out = [`# PRD review: ${r.score}/100`, ''];
    if (r.missing.length) out.push('## Missing', ...r.missing.map((m) => `- **${m.name}**: ${m.why}`), '');
    if (r.findings.length) out.push('## In the text', ...r.findings.map((f) => `- “${f.found}” (${f.title.toLowerCase()}): ${f.fix}`), '');
    if (out.length === 2) out.push('Nothing flagged.');
    return out.join('\n');
  }

  const api = { lint, report, SECTIONS, VAGUE };
  if (typeof module !== 'undefined') module.exports = api; else window.Lint = api;
})();
