export const CROPS = {
  carrot:      { id: 'carrot',      name: 'Carrot',      emoji: '🥕', rarity: 'Common',    cost: 10,    baseValue: 22,     baseKg: 0.25, growSec: 25,  multi: false, stockChance: 1.0 },
  strawberry:  { id: 'strawberry',  name: 'Strawberry',  emoji: '🍓', rarity: 'Common',    cost: 35,    baseValue: 50,     baseKg: 0.35, growSec: 35,  multi: true,  harvests: 3, stockChance: 1.0 },
  blueberry:   { id: 'blueberry',   name: 'Blueberry',   emoji: '🫐', rarity: 'Uncommon',  cost: 80,    baseValue: 115,    baseKg: 0.30, growSec: 45,  multi: true,  harvests: 3, stockChance: 0.9 },
  tomato:      { id: 'tomato',      name: 'Tomato',      emoji: '🍅', rarity: 'Uncommon',  cost: 150,   baseValue: 225,    baseKg: 0.85, growSec: 60,  multi: true,  harvests: 3, stockChance: 0.85 },
  corn:        { id: 'corn',        name: 'Corn',        emoji: '🌽', rarity: 'Rare',      cost: 320,   baseValue: 500,    baseKg: 2.10, growSec: 90,  multi: false, stockChance: 0.75 },
  bamboo:      { id: 'bamboo',      name: 'Bamboo',      emoji: '🎋', rarity: 'Rare',      cost: 600,   baseValue: 950,    baseKg: 4.50, growSec: 120, multi: false, stockChance: 0.7 },
  apple:       { id: 'apple',       name: 'Apple',       emoji: '🍎', rarity: 'Rare',      cost: 1200,  baseValue: 1850,   baseKg: 1.50, growSec: 150, multi: true,  harvests: 3, stockChance: 0.65 },
  watermelon:  { id: 'watermelon',  name: 'Watermelon',  emoji: '🍉', rarity: 'Legendary', cost: 2500,  baseValue: 3900,   baseKg: 9.00, growSec: 180, multi: false, stockChance: 0.55 },
  pumpkin:     { id: 'pumpkin',     name: 'Pumpkin',     emoji: '🎃', rarity: 'Legendary', cost: 4200,  baseValue: 6700,   baseKg: 12.0, growSec: 210, multi: false, stockChance: 0.5 },
  grape:       { id: 'grape',       name: 'Grape',       emoji: '🍇', rarity: 'Mythical',  cost: 8500,  baseValue: 13800,  baseKg: 3.20, growSec: 240, multi: true,  harvests: 3, stockChance: 0.42 },
  mango:       { id: 'mango',       name: 'Mango',       emoji: '🥭', rarity: 'Mythical',  cost: 15000, baseValue: 24500,  baseKg: 2.80, growSec: 270, multi: true,  harvests: 3, stockChance: 0.35 },
  dragonfruit: { id: 'dragonfruit', name: 'Dragonfruit', emoji: '🐉', rarity: 'Divine',    cost: 35000, baseValue: 59000,  baseKg: 6.50, growSec: 330, multi: false, stockChance: 0.25 },
  celestial:   { id: 'celestial',   name: 'Beanstalk',   emoji: '🌟', rarity: 'Prismatic', cost: 90000, baseValue: 165000, baseKg: 10.0, growSec: 420, multi: false, stockChance: 0.18 },
};

export const CROP_LIST = Object.values(CROPS);

export const VARIANTS = {
  normal:  { id: 'normal',  label: 'Normal',  emoji: '',   mult: 1 },
  gold:    { id: 'gold',    label: 'Gold',    emoji: '🟨', mult: 20 },
  rainbow: { id: 'rainbow', label: 'Rainbow', emoji: '🌈', mult: 50 },
};

export const MUTATIONS = {
  wet:         { id: 'wet',         label: 'Wet',         emoji: '💧', mult: 2 },
  chilled:     { id: 'chilled',     label: 'Chilled',     emoji: '🧊', mult: 2 },
  windstruck:  { id: 'windstruck',  label: 'Windstruck',  emoji: '💨', mult: 2 },
  moonlit:     { id: 'moonlit',     label: 'Moonlit',     emoji: '🌙', mult: 2 },
  bloodlit:    { id: 'bloodlit',    label: 'Bloodlit',    emoji: '🩸', mult: 4 },
  honeyglazed: { id: 'honeyglazed', label: 'HoneyGlazed', emoji: '🍯', mult: 5 },
  plasma:      { id: 'plasma',      label: 'Plasma',      emoji: '🟣', mult: 5 },
  frozen:      { id: 'frozen',      label: 'Frozen',      emoji: '❄️', mult: 10 },
  shocked:     { id: 'shocked',     label: 'Shocked',     emoji: '⚡', mult: 50 },
  celestial:   { id: 'celestial',   label: 'Celestial',   emoji: '✨', mult: 60 },
  voidtouched: { id: 'voidtouched', label: 'Voidtouched', emoji: '🕳️', mult: 75 },
  disco:       { id: 'disco',       label: 'Disco',       emoji: '🪩', mult: 100 },
};

export const WEATHER_CYCLE_MS = 6 * 60 * 1000;
export const SHOP_CYCLE_MS = 5 * 60 * 1000;

export const WEATHERS = [
  { id: 'clear',   name: 'Sunny',         emoji: '☀️', weight: 28, speedBonus: 0,    chances: [] },
  { id: 'rain',    name: 'Rain',          emoji: '🌧️', weight: 22, speedBonus: 0.25, chances: [['wet', 0.45]] },
  { id: 'windy',   name: 'Windy',         emoji: '💨', weight: 14, speedBonus: 0.1,  chances: [['windstruck', 0.35]] },
  { id: 'frost',   name: 'Frost',         emoji: '❄️', weight: 11, speedBonus: 0,    chances: [['chilled', 0.4]] },
  { id: 'night',   name: 'Night',         emoji: '🌙', weight: 11, speedBonus: 0,    chances: [['moonlit', 0.32]] },
  { id: 'storm',   name: 'Thunderstorm',  emoji: '⛈️', weight: 7,  speedBonus: 0.3,  chances: [['wet', 0.45], ['shocked', 0.08]] },
  { id: 'blood',   name: 'Blood Moon',    emoji: '🩸', weight: 4,  speedBonus: 0.15, chances: [['bloodlit', 0.28], ['voidtouched', 0.025]] },
  { id: 'meteor',  name: 'Meteor Shower', emoji: '🌌', weight: 2,  speedBonus: 0.1,  chances: [['celestial', 0.1], ['plasma', 0.14]] },
  { id: 'disco',   name: 'Disco Party',   emoji: '🪩', weight: 1,  speedBonus: 0.2,  chances: [['disco', 0.07], ['honeyglazed', 0.2]] },
];

export const GEAR_SHOP = {
  wateringcan: { id: 'wateringcan', name: 'Watering Can', emoji: '💧', cost: 250,  desc: 'Speeds up all growing plots by 35%.' },
  sprinkler:   { id: 'sprinkler',   name: 'Sprinkler',    emoji: '💦', cost: 1200, desc: 'Boosts weight & Gold/Rainbow luck on current plots.' },
};

export const PET_SPECIES = [
  { id: 'puppy',   name: 'Puppy',   emoji: '🐶', rarity: 'Common',    weight: 28, hp: 95,  atk: 14, def: 10, spd: 11, perk: '+8% fruit sell value',              valueBonus: 0.08, weightBonus: 0,    speedBonus: 0,    mutBonus: 0,    variantBonus: 0 },
  { id: 'bunny',   name: 'Bunny',   emoji: '🐰', rarity: 'Common',    weight: 26, hp: 85,  atk: 12, def: 8,  spd: 16, perk: '+10% faster crop growth',           valueBonus: 0,    weightBonus: 0,    speedBonus: 0.10, mutBonus: 0,    variantBonus: 0 },
  { id: 'cat',     name: 'Cat',     emoji: '🐱', rarity: 'Uncommon',  weight: 18, hp: 95,  atk: 16, def: 10, spd: 15, perk: '+12% bigger crop weight',           valueBonus: 0,    weightBonus: 0.12, speedBonus: 0,    mutBonus: 0,    variantBonus: 0 },
  { id: 'fox',     name: 'Fox',     emoji: '🦊', rarity: 'Rare',      weight: 10, hp: 105, atk: 20, def: 11, spd: 17, perk: '+15% mutation chance',              valueBonus: 0,    weightBonus: 0,    speedBonus: 0,    mutBonus: 0.15, variantBonus: 0 },
  { id: 'owl',     name: 'Owl',     emoji: '🦉', rarity: 'Rare',      weight: 8,  hp: 100, atk: 18, def: 13, spd: 16, perk: '+15% crop growth & pet XP',         valueBonus: 0,    weightBonus: 0,    speedBonus: 0.15, mutBonus: 0,    variantBonus: 0 },
  { id: 'panda',   name: 'Panda',   emoji: '🐼', rarity: 'Legendary', weight: 4,  hp: 140, atk: 22, def: 18, spd: 11, perk: '+18% fruit weight & value',         valueBonus: 0.18, weightBonus: 0.18, speedBonus: 0,    mutBonus: 0,    variantBonus: 0 },
  { id: 'peacock', name: 'Peacock', emoji: '🦚', rarity: 'Legendary', weight: 3,  hp: 120, atk: 24, def: 14, spd: 18, perk: '+22% Gold/Rainbow chance',          valueBonus: 0.05, weightBonus: 0,    speedBonus: 0,    mutBonus: 0.08, variantBonus: 0.22 },
  { id: 'dragon',  name: 'Dragon',  emoji: '🐉', rarity: 'Mythical',  weight: 1.5, hp: 160, atk: 32, def: 20, spd: 17, perk: '+25% mutation chance & huge ATK',  valueBonus: 0.10, weightBonus: 0.08, speedBonus: 0,    mutBonus: 0.25, variantBonus: 0.10 },
  { id: 'unicorn', name: 'Unicorn', emoji: '🦄', rarity: 'Mythical',  weight: 1.0, hp: 150, atk: 27, def: 19, spd: 22, perk: '+25% Rainbow/weight luck',         valueBonus: 0.12, weightBonus: 0.25, speedBonus: 0.10, mutBonus: 0.10, variantBonus: 0.25 },
  { id: 'kitsune', name: 'Kitsune', emoji: '✨', rarity: 'Divine',    weight: 0.5, hp: 185, atk: 36, def: 22, spd: 24, perk: '+35% value, weight & mut luck',    valueBonus: 0.35, weightBonus: 0.25, speedBonus: 0.15, mutBonus: 0.35, variantBonus: 0.30 },
];

export const PET_SPECIES_BY_ID = Object.fromEntries(PET_SPECIES.map((p) => [p.id, p]));

export const RARITY_ORDER = ['Common', 'Uncommon', 'Rare', 'Legendary', 'Mythical', 'Divine', 'Prismatic'];

function seededRand(seed) {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function getCurrentWeather(now = Date.now()) {
  const bucket = Math.floor(now / WEATHER_CYCLE_MS);
  const totalWeight = WEATHERS.reduce((sum, w) => sum + w.weight, 0);
  let roll = seededRand(bucket * 7919) * totalWeight;
  let picked = WEATHERS[0];
  for (const w of WEATHERS) {
    roll -= w.weight;
    if (roll <= 0) {
      picked = w;
      break;
    }
  }
  const endsAt = (bucket + 1) * WEATHER_CYCLE_MS;
  return { ...picked, endsAt, remainingSec: Math.max(0, Math.ceil((endsAt - now) / 1000)) };
}

export function getCurrentSeedStock(now = Date.now()) {
  const bucket = Math.floor(now / SHOP_CYCLE_MS);
  const stock = [];
  CROP_LIST.forEach((crop, idx) => {
    const r = seededRand(bucket * 104729 + idx * 3571);
    const inStock = r <= crop.stockChance;
    const qty = inStock ? Math.max(1, Math.floor((1 - r / Math.max(crop.stockChance, 0.1)) * 12) + 2) : 0;
    stock.push({ ...crop, inStock, stockQty: qty });
  });
  const endsAt = (bucket + 1) * SHOP_CYCLE_MS;
  return { stock, endsAt, remainingSec: Math.max(0, Math.ceil((endsAt - now) / 1000)) };
}

export function rollWeight(baseKg, { sprinkled = false, petWeightBonus = 0 } = {}) {
  const luck = (sprinkled ? 1.35 : 1) * (1 + Math.max(0, petWeightBonus));
  const r = Math.random();
  let mult = 0.8 + Math.random() * 0.55; // Normal 0.8x - 1.35x
  if (r > 0.992) mult = 4.2 + Math.random() * 3.8; // Titanic
  else if (r > 0.96) mult = 2.4 + Math.random() * 1.6; // Giant
  else if (r > 0.86) mult = 1.5 + Math.random() * 0.9; // Huge
  else if (r > 0.65) mult = 1.2 + Math.random() * 0.35; // Big
  mult *= luck;
  const weightKg = Number(Math.max(0.05, baseKg * mult).toFixed(2));
  let sizeLabel = 'Normal';
  if (mult >= 4.0) sizeLabel = 'TITANIC';
  else if (mult >= 2.3) sizeLabel = 'GIANT';
  else if (mult >= 1.55) sizeLabel = 'Huge';
  else if (mult >= 1.22) sizeLabel = 'Big';
  return { weightKg, sizeLabel, mult };
}

export function rollVariant({ sprinkled = false, petVariantBonus = 0 } = {}) {
  const boost = (sprinkled ? 2.2 : 1) * (1 + Math.max(0, petVariantBonus));
  const r = Math.random();
  if (r < 0.012 * boost) return 'rainbow';
  if (r < 0.065 * boost) return 'gold';
  return 'normal';
}

export function applyWeatherMutations(existingMutations = [], weather, { petMutBonus = 0 } = {}) {
  const set = new Set(Array.isArray(existingMutations) ? existingMutations : []);
  const added = [];
  const boost = 1 + Math.max(0, petMutBonus);
  for (const [mutId, baseChance] of weather?.chances || []) {
    if (set.has(mutId)) continue;
    if (Math.random() < Math.min(0.85, baseChance * boost)) {
      set.add(mutId);
      added.push(mutId);
    }
  }
  // Roblox Grow a Garden combo rule: Wet + Chilled = Frozen (x10)
  if (set.has('wet') && set.has('chilled')) {
    set.delete('wet');
    set.delete('chilled');
    if (!set.has('frozen')) {
      set.add('frozen');
      added.push('frozen');
    }
  }
  return { mutations: [...set], added };
}

export function calculateFruitMultiplier(variant = 'normal', mutations = []) {
  const variantMult = VARIANTS[variant]?.mult || 1;
  let mutSum = 0;
  for (const m of mutations || []) {
    const info = MUTATIONS[m];
    if (info) mutSum += info.mult - 1;
  }
  const mutMult = 1 + mutSum;
  return { variantMult, mutMult, totalMult: variantMult * mutMult };
}

export function calculateFruitValue(cropId, weightKg, variant = 'normal', mutations = [], { petValueBonus = 0 } = {}) {
  const crop = CROPS[cropId];
  if (!crop) return 10;
  const ratio = Math.max(0.2, Number(weightKg) / Math.max(0.05, crop.baseKg));
  const weightScale = Math.pow(ratio, 1.35);
  const { totalMult } = calculateFruitMultiplier(variant, mutations);
  const raw = crop.baseValue * weightScale * totalMult * (1 + Math.max(0, petValueBonus));
  return Math.max(1, Math.round(raw));
}

export function formatFruitTag(variant = 'normal', mutations = []) {
  const parts = [];
  if (variant && variant !== 'normal' && VARIANTS[variant]) {
    const v = VARIANTS[variant];
    parts.push(`${v.emoji}${v.label}`);
  }
  for (const m of mutations || []) {
    const info = MUTATIONS[m];
    if (info) parts.push(`${info.emoji}${info.label}`);
  }
  return parts.length ? `[${parts.join(', ')}]` : '';
}

export function rollPetSpecies() {
  const total = PET_SPECIES.reduce((s, p) => s + p.weight, 0);
  let r = Math.random() * total;
  for (const s of PET_SPECIES) {
    r -= s.weight;
    if (r <= 0) return s;
  }
  return PET_SPECIES[0];
}

export function getPetPower(pet) {
  if (!pet) return 0;
  const bondFactor = 1 + ((pet.bond || 0) / 100) * 0.25;
  return Math.round((pet.hp * 0.6 + pet.atk * 3.2 + pet.def * 2.4 + pet.spd * 2.1 + pet.level * 12) * bondFactor);
}

export function getPetXpNeeded(level) {
  return Math.floor(80 * Math.pow(Math.max(1, level), 1.35));
}

export function getPetUpgradeCost(currentUpgradeCount = 0) {
  return Math.round(180 * Math.pow(1.45, Math.max(0, currentUpgradeCount)));
}

export function getPetPerks(pet) {
  if (!pet) return { valueBonus: 0, weightBonus: 0, speedBonus: 0, mutBonus: 0, variantBonus: 0 };
  const base = PET_SPECIES_BY_ID[pet.speciesId] || PET_SPECIES[0];
  const lvlScale = 1 + Math.min(0.8, (Math.max(1, pet.level) - 1) * 0.04);
  return {
    valueBonus: Number((base.valueBonus * lvlScale).toFixed(3)),
    weightBonus: Number((base.weightBonus * lvlScale).toFixed(3)),
    speedBonus: Number((base.speedBonus * lvlScale).toFixed(3)),
    mutBonus: Number((base.mutBonus * lvlScale).toFixed(3)),
    variantBonus: Number((base.variantBonus * lvlScale).toFixed(3)),
  };
}

export function getPlotUpgradeCost(currentMaxPlots = 6) {
  if (currentMaxPlots >= 12) return null;
  return Math.round(1000 * Math.pow(2.1, Math.max(0, currentMaxPlots - 6)));
}
