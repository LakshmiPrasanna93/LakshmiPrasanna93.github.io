// Style Compass engine: a few answers in, a personal style guide out. Preferences only, never body rules.
(function () {
  const QUESTIONS = [
    { id: 'warmth', text: 'Which group of colours do you reach for?', options: [['warm', 'Rust, olive, mustard'], ['cool', 'Navy, plum, icy blue'], ['either', 'A bit of both']] },
    { id: 'depth', text: 'How strong do you like your colours?', options: [['light', 'Light and airy'], ['soft', 'Muted and dusty'], ['deep', 'Deep and rich'], ['bright', 'Clear and bright']] },
    { id: 'line', text: 'Which shapes feel like you?', options: [['sharp', 'Crisp and tailored'], ['flow', 'Soft and draped'], ['easy', 'Loose and relaxed'], ['neat', 'Small, neat, cropped']] },
    { id: 'pattern', text: 'How do you feel about pattern?', options: [['plain', 'Plain, please'], ['one', 'One patterned piece at a time'], ['lots', 'The more the better']] },
    { id: 'week', text: 'What does most of your week look like?', options: [['desk', 'Office or meetings'], ['home', 'Home and video calls'], ['move', 'On my feet all day'], ['out', 'Dinners and events']] },
    { id: 'weather', text: 'What weather do you mostly dress for?', options: [['hot', 'Hot or humid'], ['mild', 'Mild most of the year'], ['cold', 'Properly cold']] },
    { id: 'care', text: 'How much laundry effort will you really make?', options: [['none', 'Machine wash only'], ['some', 'I’ll iron sometimes'], ['full', 'Happy to steam and hand wash']] },
  ];

  const c = (name, hex) => ({ name, hex });
  const PALETTES = {
    'warm-light': { name: 'Morning market', base: [c('Oat', '#e6d8bd'), c('Camel', '#bd9160'), c('Soft brown', '#8a6748')], accent: [c('Apricot', '#f2a76d'), c('Pistachio', '#b7c68b'), c('Butter', '#f4dc8c'), c('Coral', '#ee7f68')], metal: 'Yellow gold' },
    'warm-soft': { name: 'Dry grass', base: [c('Stone', '#cfc2a8'), c('Khaki', '#978a64'), c('Cocoa', '#6b5140')], accent: [c('Clay', '#b8735a'), c('Sage', '#95a07e'), c('Old gold', '#c19c4e'), c('Dusty teal', '#5f8580')], metal: 'Brushed gold' },
    'warm-deep': { name: 'Spice drawer', base: [c('Espresso', '#3e2a20'), c('Olive', '#59592f'), c('Cream', '#f0e2c6')], accent: [c('Rust', '#a8441f'), c('Mustard', '#cf9a22'), c('Forest', '#22513c'), c('Aubergine', '#532a41')], metal: 'Antique gold' },
    'warm-bright': { name: 'Fruit stall', base: [c('Ivory', '#fbf2da'), c('Warm navy', '#24395e'), c('Tan', '#b9814c')], accent: [c('Tomato', '#e5432a'), c('Marigold', '#f6a91b'), c('Parrot green', '#3f9b3f'), c('Turquoise', '#1ba7a6')], metal: 'Polished gold' },
    'cool-light': { name: 'First frost', base: [c('Cloud', '#e4e8ee'), c('Dove grey', '#a9b0bb'), c('Slate blue', '#66788f')], accent: [c('Lavender', '#b9addb'), c('Powder blue', '#a7c8e6'), c('Rose', '#e3a6b6'), c('Mint', '#a9d8c6')], metal: 'Silver' },
    'cool-soft': { name: 'Sea mist', base: [c('Pebble', '#bdbfc2'), c('Pewter', '#777f88'), c('Ink blue', '#36465a')], accent: [c('Mauve', '#a0819a'), c('Sea green', '#6d9a92'), c('Faded denim', '#6f8fb0'), c('Dusty rose', '#bf8a94')], metal: 'Brushed silver' },
    'cool-deep': { name: 'Night train', base: [c('Midnight', '#141f3a'), c('Charcoal', '#3a3f47'), c('Pure white', '#ffffff')], accent: [c('Burgundy', '#6d1630'), c('Emerald', '#0b6b4f'), c('Plum', '#54245e'), c('Sapphire', '#1c4aa0')], metal: 'Silver or white gold' },
    'cool-bright': { name: 'Neon rain', base: [c('Black', '#000000'), c('White', '#ffffff'), c('Cobalt', '#1f3fc4')], accent: [c('Fuchsia', '#d4157d'), c('Lemon', '#f7ec4a'), c('Jade', '#00a37a'), c('Violet', '#6a35cf')], metal: 'Polished silver' },
  };

  const LINES = {
    sharp: { word: 'tailored', yes: ['Straight trousers with a pressed crease', 'Collars and clean shoulders', 'One long unbroken line of colour'], no: ['Anything that needs constant tugging', 'Frills at the neck'], top: 'crisp shirt', bottom: 'straight trousers', layer: 'blazer', dress: 'shirt dress' },
    flow: { word: 'fluid', yes: ['Wrap shapes and soft ties', 'Wide legs that move', 'Fabric that falls instead of standing'], no: ['Stiff box shapes', 'Heavy hardware'], top: 'wrap blouse', bottom: 'wide-leg trousers', layer: 'long drape jacket', dress: 'midi wrap dress' },
    easy: { word: 'relaxed', yes: ['Roomy tops with slimmer bottoms', 'Rolled sleeves and open layers', 'Pockets, always'], no: ['Tight waistbands', 'Anything you can’t sit on the floor in'], top: 'loose cotton tee', bottom: 'relaxed jeans', layer: 'overshirt', dress: 'tunic' },
    neat: { word: 'compact', yes: ['Cropped jackets and short hems', 'Ankle-length trousers', 'Small collars, small prints'], no: ['Oversized layers', 'Long trailing scarves'], top: 'fitted knit top', bottom: 'ankle trousers', layer: 'cropped jacket', dress: 'short A-line dress' },
  };
  const WEEK = {
    desk: { word: 'office-ready', counts: { top: 5, bottom: 3, layer: 2, dress: 1 }, shoes: ['Loafers', 'Low heels or smart flats'] },
    home: { word: 'camera-ready', counts: { top: 6, bottom: 3, layer: 2, dress: 0 }, shoes: ['Clean trainers', 'Slip-ons'] },
    move: { word: 'all-day', counts: { top: 6, bottom: 3, layer: 1, dress: 1 }, shoes: ['Cushioned trainers', 'Flat sandals or ankle boots'] },
    out: { word: 'evening-friendly', counts: { top: 4, bottom: 3, layer: 2, dress: 2 }, shoes: ['One dressy pair', 'Plain flats'] },
  };
  const FABRIC = {
    hot: ['Cotton', 'Linen', 'Viscose'], mild: ['Cotton', 'Denim', 'Light wool'], cold: ['Wool', 'Corduroy', 'Flannel'],
  };
  const FUSSY = { Linen: 'some', Viscose: 'some', 'Light wool': 'full', Wool: 'full' };
  const SWAP = { Linen: 'Cotton-linen blend', Viscose: 'Jersey', 'Light wool': 'Washable knit', Wool: 'Fleece-lined cotton' };
  const EFFORT = { none: 0, some: 1, full: 2 };

  function palette(a) {
    // "A bit of both" picks the side that suits the strength: muted and deep lean warm, light and bright lean cool.
    const warmth = a.warmth === 'either' ? (a.depth === 'soft' || a.depth === 'deep' ? 'warm' : 'cool') : a.warmth;
    return PALETTES[warmth + '-' + a.depth];
  }

  function fabrics(a) {
    return FABRIC[a.weather].map((f) => (FUSSY[f] && EFFORT[FUSSY[f]] > EFFORT[a.care] ? SWAP[f] : f));
  }

  function capsule(a) {
    const p = palette(a), line = LINES[a.line], n = WEEK[a.week].counts, f = fabrics(a), out = [];
    const colours = { top: [...p.accent, ...p.base], bottom: p.base, layer: [p.base[0], p.accent[2]], dress: [p.accent[0], p.accent[3]] };
    const patterned = a.pattern === 'plain' ? 0 : a.pattern === 'one' ? 2 : 4;
    let prints = 0;
    for (const kind of ['top', 'bottom', 'layer', 'dress']) {
      for (let i = 0; i < n[kind]; i++) {
        const print = (kind === 'top' || kind === 'dress') && i % 2 === 1 && prints < patterned;
        if (print) prints++;
        out.push({ kind, name: (print ? 'Patterned ' : '') + line[kind], colour: colours[kind][i % colours[kind].length], fabric: f[i % f.length] });
      }
    }
    return out;
  }

  // Tops × bottoms, each worn alone or with any layer, plus dresses the same way.
  function outfits(items) {
    const n = (k) => items.filter((i) => i.kind === k).length;
    return (n('top') * n('bottom') + n('dress')) * (1 + n('layer'));
  }

  const complete = (a) => QUESTIONS.every((q) => q.options.some(([v]) => v === a[q.id]));

  function guide(a) {
    if (!complete(a)) return null;
    const p = palette(a), line = LINES[a.line], week = WEEK[a.week], items = capsule(a);
    const depth = { light: 'light', soft: 'muted', deep: 'rich', bright: 'bright' }[a.depth];
    const cap = (s) => s[0].toUpperCase() + s.slice(1);
    return {
      motto: `${cap(line.word)}, ${depth} and ${week.word}.`,
      palette: p, yes: line.yes, no: line.no, fabrics: fabrics(a), shoes: week.shoes, items, outfits: outfits(items),
      pattern: { plain: 'Keep it plain. Let colour and fabric do the work.', one: 'One patterned piece per outfit, in colours from your palette.', lots: 'Mix patterns that share one colour and differ in size.' }[a.pattern],
    };
  }

  function rgb(hex) { return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); }
  function lab(hex) {
    const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; });
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  // How far apart two colours look. Under about 25 they sit happily in the same palette.
  function distance(a, b) { const A = lab(a), B = lab(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); }

  // Should I buy this? item: { colour, matches, price, wears, like }
  function shouldBuy(a, item) {
    const p = palette(a), all = [...p.base, ...p.accent];
    const near = all.map((x) => ({ ...x, d: distance(x.hex, item.colour) })).sort((x, y) => x.d - y.d)[0];
    const wears = Math.max(0, Number(item.wears) || 0), price = Math.max(0, Number(item.price) || 0);
    const checks = [
      { ok: near.d < 25, text: near.d < 25 ? `Colour fits: close to your ${near.name.toLowerCase()}` : `Colour is outside your palette. Nearest is ${near.name.toLowerCase()}` },
      { ok: item.matches >= 3, text: item.matches >= 3 ? `Goes with ${item.matches} things you own` : 'Goes with fewer than three things you own' },
      { ok: wears >= 30, text: wears >= 30 ? `You’d wear it about ${wears} times` : 'You’d wear it fewer than 30 times' },
      { ok: !!item.like, text: item.like ? 'You’d buy it at full price' : 'You mostly like the discount' },
    ];
    const yes = checks.filter((x) => x.ok).length;
    return { checks, perWear: wears ? price / wears : null, verdict: yes === 4 ? 'Buy it' : yes === 3 ? 'Sleep on it' : 'Leave it' };
  }

  const api = { QUESTIONS, PALETTES, LINES, palette, guide, capsule, outfits, complete, distance, shouldBuy };
  if (typeof module !== 'undefined') module.exports = api; else window.Style = api;
})();
