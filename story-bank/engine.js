// Story Bank engine: reads your work stories, spots weak ones, and matches them to interview questions.
(function () {
  const SKILLS = {
    conflict: { name: 'Handling disagreement', words: ['disagree', 'pushback', 'pushed back', 'conflict', 'convince', 'persuad', 'objection', 'argu', 'tension', 'compromise'] },
    leadership: { name: 'Leading without authority', words: ['led', 'align', 'rallied', 'mentor', 'coach', 'cross-functional', 'across teams', 'stakeholder', 'influence'] },
    failure: { name: 'Failure and learning', words: ['fail', 'mistake', 'wrong', 'missed', 'learned', 'learnt', 'regret', 'rolled back', 'in hindsight', 'lesson'] },
    data: { name: 'Using data', words: ['data', 'metric', 'measure', 'analys', 'a/b', 'experiment', 'survey', 'funnel', 'dashboard', 'baseline'] },
    customer: { name: 'Understanding customers', words: ['customer', 'user', 'interview', 'support ticket', 'feedback', 'complain', 'shadowed', 'usability'] },
    priority: { name: 'Prioritising', words: ['priorit', 'trade-off', 'tradeoff', 'cut scope', 'said no', 'deadline', 'descope', 'sequence', 'instead of'] },
    ambiguity: { name: 'Working with ambiguity', words: ['unclear', 'ambigu', 'no one knew', 'first time', 'from scratch', 'unknown', 'prototype', 'assumption', 'no data'] },
    delivery: { name: 'Getting things shipped', words: ['launch', 'shipped', 'released', 'rollout', 'rolled out', 'delivered', 'went live', 'beta', 'migration'] },
  };
  const QUESTIONS = [
    { text: 'Tell me about a time you disagreed with a colleague.', skill: 'conflict' },
    { text: 'How did you bring a reluctant stakeholder round?', skill: 'conflict' },
    { text: 'When did you lead people who didn’t report to you?', skill: 'leadership' },
    { text: 'Tell me about a project that failed.', skill: 'failure' },
    { text: 'What’s a decision you would make differently now?', skill: 'failure' },
    { text: 'How have you used data to change a decision?', skill: 'data' },
    { text: 'When did a customer change your mind?', skill: 'customer' },
    { text: 'Tell me about something you decided not to build.', skill: 'priority' },
    { text: 'How did you handle two urgent things at once?', skill: 'priority' },
    { text: 'When did you have to act without enough information?', skill: 'ambiguity' },
    { text: 'What are you proudest of shipping?', skill: 'delivery' },
    { text: 'Tell me about a launch that didn’t go to plan.', skill: 'delivery', also: 'failure' },
  ];
  const PARTS = ['situation', 'action', 'result'];

  const full = (s) => PARTS.map((p) => s[p] || '').join(' ');
  const countWords = (t) => (t.match(/\S+/g) || []).length;
  const hits = (text, words) => {
    const t = ' ' + text.toLowerCase();
    return words.filter((w) => new RegExp('[^a-z]' + w.replace(/[/]/g, '\\/')).test(t)).length;
  };

  // How strongly a story shows each skill, 0 to 3. Tags you set yourself always count as 3.
  function skills(story) {
    const out = {}, text = (story.title || '') + ' ' + full(story);
    for (const [id, s] of Object.entries(SKILLS)) {
      const n = (story.tags || []).includes(id) ? 3 : Math.min(3, hits(text, s.words));
      if (n) out[id] = n;
    }
    return out;
  }

  function review(story) {
    const notes = [];
    const add = (id, text) => notes.push({ id, text });
    for (const p of PARTS) if (countWords(story[p] || '') < 5) add('thin-' + p, { situation: 'Say what was going on, and what was at stake.', action: 'Say what you did, step by step.', result: 'Say how it ended.' }[p]);
    const act = story.action || '';
    const i = (act.match(/\bI\b|\bI[’'](?:d|ve|m|ll)\b/g) || []).length, we = (act.match(/\bwe\b|\bour team\b/gi) || []).length;
    if (countWords(act) >= 5 && we > i) add('we', `“We” appears ${we} time${we > 1 ? 's' : ''} and “I” ${i}. Interviewers need to hear what you did.`);
    if (countWords(story.result || '') >= 5 && !/\d/.test(story.result)) add('number', 'No number in the result. Add one, even a rough one: time saved, people reached, money.');
    const words = countWords(full(story));
    if (words > 330) add('long', `About ${minutes(words)} minutes out loud. Aim for two.`);
    if (countWords(story.situation || '') > countWords(act) && countWords(act) >= 5) add('slow', 'The setup is longer than what you did. Trim it.');
    return { notes, words, minutes: minutes(words), strength: Math.max(0, 5 - notes.length) };
  }
  // Around 140 spoken words a minute.
  const minutes = (words) => Math.round((words / 140) * 10) / 10;

  function fit(story, q) {
    const s = skills(story), base = (s[q.skill] || 0) + (q.also ? (s[q.also] || 0) * 0.5 : 0);
    return base ? base + review(story).strength * 0.2 : 0;
  }

  // Match questions to stories, best pairs first, trying not to lean on one story.
  function match(stories, questions) {
    const qs = questions || QUESTIONS, uses = new Map(), out = qs.map((q) => ({ question: q, story: null }));
    const open = new Set(out);
    while (open.size) {
      let best = null;
      for (const row of open) for (const s of stories) {
        const f = fit(s, row.question);
        if (!f) continue;
        const value = f - (uses.get(s) || 0) * 1.2;
        if (!best || value > best.value) best = { value, row, s };
      }
      if (!best) break;
      best.row.story = best.s;
      uses.set(best.s, (uses.get(best.s) || 0) + 1);
      open.delete(best.row);
    }
    const tired = [...uses].filter(([, n]) => n > 3).map(([s, n]) => ({ title: s.title, n }));
    return { rows: out, gaps: out.filter((r) => !r.story).length, tired };
  }

  function coverage(stories) {
    return Object.entries(SKILLS).map(([id, s]) => ({ id, name: s.name, stories: stories.filter((x) => skills(x)[id]).map((x) => ({ title: x.title, n: skills(x)[id] })).sort((a, b) => b.n - a.n) }));
  }

  const api = { SKILLS, QUESTIONS, skills, review, match, coverage, minutes };
  if (typeof module !== 'undefined') module.exports = api; else window.Stories = api;
})();
