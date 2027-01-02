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
    { id: 'repayment', name: 'Repayment obligation', topic: 'repayment or clawback', level: 3, re: /\b(?:repay|reimburse|claw back|clawback|refund (?:to )?(?:us|the (?:company|employer)))\w*[^.;]{0,60}\b(?:training|relocation|joining bonus|signing bonus|sign-on bonus)\b|\b(?:training|relocation|joining bonus|sign-on bonus)\b[^.;]{0,50}\b(?:repay|reimburse|clawback)\w*\b/i, plain: 'There may be money to repay if a stated condition occurs.', ask: 'What triggers repayment, and is the amount reduced over time?' },
    { id: 'restriction', name: 'Restriction on future work', topic: 'restrictions on future work', level: 3, re: /\bnon[ -]?compete\b|\b(?:may not|shall not|must not|cannot|prohibited from)\s+(?:work|join|be employed|compete)\w*[^.;]{0,55}\bcompetit\w*\b/i, plain: 'This is wording about restrictions on future work, not a finding about enforceability.', ask: 'What activities, duration and exceptions are intended?' },
    { id: 'retention', name: 'Data access after termination', topic: 'data retention or deletion', level: 3, re: /\b(?:data|records|content)\b[^.;]{0,40}\b(?:deleted|destroyed|erased|purged)\b[^.;]{0,60}\b(?:termination|expiry|cancellation|closure)\b|\b(?:delete|destroy|erase|purge)\w*[^.;]{0,40}\bdata\b[^.;]{0,60}\b(?:termination|expiry|cancellation|closure)\b/i, plain: 'Data could become unavailable after the contract ends.', ask: 'How long do I have to export it, and what happens to backups?' },
    { id: 'reference', name: 'Terms outside this text', topic: 'terms incorporated by reference', level: 2, re: /\b(?:terms|charges?|fees|conditions)\b[^.;]{0,85}\b(?:schedule\s+[A-Z0-9]+|separate (?:pricing|fee|refund|cancellation) policy|attached(?:\s+\w+){0,3}\s+(?:schedule|policy|addendum))\b|\b(?:policy|schedule|annex)\b[^.;]{0,40}\b(?:incorporated|forms part)\b/i, plain: 'Important terms may live in a document that was not pasted.', ask: 'Can I get the full referenced policy or schedule, including the version that applies?' },
    { id: 'disputes', name: 'How disputes are settled', topic: 'how disputes are settled', level: 1, re: /\barbitrat\w*|\bexclusive jurisdiction\b/i, plain: 'This decides where, and how, an argument gets settled.', ask: 'Which city, and who pays for it?' },
  ];

  // The same risks in less standard wording. Each entry adds to the main pattern above.
  // neg: the pattern is negative by nature ("may not leave before"), so a negative inside it isn't a denial.
  // skip: if the sentence also says this, the pattern doesn't mean what it looks like.
  const NUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|eighteen|twenty(?:-four)?|thirty(?:-six)?)';
  const LONG = `(?:${NUM}[- ](?:full |whole |calendar |consecutive )?(?:months?|years?)|a (?:full |whole )?year)(?! (?:free|trial))`;
  const THEM = '(?:we|landlord|landlady|owner|lessor|agent|company|provider|gym|club|studio|operator|management|supplier)';
  const YOU = '(?:you|tenants?|lessees?|renters?|occupiers?|residents?|customers?|members?|subscribers?|users?|clients?|hirers?)';
  const PRICE = '(?:rent|rental|fees?|prices?|pricing|charges?|rates?|tariffs?|dues|subscriptions?|costs?)';
  const LEAVE = '(?:leav(?:e|es|ing)|vacat\\w*|quit\\w*|mov(?:e|es|ing) out|cancel\\w*|terminat\\w*|end(?:s|ing)?|withdraw\\w*|exit\\w*|surrender\\w*|giv(?:e|es|ing) up)';
  const TOO_SOON = '(?:early|(?:before|prior to) (?:the |its |their |your )?(?:\\w+ ){0,3}(?:end|ends|expiry|expires?|expiration|completion|completed|over|up|finished|passed|elapsed|(?:end|expiry|commitment|renewal|completion) date)|(?:during|within|in) (?:the|your) (?:first|initial|minimum|fixed|committed))';
  const PAYS = '(?:charg\\w*|fees?|penalt\\w*|pay(?:s|able|ments?)?|compensat\\w*|owe[sd]?|liable|forfeit\\w*|costs?|billed|due)';
  const PENALTY = `(?:interest|surcharges?|penalt\\w*|fined?|(?:additional|extra|further|late|admin\\w*|reminder) (?:sum|amount|fee|charge|cost)s?|(?:fee|charge|sum) of|${NUM}(?:\\.\\d+)?\\s?(?:%|per ?cent)|attracts?|incurs?|[£$€₹]\\s?\\d+ (?:\\w+ )?(?:fee|charge|fine|penalty)|(?:add|charge|bill|owe)s? (?:you )?(?:a |an )?[£$€₹]\\s?\\d)`;
  const UPKEEP = '(?:repair\\w*|mend\\w*|servicing|maintain\\w*|maintenance|upkeep|fixing|replac(?:e|ing|ement of)|redecorat\\w*|repaint\\w*|painting|plumbing|pest control)';
  const THEN = `(?:after that|after which|thereafter|afterwards|from then on|and then|, then|then|(?:from|after|on) (?:day|month|week) ${NUM}|(?:once|when|after|as soon as|at the end of|following) (?:the |your |this |that |it )(?:\\w+ ){0,3}(?:ends?|over|expires?|finish\\w*|up|trial))`;
  const FREE = '(?:free|complimentary|trial|introductory|no cost|no charge|nothing|on us)';
  const BILLED = '(?:bill(?:ed|ing)?|charg\\w*|debit\\w*|collect\\w*|taken?|pay(?:s|able|ments?)?|renews?|[£$€₹]\\s?\\d)';
  const CHANGE = '(?:alter|change|modify|amend|vary|withdraw|remove|suspend|terminate|cancel|substitute|replace|discontinue|close|reschedule|end|revoke|relocate|restrict|limit|update|revise|reduce)';
  const GIVEN_BACK = '(?:refund(?:s|ed|able)?|return(?:ed|able)?|reimburse(?:d|ments?)?|repaid|credited|paid back|given back|money back)';
  const DOCUMENT = '(?:guide|tariff|schedule|policy|handbook|website|price list|rate card|annex|appendix|app)';
  const rx = (source) => new RegExp(source, 'i');
  // "We will refund unused fees if you cancel early" isn't a charge. "The keys are returned" isn't money.
  const MONEY_BACK = rx(`\\b(?:refund\\w*|reimburs\\w*|credited|paid back)\\b|\\b(?:fees?|money|payments?|balance|sums?|amounts?)\\b[^.;]{0,30}\\breturned\\b|\\b${THEM}\\b (?:shall |will |must )?(?:pays?|owes?|compensates?)\\b`);
  // "A new term starts only if you sign" needs your yes, so it isn't a renewal by default.
  const NEEDS_YOUR_YES = /^(?!.*\b(?:unless|not|without)\b|.*n[’']t\b).*\b(?:(?:only )?(?:if|when|once|after|where)\b[^.;]{0,50}\b(?:sign|agree|accept|request|ask|choose|order|confirm|consent|appl|re-?join)(?:s|es|ed|ies|ied|ing)?\b(?! up to)|(?:requires?|needs?|subject to)\b[^.;]{0,40}\b(?:signatures?|consent|agreement|approval|request))/i;
  const ALSO = {
    renewal: [
      { re: rx('\\b(?:continu(?:e|es|ing)|carr(?:y|ies) on|roll(?:s|ed|ing)?(?: on| over| forward)?|runs? on)\\b[^.;]{0,60}\\b(?:until (?:you|it is|either|cancel\\w*|terminated|ended)|month[ -](?:to|by)[ -]month|(?:for|into) (?:a |an )?(?:further|another|new|successive|additional|next|fresh))\\b'), skip: NEEDS_YOUR_YES },
      { re: rx('\\b(?:new|further|another|next|fresh|successive) (?:[\\w-]+ ){0,2}(?:term|period|year|membership|subscription|contract)\\b[^.;]{0,25}\\b(?:starts?|begins?|commences?)\\b'), skip: NEEDS_YOUR_YES },
      { re: rx('\\b(?:renew|extend|prolong)(?:s|ed)?\\b[^.;]{0,80}\\bunless\\b[^.;]{0,80}\\b(?:cancel|notice|tell|told|notif|writ|object|opt|terminat|inform)\\w*'), skip: NEEDS_YOUR_YES },
      { re: rx('\\bunless\\b[^;]{0,60}\\b(?:cancel|notice|tell|told|notif|writ|object|opt|terminat|inform)\\w*\\b[^;]{0,60}\\b(?:renews?|renewed|extends?|extended|continues?)\\b'), skip: NEEDS_YOUR_YES },
      { re: rx('\\b(?:treated|regarded|considered|taken) as (?:having been )?(?:renewed|extended)\\b'), skip: NEEDS_YOUR_YES },
    ],
    lockin: [
      { re: rx(`\\b(?:commit\\w*|bound|tied(?: in)?|sign(?:s|ed|ing)? up|locked(?: in)?|(?:agree\\w*|required|must) (?:to )?(?:stay|remain))\\b[^.;]{0,30}\\b(?:for|to|into|of)\\s+(?:(?:a|an|the|at least|(?:no|not) less than|minimum|of|first|initial|full|fixed|period)\\s+){0,5}${LONG}`) },
      { re: rx(`(?<!\\b${THEM}\\s)\\b(?:may not|cannot|can[’']?t|can not|shall not|must not|will not be|(?:is|are) not) (?:be )?(?:able to |permitted to |allowed to |entitled to )?(?:cancel\\w*|leave|end|terminat\\w*|vacat\\w*|quit|withdraw|exit)\\b[^.;]{0,60}\\b(?:before|until|during|within|in the first|for the first|prior to)\\b`), neg: true },
      { re: rx('\\b(?:pay|payable|due|owed?|owing|liable|charged)\\b[^.;]{0,50}\\b(?:even if|even though|whether or not|regardless of whether|irrespective of whether)\\b[^.;]{0,40}\\b(?:attend|us(?:e|es|ing)|visit|occup|stop|leave|left)\\w*') },
      { re: rx(`\\b(?:initial|committed|commitment|contract) (?:term|period|length)?\\s?(?:of|is|lasts)\\s+(?:at least )?${LONG}`) },
    ],
    early: [
      { re: rx(`\\b${LEAVE}\\b[^.;]{0,30}\\b${TOO_SOON}\\b[^.;]{0,90}\\b${PAYS}\\b`), skip: MONEY_BACK },
      { re: rx(`\\b${PAYS}\\b[^.;]{0,90}\\b${LEAVE}\\b[^.;]{0,30}\\b${TOO_SOON}\\b`), skip: MONEY_BACK },
      { re: /\b(?:exit|break|termination|leaving|surrender|buy-?out) (?:fee|charge|penalt|cost|payment)\w*/i },
    ],
    increase: [
      { re: rx(`\\b(?:rais(?:e|es|ed|ing)|go(?:es)? up|put(?:s|ting)? up|uplift\\w*|adjust\\w*|review(?:ed|s)?|ris(?:e|es|ing))\\b[^.;]{0,50}\\b${PRICE}\\b`) },
      { re: rx(`\\b${PRICE}\\b[^.;]{0,50}\\b(?:rais(?:e|ed)|go(?:es)? up|uplift\\w*|adjusted|adjustment|review(?:ed)?|ris(?:e|es)|step(?:s|ped)? up)\\b`) },
      { re: rx(`\\b${PRICE} (?:may|can|could|will) (?:vary|change|fluctuate)\\b`) },
      { re: rx(`\\b(?:change|alter|amend|vary|varied)\\w*\\b[^.;]{0,30}\\b${PRICE}\\b`) },
      { re: rx(`\\b(?:introductory|promotional|discounted|initial) (?:price|rate|offer|fee|rent)s?\\b[^.;]{0,90}\\b(?:after|then|thereafter|standard|full|until|ends?|only)\\b`) },
      { re: rx('\\b(?:standard|full|higher|new|then[- ]current) (?:price|rate|rent|fee)s?\\b[^.;]{0,30}\\b(?:appl(?:y|ies)|charged|payable)\\b') },
    ],
    deposit: [{ re: /\b(?:security|rental|damage|tenancy|cleaning) bond\b|\bcaution money\b/i }],
    late: [
      { re: rx(`\\b(?:late|later|overdue|unpaid|outstanding|arrears|past due|behind|miss(?:es|ed|ing)?|after (?:the|its|their) (?:due|\\d+(?:st|nd|rd|th)|\\w+ (?:day )?of))\\b[^.;]{0,90}(?:\\b|(?=\\d))${PENALTY}`) },
      { re: rx(`(?:\\b|(?=[£$€₹]))${PENALTY}[^.;]{0,90}\\b(?:late|overdue|unpaid|arrears|past due|missed|after (?:the|its) due)\\b`) },
      { re: rx(`\\b(?:fail\\w* to pay|not (?:been )?(?:paid|received|cleared|settled) (?:by|on|within|in))\\b[^.;]{0,90}\\b${PENALTY}`), neg: true },
    ],
    notice: [{ re: rx(`\\b(?:tell|told|inform(?:s|ed)?|notif(?:y|ies|ied)|writ(?:e|es|ing|ten)|let)\\b(?!\\s+(?:to\\s+)?(?:the\\s+)?${YOU}\\b)[^.;]{0,100}\\b${NUM}\\s(?:\\w+ )?(?:days?|weeks?|months?)\\s+(?:before|beforehand|in advance|prior to|ahead)\\b`) }],
    theyend: [
      { re: rx(`\\breserves? (?:the|its|our|all) rights? to (?:\\w+,? (?:or |and )?){0,3}?${CHANGE}\\b`) },
      { re: rx(`\\b${THEM}\\b[^.;]{0,30}\\b(?:may|can)\\b[^.;]{0,30}\\b${CHANGE}\\b[^.;]{0,90}\\b(?:whenever|at any (?:time|point|stage|moment)|for any reason|without (?:giving |any )?(?:reason|warning|notice|asking|telling|consult\\w*|your))\\b`), neg: true },
      { re: rx(`\\bas (?:it|we|they|the \\w+) (?:may )?(?:sees?|thinks?|considers?|deems?|chooses?) (?:fit|appropriate|necessary|best|suitable)\\b|\\bat (?:its|our|their|the \\w+[’']s) (?:own |sole )?(?:discretion|option)\\b`) },
      { re: rx(`\\b(?:need not|no obligation to|not (?:be )?(?:obliged|required|need) to|without(?: first)?) (?:tell|inform|notify|consult|ask|warn|seek)(?:ing)? (?:${YOU}|your|them|beforehand|in advance)\\b|\\bwithout (?:notifying|(?:first )?(?:obtaining|getting|seeking)?\\s?your (?:consent|agreement|permission|approval))\\b`), neg: true },
      { re: rx(`\\b(?:will not|won[’']t|do not|don[’']t) (?:always )?(?:tell|inform|notify|consult|ask|warn) (?:${YOU}|them)\\b`), neg: true },
    ],
    nonrefund: [
      { re: rx(`\\b(?:not|never|cannot|won[’']t|don[’']t|no) (?!refus|withh|den|delay|lose|unreason|charg|less|more|later)(?:\\w+ ){0,4}?${GIVEN_BACK}\\b`), skip: /\bdeposit\b[^.;]*\bnot\b[^.;]*\b(?:until|before)\b/i },
      { re: /\brefunds?\b[^.;]{0,25}\b(?:not|never) (?:be )?(?:available|given|offered|payable|provided|made|issued|due)\b|\bnon[ -]?returnable\b/i },
      { re: rx(`\\b${THEM}\\b[^.;]{0,25}\\b(?:keeps?|retains?)\\b[^.;]{0,40}\\b(?:fees?|payments?|money|sums?|amounts?|paid)\\b`), skip: /\b(?:deposit|bond)\b/i },
      { re: /\b(?:payments?|fees?|sales?|charges?) (?:is|are) (?:\w+ and )?final\b/i },
      { re: /\bunused\b[^.;]{0,50}\b(?:lapses?|expires?|lost|forfeit\w*|cannot|not)\b/i },
    ],
    repairs: [
      { re: rx(`\\b(?:${YOU})\\b[^.;]{0,60}\\b(?:bear|meet|cover|pay|pays|paying|responsible|liable|expense|cost)\\b[^.;]{0,60}\\b${UPKEEP}\\b`) },
      { re: rx(`\\b${UPKEEP}\\b[^.;]{0,70}\\b(?:costs?|expense|responsib\\w*|borne|paid|charged|falls?|met|down)\\b[^.;]{0,30}\\b(?:${YOU}|yours?)\\b`) },
      { re: rx(`\\b${UPKEEP}\\b[^.;]{0,70}\\b(?:your|their|the tenant[’']s) (?:own )?(?:cost|expense|responsibility)\\b`) },
    ],
    recurring: [
      { re: rx(`\\b${THEN}\\b(?=[^.;]{0,120}(?:\\b|(?=[£$€₹]))${BILLED})(?=[^;]{0,140}\\b(?:card|account|every (?:month|week|year)|each (?:month|week|year)|monthly|weekly|annual(?:ly)?|yearly|(?:per|a) (?:month|week|year)|subscription|membership)\\b)[^.;]{0,120}?(?:\\b(?:bill|charg|debit|collect|pay|renew)\\w*|[£$€₹]\\s?\\d)`) },
      { re: rx(`\\b${FREE}\\b[^.;]{0,120}\\b(?:becomes?|turns? into|converts?|switch\\w*|moves?|rolls?|continues? as|changes? to)\\b[^.;]{0,40}\\b(?:paid|full|standard|paying|monthly|annual|billed|subscription|membership)\\b`) },
      { re: rx(`\\b(?:trial|free|complimentary)\\b[^.;]{0,80}\\b(?:unless|if) you (?:\\w+ ){0,3}cancel\\w*[^.;]{0,80}\\b(?:bill|charg|debit|taken|pay)\\w*`) },
      { re: rx(`\\b(?:bill|charg|debit|take|collect)\\w*\\b[^.;]{0,70}\\b(?:when|once|after|as soon as|at the end of|unless you cancel (?:before|during)) (?:the|your|this) (?:\\w+ ){0,2}(?:free|trial|complimentary|introductory)\\b`) },
    ],
    reference: [{ re: rx(`\\b(?:described|set out|listed|published|detailed|explained|specified|stated|shown|found) (?:in|on) (?:the|our|a) (?:[\\w’']+ ){0,3}${DOCUMENT}\\b`) }],
  };
  // Lines that raise the topic but leave the answer to someone else, or somewhere else.
  const OPEN = {
    renewal: rx('\\b(?:renew\\w*|continu\\w*|extend\\w*)\\b[^.;]{0,100}\\b(?:according to|depend\\w* on|(?:renewal|billing) (?:option|preference|setting)|(?:recorded|shown|stated|selected|chosen) (?:on|in|at))\\b'),
    notice: rx('\\b(?:reasonable|sufficient|adequate|appropriate|suitable) (?:\\w+ ){0,2}notice\\b'),
    early: rx(`\\b${LEAVE}\\b[^.;]{0,40}\\b(?:subject to|with) (?:our |the |prior )?(?:\\w+[’']s )?(?:approval|agreement|consent)\\b`),
    nonrefund: rx('\\b(?:refund(?:s|ed)?|money back|reimburse\\w*)\\b[^.;]{0,100}\\b(?:case[- ]by[- ]case|discretion|considered|assessed|reviewed|decided?|may be (?:given|offered|made|granted|available))\\b|\\bmay (?:\\w+ ){0,3}(?:give|offer|grant|make|issue|consider) (?:you )?(?:a |any )?(?:\\w+ )?refunds?\\b'),
  };
  // The first period being free isn't a denial of what comes after it.
  const FREE_FIRST = /\b(?:no (?:cost|charge)|nothing|without charge|free of charge)\b(?=[^;]*\b(?:then|after|thereafter|afterwards|once|when)\b)/gi;

  // The line states a risk but leaves open whether, or how, it applies.
  const LEFT_OPEN = /\b(?:may|might|could|can) (?:also |still )?(?:apply|be (?:charged|payable|due|required|imposed|applied|levied))\b|\bin (?:certain|some|particular|exceptional) (?:circumstances|cases|situations)\b|\bwhere applicable\b|\bsubject to (?:approval|availability|agreement|conditions)\b|\bdepend(?:s|ing) (?:on|upon)\b|\bas (?:described|set out|explained|detailed|listed|published|specified) (?:in|on)\b|\bonly (?:if|where|when)\b|\bif you (?:have )?(?:chosen|opted|selected|enabled|ticked|turned on)\b|\bappl(?:y|ies) (?:only )?to (?:\w+ ){1,3}who\b|\b(?:a|such|any) reasonable\b|\bconsiders? reasonable\b|\b(?:normally|usually|generally|ordinarily|typically)\b|\bor (?:such|any) (?:longer|other|greater|shorter|higher|lower)\b/i;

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
  const READER = rx(`\\b(?:${YOU}|homeowners?|purchasers?|buyers?|guests?|employees?)\\s+(?:(?:shall|will|is|are|may|would)\\s+)?$`);

  // Does the negative at n still apply by the time we reach position `to`?
  function reaches(text, n, to) {
    const between = text.slice(n.end, to);
    if (NEW_THOUGHT.test(between)) return false;
    if (/^ (?:\w+ ){0,2}that\b/i.test(between)) return true; // "It is not intended that this will renew."
    if (CONDITION.test(text.slice(0, n.start))) return !VERB.test(between) && !AFTER_CONDITION.test(between);
    return STRONG.test(n.word) || !VERB.test(between);
  }

  function negated(clause, text, start, end, neg) {
    // "Not liable" and "non-refundable" are negative by nature, so only look before the match.
    const to = neg || ['liability', 'nonrefund', 'restriction'].includes(clause.id) ? start : end;
    if (clause.id === 'liability' && /^not/i.test(text.slice(start)) && READER.test(text.slice(0, start))) return true;
    const hide = (m) => '~'.repeat(m.length);
    let masked = text.replace(HARMLESS, hide);
    if (clause.id === 'recurring') masked = masked.replace(FREE_FIRST, hide);
    const all = [...masked.matchAll(NEGATIVE)].map((m) => ({ word: m[0], start: m.index, end: m.index + m[0].length }));
    const before = all.filter((n) => n.end <= to && reaches(masked, n, Math.max(start, n.end)) && (n.start < start || reaches(masked, n, end)));
    const undone = before.some((n) => UNDOES.test(n.word) && all.some((x) => x.end <= n.start && !UNDOES.test(x.word) && reaches(masked, x, n.start)));
    if (before.length && !undone) return true;
    const rest = masked.slice(end);
    if (to === end && /^ (?:you |the tenant |members? )?(?:nothing|no|nil|zero)\b/i.test(rest)) return true; // "we will charge nothing"
    return DENIED_AFTER.test(rest) && !KEPT_AFTER.test(rest);
  }

  // What a deposit line says about getting the money back.
  const BACK = '(?:returned|refunded|repaid|paid back|given back|handed back|released|return|refund|repay|release|pay back|give back)';
  const ALL_BACK = new RegExp(`\\bfully refundable\\b|\\b${BACK}\\b[^.;]{0,40}\\b(?:in full|in its entirety|without (?:any )?deductions?)\\b|\\b(?:full|whole|entire|all of (?:the|your))\\b[^.;]{0,30}\\b(?:deposit|bond)\\b[^.;]{0,60}\\b(?:${BACK}|back)\\b|\\b${BACK}\\b[^.;]{0,20}\\b(?:full|whole|entire|all of (?:the|your))\\b[^.;]{0,30}\\b(?:deposit|bond)\\b`, 'i');
  const NO_DEDUCTIONS = /\bwithout (?:any )?(?:deductions?|withholding)\b/gi;
  // Any of these means "fully refundable" isn't the whole story.
  const TAKEN = /\b(?:deduct\w*|withh[eo]ld\w*|h[eo]ld back|retain\w*|keeps?|kept|forfeit\w*|less|minus|net of|taken|takes?|set off|offset|lose|cover\w*|towards?|appl(?:y|ied) (?:to|against|towards)|us(?:e|ed) (?:to|for|against))\b/i;
  const LIMITED = /\b(?:except\w*|unless|subject to|not|never|no longer|cannot)\b|n[’']t\b/i;
  const CONDITIONAL = /\b(?:after|if|once|only|provided|when|as long as)\b/i;
  function deposit(clause, text) {
    const line = text.replace(NO_DEDUCTIONS, '');
    if (TAKEN.test(line)) return ALL_BACK.test(text) && !LIMITED.test(line) ? { ...clause, plain: 'The wording says you get the deposit back, minus what this line lets them deduct. Check what counts and what proof they must give.' } : clause;
    if (ALL_BACK.test(text) && !LIMITED.test(line)) return CONDITIONAL.test(line)
      ? { ...clause, plain: 'The wording says you get the deposit back in full, but it names a condition or a time. Check what has to happen first.' }
      : { ...clause, level: 1, plain: 'The wording says the deposit is fully refundable. Check refund timing and any conditions elsewhere.' };
    return { ...clause, plain: 'Money they hold. Check what can be taken from it, and when you get it back.' };
  }

  // Lines where the other side does the thing, so our usual explanation would point the wrong way.
  const THEIR_NOTICE = rx(`\\b${THEM}\\b[^.;]{0,30}\\b(?:giv(?:e|es|ing)|provid(?:e|es|ing)|send(?:s|ing)?) (?:the |all |each )?${YOU}\\b[^.;]{0,60}\\bnotice\\b`);
  // "The owner must give one month's notice", "we may end this by giving 30 days' notice". Not when you give it too.
  const THEY_GIVE_NOTICE = rx(`\\b${THEM}\\s+(?:(?:must|shall|will|may|can|cannot|agrees? to|undertakes? to|(?:has|have|needs?|is|are) (?:required |obliged )?to)\\b)[^.;]{0,80}\\b(?:giv(?:e|es|ing)|provid(?:e|es|ing)|serv(?:e|es|ing)|send(?:s|ing)?|with|on|without)\\b[^.;]{0,60}\\bnotice\\b|\\bnotice (?:from|by) (?:the |your )?${THEM}\\b`);
  const YOU_GIVE_NOTICE = rx(`\\b${YOU}\\b[^.;]{0,40}\\b(?:giv(?:e|es|ing)|provid(?:e|es|ing)|serv(?:e|es|ing)|send(?:s|ing)?)\\b|\\b${YOU}\\b[^.;]{0,12}\\b(?:and|or)\\b[^.;]{0,8}\\b${THEM}\\b|\\b${THEM}\\b[^.;]{0,8}\\b(?:and|or)\\b[^.;]{0,8}\\b${YOU}\\b|\\b(?:either|both|each) (?:party|parties|side|sides)\\b|\\b(?:require|ask|expect)s?\\b[^.;]{0,30}\\bnotice\\b`);
  const THEIR_REPAIRS = rx(`\\b${THEM}\\b[^.;]{0,40}\\b(?:bear|meet|cover|pay|pays|responsible|repair|maintain|fix|carry out|replace|arrange|keep)\\b|\\b(?:landlord|owner|lessor)[’']s (?:own )?(?:cost|expense|responsibility)\\b|\\bby (?:the )?(?:landlord|owner|lessor)\\b`);
  const YOUR_REPAIRS = rx(`\\b${YOU}\\b[^.;]{0,25}\\b(?:bear|meet|cover|pay|pays|reimburse|responsible|liable)\\b|\\b(?:by|to|from) (?:the )?${YOU}\\b|\\b(?:your|their|tenant[’']s) (?:own )?(?:cost|expense|responsibility)\\b`);
  // "Reported by the tenant" says who reports a repair, not who pays for it.
  const REPORTED = rx(`\\b(?:report\\w*|notified|requested|raised) (?:\\w+ )?(?:by|to) (?:the )?${YOU}\\b`);

  function unclear(clause) {
    return {
      ...clause, unsure: true, level: 1,
      name: `Unclear: ${clause.topic}`,
      plain: `This line mentions ${clause.topic}, but it may be ruling it out or limiting it. Read the exact words before relying on it.`,
      ask: `Can you confirm what this line says about ${clause.topic}, and whether there are exceptions?`,
    };
  }

  // Conditions. "You must pay unless the keys are returned" isn't settled until you know whether the exception
  // covers you, so quote it and ask about it. We quote and don't paraphrase, because the exact words decide it.
  const EXCEPTION = /\b(?:unless|except(?!ional)|save (?:where|when|that|for|if|as|in)|other than|with the exception of)\b/i;
  const ONLY_IF = /\b(?:only (?:if|when|where|after|once)|(?:provided|providing) that|(?:as|so) long as|on (?:the )?condition that)\b|(?<=[,(] ?|^|\bonly )provided (?=(?:you|the|we|it|they|your|all|no)\b)/i;
  const TRIGGER = /(?<!\b(?:even|as|only|what|and|or) )\bif\b(?! (?:any|applicable|necessary|appropriate|required|not)\b)|\bin the event (?:that|of)\b|^where\b|(?<=, |\b(?:payable|due|applies|apply|charged|kept|made|made only) )where\b/i;
  const MAIN_CLAUSE = /,\s+(?:then\s+)?(?=(?:the|this|your|you|we|it|they|its|our|any|all|no|an?|members?|tenants?|customers?|[£$€₹\d])(?:\b|(?=\d))|(?:\w+ ){1,4}(?:will|shall|must|may)\b)/gi;
  const HAS_VERB = /\b(?:is|are|was|were|has|have|do|does|fails?|gives?|leaves?|cancels?|tells?|asks?|stops?|ends?|pays?|returns?|agrees?|objects?|\w+ed)\b/i;
  function condition(text) {
    for (const [kind, re] of [['exception', EXCEPTION], ['only', ONLY_IF], ['trigger', TRIGGER]]) {
      const m = text.match(re);
      if (!m) continue;
      let words = text.slice(m.index);
      if (!/\w/.test(text.slice(0, m.index).replace(/^\s*(?:\d+|\w)[.)]/, ''))) {
        // The condition comes first: stop where the main statement starts, not at a comma inside a list.
        const stops = [...words.matchAll(MAIN_CLAUSE)].map((x) => x.index);
        const stop = stops.find((i) => HAS_VERB.test(words.slice(0, i))) ?? stops.at(-1);
        if (stop) words = words.slice(0, stop);
      } else words = words.split(/,\s+(?:but|in which case|whereupon)\b/i)[0];
      words = words.replace(/[\s.;,:]+$/, '');
      if (words.length > 180) words = words.slice(0, 180).replace(/\s+\S*$/, '') + '…';
      if (words.length > m[0].length) return { kind, words };
    }
    return null;
  }
  function withCondition(clause, found) {
    // "Unless you give 30 days' notice": the notice is the condition, and has its own explanation.
    if (!found || clause.theirs || clause.id === 'reference' || (clause.id === 'notice' && /\bnotice\b|\bnotif|\btell\b|\bwrit/i.test(found.words))) return clause;
    const quote = `“${found.words}”`;
    const [plain, ask] = {
      exception: [`But this line has an exception: ${quote}. Check whether it applies to you.`, `The contract says ${quote}. What exactly counts, who decides, and what proof would I need?`],
      only: [`But this line depends on a condition: ${quote}. Check whether it’s met.`, `The contract says ${quote}. What exactly counts, who decides, and what proof would I need?`],
      trigger: [`This line depends on: ${quote}.`, `The contract says ${quote}. What exactly counts, and who decides? ${clause.ask}`],
    }[found.kind];
    return { ...clause, condition: found.words, plain: `${clause.plain} ${clause.unsure ? `It turns on this condition: ${quote}.` : plain}`, ask };
  }

  // The clause as we should present it, or null. One plain statement outweighs any number of unclear ones.
  function match(clause, text) {
    const hits = [{ re: clause.re }, ...(ALSO[clause.id] || [])].filter((p) => !p.skip || !p.skip.test(text))
      .flatMap((p) => [...text.matchAll(new RegExp(p.re.source, 'gi'))].map((m) => ({ start: m.index, end: m.index + m[0].length, neg: p.neg })));
    if (!hits.length) return OPEN[clause.id]?.test(text) ? {
      ...clause, unsure: true, level: 2,
      name: `Unclear: ${clause.id === 'nonrefund' ? 'refunds' : clause.topic}`,
      plain: `This line is about ${clause.id === 'nonrefund' ? 'refunds' : clause.topic}, but it doesn’t settle what applies to you. Find out who or what decides.`,
      ask: 'Can you put in writing what applies to me, and who decides?',
    } : null;
    if (!hits.some((h) => !negated(clause, text, h.start, h.end, h.neg))) return unclear(clause);
    if (clause.id === 'notice' && (THEIR_NOTICE.test(text) || (THEY_GIVE_NOTICE.test(text) && !YOU_GIVE_NOTICE.test(text)))) return { ...clause, theirs: THEIR_NOTICE.test(text) ? 'told' : 'duty', level: 1, name: 'Notice they give you', plain: 'This is about notice they give you, not notice you give them.', ask: 'What can I do if I don’t agree when the notice arrives?' };
    if (clause.id === 'repairs' && THEIR_REPAIRS.test(text) && !YOUR_REPAIRS.test(text.replace(REPORTED, ''))) return unclear(clause);
    const said = clause.id === 'deposit' ? deposit(clause, text) : clause;
    if (LEFT_OPEN.test(text) && !['exception', 'only'].includes(condition(text)?.kind)) return { ...said, plain: `${said.plain} This line leaves open when or how that applies, so check the conditions.` };
    return said;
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

  const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, eighteen: 18, twenty: 20, thirty: 30, sixty: 60, ninety: 90 };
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
      const when = condition(s.text);
      const clauses = CLAUSES.map((c) => match(c, plain)).filter(Boolean).map((c) => withCondition(c, when));
      if (clauses.length) found.push({ ...s, clauses, level: Math.max(...clauses.map((c) => c.level)), facts: facts(s.text) });
    }
    const seen = new Set(found.flatMap((f) => f.clauses.map((c) => c.id)));
    const words = (text.match(/\S+/g) || []).length;
    const warnings = [];
    const letters = text.match(/\p{L}/gu) || [];
    const nonLatin = letters.filter((ch) => !/\p{Script=Latin}/u.test(ch)).length;
    if (letters.length && nonLatin / letters.length > 0.1) warnings.push({ id: 'language', text: 'This may contain unsupported languages or scripts. The scanner only matches common English wording; untranslated clauses may be missed.' });
    if (/\w-\s*\n\s*\w/.test(text)) warnings.push({ id: 'ocr', text: 'Broken words or copied PDF line wraps detected. Check the original and rejoin broken words before relying on the highlights.' });
    if (words && !found.length && !/\b(?:agreement|contract|terms|party|parties|tenant|landlord|lease|membership|member|subscription|provider|customer|vendor|client|employee|employer|booking|fees?|dues|instal?ments?|payments?|payable|notice|renews?|rent|cancel\w*|members|plan|deposit|refunds?|billed|billing|charges?|charged|shall)\b/i.test(text)) warnings.push({ id: 'quality', text: 'The pasted text may not be an English contract or may be incomplete. Review the original document.' });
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
    new RegExp(ALSO.notice[0].re.source.replace(NUM + '\\s(?:\\w+ )?(?:days?|weeks?|months?)', DURATION), 'gi'),
    new RegExp('\\bnotice\\b[^.;]{0,40}\\b(?:is|of)\\s+' + DURATION, 'gi'),
  ];
  function noticeDetails(found) {
    const candidates = [], theirs = [];
    let unclear = false;
    for (const f of found) {
      const c = f.clauses.find((c) => c.id === 'notice');
      if (!c) continue;
      // Their notice is never your deadline. If you have one too, show both and work out no date, in case you're the other side.
      if (c.theirs === 'told' || (c.theirs && /\b(?:enter|entry|inspect\w*|visit\w*|access|chang\w*|increas\w*|clos(?:e|es|ing|ure))\b/i.test(f.text))) continue;
      if (c.unsure) { unclear = true; continue; }
      let linked = false;
      for (const re of NOTICE_PATTERNS) {
        for (const m of f.text.matchAll(re)) {
          const raw = m[1];
          if (!raw) continue;
          if (PART_OF_NUMBER.test(f.text.slice(0, m.index + m[0].lastIndexOf(raw)))) { if (!c.theirs) unclear = true; linked = true; continue; }
          const number = raw.match(/^\d+|^[a-z]+/i)?.[0];
          const unit = raw.match(/(hour|day|week|month|year)s?$/i)?.[1].toLowerCase();
          const n = number && (WORDS[number.toLowerCase()] || Number(number));
          if (!n || !unit || !Number.isSafeInteger(n)) continue;
          const candidate = { text: raw, n, unit, qualifier: /\b(?:business|working)\s/i.test(raw) ? 'workday' : 'calendar', source: f.text, start: f.start };
          const list = c.theirs ? theirs : candidates;
          if (!list.some((x) => x.start === candidate.start && x.text === raw)) list.push(candidate);
          linked = true;
        }
      }
      if (!linked && !c.theirs) unclear = true;
    }
    if (candidates.length && theirs.length) return { candidates: [...theirs, ...candidates].sort((a, b) => a.start - b.start), notice: null, status: 'ambiguous' };
    if (!candidates.length) return { candidates, notice: null, status: unclear ? 'unresolved' : 'none' };
    if (unclear || candidates.length !== 1) return { candidates, notice: null, status: 'ambiguous' };
    const n = candidates[0];
    const alternative = new RegExp(DURATION + '\\s+(?:or|and)\\s+' + DURATION, 'i');
    if (alternative.test(n.source) || /\bor (?:such|any|a) (?:longer|other|greater|shorter)\b/i.test(n.source)) return { candidates, notice: null, status: 'ambiguous' };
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
      // A second line on the same topic still needs its own question if it has its own condition.
      const key = c.condition ? `${c.id}: ${c.condition}` : c.id;
      if (ids.has(key) || out.some((q) => q.ask === c.ask) || (c.unsure && all.some((x) => x.id === c.id && !x.unsure))) continue;
      ids.add(key);
      out.push({ name: c.name, ask: c.ask });
    }
    return out;
  }

  const api = { CLAUSES, sentences, facts, read, lastDay, questions };
  if (typeof module !== 'undefined') module.exports = api; else window.Print = api;
})();
