// Week plan engine: seven days of vegetarian meals and one shopping list, using up what is already in the kitchen.
(function () {
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // unit, shop shelf, and how many days it keeps (only where that matters).
  const THINGS = {
    onion: ['g', 'Vegetables'], tomato: ['g', 'Vegetables'], potato: ['g', 'Vegetables'], carrot: ['g', 'Vegetables'], peas: ['g', 'Vegetables'],
    spinach: ['g', 'Vegetables', 3], cauliflower: ['g', 'Vegetables', 5], capsicum: ['g', 'Vegetables', 6], beans: ['g', 'Vegetables', 5], brinjal: ['g', 'Vegetables', 5],
    okra: ['g', 'Vegetables', 3], cucumber: ['g', 'Vegetables', 5], mushroom: ['g', 'Vegetables', 3], lemon: ['', 'Vegetables'], banana: ['', 'Vegetables', 4],
    curd: ['g', 'Chilled'], paneer: ['g', 'Chilled', 5], milk: ['ml', 'Chilled'], cheese: ['g', 'Chilled'], tofu: ['g', 'Chilled', 5], 'dosa batter': ['g', 'Chilled', 4],
    rice: ['g', 'Grains and dals'], atta: ['g', 'Grains and dals'], bread: ['slices', 'Grains and dals', 4], rava: ['g', 'Grains and dals'], poha: ['g', 'Grains and dals'], oats: ['g', 'Grains and dals'],
    noodles: ['g', 'Grains and dals'], pasta: ['g', 'Grains and dals'], besan: ['g', 'Grains and dals'], 'toor dal': ['g', 'Grains and dals'], 'moong dal': ['g', 'Grains and dals'],
    chickpeas: ['g', 'Grains and dals'], rajma: ['g', 'Grains and dals'], coconut: ['g', 'Extras'], tamarind: ['g', 'Extras'], peanuts: ['g', 'Extras'],
  };

  // kind stops similar meals landing on neighbouring days. Amounts are for one person.
  const m = (name, slot, kind, mins, uses) => ({ name, slot, kind, mins, uses });
  const roti = { atta: 80 }, rice = { rice: 75 };
  const MEALS = [
    m('Upma', 'b', 'rava', 20, { rava: 60, onion: 40, carrot: 30, peas: 20 }), m('Kanda poha', 'b', 'poha', 15, { poha: 60, onion: 50, peanuts: 10 }),
    m('Masala dosa', 'b', 'dosa', 30, { 'dosa batter': 180, potato: 120, onion: 40 }), m('Onion uttapam', 'b', 'dosa', 15, { 'dosa batter': 180, onion: 50 }),
    m('Besan chilla', 'b', 'besan', 15, { besan: 60, onion: 30, tomato: 30 }), m('Aloo paratha and curd', 'b', 'paratha', 35, { atta: 80, potato: 120, curd: 80 }),
    m('Veg sandwich', 'b', 'bread', 10, { bread: 3, cucumber: 60, tomato: 60 }), m('Banana oats', 'b', 'oats', 8, { oats: 50, milk: 200, banana: 1 }),
    m('Vegetable rava toast', 'b', 'bread', 15, { bread: 2, rava: 30, capsicum: 30, curd: 40 }), m('Moong dal chilla', 'b', 'dal', 20, { 'moong dal': 60, onion: 30 }),

    m('Sambar and rice', 'm', 'dal', 40, { 'toor dal': 40, carrot: 40, beans: 40, tamarind: 8, ...rice }), m('Dal tadka and roti', 'm', 'dal', 30, { 'toor dal': 50, onion: 40, tomato: 50, ...roti }),
    m('Dal palak and rice', 'm', 'dal', 30, { 'moong dal': 50, spinach: 100, ...rice }), m('Khichdi and curd', 'm', 'dal', 25, { rice: 50, 'moong dal': 40, peas: 30, curd: 80 }),
    m('Rajma and rice', 'm', 'beans', 45, { rajma: 50, onion: 50, tomato: 70, ...rice }), m('Chana masala and roti', 'm', 'beans', 35, { chickpeas: 50, onion: 50, tomato: 70, ...roti }),
    m('Palak paneer and roti', 'm', 'paneer', 30, { spinach: 150, paneer: 80, onion: 40, ...roti }), m('Matar paneer and roti', 'm', 'paneer', 30, { peas: 60, paneer: 80, tomato: 70, onion: 40, ...roti }),
    m('Paneer bhurji and roti', 'm', 'paneer', 20, { paneer: 90, onion: 40, tomato: 50, ...roti }), m('Aloo gobi and roti', 'm', 'veg', 30, { potato: 100, cauliflower: 150, ...roti }),
    m('Bhindi fry and roti', 'm', 'veg', 25, { okra: 150, onion: 40, ...roti }), m('Baingan bharta and roti', 'm', 'veg', 35, { brinjal: 200, onion: 40, tomato: 50, ...roti }),
    m('Veg pulao and raita', 'm', 'rice', 30, { ...rice, peas: 40, carrot: 40, beans: 30, curd: 80 }), m('Lemon rice and beans', 'm', 'rice', 20, { ...rice, lemon: 0.5, peanuts: 15, beans: 80 }),
    m('Curd rice and cucumber', 'm', 'rice', 10, { ...rice, curd: 150, cucumber: 60 }), m('Coconut rice and okra', 'm', 'rice', 25, { ...rice, coconut: 30, okra: 100 }),
    m('Kadhi and rice', 'm', 'besan', 30, { besan: 25, curd: 150, ...rice }), m('Veg noodles', 'm', 'noodles', 20, { noodles: 80, capsicum: 50, carrot: 50, onion: 30 }),
    m('Tomato pasta', 'm', 'pasta', 25, { pasta: 90, tomato: 150, cheese: 20 }), m('Mushroom pepper rice', 'm', 'rice', 20, { mushroom: 120, onion: 40, ...rice }),
    m('Tofu stir-fry and rice', 'm', 'tofu', 20, { tofu: 120, capsicum: 60, carrot: 40, ...rice }), m('Stuffed capsicum and roti', 'm', 'veg', 40, { capsicum: 150, potato: 100, ...roti }),
  ];
  const SLOTS = { breakfast: 'b', lunch: 'm', dinner: 'm' };

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // If you shop once, on Sunday, will everything in this meal still be good on day d (0 = Monday)?
  const keeps = (meal, d) => Object.keys(meal.uses).every((k) => !THINGS[k][2] || d + 1 <= THINGS[k][2]);
  const allowed = (meal, slot, d, o) => meal.slot === SLOTS[slot]
    && meal.mins <= (d < 5 ? o.weekday : 60)
    && keeps(meal, d)
    && !Object.keys(meal.uses).some((k) => o.avoid.includes(k));

  // How much of a meal is already in the kitchen, from 0 to 1.
  const owned = (meal, have) => { const k = Object.keys(meal.uses); return k.filter((x) => have.includes(x)).length / k.length; };

  // o: { slots, weekday (most minutes on a weekday), avoid: [], have: [], seed, locked: { "0-dinner": mealName } }
  function plan(options) {
    const o = { slots: ['breakfast', 'dinner'], weekday: 30, avoid: [], have: [], seed: 1, locked: {}, ...options };
    const r = rng(o.seed), week = [], used = new Map();
    for (const name of Object.values(o.locked)) used.set(name, (used.get(name) || 0) + 1);
    const tired = new Set();
    for (let d = 0; d < 7; d++) {
      const day = {}, kinds = new Set();
      for (const slot of o.slots) {
        const lock = o.locked[d + '-' + slot];
        let meal = lock && MEALS.find((x) => x.name === lock);
        if (!meal) {
          const pool = MEALS.filter((x) => allowed(x, slot, d, o));
          if (!pool.length) { day[slot] = null; continue; }
          // Lower is better: avoid repeats first, then the same kind of food two days running.
          // After that, meals that use more of what you have win, with some chance.
          const cost = (x) => (used.get(x.name) || 0) * 10 + (tired.has(x.kind) ? 3 : 0) + (kinds.has(x.kind) ? 3 : 0) + r() - 2 * owned(x, o.have);
          meal = pool.map((x) => [cost(x), x]).sort((a, b) => a[0] - b[0])[0][1];
          used.set(meal.name, (used.get(meal.name) || 0) + 1);
        }
        kinds.add(meal.kind);
        day[slot] = meal;
      }
      tired.clear();
      kinds.forEach((k) => tired.add(k));
      week.push(day);
    }
    return week;
  }

  // Round up to amounts you can ask for in a shop.
  function roundUp(n, unit) {
    if (unit === 'g' || unit === 'ml') { const step = n > 500 ? 100 : 50; return Math.ceil(n / step - 1e-9) * step; }
    return Math.ceil(n - 1e-9);
  }
  function amount(n, unit) {
    if (unit === 'g' && n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + ' kg';
    if (unit === 'ml' && n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + (n === 1000 ? ' litre' : ' litres');
    return unit ? n + ' ' + unit : String(n);
  }

  function shopping(week, people, have) {
    const sum = {};
    for (const day of week) for (const meal of Object.values(day)) if (meal) {
      for (const [k, n] of Object.entries(meal.uses)) sum[k] = (sum[k] || 0) + n * people;
    }
    const shelves = {};
    for (const [k, n] of Object.entries(sum)) {
      if ((have || []).includes(k)) continue;
      const [unit, shelf] = THINGS[k], total = roundUp(n, unit);
      (shelves[shelf] = shelves[shelf] || []).push({ name: k, exact: n, total, text: amount(total, unit) });
    }
    return ['Vegetables', 'Chilled', 'Grains and dals', 'Extras'].filter((s) => shelves[s]).map((s) => ({ shelf: s, items: shelves[s].sort((a, b) => a.name.localeCompare(b.name)) }));
  }

  const api = { plan, owned, shopping, keeps, amount, roundUp, MEALS, THINGS, DAYS };
  if (typeof module !== 'undefined') module.exports = api; else window.Menu = api;
})();
