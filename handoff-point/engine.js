// Handoff Point engine: at what confidence should an AI agent answer, and when should it pass to a person?
(function () {
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Made-up conversations. Each has the confidence the agent reports and whether its answer was right.
  // honesty 1: "80% sure" is right 80% of the time. honesty 0: confidence says nothing about being right.
  function sample(n, honesty, seed) {
    const r = rng(seed), out = [];
    for (let i = 0; i < n; i++) {
      const conf = 1 - Math.pow(r(), 1.6) * 0.9;
      const chance = honesty * conf + (1 - honesty) * 0.68;
      out.push({ conf, right: r() < chance });
    }
    return out;
  }

  // costs: ai = one AI answer, human = one human reply, wrong = damage from one wrong AI answer.
  // Handed-off conversations pay for both, because the agent tried first.
  function at(threshold, data, costs) {
    let answered = 0, wrong = 0;
    for (const d of data) if (d.conf >= threshold) { answered++; if (!d.right) wrong++; }
    const handed = data.length - answered;
    const total = data.length * costs.ai + handed * costs.human + wrong * costs.wrong;
    return {
      threshold, answered, handed, wrong,
      share: answered / data.length,
      wrongRate: answered ? wrong / answered : 0,
      each: total / data.length,
    };
  }

  function sweep(data, costs) {
    const points = [];
    for (let i = 0; i <= 100; i++) points.push(at(i / 100, data, costs));
    // 1.01 means "never answer": every conversation goes to a person.
    points.push(at(1.01, data, costs));
    return points;
  }

  function best(points) {
    return points.reduce((a, b) => (b.each < a.each - 1e-9 ? b : a));
  }

  // With honest confidence the answer has a closed form: answer when (1 - conf) × wrong < human.
  const breakEven = (costs) => Math.max(0, Math.min(1, 1 - costs.human / costs.wrong));

  // Is "80% sure" right 80% of the time? Groups conversations by stated confidence.
  function calibration(data) {
    const bins = [];
    for (let b = 1; b < 10; b++) {
      const inside = data.filter((d) => d.conf >= b / 10 && (d.conf < (b + 1) / 10 || b === 9));
      bins.push({ from: b / 10, n: inside.length, right: inside.length ? inside.filter((d) => d.right).length / inside.length : null });
    }
    return bins;
  }

  function solve(costs, honesty, seed) {
    const data = sample(4000, honesty, seed);
    const points = sweep(data, costs);
    return {
      data, points, best: best(points),
      allAI: points[0],
      // Without an agent at all, nobody pays for the AI attempt.
      allHuman: { each: costs.human },
      calibration: calibration(data),
    };
  }

  const api = { sample, at, sweep, best, breakEven, calibration, solve };
  if (typeof module !== 'undefined') module.exports = api; else window.Handoff = api;
})();
