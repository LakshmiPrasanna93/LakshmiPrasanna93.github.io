// Small Print engine: finds the clauses in a contract that tend to cost people money or options.
// It matches wording. It does not understand law, and it can miss things.
(function () {
  // level: 3 read this first, 2 worth asking about, 1 good to know.
  const CLAUSES = [
    { id: 'renewal', name: 'Renews by itself', topic: 'automatic renewal', level: 3, re: /\b(automatic(?:ally)?|auto)[ -]?(?:be )?(?:renew|extend)\w*|\bdeemed (?:to be )?(?:renewed|extended)|\brenew\w* (?:automatically|for (?:a )?(?:further|successive|another))/i, plain: 'If you do nothing, you’re signed up again.', ask: 'Can it end on the last day unless we both agree to renew?' },
    { id: 'lockin', name: 'Lock-in period', topic: 'a lock-in period', level: 3, re: /\block[ -]?in\b|\bminimum (?:term|period|commitment|contract)\b/i, plain: 'Leaving before this ends usually costs you.', ask: 'What exactly do I pay if I leave early? Does it work both ways?' },
    { id: 'early', name: 'Charge for leaving early', topic: 'a charge for leaving early', level: 3, re: /\b(?:early (?:termination|exit|cancellation)|cancellation|foreclosure|pre-?closure) (?:fee|charge|penalt)\w*/i, plain: 'There’s a price for ending it before time.', ask: 'Does the charge fall the longer I stay?' },
    { id: 'increase', name: 'The price can go up', topic: 'a price increase', level: 3, re: /\b(?:increase|escalat|revis|hik)\w*[^.]{0,60}\b(?:rent|fee|fees|price|prices|charges?|rates?|tariff|%|per ?cent)|\b(?:rent|fee|fees|price|prices|charges?|rates?)\b[^.]{0,60}\b(?:increase|escalat|revis)\w*/i, plain: 'What you pay today isn’t what you’ll pay later.', ask: 'Can we write in a cap and a date?' },
    { id: 'deposit', name: 'Deposit', topic: 'a deposit', level: 2, re: /\b(?:security |refundable |advance )?deposit\b/i, plain: 'Money they hold, and may take from.', ask: 'What can be deducted, and by what date do I get the rest?' },
    { id: 'late', name: 'Late payment', topic: 'a late payment charge', level: 2, re: /\blate (?:payment|fee|charge)\w*|\b(?:delay\w*|overdue|default)\b[^.]{0,80}\b(?:interest|penalt\w*|charge|fee)\b/i, plain: 'Paying late costs extra.', ask: 'Is there a grace period?' },
    { id: 'notice', name: 'Notice period', topic: 'a notice period', level: 2, re: /\bnotice\b[^.]{0,60}\b(?:days?|weeks?|months?)\b|\b(?:days?|weeks?|months?)[’']?s? (?:prior |advance |written )*notice\b/i, plain: 'How far ahead you must say you’re leaving.', ask: 'Is an email enough, and is the notice the same for both sides?' },
    { id: 'theyend', name: 'They can end it or change it', topic: 'ending or changing it without asking you', level: 3, re: /\b(?:sole|absolute) discretion\b|\b(?:without (?:any )?(?:prior )?notice)\b|\bat any time\b[^.]{0,50}\b(?:terminate|modify|change|suspend|amend)\b|\b(?:terminate|modify|change|suspend|amend)\b[^.]{0,50}\bat any time\b/i, plain: 'They can act without asking you.', ask: 'Can this need written notice, or apply to both of us?' },
    { id: 'nonrefund', name: 'Money you won’t get back', topic: 'money you won’t get back', level: 2, re: /\bnon[ -]?refundable\b|\bno refunds?\b|\bforfeit\w*/i, plain: 'Once paid, it’s gone.', ask: 'What if they’re the ones who cancel?' },
    { id: 'liability', name: 'They’re not responsible', topic: 'who is responsible for loss or damage', level: 2, re: /\bnot (?:be )?(?:liable|responsible)\b|\blimitation of liability\b|\bindemnif\w*|\bhold harmless\b/i, plain: 'If something goes wrong, it may be your problem.', ask: 'Does this still hold if it’s their fault?' },
    { id: 'repairs', name: 'Repairs and upkeep', topic: 'who does repairs and upkeep', level: 2, re: /\b(?:repairs?|maintenance|painting)\b[^.]{0,80}\b(?:tenant|lessee|customer|borne by|at (?:his|her|their|your) (?:own )?(?:cost|expense))\b|\b(?:tenant|lessee|customer)\b[^.]{0,80}\b(?:repairs?|maintenance|painting)\b/i, plain: 'Some upkeep is on you.', ask: 'Who pays for big things, like plumbing or wear and tear?' },
    { id: 'data', name: 'Your data may be shared', topic: 'sharing your data', level: 2, re: /\b(?:share|disclose|sell|transfer)\w*\b[^.]{0,60}\b(?:data|information|details)\b[^.]{0,80}\b(?:third part|partner|affiliate)\w*/i, plain: 'Other companies may get your details.', ask: 'Can I opt out and still use the service?' },
    { id: 'disputes', name: 'How disputes are settled', topic: 'how disputes are settled', level: 1, re: /\barbitrat\w*|\bexclusive jurisdiction\b/i, plain: 'This decides where, and how, an argument gets settled.', ask: 'Which city, and who pays for it?' },
  ];

  // Negation. A pattern can match "will not automatically renew" as easily as "will automatically renew".
  // When a negative seems to apply to a match, we don't claim the opposite: we say the line is unclear.
  const NEGATIVE = /\b(?:not|no|never|nor|neither|none|nothing|cannot|without|nil|zero|free (?:of|from)|waiv\w*|exempt\w*)\b|n[’']t\b/gi;
  // These reach past a verb: "under no circumstances will this renew", "no customer will be charged".
  const STRONG = /^(?:no|never|nor|neither|none|nothing)$/i;
  // These undo an earlier negative: "may not leave without paying a cancellation fee".
  const UNDOES = /^(?:without|free|waiv|exempt)/i;
  const VERB = /\b(?:will|shall|may|must|can|is|are|was|were|has|have)\b/i;
  const NEW_THOUGHT = /\b(?:but|however|except|unless|until)\b|\band (?:the|an?|this|any|you|we|it|they|will|shall|may|must|is|are)\b/i;
  const CONDITION = /\b(?:if|where|when|whenever|once|unless|until|event|case|who)\b[^,]*$/i;
  const AFTER_CONDITION = /,|\b(?:we|you|it|this|the|your|an?)\b/i;
  // Wording that contains a negative word but doesn't negate anything around it.
  const HARMLESS = /\b(?:not|no) (?:less|later|more|fewer|earlier|greater) than\b|\bnot exceeding\b|\bnot (?:limited to|only)\b|\bwhether or not\b|\bwithout (?:limitation|prejudice|(?:any )?(?:prior )?notice)\b/gi;
  // "The fee does not apply" is a negation. "The fee is not refundable" isn't.
  const LATER = '^(?:(?!\\b(?:if|when|where|unless|until|because|but|during|which|you|we|they|and (?:the|an?|no|this))\\b)(?:[^.,;]|[.,](?=\\d))){0,60}?';
  const DENIED_AFTER = new RegExp(LATER + '(?:(?:\\bnot|n[’\']t|\\bcannot|\\bnever) (?:be )?(?:appl(?:y|ied|icable)|charged?|required|payable|levied|imposed|collected|taken|due|needed|permitted|allowed|owed|enforced|enforceable)\\b|\\b(?:never applies|no longer appl(?:y|ies))\\b|\\b(?:waived|nil|none|n/a|disabled|turned off|switched off)(?!\\w))', 'i');
  const KEPT_AFTER = new RegExp(LATER + '(?:\\bnot|n[’\']t|\\bcannot|\\bnever) (?:be )?(?:waived|disabled|turned off|switched off)\\b', 'i');
  const READER = /\b(?:tenant|lessee|customer|member|subscriber|user|client|you)s? (?:(?:shall|will|is|are|may|would) )?$/i;

  // Does the negative at n still apply by the time we reach position `to`?
  function reaches(text, n, to) {
    const between = text.slice(n.end, to);
    if (NEW_THOUGHT.test(between)) return false;
    if (/^ (?:\w+ ){0,2}that\b/i.test(between)) return true; // "It is not intended that this will renew."
    if (CONDITION.test(text.slice(0, n.start))) return !VERB.test(between) && !AFTER_CONDITION.test(between);
    return STRONG.test(n.word) || !VERB.test(between);
  }

  function negated(clause, text, start, end) {
    // "Not liable" and "non-refundable" are negative by nature, so only look before the match.
    const to = ['liability', 'nonrefund'].includes(clause.id) ? start : end;
    if (clause.id === 'liability' && /^not/i.test(text.slice(start)) && READER.test(text.slice(0, start))) return true;
    const masked = text.replace(HARMLESS, (m) => '~'.repeat(m.length));
    const all = [...masked.matchAll(NEGATIVE)].map((m) => ({ word: m[0], start: m.index, end: m.index + m[0].length }));
    const before = all.filter((n) => n.end <= to && reaches(masked, n, Math.max(start, n.end)) && (n.start < start || reaches(masked, n, end)));
    const undone = before.some((n) => UNDOES.test(n.word) && all.some((x) => x.end <= n.start && !UNDOES.test(x.word) && reaches(masked, x, n.start)));
    if (before.length && !undone) return true;
    const rest = masked.slice(end);
    return DENIED_AFTER.test(rest) && !KEPT_AFTER.test(rest);
  }

  // The clause as we should present it, or null. One plain statement outweighs any number of unclear ones.
  function match(clause, text) {
    const hits = [...text.matchAll(new RegExp(clause.re.source, 'gi'))];
    if (!hits.length) return null;
    if (hits.some((m) => !negated(clause, text, m.index, m.index + m[0].length))) return clause;
    return {
      ...clause, unsure: true, level: Math.min(clause.level, 2),
      name: `Unclear: ${clause.topic}`,
      plain: `This line mentions ${clause.topic}, but it may be ruling it out or limiting it. Read the exact words before relying on it.`,
      ask: `Can you confirm what this line says about ${clause.topic}, and whether there are exceptions?`,
    };
  }

  // Abbreviations such as "Rs. 5,000" and "No. 4" must not end a sentence.
  function sentences(text) {
    const out = [];
    const re = /[^\n]+/g;
    for (const line of text.matchAll(re)) {
      let from = 0;
      const s = line[0];
      for (const m of s.matchAll(/[.;](?=\s+["“(]?[A-Z0-9])/g)) {
        if (/\b(?:Rs|No|Mr|Mrs|Ms|Dr|St|vs|i\.e|e\.g|\d+)$/i.test(s.slice(from, m.index))) continue;
        out.push({ start: line.index + from, end: line.index + m.index + 1 });
        from = m.index + 1;
      }
      out.push({ start: line.index + from, end: line.index + s.length });
    }
    return out.map((x) => {
      while (x.start < x.end && /\s/.test(text[x.start])) x.start++;
      return { ...x, text: text.slice(x.start, x.end) };
    }).filter((x) => /\w/.test(x.text));
  }

  const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, eleven: 11, twelve: 12, fifteen: 15, thirty: 30, sixty: 60, ninety: 90 };
  function facts(s) {
    const money = [...s.matchAll(/(?:₹|\bRs\.?|\bINR|[$£€])\s?\d[\d,]*(?:\.\d+)?/gi)].map((m) => m[0]);
    const percent = [...s.matchAll(/\d+(?:\.\d+)?\s?(?:%|per ?cent)/gi)].map((m) => m[0]);
    const time = [...s.matchAll(new RegExp('\\b(\\d+|' + Object.keys(WORDS).join('|') + ')\\s?(?:\\(\\w+\\)\\s?)?[- ]?(?:calendar |working |business )?(day|week|month|year)s?\\b', 'gi'))]
      .map((m) => ({ text: m[0], n: WORDS[m[1].toLowerCase()] || Number(m[1]), unit: m[2].toLowerCase() }));
    return { money, percent, time };
  }

  function read(text) {
    const found = [];
    for (const s of sentences(text)) {
      const plain = s.text.replace(/\bNo\.(?=\s?\d)/gi, 'Number').replace(/\b(Rs|No)\./g, '$1');
      const clauses = CLAUSES.map((c) => match(c, plain)).filter(Boolean);
      if (clauses.length) found.push({ ...s, clauses, level: Math.max(...clauses.map((c) => c.level)), facts: facts(s.text) });
    }
    const seen = new Set(found.flatMap((f) => f.clauses.map((c) => c.id)));
    const words = (text.match(/\S+/g) || []).length;
    const silent = words < 30 ? [] : [
      ['notice', 'It doesn’t say how to leave, or how much notice to give.'],
      ['deposit', 'It doesn’t mention a deposit. If you’re paying one, get it in writing.'],
      ['disputes', 'It doesn’t say how a disagreement would be settled.'],
    ].filter(([id]) => !seen.has(id)).map(([id, text]) => ({ id, text }));
    return { found, seen: [...seen], silent, words, notice: noticePeriod(found) };
  }

  // The longest notice mentioned, since being early is cheaper than being late.
  function noticePeriod(found) {
    const days = { day: 1, week: 7, month: 30, year: 365 };
    const all = found.filter((f) => f.clauses.some((c) => c.id === 'notice' && !c.unsure)).flatMap((f) => {
      // Only count a time that sits close to the word "notice".
      return f.facts.time.filter((t) => {
        const a = f.text.indexOf(t.text);
        return f.text.slice(Math.max(0, a - 45), a + t.text.length + 35).toLowerCase().includes('notice');
      });
    });
    return all.sort((a, b) => b.n * days[b.unit] - a.n * days[a.unit])[0] || null;
  }

  // Last day to give notice, working back from the end date. Dates are "YYYY-MM-DD".
  function lastDay(end, notice) {
    const [y, m, d] = end.split('-').map(Number);
    if (!y || !m || !d || !notice) return null;
    let date;
    if (notice.unit === 'month' || notice.unit === 'year') {
      const back = notice.n * (notice.unit === 'year' ? 12 : 1);
      const first = new Date(Date.UTC(y, m - 1 - back, 1));
      const lastOfMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
      date = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, lastOfMonth)));
    } else date = new Date(Date.UTC(y, m - 1, d - notice.n * (notice.unit === 'week' ? 7 : 1)));
    return date.toISOString().slice(0, 10);
  }

  function questions(r) {
    const ids = new Set(), out = [];
    const all = [...r.found].sort((a, b) => b.level - a.level).flatMap((f) => f.clauses);
    // If one line states something and another is unclear about it, ask about the one that states it.
    for (const c of all) {
      if (ids.has(c.id) || (c.unsure && all.some((x) => x.id === c.id && !x.unsure))) continue;
      ids.add(c.id);
      out.push({ name: c.name, ask: c.ask });
    }
    return out;
  }

  const api = { CLAUSES, sentences, facts, read, lastDay, questions };
  if (typeof module !== 'undefined') module.exports = api; else window.Print = api;
})();
