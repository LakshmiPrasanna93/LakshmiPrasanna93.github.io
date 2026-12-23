// Trip Packer engine: a trip in, a packing list that fits the bag out.
(function () {
  // g = rough weight of one, in grams. need: 3 must have, 2 should have, 1 nice to have.
  // qty gets the trip and the number of days between washes. when decides if it belongs on this trip.
  const I = (name, group, g, need, qty, when) => ({ name, group, g, need, qty: qty || (() => 1), when: when || (() => true) });
  const doing = (a) => (t) => t.plans.includes(a);
  const cold = (t) => t.weather === 'cold', hot = (t) => t.weather === 'hot', notHot = (t) => t.weather !== 'hot';

  const ITEMS = [
    I('ID or passport', 'Papers and money', 40, 3), I('Cards and some cash', 'Papers and money', 60, 3), I('Tickets and booking details', 'Papers and money', 20, 3),
    I('Travel insurance details', 'Papers and money', 10, 3, null, (t) => t.abroad), I('Foreign currency', 'Papers and money', 20, 2, null, (t) => t.abroad),

    I('Your medicines', 'Health', 120, 3), I('Small first-aid kit', 'Health', 150, 2), I('Sunscreen', 'Health', 110, 2, null, (t) => hot(t) || t.plans.includes('beach') || t.plans.includes('hike')),
    I('Insect repellent', 'Health', 90, 2, null, (t) => hot(t) || t.plans.includes('hike')), I('Rehydration sachets', 'Health', 30, 1, (t) => 3, (t) => hot(t) || t.plans.includes('hike')),

    I('Underwear', 'Clothes', 50, 3, (t, d) => d + 1), I('Pairs of socks', 'Clothes', 55, 3, (t, d) => (hot(t) && !t.plans.includes('hike') ? Math.ceil(d / 2) : d + 1)),
    I('Tops', 'Clothes', 170, 3, (t, d) => d), I('Trousers or skirts', 'Clothes', 480, 3, (t, d) => Math.max(1, Math.ceil(d / 3))),
    I('Sleepwear', 'Clothes', 300, 2), I('Light sweater', 'Clothes', 380, 2, null, notHot), I('Thermal set', 'Clothes', 350, 3, (t, d) => (d > 4 ? 2 : 1), cold),
    I('Gloves, hat and scarf', 'Clothes', 260, 3, null, cold), I('Sun hat', 'Clothes', 90, 2, null, hot),
    I('Light rain jacket', 'Clothes', 320, 3, null, (t) => t.rain), I('Folding umbrella', 'Clothes', 280, 1, null, (t) => t.rain),

    I('Work outfits', 'For your plans', 650, 3, (t, d) => Math.min(3, Math.max(1, Math.ceil(d / 2))), doing('work')), I('Laptop and charger', 'For your plans', 1800, 3, null, doing('work')),
    I('Swimwear', 'For your plans', 180, 3, (t, d) => (d > 3 ? 2 : 1), doing('beach')), I('Quick-dry towel', 'For your plans', 250, 2, null, doing('beach')), I('Flip-flops', 'For your plans', 350, 2, null, doing('beach')),
    I('Day pack', 'For your plans', 400, 2, null, doing('hike')), I('Head torch', 'For your plans', 90, 2, null, doing('hike')),
    I('Party outfit', 'For your plans', 550, 3, null, doing('party')), I('Dress shoes', 'For your plans', 750, 2, null, doing('party')), I('Gift', 'For your plans', 500, 2, null, doing('party')),

    I('Toothbrush and toothpaste', 'Washbag', 90, 3), I('Deodorant', 'Washbag', 70, 2), I('Soap and shampoo, travel size', 'Washbag', 200, 2), I('Comb or brush', 'Washbag', 60, 2), I('Laundry soap strips', 'Washbag', 30, 2, null, (t) => t.laundry && t.nights > 4),

    I('Phone charger', 'Tech and extras', 90, 3), I('Power bank', 'Tech and extras', 350, 2), I('Plug adapter', 'Tech and extras', 120, 3, null, (t) => t.abroad), I('Headphones', 'Tech and extras', 60, 2),
    I('Refillable bottle', 'Tech and extras', 180, 2), I('Book', 'Tech and extras', 300, 1), I('Snacks', 'Tech and extras', 250, 1), I('Eye mask and earplugs', 'Tech and extras', 40, 1), I('Spare tote bag', 'Tech and extras', 70, 1),
  ];
  // Worn on the way, so it never counts towards the bag.
  const WORN = [
    ['One full outfit', () => true], ['Comfortable shoes', (t) => !t.plans.includes('hike')], ['Hiking boots', doing('hike')], ['Heavy coat', cold],
  ];
  const GROUPS = ['Papers and money', 'Health', 'Clothes', 'For your plans', 'Washbag', 'Tech and extras'];

  const weigh = (list) => list.reduce((n, i) => n + i.g * i.count, 0);

  function build(t, days) {
    return ITEMS.filter((i) => i.when(t)).map((i) => ({ name: i.name, group: i.group, g: i.g, need: i.need, count: i.qty(t, days) }));
  }

  // trip: { nights, weather, rain, abroad, laundry, plans: [], limitKg, bagKg }
  function pack(input) {
    const t = { plans: [], weather: 'mild', limitKg: 7, bagKg: 2, ...input };
    t.nights = Math.max(1, Math.min(60, Math.round(Number(t.nights) || 1)));
    const room = Math.max(0, (t.limitKg - t.bagKg) * 1000);
    // Nobody packs for more than a week: past that you wash, whether you planned to or not.
    let days = Math.min(t.nights, t.laundry ? 4 : 7);
    const steps = [];
    if (t.nights > days) steps.push(`Packs clothes for ${days} days, so plan a wash about every ${days} days.`);

    let list = build(t, days);
    const cut = [];
    // Over the limit? Nice-to-haves go first, heaviest first.
    const drop = (need) => {
      for (const i of list.filter((x) => x.need === need).sort((a, b) => b.g * b.count - a.g * a.count)) {
        if (weigh(list) <= room) return;
        list = list.filter((x) => x !== i);
        cut.push(i.name);
      }
    };
    drop(1);
    // Then fewer clothes and more washing, down to three days' worth.
    if (weigh(list) > room && days > 3) {
      const was = days;
      while (weigh(list) > room && days > 3) {
        days--;
        const fresh = new Map(build(t, days).map((i) => [i.name, i.count]));
        list = list.map((i) => ({ ...i, count: fresh.get(i.name) }));
      }
      steps.push(`Cut clothes from ${was} days’ worth to ${days}. You’ll need to wash every ${days} days.`);
    }
    drop(2);

    const grams = weigh(list);
    return {
      groups: GROUPS.map((name) => ({ name, items: list.filter((i) => i.group === name) })).filter((g) => g.items.length),
      worn: WORN.filter(([, when]) => when(t)).map(([name]) => name),
      cut, steps, days, grams, total: grams + t.bagKg * 1000, limit: t.limitKg * 1000,
      fits: grams <= room,
    };
  }

  // Name the pieces to take from a capsule wardrobe (Style Compass items: kind, name, colour, fabric).
  // Weights and counts stay as packed. If the wardrobe is short, some pieces are worn more than once.
  function fromWardrobe(p, items) {
    const take = (kind, listed) => {
      const line = p.groups.flatMap((g) => g.items).find((i) => i.name === listed);
      const own = items.filter((i) => i.kind === kind), need = line ? line.count : 0;
      return { listed, need, pieces: own.slice(0, need).map((i) => `${i.colour.name} ${i.name.toLowerCase()}`) };
    };
    const picks = [take('top', 'Tops'), take('bottom', 'Trousers or skirts'), take('layer', 'Light sweater')].filter((x) => x.pieces.length);
    const n = (listed) => (picks.find((x) => x.listed === listed) || { pieces: [] }).pieces.length;
    return { picks, outfits: n('Tops') * n('Trousers or skirts') * (1 + n('Light sweater')) };
  }

  function asText(p) {
    const out = [];
    for (const g of p.groups) out.push(g.name, ...g.items.map((i) => `[ ] ${i.name}${i.count > 1 ? ' × ' + i.count : ''}`), '');
    out.push('Wear on the way', ...p.worn.map((w) => `[ ] ${w}`));
    return out.join('\n');
  }

  const api = { pack, fromWardrobe, asText, ITEMS };
  if (typeof module !== 'undefined') module.exports = api; else window.Packer = api;
})();
