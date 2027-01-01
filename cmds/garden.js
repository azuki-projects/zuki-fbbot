import {
  CROPS,
  CROP_LIST,
  VARIANTS,
  MUTATIONS,
  GEAR_SHOP,
  getCurrentWeather,
  getCurrentSeedStock,
  rollWeight,
  rollVariant,
  applyWeatherMutations,
  calculateFruitMultiplier,
  calculateFruitValue,
  formatFruitTag,
  getPetPerks,
  getPetXpNeeded,
  getPlotUpgradeCost,
} from '../data/garden.js';
import { getOrCreateGarden, saveGarden, getOrCreateUser, saveUser, listGardens } from '../utils/db.js';
import { formatMoney, formatDuration, renderProgressBar } from '../utils/economy.js';
import { resolveTargetUid, getStrictUserName } from '../utils/users.js';
import { buildCard, ARROWS, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const GEAR_LIST = Object.values(GEAR_SHOP);

function formatWeight(kg) {
  return `${Number(kg || 0).toFixed(2)}kg`;
}

function sizePrefix(label) {
  if (!label || label === 'Normal') return '';
  return `${label} `;
}

function resolveCropByIdOrNumber(token) {
  const raw = String(token || '').trim().toLowerCase();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const idx = parseInt(raw, 10) - 1;
    return CROP_LIST[idx] || null;
  }
  return CROPS[raw] || CROP_LIST.find((c) => c.name.toLowerCase() === raw) || null;
}

function resolveGearByIdOrNumber(token) {
  const raw = String(token || '').trim().toLowerCase();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const idx = parseInt(raw, 10) - 1;
    return GEAR_LIST[idx] || null;
  }
  return GEAR_SHOP[raw] || GEAR_LIST.find((g) => g.name.toLowerCase().replace(/\s+/g, '') === raw) || null;
}

function extractFruitId(args, targetUid = '') {
  for (const raw of args) {
    const clean = String(raw || '').trim();
    if (!/^\d+$/.test(clean)) continue;
    if (targetUid && clean === String(targetUid)) continue;
    if (clean.length >= 10) continue; // skip Facebook UIDs
    const n = parseInt(clean, 10);
    if (n > 0) return n;
  }
  return NaN;
}

function getPlotGrowth(plot, now = Date.now()) {
  const total = Math.max(1000, (plot.readyAt || now) - (plot.plantedAt || now));
  const elapsed = Math.max(0, now - (plot.plantedAt || now));
  const ready = now >= (plot.readyAt || 0);
  const pct = ready ? 100 : Math.min(99, Math.round((elapsed / total) * 100));
  const remMs = Math.max(0, (plot.readyAt || 0) - now);
  return { ready, pct, remMs };
}

function findNextFreeSlot(plots, maxPlots) {
  const used = new Set(plots.map((p) => p.slot));
  for (let i = 1; i <= maxPlots; i += 1) {
    if (!used.has(i)) return i;
  }
  return null;
}

function applyLevelToPet(pet, xpGain) {
  let xp = (pet.xp || 0) + Math.max(0, Math.floor(xpGain));
  let level = Math.max(1, pet.level || 1);
  let hp = pet.hp || 100;
  let atk = pet.atk || 15;
  let def = pet.def || 10;
  let spd = pet.spd || 10;
  let leveled = false;
  while (xp >= getPetXpNeeded(level)) {
    xp -= getPetXpNeeded(level);
    level += 1;
    hp += 12;
    atk += 3;
    def += 2;
    spd += 2;
    leveled = true;
  }
  return { ...pet, xp, level, hp, atk, def, spd, leveled };
}

function renderGardenView(garden, user, p) {
  const now = Date.now();
  const weather = getCurrentWeather(now);
  const plots = [...(garden.plots || [])].sort((a, b) => a.slot - b.slot);

  const body = [
    `${weather.emoji} ${toSmallCaps('weather')}: ${toSansBold(weather.name.toUpperCase())} (${formatDuration(weather.remainingSec * 1000)})`,
    `${SYMBOLS.money} ${toSmallCaps('balance')}: ${toSansBold(formatMoney(user.balance || 0))} · ${toSmallCaps('plots')}: ${toSansBold(`${plots.length}/${garden.maxPlots}`)}`,
  ];

  if (garden.pet) {
    body.push(`${garden.pet.emoji} ${toSmallCaps('pet')}: ${toSansBold(garden.pet.name)} (Lv.${garden.pet.level})`);
  }

  if (plots.length === 0) {
    body.push('', `${toSansBold('EMPTY GARDEN!')}`, `Reply "shop" to buy seeds or "seeds" to view yours.`);
  } else {
    body.push('');
    for (const plot of plots) {
      const crop = CROPS[plot.cropId];
      if (!crop) continue;
      const g = getPlotGrowth(plot, now);
      const tag = formatFruitTag(plot.variant, plot.mutations);
      const status = g.ready ? `${SYMBOLS.check} ${toSansBold('READY')}` : `${g.pct}% (${formatDuration(g.remMs)})`;
      body.push(
        `#${plot.slot} ${crop.emoji} ${toSansBold(`${sizePrefix(plot.sizeLabel)}${crop.name}`)} ${formatWeight(plot.weightKg)}${tag ? ' ' + tag : ''}\n   ${renderProgressBar(g.pct, 100, 8)} ${status}`
      );
    }
  }

  const readyCount = plots.filter((pl) => now >= pl.readyAt).length;
  const crateCount = (garden.crate || []).length;
  const nextHints = readyCount > 0
    ? `Reply: harvest · water · shop · bag (${crateCount}) · help`
    : `Reply: shop · seeds · water · sprinkle · bag (${crateCount}) · help`;

  return buildCard({
    title: `🌱 ${toSansBold('YOUR GARDEN')}`,
    body,
    footer: nextHints,
  });
}

function renderHelp(p) {
  return buildCard({
    title: `🌱 ${toSansBold('GROW A GARDEN')}`,
    subtitle: 'Weight · Variants · Weather Mutations · Easy Replies',
    body: [
      `${p}garden — View plots & weather`,
      `${p}garden shop — Numbered seed shop (1–${CROP_LIST.length})`,
      `${p}garden buy <#|seed> [qty] — Buy seeds (e.g. buy 2 5)`,
      `${p}garden seeds — Owned seeds (numbered) & gear`,
      `${p}garden plant <#|seed> [qty] — Plant seeds`,
      `${p}garden water — Water & speed up plots`,
      `${p}garden sprinkle — Boost weight & Gold/Rainbow luck`,
      `${p}garden harvest [all|plot#] — Harvest ready crops`,
      `${p}garden bag — Harvested crate with fruit IDs`,
      `${p}garden sell <all|id#> — Sell fruits`,
      `${p}garden fav <id#> — Lock/unlock a fruit`,
      `${p}garden gift <id#> — Reply to someone (or @user <id#>)`,
      `${p}garden feed <id#> — Feed fruit to your pet`,
      `${p}garden gear / buygear <#|item> [qty] — Gear shop`,
      `${p}garden upgrade — Expand max plot slots`,
      `${p}garden weather — Weather & mutation odds`,
      `${p}garden muts — Variants & mutations list`,
      `${p}garden remove <plot#> — Clear a plot`,
      `${p}garden lb — Top gardeners leaderboard`,
    ],
    footer: `Reply: shop · seeds · garden · bag · gear · weather · muts`,
  });
}

async function handleGardenAction({ api, event, args, user, displayPrefix, reply, registerReply, replyMode = '' }) {
  const p = displayPrefix || '';
  const sub = (args[0] || 'view').toLowerCase();
  const now = Date.now();
  const garden = await getOrCreateGarden(user.uid);
  const weather = getCurrentWeather(now);
  const perks = getPetPerks(garden.pet);

  const sendCard = async (text, mode = 'menu') => {
    const sent = await reply(text);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'garden',
        mode,
        ownerUid: String(user.uid),
        threadID: String(event.threadID),
      });
    }
    return sent;
  };

  // Help
  if (sub === 'help' || sub === 'cmds') {
    return sendCard(renderHelp(p), 'help');
  }

  // View garden
  if (sub === 'view' || sub === 'plots' || sub === 'my' || sub === 'garden') {
    return sendCard(renderGardenView(garden, user, p), 'view');
  }

  // Weather
  if (sub === 'weather' || sub === 'w') {
    const chances = weather.chances.length
      ? weather.chances.map(([m, c]) => `${MUTATIONS[m].emoji} ${toSansBold(MUTATIONS[m].label)} (${Math.round(c * 100)}% base)`).join('\n')
      : 'No special weather mutations right now.';
    return sendCard(
      buildCard({
        title: `${weather.emoji} ${toSansBold('WEATHER: ' + weather.name.toUpperCase())}`,
        body: [
          `Next weather in: ${toSansBold(formatDuration(weather.remainingSec * 1000))}`,
          `Growth speed bonus: ${toSansBold(`+${Math.round(weather.speedBonus * 100)}%`)}`,
          '',
          chances,
        ],
        footer: `Reply: garden · shop · harvest · muts`,
      }),
      'weather'
    );
  }

  // Mutations & Variants reference
  if (sub === 'muts' || sub === 'mutations' || sub === 'mut') {
    const varLines = Object.values(VARIANTS)
      .filter((v) => v.id !== 'normal')
      .map((v) => `${v.emoji} ${toSansBold(v.label)}: ×${v.mult}`);
    const mutLines = Object.values(MUTATIONS).map((m) => `${m.emoji} ${m.label}: ×${m.mult}`);
    return sendCard(
      buildCard({
        title: `✨ ${toSansBold('VARIANTS & MUTATIONS')}`,
        body: [
          `${toSansBold('VARIANTS (pick 1):')} ${varLines.join(' · ')}`,
          '',
          `${toSansBold('MUTATIONS (stackable):')}`,
          mutLines.slice(0, 6).join(' · '),
          mutLines.slice(6).join(' · '),
          '',
          `Combo: 💧Wet + 🧊Chilled = ${toSansBold('❄️ Frozen (×10)')}`,
        ],
        footer: `Reply: weather · shop · garden · bag`,
      }),
      'muts'
    );
  }

  // Numbered Seed Shop (1, 2, 3...) with big bold OUT OF STOCK
  if (sub === 'shop' || sub === 'store') {
    const { stock, remainingSec } = getCurrentSeedStock(now);
    const lines = stock.map((s, idx) => {
      const num = idx + 1;
      const multiTag = s.multi ? ' ♻' : '';
      const stockBadge = s.inStock
        ? `${toSansBold(`STOCK: ×${s.stockQty}`)}`
        : toSansBold('OUT OF STOCK');
      return `${toSansBold(`${num}.`)} ${s.emoji} ${toSansBold(s.name.toUpperCase())}${multiTag}\n   ${formatMoney(s.cost)} · ${s.rarity} · ${stockBadge}`;
    });
    return sendCard(
      buildCard({
        title: `🛒 ${toSansBold('SEED SHOP')}`,
        subtitle: `Restocks in ${formatDuration(remainingSec * 1000)} · Bal: ${toSansBold(formatMoney(user.balance || 0))}`,
        body: lines,
        footer: `Reply: buy <#> [qty] (ex: buy 2 5 or just 2 5) · seeds · garden`,
      }),
      'shop'
    );
  }

  // Buy seeds by number (1, 2, 3...) or name
  if (sub === 'buy' || (replyMode === 'shop' && /^\d+$/.test(sub))) {
    const isShorthand = replyMode === 'shop' && /^\d+$/.test(sub);
    const token = isShorthand ? args[0] : args[1];
    const qtyRaw = isShorthand ? args[1] : args[2];
    const crop = resolveCropByIdOrNumber(token);
    const qty = Math.max(1, Math.min(20, Math.floor(Number(qtyRaw) || 1)));
    if (!crop) {
      return sendCard(`${SYMBOLS.warn} Usage: buy <#> [qty] (ex: ${toSansBold('buy 2 5')})\nReply: shop · seeds · garden`, 'shop');
    }
    const { stock } = getCurrentSeedStock(now);
    const item = stock.find((s) => s.id === crop.id);
    if (!item || !item.inStock) {
      return sendCard(
        `${SYMBOLS.warn} ${crop.emoji} ${toSansBold(crop.name.toUpperCase())} is ${toSansBold('OUT OF STOCK')}!\nReply: shop (pick another #) · garden`,
        'shop'
      );
    }
    if (qty > item.stockQty) {
      return sendCard(
        `${SYMBOLS.warn} Only ${toSansBold(`×${item.stockQty}`)} ${item.name} seeds left in stock.\nReply: buy ${CROP_LIST.findIndex((c) => c.id === crop.id) + 1} ${item.stockQty} · shop`,
        'shop'
      );
    }
    const totalCost = item.cost * qty;
    if ((user.balance || 0) < totalCost) {
      return sendCard(
        `${SYMBOLS.cross} Need ${toSansBold(formatMoney(totalCost))} (you have ${formatMoney(user.balance || 0)}).\nReply: shop · bag · sell all`,
        'shop'
      );
    }
    const seeds = { ...(garden.seeds || {}) };
    seeds[crop.id] = (seeds[crop.id] || 0) + qty;
    const newBal = (user.balance || 0) - totalCost;
    await Promise.all([
      saveUser(user.uid, { balance: newBal }),
      saveGarden(user.uid, { seeds }),
    ]);
    const shopNum = CROP_LIST.findIndex((c) => c.id === crop.id) + 1;
    return sendCard(
      buildCard({
        title: `${SYMBOLS.check} ${toSansBold('SEED PURCHASED')}`,
        body: [
          `Bought: ${toSansBold(`${qty}× ${item.emoji} ${item.name}`)} (#${shopNum})`,
          `Spent: ${formatMoney(totalCost)} · Balance: ${toSansBold(formatMoney(newBal))}`,
        ],
        footer: `Reply: plant ${shopNum} ${qty} · shop · seeds · garden`,
      }),
      'shop'
    );
  }

  // Seeds & gear inventory (numbered for easy planting!)
  if (sub === 'seeds' || sub === 'inv') {
    const ownedList = CROP_LIST.map((c, idx) => ({ num: idx + 1, crop: c, qty: garden.seeds?.[c.id] || 0 })).filter((e) => e.qty > 0);
    const body = ownedList.length
      ? ownedList.map((e) => `${toSansBold(`${e.num}.`)} ${e.crop.emoji} ${toSansBold(e.crop.name)} — ${toSansBold(`×${e.qty}`)}`)
      : [toSansBold('NO SEEDS OWNED'), `Reply "shop" to buy seeds.`];
    const g = garden.gear || {};
    body.push('', `${toSansBold('GEAR:')}`, `1. 💧 Watering Can: ×${g.wateringcan || 0}`, `2. 💦 Sprinkler: ×${g.sprinkler || 0}`);
    return sendCard(
      buildCard({
        title: `🎒 ${toSansBold('SEEDS & GEAR')}`,
        body,
        footer: ownedList.length
          ? `Reply: plant ${ownedList[0].num} 1 · shop · gear · garden`
          : `Reply: shop · gear · garden`,
      }),
      'seeds'
    );
  }

  // Plant seeds by number or name
  if (sub === 'plant' || (replyMode === 'seeds' && /^\d+$/.test(sub))) {
    const isShorthand = replyMode === 'seeds' && /^\d+$/.test(sub);
    const token = isShorthand ? args[0] : args[1];
    const qtyRaw = isShorthand ? args[1] : args[2];
    const crop = resolveCropByIdOrNumber(token);
    const qtyReq = Math.max(1, Math.min(12, Math.floor(Number(qtyRaw) || 1)));
    if (!crop) {
      return sendCard(`${SYMBOLS.warn} Usage: plant <#|seed> [qty]\nReply: seeds · shop · garden`, 'seeds');
    }
    const seeds = { ...(garden.seeds || {}) };
    const owned = seeds[crop.id] || 0;
    if (owned < 1) {
      const shopNum = CROP_LIST.findIndex((c) => c.id === crop.id) + 1;
      return sendCard(
        `${SYMBOLS.warn} You have no ${crop.emoji} ${crop.name} seeds.\nReply: buy ${shopNum} 1 · shop · seeds`,
        'seeds'
      );
    }
    const plots = [...(garden.plots || [])];
    const freeCount = Math.max(0, garden.maxPlots - plots.length);
    if (freeCount === 0) {
      return sendCard(
        `${SYMBOLS.warn} All ${garden.maxPlots} plots are full!\nReply: harvest · upgrade · garden`,
        'view'
      );
    }
    const toPlant = Math.min(qtyReq, owned, freeCount);
    const plantedLines = [];

    const speedMult = 1 + weather.speedBonus + perks.speedBonus;
    const growMs = Math.max(10000, Math.round((crop.growSec * 1000) / speedMult));

    for (let i = 0; i < toPlant; i += 1) {
      const slot = findNextFreeSlot(plots, garden.maxPlots);
      if (!slot) break;
      const { weightKg, sizeLabel } = rollWeight(crop.baseKg, { petWeightBonus: perks.weightBonus });
      const variant = rollVariant({ petVariantBonus: perks.variantBonus });
      const { mutations } = applyWeatherMutations([], weather, { petMutBonus: perks.mutBonus });

      plots.push({
        slot,
        cropId: crop.id,
        plantedAt: now,
        readyAt: now + growMs,
        weightKg,
        sizeLabel,
        variant,
        mutations,
        watered: false,
        sprinkled: false,
        harvestsLeft: crop.multi ? (crop.harvests || 3) : 1,
      });
      seeds[crop.id] -= 1;
      const tag = formatFruitTag(variant, mutations);
      plantedLines.push(`#${slot} ${crop.emoji} ${toSansBold(`${sizePrefix(sizeLabel)}${crop.name}`)} (${formatWeight(weightKg)})${tag ? ' ' + tag : ''}`);
    }

    await saveGarden(user.uid, { plots, seeds });
    return sendCard(
      buildCard({
        title: `🌱 ${toSansBold(`PLANTED ${toPlant}× ${crop.name.toUpperCase()}`)}`,
        body: [...plantedLines, '', `Ready in ~${toSansBold(formatDuration(growMs))} (${weather.emoji} ${weather.name})`],
        footer: `Reply: water · sprinkle · garden · harvest · seeds`,
      }),
      'view'
    );
  }

  // Water plots
  if (sub === 'water') {
    const plots = [...(garden.plots || [])];
    if (plots.length === 0) {
      return sendCard(`No plants to water.\nReply: shop · seeds · garden`, 'view');
    }
    const gear = { ...(garden.gear || {}) };
    const useCan = (gear.wateringcan || 0) > 0;
    let affected = 0;

    for (const pl of plots) {
      if (now >= pl.readyAt) continue;
      if (useCan) {
        const rem = pl.readyAt - now;
        pl.readyAt = now + Math.max(2000, Math.round(rem * 0.65));
        pl.watered = true;
        affected += 1;
      } else if (!pl.watered) {
        const rem = pl.readyAt - now;
        pl.readyAt = now + Math.max(2000, Math.round(rem * 0.85));
        pl.watered = true;
        affected += 1;
      }
    }
    if (affected === 0) {
      return sendCard(`${SYMBOLS.info} All plots are already watered or ${toSansBold('READY')}!\nReply: harvest · garden`, 'view');
    }
    if (useCan) gear.wateringcan -= 1;
    await saveGarden(user.uid, { plots, gear });
    return sendCard(
      buildCard({
        title: `💧 ${toSansBold('WATERED GARDEN')}`,
        body: [
          useCan
            ? `Used a Watering Can! Sped up ${affected} plot(s) by ${toSansBold('35%')} (${gear.wateringcan} left).`
            : `Hand-watered ${affected} plot(s) (+15% speed).`,
        ],
        footer: `Reply: garden · harvest · sprinkle · gear`,
      }),
      'view'
    );
  }

  // Sprinkler
  if (sub === 'sprinkle' || sub === 'sprinkler') {
    const gear = { ...(garden.gear || {}) };
    if ((gear.sprinkler || 0) < 1) {
      return sendCard(
        `${SYMBOLS.warn} No Sprinklers owned! (${formatMoney(GEAR_SHOP.sprinkler.cost)})\nReply: buygear 2 1 · gear · garden`,
        'gear'
      );
    }
    const plots = [...(garden.plots || [])];
    if (plots.length === 0) return sendCard(`Plant some crops first!\nReply: seeds · shop`, 'seeds');
    let upgraded = 0;
    for (const pl of plots) {
      if (pl.sprinkled) continue;
      pl.sprinkled = true;
      pl.weightKg = Number((pl.weightKg * (1.2 + Math.random() * 0.35)).toFixed(2));
      if (pl.variant === 'normal') {
        pl.variant = rollVariant({ sprinkled: true, petVariantBonus: perks.variantBonus });
      }
      const mRes = applyWeatherMutations(pl.mutations, weather, { petMutBonus: perks.mutBonus + 0.25 });
      pl.mutations = mRes.mutations;
      upgraded += 1;
    }
    if (upgraded === 0) {
      return sendCard(`All current plots already got sprinkler boosts!\nReply: garden · harvest`, 'view');
    }
    gear.sprinkler -= 1;
    await saveGarden(user.uid, { plots, gear });
    return sendCard(
      buildCard({
        title: `💦 ${toSansBold('SPRINKLER ACTIVE')}`,
        body: [`Boosted weight & mutation luck on ${toSansBold(`${upgraded} plot(s)`)}! (${gear.sprinkler} left)`],
        footer: `Reply: garden · harvest · water`,
      }),
      'view'
    );
  }

  // Harvest
  if (sub === 'harvest' || sub === 'h') {
    const targetArg = (args[1] || 'all').toLowerCase();
    const plots = [...(garden.plots || [])];
    const crate = [...(garden.crate || [])];
    const stats = { ...(garden.stats || { totalSold: 0, totalHarvested: 0, heaviestKg: 0, heaviestName: '' }) };
    let nextFruitId = Number(garden.nextFruitId || 1);

    const harvestedLines = [];
    const keptPlots = [];

    for (const pl of plots) {
      const crop = CROPS[pl.cropId];
      if (!crop) continue;
      const matchSlot = targetArg === 'all' || String(pl.slot) === targetArg;
      if (!matchSlot || now < pl.readyAt) {
        keptPlots.push(pl);
        continue;
      }
      const mRes = applyWeatherMutations(pl.mutations, weather, { petMutBonus: perks.mutBonus });
      const mutations = mRes.mutations;
      const value = calculateFruitValue(pl.cropId, pl.weightKg, pl.variant, mutations, { petValueBonus: perks.valueBonus });
      const { totalMult } = calculateFruitMultiplier(pl.variant, mutations);
      const assignedId = nextFruitId++;

      crate.push({
        id: assignedId,
        cropId: pl.cropId,
        name: crop.name,
        emoji: crop.emoji,
        weightKg: pl.weightKg,
        sizeLabel: pl.sizeLabel,
        variant: pl.variant,
        mutations,
        value,
        favorite: false,
        harvestedAt: now,
      });

      stats.totalHarvested = (stats.totalHarvested || 0) + 1;
      if (pl.weightKg > (stats.heaviestKg || 0)) {
        stats.heaviestKg = pl.weightKg;
        stats.heaviestName = `${crop.name} (${pl.weightKg.toFixed(2)}kg)`;
      }

      const tag = formatFruitTag(pl.variant, mutations);
      harvestedLines.push(
        `#${assignedId} ${crop.emoji} ${toSansBold(`${sizePrefix(pl.sizeLabel)}${crop.name}`)} ${formatWeight(pl.weightKg)}${tag ? ' ' + tag : ''} ${ARROWS.rightThin} ${toSansBold(formatMoney(value))}${totalMult > 1 ? ` (×${totalMult})` : ''}`
      );

      if (crop.multi && (pl.harvestsLeft || 1) > 1) {
        const regrowMs = Math.max(10000, Math.round((crop.growSec * 800) / (1 + weather.speedBonus + perks.speedBonus)));
        const freshWeight = rollWeight(crop.baseKg, { petWeightBonus: perks.weightBonus });
        const freshVar = rollVariant({ petVariantBonus: perks.variantBonus });
        const freshMut = applyWeatherMutations([], weather, { petMutBonus: perks.mutBonus });
        keptPlots.push({
          ...pl,
          plantedAt: now,
          readyAt: now + regrowMs,
          weightKg: freshWeight.weightKg,
          sizeLabel: freshWeight.sizeLabel,
          variant: freshVar,
          mutations: freshMut.mutations,
          watered: false,
          sprinkled: false,
          harvestsLeft: (pl.harvestsLeft || 1) - 1,
        });
      }
    }

    if (harvestedLines.length === 0) {
      return sendCard(`${SYMBOLS.warn} Nothing is ${toSansBold('READY')} to harvest yet!\nReply: water · garden · shop`, 'view');
    }

    await saveGarden(user.uid, { plots: keptPlots, crate: crate.slice(-120), nextFruitId, stats });
    return sendCard(
      buildCard({
        title: `🧺 ${toSansBold(`HARVESTED ${harvestedLines.length} FRUIT(S)`)}`,
        body: harvestedLines.slice(0, 12),
        footer: `Reply: sell all · bag · fav <#> · feed <#> · garden`,
      }),
      'bag'
    );
  }

  // Crate / Bag
  if (sub === 'bag' || sub === 'crate' || sub === 'fruits') {
    const crate = [...(garden.crate || [])].sort((a, b) => b.value - a.value);
    if (crate.length === 0) {
      return sendCard(`Your harvest crate is empty!\nReply: garden · harvest · shop`, 'view');
    }
    const totalVal = crate.reduce((s, f) => s + (f.value || 0), 0);
    const lines = crate.slice(0, 14).map((f) => {
      const tag = formatFruitTag(f.variant, f.mutations);
      return `${toSansBold(`#${f.id}`)} ${f.favorite ? '⭐' : ''}${f.emoji} ${sizePrefix(f.sizeLabel)}${f.name} ${formatWeight(f.weightKg)}${tag ? ' ' + tag : ''} — ${toSansBold(formatMoney(f.value))}`;
    });
    return sendCard(
      buildCard({
        title: `🧺 ${toSansBold('HARVEST CRATE')} (${crate.length})`,
        subtitle: `Total worth: ${toSansBold(formatMoney(totalVal))}`,
        body: lines,
        footer: `Reply: sell all · sell <#> · fav <#> · feed <#> · (reply to user: ${p}garden gift <#>)`,
      }),
      'bag'
    );
  }

  // Favorite lock
  if (sub === 'fav' || sub === 'favorite' || sub === 'lock') {
    const id = parseInt(args[1], 10);
    const crate = [...(garden.crate || [])];
    const item = crate.find((f) => f.id === id);
    if (!item) return sendCard(`Usage: fav <fruitId>\nReply: bag · garden`, 'bag');
    item.favorite = !item.favorite;
    await saveGarden(user.uid, { crate });
    return sendCard(
      `${item.favorite ? '⭐' : '🔓'} ${toSansBold(item.favorite ? 'LOCKED' : 'UNLOCKED')} #${item.id} ${item.emoji} ${item.name} (${formatWeight(item.weightKg)}).\nReply: bag · sell all · garden`,
      'bag'
    );
  }

  // Sell
  if (sub === 'sell') {
    const arg = (args[1] || 'all').toLowerCase();
    const crate = [...(garden.crate || [])];
    if (crate.length === 0) return sendCard(`Your crate is empty!\nReply: harvest · garden · shop`, 'view');
    const sold = [];
    const kept = [];
    if (arg === 'all') {
      for (const f of crate) {
        if (f.favorite) kept.push(f);
        else sold.push(f);
      }
    } else {
      const id = parseInt(arg, 10);
      for (const f of crate) {
        if (f.id === id) sold.push(f);
        else kept.push(f);
      }
    }
    if (sold.length === 0) {
      return sendCard(
        arg === 'all'
          ? `All fruits are ⭐ ${toSansBold('LOCKED')}! Unlock with "fav <#>" first.\nReply: bag · fav <#>`
          : `Fruit #${arg} not found.\nReply: bag`,
        'bag'
      );
    }
    const payout = sold.reduce((s, f) => s + (f.value || 0), 0);
    const stats = { ...(garden.stats || {}) };
    stats.totalSold = (stats.totalSold || 0) + payout;
    const nextBal = (user.balance || 0) + payout;
    await Promise.all([
      saveUser(user.uid, { balance: nextBal, totalWon: (user.totalWon || 0) + payout }),
      saveGarden(user.uid, { crate: kept, stats }),
    ]);
    return sendCard(
      buildCard({
        title: `💰 ${toSansBold(`SOLD ${sold.length} FRUIT(S)`)}`,
        body: [
          `Earned: ${toSansBold(formatMoney(payout))}`,
          `New Balance: ${toSansBold(formatMoney(nextBal))}`,
          kept.length ? `Remaining in crate: ${kept.length} (locked/kept)` : 'Crate is now empty!',
        ],
        footer: `Reply: shop · gear · upgrade · garden`,
      }),
      'view'
    );
  }

  // Numbered Gear Shop (1, 2, 3)
  if (sub === 'gear') {
    const g = garden.gear || {};
    const lines = GEAR_LIST.map((item, idx) =>
      `${toSansBold(`${idx + 1}.`)} ${item.emoji} ${toSansBold(item.name.toUpperCase())} — ${formatMoney(item.cost)}\n   ${item.desc} [Owned: ×${g[item.id] || 0}]`
    );
    const nextPlotCost = getPlotUpgradeCost(garden.maxPlots);
    if (nextPlotCost) {
      lines.push(`${toSansBold('3.')} 🏡 ${toSansBold('EXTRA PLOT SLOT')} — ${formatMoney(nextPlotCost)} (${garden.maxPlots}/12)`);
    }
    return sendCard(
      buildCard({
        title: `🛠️ ${toSansBold('GEAR SHOP')}`,
        subtitle: `Balance: ${toSansBold(formatMoney(user.balance || 0))}`,
        body: lines,
        footer: `Reply: buygear <#> [qty] (ex: buygear 1 2 or just 1 2) · upgrade · garden`,
      }),
      'gear'
    );
  }

  // Buy gear by number or id
  if (sub === 'buygear' || (replyMode === 'gear' && /^\d+$/.test(sub))) {
    const isShorthand = replyMode === 'gear' && /^\d+$/.test(sub);
    const token = isShorthand ? args[0] : args[1];
    const qtyRaw = isShorthand ? args[1] : args[2];
    if (String(token) === '3' || String(token).toLowerCase() === 'plot') {
      // Allow buying extra plot slot directly with #3
      const cost = getPlotUpgradeCost(garden.maxPlots);
      if (!cost) return sendCard(`${SYMBOLS.check} Garden already maxed at 12 plots!\nReply: garden · shop`, 'view');
      if ((user.balance || 0) < cost) return sendCard(`${SYMBOLS.cross} Need ${formatMoney(cost)}.\nReply: bag · sell all`, 'bag');
      await Promise.all([
        saveUser(user.uid, { balance: (user.balance || 0) - cost }),
        saveGarden(user.uid, { maxPlots: garden.maxPlots + 1 }),
      ]);
      return sendCard(
        `🏡 Expanded your garden to ${toSansBold(`${garden.maxPlots + 1}/12 PLOTS`)} for ${formatMoney(cost)}!\nReply: shop · seeds · garden`,
        'view'
      );
    }
    const item = resolveGearByIdOrNumber(token);
    const qty = Math.max(1, Math.min(20, Math.floor(Number(qtyRaw) || 1)));
    if (!item) return sendCard(`Usage: buygear <1|2> [qty]\nReply: gear · garden`, 'gear');
    const cost = item.cost * qty;
    if ((user.balance || 0) < cost) return sendCard(`${SYMBOLS.cross} Need ${toSansBold(formatMoney(cost))}.\nReply: bag · sell all`, 'gear');
    const gear = { ...(garden.gear || {}) };
    gear[item.id] = (gear[item.id] || 0) + qty;
    await Promise.all([
      saveUser(user.uid, { balance: (user.balance || 0) - cost }),
      saveGarden(user.uid, { gear }),
    ]);
    return sendCard(
      `${SYMBOLS.check} Bought ${toSansBold(`${qty}× ${item.emoji} ${item.name}`)} for ${formatMoney(cost)}!\nReply: ${item.id === 'wateringcan' ? 'water' : 'sprinkle'} · gear · garden`,
      'gear'
    );
  }

  // Expand plots
  if (sub === 'upgrade') {
    const cost = getPlotUpgradeCost(garden.maxPlots);
    if (!cost) return sendCard(`${SYMBOLS.check} Garden is already maxed at ${toSansBold('12 PLOTS')}!\nReply: garden · shop`, 'view');
    if ((user.balance || 0) < cost) {
      return sendCard(`${SYMBOLS.cross} Next plot costs ${toSansBold(formatMoney(cost))} (you have ${formatMoney(user.balance || 0)}).\nReply: bag · sell all`, 'view');
    }
    await Promise.all([
      saveUser(user.uid, { balance: (user.balance || 0) - cost }),
      saveGarden(user.uid, { maxPlots: garden.maxPlots + 1 }),
    ]);
    return sendCard(
      `🏡 Expanded your garden to ${toSansBold(`${garden.maxPlots + 1}/12 PLOTS`)} for ${formatMoney(cost)}!\nReply: shop · seeds · garden`,
      'view'
    );
  }

  // Remove/shovel a plot
  if (sub === 'remove' || sub === 'shovel') {
    const slot = parseInt(args[1], 10);
    const plots = [...(garden.plots || [])];
    const next = plots.filter((pl) => pl.slot !== slot);
    if (next.length === plots.length) return sendCard(`Usage: remove <plot#>\nReply: garden`, 'view');
    await saveGarden(user.uid, { plots: next });
    return sendCard(`🪏 Cleared plot #${slot}.\nReply: seeds · plant · garden`, 'view');
  }

  // Gift a fruit: supports REPLYING to someone's message (`garden gift 5`), `@mention`, or UID!
  if (sub === 'gift') {
    const targetInfo = resolveTargetUid({ event, args: args.slice(1), user, allowSelf: false, preferReply: true });
    const targetUid = targetInfo.uid;
    const fruitId = extractFruitId(args.slice(1), targetUid);
    if (!targetUid || targetUid === String(user.uid) || !Number.isFinite(fruitId)) {
      return sendCard(
        buildCard({
          title: `🎁 ${toSansBold('GIFT A FRUIT')}`,
          body: [
            `Reply to someone's message:`,
            `${p}garden gift <fruitId> (ex: ${p}garden gift 5)`,
            `Or mention them:`,
            `${p}garden gift @user 5`,
          ],
          footer: `Reply: bag (check fruit IDs) · garden`,
        }),
        'bag'
      );
    }
    const crate = [...(garden.crate || [])];
    const idx = crate.findIndex((f) => f.id === fruitId);
    if (idx < 0) return sendCard(`Fruit #${fruitId} not found in your crate.\nReply: bag`, 'bag');
    const [fruit] = crate.splice(idx, 1);
    const targetGarden = await getOrCreateGarden(targetUid);
    const targetCrate = [...(targetGarden.crate || [])];
    const nextTargetId = Number(targetGarden.nextFruitId || 1);
    targetCrate.push({ ...fruit, id: nextTargetId, favorite: false });
    await Promise.all([
      saveGarden(user.uid, { crate }),
      saveGarden(targetUid, { crate: targetCrate.slice(-120), nextFruitId: nextTargetId + 1 }),
    ]);
    const targetName = await getStrictUserName(api, targetUid, { mentionName: targetInfo.mentionName });
    return sendCard(
      `🎁 Gifted ${fruit.emoji} ${toSansBold(`${sizePrefix(fruit.sizeLabel)}${fruit.name}`)} (${formatWeight(fruit.weightKg)}, ${formatMoney(fruit.value)}) to ${toSansBold(targetName)}!\nReply: bag · garden`,
      'bag'
    );
  }

  // Feed fruit to pet
  if (sub === 'feed') {
    if (!garden.pet) return sendCard(`Hatch a pet first with ${toSansBold(`${p}pet hatch`)}!\nReply: bag · garden`, 'bag');
    const fruitId = parseInt(args[1], 10);
    const crate = [...(garden.crate || [])];
    const idx = crate.findIndex((f) => f.id === fruitId);
    if (idx < 0) return sendCard(`Usage: feed <fruitId>\nReply: bag`, 'bag');
    const [fruit] = crate.splice(idx, 1);
    const xpGain = Math.max(20, Math.min(450, Math.round(18 + fruit.value / 25)));
    const bondGain = Math.max(3, Math.min(18, Math.round(3 + fruit.weightKg * 1.2)));
    const updated = applyLevelToPet(garden.pet, xpGain);
    updated.hunger = 100;
    updated.bond = Math.min(100, (updated.bond || 0) + bondGain);
    const { leveled, ...petDoc } = updated;
    await saveGarden(user.uid, { crate, pet: petDoc });
    return sendCard(
      `${petDoc.emoji} ${toSansBold(petDoc.name)} loved the ${fruit.emoji} ${fruit.name} (${formatWeight(fruit.weightKg)})!\n+${xpGain} XP · +${bondGain} Bond · Hunger 100%${leveled ? `\n🎉 ${toSansBold(`LEVEL UP! Lv.${petDoc.level}`)}` : ''}\nReply: bag · garden`,
      'bag'
    );
  }

  // Leaderboard
  if (sub === 'lb' || sub === 'top') {
    const gardens = await listGardens({ limit: 50 });
    gardens.sort((a, b) => (b.stats?.totalSold || 0) - (a.stats?.totalSold || 0));
    const top = gardens.slice(0, 10);
    if (top.length === 0) return sendCard(`No gardeners yet!\nReply: shop · garden`, 'view');
    const lines = [];
    for (let i = 0; i < top.length; i += 1) {
      const g = top[i];
      const u = await getOrCreateUser(g.uid);
      lines.push(`${i + 1}. ${u.name || g.uid} — ${toSansBold(formatMoney(g.stats?.totalSold || 0))}${g.stats?.heaviestName ? ` · Best: ${g.stats.heaviestName}` : ''}`);
    }
    return sendCard(
      buildCard({
        title: `🏆 ${toSansBold('TOP GARDENERS')}`,
        body: lines,
        footer: `Reply: garden · shop · bag`,
      }),
      'view'
    );
  }

  return sendCard(renderHelp(p), 'help');
}

export default {
  meta: {
    name: 'garden',
    aliases: ['gag', 'grow'],
    usage: 'garden [shop|buy|plant|water|harvest|bag|sell|fav|gear|weather|muts|upgrade|gift|feed|lb|help]',
    role: 0,
    category: 'Games',
    cooldown: 2,
    description: 'Grow a Garden with numbered shop (1–13), OUT OF STOCK tags, reply-driven actions, crop weights, mutations & reply gifting.',
  },
  async execute(ctx) {
    return handleGardenAction(ctx);
  },
  async onReply({ api, event, body, session, user, displayPrefix, reply, registerReply }) {
    if (session?.ownerUid && String(event.senderID || '') !== session.ownerUid) {
      return false;
    }
    const clean = String(body || '').trim();
    if (!clean) return false;
    const tokens = clean.split(/\s+/).filter(Boolean);
    const first = tokens[0].toLowerCase();

    const validSubcmds = new Set([
      'view', 'plots', 'my', 'garden', 'shop', 'store', 'buy', 'seeds', 'inv',
      'plant', 'water', 'sprinkle', 'sprinkler', 'harvest', 'h', 'bag', 'crate',
      'fruits', 'fav', 'favorite', 'lock', 'sell', 'gear', 'buygear', 'upgrade',
      'remove', 'shovel', 'gift', 'feed', 'weather', 'w', 'muts', 'mutations',
      'mut', 'lb', 'top', 'help', 'cmds',
    ]);
    const isShorthandNum =
      (session?.mode === 'shop' || session?.mode === 'seeds' || session?.mode === 'gear') &&
      /^\d+$/.test(first);

    if (!validSubcmds.has(first) && !isShorthandNum) return false;

    await handleGardenAction({
      api,
      event,
      args: tokens,
      user,
      displayPrefix,
      reply,
      registerReply,
      replyMode: session?.mode || '',
    });
    return true;
  },
};
