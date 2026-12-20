// Fridge Roulette engine: what can you cook with what you have? All dishes are vegetarian.
(function () {
  const SHELVES = {
    Vegetables: ['onion', 'tomato', 'potato', 'spinach', 'peas', 'carrot', 'cauliflower', 'capsicum', 'beans', 'brinjal', 'okra', 'cucumber', 'mushroom', 'corn'],
    'Dairy and protein': ['curd', 'paneer', 'milk', 'cheese', 'butter', 'tofu'],
    'Grains and dals': ['rice', 'atta', 'bread', 'rava', 'poha', 'noodles', 'pasta', 'besan', 'toor dal', 'moong dal', 'chickpeas', 'rajma', 'dosa batter'],
    Flavour: ['coconut', 'lemon', 'tamarind', 'peanuts', 'coriander', 'mint', 'banana', 'soy sauce'],
  };
  // Oil, salt, chilli, turmeric, mustard seeds, ginger, garlic and basic masalas are assumed.
  const d = (name, mins, needs, nice, how) => ({ name, mins, needs, nice, how });
  const DISHES = [
    d('Lemon rice', 15, ['rice', 'lemon'], ['peanuts', 'coriander'], 'Temper mustard seeds and turmeric, toss with cooked rice, finish with lemon off the heat.'),
    d('Curd rice', 10, ['rice', 'curd'], ['cucumber', 'coriander', 'carrot'], 'Mash soft rice with curd and salt, then pour a hot mustard-seed tempering over it.'),
    d('Coconut rice', 15, ['rice', 'coconut'], ['peanuts'], 'Fry the tempering, add grated coconut for a minute, fold in cooled rice.'),
    d('Tomato rice', 25, ['rice', 'tomato', 'onion'], ['coriander', 'peas'], 'Cook onions and tomatoes down to a thick masala and stir rice through it.'),
    d('Upma', 20, ['rava', 'onion'], ['carrot', 'peas', 'beans', 'lemon'], 'Roast the rava first. Add it to boiling tempered water slowly, stirring all the time.'),
    d('Kanda poha', 15, ['poha', 'onion'], ['potato', 'peanuts', 'lemon', 'coriander'], 'Rinse the poha, let it soften, then toss with fried onion and turmeric.'),
    d('Masala dosa', 30, ['dosa batter', 'potato', 'onion'], ['coconut', 'coriander'], 'Crush boiled potato into fried onions, then spoon into a crisp dosa.'),
    d('Onion uttapam', 15, ['dosa batter', 'onion'], ['tomato', 'capsicum', 'coriander'], 'Spread the batter thick, press the topping in, cook covered, flip once.'),
    d('Sambar', 40, ['toor dal', 'tamarind'], ['carrot', 'beans', 'brinjal', 'onion', 'coriander'], 'Simmer vegetables in tamarind water, add cooked dal and sambar powder.'),
    d('Tomato rasam', 20, ['tomato', 'tamarind'], ['coriander', 'toor dal'], 'Boil tomato and tamarind with rasam powder, stop as soon as it froths.'),
    d('Dal tadka', 30, ['toor dal', 'onion', 'tomato'], ['coriander', 'lemon', 'butter'], 'Cook the dal soft, then pour over a sizzling onion, garlic and tomato tadka.'),
    d('Dal palak', 30, ['moong dal', 'spinach'], ['onion', 'tomato', 'lemon'], 'Stir chopped spinach into hot cooked dal and give it five minutes.'),
    d('Khichdi', 25, ['rice', 'moong dal'], ['peas', 'carrot', 'potato', 'curd'], 'Pressure cook rice and dal together with turmeric until soft enough to pour.'),
    d('Aloo gobi', 30, ['potato', 'cauliflower'], ['tomato', 'onion', 'coriander'], 'Fry the potatoes first. Add cauliflower and spices, cover, stir as little as possible.'),
    d('Aloo paratha', 35, ['atta', 'potato'], ['curd', 'butter', 'coriander'], 'Seal spiced mash inside the dough, roll gently, cook with a little butter.'),
    d('Palak paneer', 30, ['spinach', 'paneer', 'onion'], ['tomato', 'butter'], 'Blanch and blend the spinach, simmer with fried onion, add paneer last.'),
    d('Matar paneer', 30, ['peas', 'paneer', 'tomato', 'onion'], ['coriander'], 'Cook onion and tomato until the oil separates, then add peas, water and paneer.'),
    d('Paneer bhurji', 15, ['paneer', 'onion', 'tomato'], ['capsicum', 'coriander', 'bread'], 'Crumble the paneer into a quick onion-tomato masala. Don’t overcook it.'),
    d('Bhindi fry', 20, ['okra', 'onion'], ['lemon'], 'Dry the okra well, fry uncovered, and add salt only at the end.'),
    d('Baingan bharta', 35, ['brinjal', 'onion', 'tomato'], ['peas', 'coriander'], 'Char the brinjal over a flame, peel, mash, and cook into the masala.'),
    d('Chana masala', 35, ['chickpeas', 'onion', 'tomato'], ['coriander', 'lemon'], 'Simmer cooked chickpeas in a dark onion-tomato masala and mash a few to thicken it.'),
    d('Rajma', 45, ['rajma', 'onion', 'tomato'], ['rice', 'butter', 'coriander'], 'Soak overnight, cook until soft, then simmer slowly in the masala.'),
    d('Besan chilla', 15, ['besan', 'onion'], ['tomato', 'coriander', 'spinach'], 'Whisk a pourable batter, rest it five minutes, cook like a pancake.'),
    d('Kadhi', 30, ['besan', 'curd'], ['onion', 'coriander'], 'Whisk curd and besan smooth, simmer without letting it split, temper at the end.'),
    d('Veg pulao', 30, ['rice', 'peas', 'carrot'], ['beans', 'mint', 'potato', 'curd'], 'Fry whole spices and vegetables, add soaked rice and measured water, leave it alone.'),
    d('Veg sandwich', 10, ['bread', 'cucumber', 'tomato'], ['butter', 'cheese', 'mint', 'onion'], 'Butter right to the edges so the bread stays dry. Slice everything thin.'),
    d('Chilli cheese toast', 10, ['bread', 'cheese'], ['capsicum', 'corn', 'butter'], 'Grate, pile, and grill until the edges brown.'),
    d('Veg noodles', 20, ['noodles', 'capsicum', 'carrot'], ['onion', 'soy sauce', 'tofu', 'mushroom'], 'Highest heat you have. Vegetables for two minutes, noodles for one.'),
    d('Tomato pasta', 25, ['pasta', 'tomato'], ['cheese', 'capsicum', 'mushroom', 'corn'], 'Cook the sauce while the water boils. Save a cup of pasta water to loosen it.'),
    d('Mushroom pepper fry', 15, ['mushroom', 'onion'], ['capsicum', 'coriander'], 'Let the mushrooms brown before you stir, then add lots of crushed pepper.'),
    d('Tofu stir-fry', 20, ['tofu', 'soy sauce'], ['capsicum', 'carrot', 'beans', 'peanuts'], 'Press the tofu dry, fry until golden, add sauce at the very end.'),
    d('Banana milkshake', 5, ['banana', 'milk'], ['peanuts'], 'Freeze the banana first if you can. Then you don’t need ice.'),
  ];

  function match(have, dish) {
    const missing = dish.needs.filter((i) => !have.has(i));
    const extras = dish.nice.filter((i) => have.has(i));
    const used = dish.needs.length - missing.length;
    return { dish, missing, extras, used };
  }

  // Dishes within reach: few enough things missing, quick enough, and using at least one thing you picked.
  function options(have, { maxMissing = 0, maxMins = 60 } = {}) {
    const set = new Set(have);
    return DISHES.map((x) => match(set, x))
      .filter((m) => m.missing.length <= maxMissing && m.dish.mins <= maxMins && m.used > 0)
      .sort((a, b) => a.missing.length - b.missing.length || (b.used + b.extras.length) - (a.used + a.extras.length) || a.dish.mins - b.dish.mins);
  }

  // Random, but dishes that use up more of your fridge come up more often. Never repeats the last one if it can help it.
  function spin(list, random, last) {
    const pool = list.length > 1 ? list.filter((m) => m.dish.name !== last) : list;
    if (!pool.length) return null;
    const weight = (m) => (1 + m.used + m.extras.length) / (1 + m.missing.length);
    let at = random() * pool.reduce((n, m) => n + weight(m), 0);
    for (const m of pool) { at -= weight(m); if (at < 0) return m; }
    return pool[pool.length - 1];
  }

  // The one ingredient that would open up the most new dishes.
  function bestBuy(have, opts) {
    const now = options(have, { ...opts, maxMissing: 0 }).length;
    let best = null;
    for (const item of Object.values(SHELVES).flat()) {
      if (have.includes(item)) continue;
      const gain = options([...have, item], { ...opts, maxMissing: 0 }).length - now;
      if (gain > 0 && (!best || gain > best.gain)) best = { item, gain };
    }
    return best;
  }

  const api = { SHELVES, DISHES, options, spin, bestBuy };
  if (typeof module !== 'undefined') module.exports = api; else window.Fridge = api;
})();
