// Small Print engine: finds the clauses in a contract that tend to cost people money or options.
// It matches wording. It does not understand law, and it can miss things.
(function () {
  // level: 3 read this first, 2 worth asking about, 1 good to know.
  const CLAUSES = [
    { id: 'renewal', name: 'Renews by itself', topic: 'automatic renewal', level: 3, re: /\b(automatic(?:ally)?|auto)[ -]?(?:be )?(?:renew|extend)\w*|\bdeemed (?:to be )?(?:renewed|extended)|\brenew\w* (?:automatically|for (?:a )?(?:further|successive|another))|\brolls? over\b[^.;]{0,70}\b(?:term|months?|years?)\b/i, plain: 'If you do nothing, you’re signed up again.', ask: 'Can it end on the last day unless we both agree to renew?' },
    { id: 'lockin', name: 'Lock-in period', topic: 'a lock-in period', level: 3, re: /\block[ -]?in\b|\bminimum (?:term|period|commitment|contract)\b/i, plain: 'Leaving before this ends usually costs you.', ask: 'What exactly do I pay if I leave early? Does it work both ways?' },
    { id: 'early', name: 'Charge for leaving early', topic: 'a charge for leaving early', level: 3, re: /\b(?:early (?:termination|exit|cancellation)|cancellation|foreclosure|pre-?closure) (?:fee|charge|penalt)\w*|\b(?:fee|charge|penalty)\b[^;]{0,80}\b(?:early termination|early exit|early cancellation)\b|\b(?:balance|remaining (?:rent|payments?|fees?))\b[^.;]{0,65}\b(?:immediately due|entire (?:year|term)|payable in full)\b/i, plain: 'There’s a price for ending it before time.', ask: 'Does the charge fall the longer I stay?' },
    { id: 'increase', name: 'The price can go up', topic: 'a price increase', level: 3, re: /\b(?:increase|escalat|revis|hik)\w*[^.]{0,60}\b(?:rent|fee|fees|price|prices|charges?|rates?|tariff|%|per ?cent)|\b(?:rent|fee|fees|price|prices|charges?|rates?)\b[^.]{0,60}\b(?:increase|escalat|revis)\w*|\b(?:revise|change|alter)\w*[^.;]{0,55}\b(?:pricing|consideration payable|subscription cost)\b/i, plain: 'What you pay today isn’t what you’ll pay later.', ask: 'Can we write in a cap and a date?' },
    { id: 'deposit', name: 'Deposit', topic: 'a deposit', level: 2, re: /\b(?:security |refundable |advance )?deposit\b/i, plain: 'Money they hold, and may take from.', ask: 'What can be deducted, and by what date do I get the rest?' },
    { id: 'late', name: 'Late payment', topic: 'a late payment charge', level: 2, re: /\blate (?:payment|fee|charge)\w*|\b(?:delay\w*|overdue|default)\b[^.]{0,80}\b(?:interest|penalt\w*|charge|fee)\b/i, plain: 'Paying late costs extra.', ask: 'Is there a grace period?' },
    { id: 'notice', name: 'Notice period', topic: 'a notice period', level: 2, re: /\bnotice\b[^.;]{0,60}\b(?:hours?|days?|weeks?|months?|years?)\b|\b(?:hours?|days?|weeks?|months?|years?)[’\']?s? (?:prior |advance |written )*notice\b|\b(?:cancel\w*|terminat\w*|stop\w*|opt out)\b[^.;]{0,100}\b(?:hours?|days?|weeks?|months?|years?)\s+(?:before|prior to|beforehand|in advance)\b/i, plain: 'How far ahead you must say you’re leaving.', ask: 'Is an email enough, and is the notice the same for both sides?' },
    { id: 'theyend', name: 'They can end it or change it', topic: 'ending or changing it without asking you', level: 3, re: /\b(?:sole|absolute) discretion\b|\b(?:without (?:any )?(?:prior )?notice)\b|\bat any time\b[^.]{0,50}\b(?:terminate|modify|change|suspend|amend)\b|\b(?:terminate|modify|change|suspend|amend)\b[^.]{0,50}\bat any time\b|\bterminat\w*\s+for convenience\b|\bsuspend\w*\b[^.;]{0,45}\b(?:immediately|without notice|for nonpayment)\b/i, plain: 'They can act without asking you.', ask: 'Can this need written notice, or apply to both of us?' },
    { id: 'nonrefund', name: 'Money you won’t get back', topic: 'money you won’t get back', level: 2, re: /\bnon[ -]?refundable\b|\bno refunds?\b|\bforfeit\w*|\b(?:amounts?|payments?|money|fees?|sums?)\b[^.;]{0,45}\b(?:not|never) (?:be )?(?:returned|refunded)\b|\b(?:not|never) (?:be )?refundable\b/i, plain: 'Once paid, it’s gone.', ask: 'What if they’re the ones who cancel?' },
    { id: 'liability', name: 'They’re not responsible', topic: 'who is responsible for loss or damage', level: 2, re: /\bnot (?:be )?(?:liable|responsible)\b|\blimitation of liability\b|\bliability (?:is |shall be |will be )?(?:limited|capped|restricted)\b|\bindemnif\w*|\bhold harmless\b/i, plain: 'If something goes wrong, it may be your problem.', ask: 'Does this still hold if it’s their fault?' },
    { id: 'repairs', name: 'Repairs and upkeep', topic: 'who does repairs and upkeep', level: 2, re: /\b(?:repairs?|maintenance|painting)\b[^.]{0,80}\b(?:tenant|lessee|customer|borne by|at (?:his|her|their|your) (?:own )?(?:cost|expense))\b|\b(?:tenant|lessee|customer)\b[^.]{0,80}\b(?:repairs?|maintenance|painting)\b/i, plain: 'Some upkeep is on you.', ask: 'Who pays for big things, like plumbing or wear and tear?' },
    { id: 'data', name: 'Your data may be shared', topic: 'sharing your data', level: 2, re: /\b(?:share|disclose|sell|transfer)\w*\b[^.]{0,60}\b(?:data|information|details)\b[^.]{0,80}\b(?:third part|partner|affiliate)\w*/i, plain: 'Other companies may get your details.', ask: 'Can I opt out and still use the service?' },
    { id: 'recurring', name: 'Recurring charge after a trial', topic: 'recurring charges after a trial', level: 3, re: /\b(?:card|account)\b[^.;]{0,60}\bcharg\w*[^.;]{0,70}\b(?:thereafter|after (?:the |your )?(?:free )?trial)\b|\b(?:free )?trial\b[^.;]{0,90}\b(?:paid subscription|automatically (?:charg|bill)\w*|converts? to (?:a )?paid)\b/i, plain: 'The wording may move you onto recurring paid billing.', ask: 'What will be charged, when, and how do I cancel before the first charge?' },
    { id: 'fixedfee', name: 'Extra charge', topic: 'additional fees', level: 3, re: /\b(?:resort|mandatory|administration|processing|service|facility|activation|convenience|cleaning) fees?\b[^.;]{0,90}\b(?:payable|charged?|applies|per night|required|due)\b|\b(?:mandatory|additional) (?:fee|charge)\b/i, plain: 'This may be a charge beyond the advertised price.', ask: 'Is this included in the total price, and when is it payable?' },
    { id: 'payment', name: 'Payment timing or conditions', topic: 'timing or conditions of payment', level: 2, re: /\b(?:pay|paid|payment)\w*[^.;]{0,45}\b(?:\d+|thirty|sixty|ninety) days?\s+(?:after|from)\s+(?:acceptance|approval|delivery|invoice|completion)\b|\bpayment\b[^.;]{0,60}\bsubject to (?:acceptance|approval)\b/i, plain: 'Payment depends on timing or a condition stated here.', ask: 'Who decides acceptance and when is payment due?' },
    { id: 'ip', name: 'Ownership of work or tools', topic: 'ownership of intellectual property', level: 3, re: /\b(?:assign|transfer|convey)\w*[^.;]{0,70}\b(?:intellectual property|copyright|pre-existing tools)\b|\b(?:intellectual property|copyright)\b[^.;]{0,65}\b(?:assign|transfer|belong)\w*\b/i, plain: 'This may transfer ownership of work or existing tools.', ask: 'What rights do I retain, including pre-existing materials?' },
    { id: 'repayment', name: 'Repayment obligation', topic: 'repayment or clawback', level: 3, re: /\b(?:repay|reimburse|claw back|clawback|refund)\w*[^.;]{0,60}\b(?:training|relocation|joining bonus|signing bonus|sign-on bonus)\b|\b(?:training|relocation|joining bonus|sign-on bonus)\b[^.;]{0,50}\b(?:repay|reimburse|clawback)\w*\b/i, plain: 'There may be money to repay if a stated condition occurs.', ask: 'What triggers repayment, and is the amount reduced over time?' },
    { id: 'restriction', name: 'Restriction on future work', topic: 'restrictions on future work', level: 3, re: /\bnon[ -]?compete\b|\b(?:may not|shall not|must not|cannot|prohibited from)\s+(?:work|join|be employed|compete)\w*[^.;]{0,55}\bcompetit\w*\b/i, plain: 'This is wording about restrictions on future work, not a finding about enforceability.', ask: 'What activities, duration and exceptions are intended?' },
    { id: 'retention', name: 'Data access after termination', topic: 'data retention or deletion', level: 3, re: /\b(?:data|records|content)\b[^.;]{0,40}\b(?:deleted|destroyed|erased|purged)\b[^.;]{0,60}\b(?:termination|expiry|cancellation|closure)\b|\b(?:delete|destroy|erase|purge)\w*[^.;]{0,40}\bdata\b[^.;]{0,60}\b(?:termination|expiry|cancellation|closure)\b/i, plain: 'Data could become unavailable after the contract ends.', ask: 'How long do I have to export it, and what happens to backups?' },
    { id: 'reference', name: 'Terms outside this text', topic: 'terms incorporated by reference', level: 2, re: /\b(?:terms|charges?|fees|conditions)\b[^.;]{0,85}\b(?:schedule\s+[A-Z0-9]+|separate (?:pricing|fee|refund|cancellation) policy|attached(?:\s+\w+){0,3}\s+(?:schedule|policy|addendum))\b|\b(?:policy|schedule|annex)\b[^.;]{0,40}\b(?:incorporated|forms part)\b/i, plain: 'Important terms may live in a document that was not pasted.', ask: 'Can I get the full referenced policy or schedule, including the version that applies?' },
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
    const to = ['liability', 'nonrefund', 'restriction'].includes(clause.id) ? start : end;
    if (clause.id === 'liability' && /^not/i.test(text.slice(start)) && READER.test(text.slice(0, start))) return true;
    const masked = text.replace(HARMLESS, (m) => '~'.repeat(m.length));
    const all = [...masked.matchAll(NEGATIVE)].map((m) => ({ word: m[0], start: m.index, end: m.index + m[0].length }));
    const before = all.filter((n) => n.end <= to && reaches(masked, n, Math.max(start, n.end)) && (n.start < start || reaches(masked, n, end)));
    const undone = before.some((n) => UNDOES.test(n.word) && all.some((x) => x.end <= n.start && !UNDOES.test(x.word) && reaches(masked, x, n.start)));
    if (before.length && !undone) return true;
    const rest = masked.slice(end);
    return DENIED_AFTER.test(rest) && !KEPT_AFTER.test(rest);
  }

  // Any of these means "fully refundable" may not be the whole story, so keep the ordinary deposit warning.
  const DEPOSIT_LIMIT = /\b(?:deduct\w*|withh[eo]ld\w*|forfeit\w*|except\w*|unless|subject to|less|minus|net of|after|if|once|only|provided|not|never|no longer|cannot)\b|n[’']t\b/i;

  // The clause as we should present it, or null. One plain statement outweighs any number of unclear ones.
  function match(clause, text) {
    const hits = [...text.matchAll(new RegExp(clause.re.source, 'gi'))];
    if (!hits.length) return null;
    if (hits.some((m) => !negated(clause, text, m.index, m.index + m[0].length))) {
      if (clause.id === 'deposit' && /\bfully refundable\b/i.test(text) && !DEPOSIT_LIMIT.test(text)) return {
        ...clause, level: 1, plain: 'The wording says the deposit is fully refundable. Check refund timing and any conditions elsewhere.',
      };
      return clause;
    }
    return {
      ...clause, unsure: true, level: 1,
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
      for (const m of s.matchAll(/;(?=\s|$)|\.(?=\s+["“(]?[A-Z0-9])/g)) {
        if (m[0] === '.' && /\b(?:Rs|No|Mr|Mrs|Ms|Dr|St|vs|i\.e|e\.g|\d+)$/i.test(s.slice(from, m.index))) continue;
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
  // The pattern can catch only the end of a longer number: "forty-five days", "1.5 months", "30 to 60 days".
  const PART_OF_NUMBER = /(?:\b(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred(?: and)?)[- ]|\d[.,–-]|\d\s+(?:-|–|to|or|and)\s+)$/i;
  function facts(s) {
    const money = [...s.matchAll(/(?:₹|\bRs\.?|\b(?:INR|USD|EUR|GBP)|[$£€])\s?\d+(?:[,.]\d+)*/gi)].map((m) => m[0]);
    const percent = [...s.matchAll(/\d+(?:\.\d+)?\s?(?:%|per ?cent)/gi)].map((m) => m[0]);
    const time = [...s.matchAll(new RegExp('\\b(\\d+|' + Object.keys(WORDS).join('|') + ')\\s?(?:\\(\\w+\\)\\s?)?[- ]?(?:calendar |working |business )?(hour|day|week|month|year)s?\\b', 'gi'))]
      .filter((m) => !PART_OF_NUMBER.test(s.slice(0, m.index)))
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
    const warnings = [];
    const letters = text.match(/\p{L}/gu) || [];
    const nonLatin = letters.filter((ch) => !/\p{Script=Latin}/u.test(ch)).length;
    if (letters.length && nonLatin / letters.length > 0.1) warnings.push({ id: 'language', text: 'This may contain unsupported languages or scripts. The scanner only matches common English wording; untranslated clauses may be missed.' });
    if (/\w-\s*\n\s*\w/.test(text)) warnings.push({ id: 'ocr', text: 'Broken words or copied PDF line wraps detected. Check the original and rejoin broken words before relying on the highlights.' });
    if (words && !found.length && !/\b(?:agreement|contract|terms|party|parties|tenant|landlord|lease|membership|member|subscription|provider|customer|vendor|client|employee|employer|booking|fee|payment|notice|renew|rent|cancellation)\b/i.test(text)) warnings.push({ id: 'quality', text: 'The pasted text may not be an English contract or may be incomplete. Review the original document.' });
    if (seen.has('reference')) warnings.push({ id: 'reference', text: 'The text refers to other terms or schedules. Obtain and read those documents; this scan cannot inspect them.' });
    const conflicts = ['renewal', 'early', 'notice', 'nonrefund'].filter((id) => {
      const matches = found.flatMap((f) => f.clauses.filter((c) => c.id === id));
      return matches.some((c) => c.unsure) && matches.some((c) => !c.unsure);
    });
    if (conflicts.length) warnings.push({ id: 'conflict', text: 'Potentially conflicting or conditional wording about ' + conflicts.map((id) => CLAUSES.find((c) => c.id === id).topic).join(', ') + '. Compare the exact provisions and ask which applies.' });
    // These are only possible gaps, never assertions that the whole contract is silent.
    const rental = /\b(?:tenant|landlord|lease|rent|room|premises)\b/i.test(text);
    const exitMention = /\b(?:cancel\w*|terminat\w*|end(?:s|ed|ing)?|leave|vacat\w*|notice|expiry|opt out)\b/i.test(text);
    const silent = words < 30 ? [] : [
      ['notice', 'No explicit exit or notice wording recognised in this text. Check how and when you can leave.', !exitMention],
      ['deposit', 'No deposit wording recognised. If paying one, check the amount, deductions and refund timing.', rental],
      ['disputes', 'No dispute-resolution wording recognised. Check how disagreements are handled.', true],
    ].filter(([id, , relevant]) => relevant && !seen.has(id)).map(([id, text]) => ({ id, text }));
    const details = noticeDetails(found);
    if (warnings.some((w) => w.id === 'language') && details.notice) { details.notice = null; details.status = 'unsupported'; }
    return { found, seen: [...seen], silent, words, warnings, notice: details.notice, noticeStatus: details.status, noticeCandidates: details.candidates };
  }

  // Extract only an explicitly linked duration. Never choose "the longest" or the first duration
  // in the sentence. A party/exception may change which deadline applies, so expose the source.
  const DURATION = '(\\b(?:\\d+|' + Object.keys(WORDS).join('|') + ')\\s*(?:\\(\\w+\\)\\s*)?[- ]?(?:(?:calendar|working|business)\\s+)?(?:hours?|days?|weeks?|months?|years?)\\b)';
  const NOTICE_PATTERNS = [
    new RegExp(DURATION + '[’\']?s?\\s+(?:(?:prior|advance|written|calendar)\\s+)*notice\\b', 'gi'),
    new RegExp('\\bnotice(?:\\s+period)?(?:\\s+(?:is|must be|shall be|will be|must|shall)\\s+(?:given|provided|received|submitted))?(?:\\s+in\\s+writing)?\\s*(?:(?:of|is)\\s+)?(?:(?:at least|not less than|no less than|no later than)\\s+)?' + DURATION, 'gi'),
    new RegExp('\\b(?:cancel\\w*|terminat\\w*|stop\\w*|opt out)\\b[^.;]{0,85}?' + DURATION + '\\s+(?:before|prior to|beforehand|in advance)\\b', 'gi'),
  ];
  function noticeDetails(found) {
    const candidates = [];
    let unclear = false;
    for (const f of found) {
      const c = f.clauses.find((c) => c.id === 'notice');
      if (!c) continue;
      if (c.unsure) { unclear = true; continue; }
      let linked = false;
      for (const re of NOTICE_PATTERNS) {
        for (const m of f.text.matchAll(re)) {
          const raw = m[1];
          if (!raw) continue;
          if (PART_OF_NUMBER.test(f.text.slice(0, m.index + m[0].lastIndexOf(raw)))) { unclear = true; linked = true; continue; }
          const number = raw.match(/^\d+|^[a-z]+/i)?.[0];
          const unit = raw.match(/(hour|day|week|month|year)s?$/i)?.[1].toLowerCase();
          const n = number && (WORDS[number.toLowerCase()] || Number(number));
          if (!n || !unit || !Number.isSafeInteger(n)) continue;
          const candidate = { text: raw, n, unit, qualifier: /\b(?:business|working)\s/i.test(raw) ? 'workday' : 'calendar', source: f.text, start: f.start };
          if (!candidates.some((x) => x.start === candidate.start && x.text === raw)) candidates.push(candidate);
          linked = true;
        }
      }
      if (!linked) unclear = true;
    }
    if (!candidates.length) return { candidates, notice: null, status: unclear ? 'unresolved' : 'none' };
    if (unclear || candidates.length !== 1) return { candidates, notice: null, status: 'ambiguous' };
    const n = candidates[0];
    const alternative = new RegExp(DURATION + '\\s+(?:or|and)\\s+' + DURATION, 'i');
    if (alternative.test(n.source)) return { candidates, notice: null, status: 'ambiguous' };
    if (n.qualifier !== 'calendar' || n.unit === 'hour' || n.n > 3650) return { candidates, notice: null, status: 'unsupported' };
    // A parenthesized alternate numeral may disagree with the first.
    const alt = n.text.match(/\((\d+|\w+)\)/);
    if (alt && (WORDS[alt[1].toLowerCase()] || Number(alt[1])) !== n.n) return { candidates, notice: null, status: 'ambiguous' };
    return { candidates, notice: n, status: 'candidate' };
  }

  // Last day to give notice, working back from the end date. Dates are "YYYY-MM-DD".
  function lastDay(end, notice) {
    if (typeof end !== 'string') return null;
    const [y, m, d] = end.split('-').map(Number);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(end) || y < 1000 || y > 9999 || !m || !d || !notice || !Number.isSafeInteger(notice.n) || notice.n <= 0 || notice.n > 3650 || !['day','week','month','year'].includes(notice.unit) || (notice.qualifier && notice.qualifier !== 'calendar')) return null;
    const input = new Date(Date.UTC(y, m - 1, d));
    if (input.getUTCFullYear() !== y || input.getUTCMonth() !== m - 1 || input.getUTCDate() !== d) return null;
    let date;
    if (notice.unit === 'month' || notice.unit === 'year') {
      const back = notice.n * (notice.unit === 'year' ? 12 : 1);
      const first = new Date(Date.UTC(y, m - 1 - back, 1));
      const lastOfMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
      date = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, lastOfMonth)));
    } else date = new Date(Date.UTC(y, m - 1, d - notice.n * (notice.unit === 'week' ? 7 : 1)));
    return Number.isNaN(date.valueOf()) || date.getUTCFullYear() < 1000 ? null : date.toISOString().slice(0, 10);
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
