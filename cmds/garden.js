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

function formatWeight(kg) {
  return `${Number(kg || 0).toFixed(2)}kg`;
}

function sizePrefix(label) {
  if (!label || label === 'Normal') return '';
  return `${label} `;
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

function renderGardenView(garden, user, p) {
  const now = Date.now();
  const weather = getCurrentWeather(now);
  const plots = [...(garden.plots || [])].sort((a, b) => a.slot - b.slot);
  const perks = getPetPerks(garden.pet);

  const body = [
    `${weather.emoji} ${toSmallCaps('weather')}: ${toSansBold(weather.name)} (${formatDuration(weather.remainingSec * 1000)})`,
    `${SYMBOLS.money} ${toSmallCaps('balance')}: ${toSansBold(formatMoney(user.balance || 0))} · ${toSmallCaps('plots')}: ${plots.length}/${garden.maxPlots}`,
  ];

  if (garden.pet) {
    body.push(`${garden.pet.emoji} ${toSmallCaps('pet')}: ${garden.pet.name} (Lv.${garden.pet.level})`);
  }

  if (plots.length === 0) {
    body.push('', `Your garden is empty!`, `Try: ${p}garden shop · ${p}garden plant carrot`);
  } else {
    body.push('');
    for (const plot of plots) {
      const crop = CROPS[plot.cropId];
      if (!crop) continue;
      const g = getPlotGrowth(plot, now);
      const tag = formatFruitTag(plot.variant, plot.mutations);
      const status = g.ready ? `${SYMBOLS.check} READY` : `${g.pct}% (${formatDuration(g.remMs)})`;
      body.push(
        `#${plot.slot} ${crop.emoji} ${sizePrefix(plot.sizeLabel)}${crop.name} ${formatWeight(plot.weightKg)}${tag ? ' ' + tag : ''}\n   ${renderProgressBar(g.pct, 100, 8)} ${status}`
      );
    }
  }

  const readyCount = plots.filter((pl) => now >= pl.readyAt).length;
  const crateCount = (garden.crate || []).length;
  const footer = `${readyCount ? `${readyCount} ready · ` : ''}Crate: ${crateCount} · ${p}garden harvest · ${p}garden help`;
  return buildCard({
    title: `🌱 ${toSansBold('YOUR GARDEN')}`,
    body,
    footer,
  });
}

function renderHelp(p) {
  return buildCard({
    title: `🌱 ${toSansBold('GROW A GARDEN')}`,
    subtitle: 'Weight · Variants · Weather Mutations · Pets',
    body: [
      `${p}garden — View plots & weather`,
      `${p}garden shop — Rotating seed shop (5m)`,
      `${p}garden buy <seed> [qty] — Buy seeds`,
      `${p}garden seeds — Owned seeds & gear`,
      `${p}garden plant <seed> [qty] — Plant seeds`,
      `${p}garden water — Water & boost growth`,
      `${p}garden sprinkle — Use sprinkler (weight/gold luck)`,
      `${p}garden harvest [all|plot#] — Harvest crops`,
      `${p}garden bag — Harvested fruits crate`,
      `${p}garden sell <all|id#> — Sell fruits`,
      `${p}garden fav <id#> — Lock/unlock a fruit`,
      `${p}garden gift <@user> <id#> — Gift a fruit`,
      `${p}garden feed <id#> — Feed fruit to your pet`,
      `${p}garden gear / buygear <item> — Gear shop`,
      `${p}garden upgrade — Expand max plot slots`,
      `${p}garden weather — Weather & mutation odds`,
      `${p}garden muts — Variants & mutations list`,
      `${p}garden remove <plot#> — Clear a plot`,
      `${p}garden lb — Top gardeners leaderboard`,
    ],
    footer: `Pet commands: ${p}pet help`,
  });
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

export default {
  meta: {
    name: 'garden',
    aliases: ['gag', 'grow'],
    usage: 'garden [shop|buy|plant|water|harvest|bag|sell|fav|gear|weather|muts|upgrade|gift|feed|lb|help]',
    role: 0,
    category: 'Games',
    cooldown: 2,
    description: 'Grow a Garden chat game with crop weights, weather mutations, Gold/Rainbow variants, gear & pet perks.',
  },
  async execute({ api, event, args, user, displayPrefix, reply }) {
    const p = displayPrefix || '';
    const sub = (args[0] || 'view').toLowerCase();
    const now = Date.now();
    const garden = await getOrCreateGarden(user.uid);
    const weather = getCurrentWeather(now);
    const perks = getPetPerks(garden.pet);

    // Help
    if (sub === 'help' || sub === 'cmds') {
      return reply(renderHelp(p));
    }

    // View garden
    if (sub === 'view' || sub === 'plots' || sub === 'my') {
      return reply(renderGardenView(garden, user, p));
    }

    // Weather
    if (sub === 'weather' || sub === 'w') {
      const chances = weather.chances.length
        ? weather.chances.map(([m, c]) => `${MUTATIONS[m].emoji} ${MUTATIONS[m].label} (${Math.round(c * 100)}% base)`).join('\n')
        : 'No special weather mutations right now.';
      return reply(buildCard({
        title: `${weather.emoji} ${toSansBold('WEATHER: ' + weather.name.toUpperCase())}`,
        body: [
          `Next weather in: ${toSansBold(formatDuration(weather.remainingSec * 1000))}`,
          `Growth speed bonus: +${Math.round(weather.speedBonus * 100)}%`,
          '',
          chances,
        ],
        footer: `Tip: Wet + Chilled auto-combines into ❄️ Frozen (×10)!`,
      }));
    }

    // Mutations & Variants reference
    if (sub === 'muts' || sub === 'mutations' || sub === 'mut') {
      const varLines = Object.values(VARIANTS)
        .filter((v) => v.id !== 'normal')
        .map((v) => `${v.emoji} ${v.label}: ×${v.mult}`);
      const mutLines = Object.values(MUTATIONS).map((m) => `${m.emoji} ${m.label}: ×${m.mult}`);
      return reply(buildCard({
        title: `✨ ${toSansBold('VARIANTS & MUTATIONS')}`,
        body: [
          `${toSansBold('Variants (pick 1):')} ${varLines.join(' · ')}`,
          '',
          `${toSansBold('Mutations (stackable):')}`,
          mutLines.slice(0, 6).join(' · '),
          mutLines.slice(6).join(' · '),
          '',
          'Combo: 💧Wet + 🧊Chilled = ❄️Frozen (×10)',
          'Formula: Variant × (1 + sum(Mutation - 1)) × Weight^1.35',
        ],
      }));
    }

    // Seed Shop
    if (sub === 'shop' || sub === 'store') {
      const { stock, remainingSec } = getCurrentSeedStock(now);
      const lines = stock.map((s) => {
        const flag = s.inStock ? `x${s.stockQty}` : 'OUT';
        const multiTag = s.multi ? '♻' : '';
        return `${s.emoji} ${toSansBold(s.name)} ${multiTag} [${s.rarity}] — ${formatMoney(s.cost)} · ${flag}`;
      });
      return reply(buildCard({
        title: `🛒 ${toSansBold('SEED SHOP')}`,
        subtitle: `Restocks in ${formatDuration(remainingSec * 1000)} · Bal: ${formatMoney(user.balance || 0)}`,
        body: lines,
        footer: `${p}garden buy <seed> [qty] · ♻ = multi-harvest`,
      }));
    }

    // Buy seeds
    if (sub === 'buy') {
      const seedId = (args[1] || '').toLowerCase();
      const qty = Math.max(1, Math.min(20, Math.floor(Number(args[2]) || 1)));
      if (!seedId || !CROPS[seedId]) {
        return reply(`Usage: ${p}garden buy <seed> [qty]\nSeeds: ${CROP_LIST.map((c) => c.id).join(', ')}`);
      }
      const { stock } = getCurrentSeedStock(now);
      const item = stock.find((s) => s.id === seedId);
      if (!item || !item.inStock) {
        return reply(`${SYMBOLS.warn} ${CROPS[seedId].emoji} ${CROPS[seedId].name} is currently out of stock! Check ${p}garden shop.`);
      }
      if (qty > item.stockQty) {
        return reply(`${SYMBOLS.warn} Only ${item.stockQty} ${item.name} seeds in stock this cycle.`);
      }
      const totalCost = item.cost * qty;
      if ((user.balance || 0) < totalCost) {
        return reply(`${SYMBOLS.cross} Need ${formatMoney(totalCost)} (you have ${formatMoney(user.balance || 0)}).`);
      }
      const seeds = { ...(garden.seeds || {}) };
      seeds[seedId] = (seeds[seedId] || 0) + qty;
      await Promise.all([
        saveUser(user.uid, { balance: (user.balance || 0) - totalCost }),
        saveGarden(user.uid, { seeds }),
      ]);
      return reply(`${SYMBOLS.check} Bought ${qty}× ${item.emoji} ${toSansBold(item.name)} for ${formatMoney(totalCost)}!`);
    }

    // Seeds & gear inventory
    if (sub === 'seeds' || sub === 'inv') {
      const entries = Object.entries(garden.seeds || {}).filter(([, q]) => q > 0);
      const body = entries.length
        ? entries.map(([id, q]) => `${CROPS[id]?.emoji || '🌱'} ${CROPS[id]?.name || id}: x${q}`)
        : ['No seeds owned. Visit ' + p + 'garden shop'];
      const g = garden.gear || {};
      body.push('', `${toSansBold('Gear:')}`, `💧 Watering Can: x${g.wateringcan || 0} · 💦 Sprinkler: x${g.sprinkler || 0}`);
      return reply(buildCard({ title: `🎒 ${toSansBold('SEEDS & GEAR')}`, body }));
    }

    // Plant seeds
    if (sub === 'plant') {
      const seedId = (args[1] || '').toLowerCase();
      const qtyReq = Math.max(1, Math.min(12, Math.floor(Number(args[2]) || 1)));
      if (!seedId || !CROPS[seedId]) {
        return reply(`Usage: ${p}garden plant <seed> [qty]`);
      }
      const seeds = { ...(garden.seeds || {}) };
      const owned = seeds[seedId] || 0;
      if (owned < 1) {
        return reply(`${SYMBOLS.warn} You have no ${CROPS[seedId].name} seeds. Buy some in ${p}garden shop.`);
      }
      const plots = [...(garden.plots || [])];
      const freeCount = Math.max(0, garden.maxPlots - plots.length);
      if (freeCount === 0) {
        return reply(`${SYMBOLS.warn} All ${garden.maxPlots} plots are full! Harvest or use ${p}garden upgrade.`);
      }
      const toPlant = Math.min(qtyReq, owned, freeCount);
      const crop = CROPS[seedId];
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
          cropId: seedId,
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
        seeds[seedId] -= 1;
        const tag = formatFruitTag(variant, mutations);
        plantedLines.push(`#${slot} ${crop.emoji} ${sizePrefix(sizeLabel)}${crop.name} (${formatWeight(weightKg)})${tag ? ' ' + tag : ''}`);
      }

      await saveGarden(user.uid, { plots, seeds });
      return reply(buildCard({
        title: `🌱 ${toSansBold('PLANTED ' + toPlant + '× ' + crop.name.toUpperCase())}`,
        body: [...plantedLines, '', `Ready in ~${formatDuration(growMs)} (${weather.emoji} ${weather.name})`],
      }));
    }

    // Water plots (uses watering can for 35% speedup)
    if (sub === 'water') {
      const plots = [...(garden.plots || [])];
      if (plots.length === 0) return reply(`No plants to water. Plant seeds with ${p}garden plant <seed>.`);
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
      if (affected === 0) return reply(`${SYMBOLS.info} All growing plots are already watered or ready!`);
      if (useCan) gear.wateringcan -= 1;
      await saveGarden(user.uid, { plots, gear });
      return reply(
        useCan
          ? `💧 Used a Watering Can! Sped up ${affected} plot(s) by 35%. (${gear.wateringcan} left)`
          : `💧 Hand-watered ${affected} plot(s) (+15% speed). Buy Watering Cans in ${p}garden gear for 35% boosts!`
      );
    }

    // Use Sprinkler (boosts weight + Gold/Rainbow + weather mutations!)
    if (sub === 'sprinkle' || sub === 'sprinkler') {
      const gear = { ...(garden.gear || {}) };
      if ((gear.sprinkler || 0) < 1) {
        return reply(`${SYMBOLS.warn} No Sprinklers owned! Buy one for ${formatMoney(GEAR_SHOP.sprinkler.cost)} via ${p}garden buygear sprinkler.`);
      }
      const plots = [...(garden.plots || [])];
      if (plots.length === 0) return reply('Plant some crops first!');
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
      if (upgraded === 0) return reply('All current plots already received sprinkler boosts!');
      gear.sprinkler -= 1;
      await saveGarden(user.uid, { plots, gear });
      return reply(`💦 Sprinkler activated! Boosted weight & mutation luck on ${upgraded} plot(s)! (${gear.sprinkler} left)`);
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
        // Final weather mutation roll right at harvest time!
        const mRes = applyWeatherMutations(pl.mutations, weather, { petMutBonus: perks.mutBonus });
        const mutations = mRes.mutations;
        const value = calculateFruitValue(pl.cropId, pl.weightKg, pl.variant, mutations, { petValueBonus: perks.valueBonus });
        const { totalMult } = calculateFruitMultiplier(pl.variant, mutations);

        crate.push({
          id: nextFruitId++,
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
          `${crop.emoji} ${sizePrefix(pl.sizeLabel)}${crop.name} ${formatWeight(pl.weightKg)}${tag ? ' ' + tag : ''} ${ARROWS.rightThin} ${toSansBold(formatMoney(value))}${totalMult > 1 ? ` (×${totalMult})` : ''}`
        );

        // Multi-harvest plants stay planted & regrow with a fresh weight roll!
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
        return reply(`${SYMBOLS.warn} Nothing is ready to harvest yet! Check ${p}garden.`);
      }

      // Trim crate if absurdly huge (keep favorites + newest 120)
      await saveGarden(user.uid, { plots: keptPlots, crate: crate.slice(-120), nextFruitId, stats });
      return reply(buildCard({
        title: `🧺 ${toSansBold('HARVESTED ' + harvestedLines.length + ' FRUIT(S)')}`,
        body: harvestedLines.slice(0, 12),
        footer: `Sell: ${p}garden sell all · Bag: ${p}garden bag`,
      }));
    }

    // Crate / Bag
    if (sub === 'bag' || sub === 'crate' || sub === 'fruits') {
      const crate = [...(garden.crate || [])].sort((a, b) => b.value - a.value);
      if (crate.length === 0) return reply(`Your harvest crate is empty. Harvest crops with ${p}garden harvest!`);
      const totalVal = crate.reduce((s, f) => s + (f.value || 0), 0);
      const lines = crate.slice(0, 14).map((f) => {
        const tag = formatFruitTag(f.variant, f.mutations);
        return `#${f.id} ${f.favorite ? '⭐' : ''}${f.emoji} ${sizePrefix(f.sizeLabel)}${f.name} ${formatWeight(f.weightKg)}${tag ? ' ' + tag : ''} — ${formatMoney(f.value)}`;
      });
      return reply(buildCard({
        title: `🧺 ${toSansBold('HARVEST CRATE')} (${crate.length})`,
        subtitle: `Total worth: ${toSansBold(formatMoney(totalVal))}`,
        body: lines,
        footer: `${p}garden sell all · ${p}garden fav <id> · ${p}garden feed <id>`,
      }));
    }

    // Favorite lock
    if (sub === 'fav' || sub === 'favorite' || sub === 'lock') {
      const id = parseInt(args[1], 10);
      const crate = [...(garden.crate || [])];
      const item = crate.find((f) => f.id === id);
      if (!item) return reply(`Usage: ${p}garden fav <fruitId> (check ${p}garden bag)`);
      item.favorite = !item.favorite;
      await saveGarden(user.uid, { crate });
      return reply(`${item.favorite ? '⭐ Locked' : 'Unlocked'} #${item.id} ${item.emoji} ${item.name} (${formatWeight(item.weightKg)}).`);
    }

    // Sell
    if (sub === 'sell') {
      const arg = (args[1] || 'all').toLowerCase();
      const crate = [...(garden.crate || [])];
      if (crate.length === 0) return reply('Your crate is empty!');
      let sold = [];
      let kept = [];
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
        return reply(arg === 'all' ? 'All fruits are ⭐ favorited! Unlock with ' + p + 'garden fav <id>.' : `Fruit #${arg} not found.`);
      }
      const payout = sold.reduce((s, f) => s + (f.value || 0), 0);
      const stats = { ...(garden.stats || {}) };
      stats.totalSold = (stats.totalSold || 0) + payout;
      const nextBal = (user.balance || 0) + payout;
      await Promise.all([
        saveUser(user.uid, { balance: nextBal, totalWon: (user.totalWon || 0) + payout }),
        saveGarden(user.uid, { crate: kept, stats }),
      ]);
      return reply(buildCard({
        title: `💰 ${toSansBold('SOLD ' + sold.length + ' FRUIT(S)')}`,
        body: [
          `Earned: ${toSansBold(formatMoney(payout))}`,
          `New Balance: ${formatMoney(nextBal)}`,
          kept.length ? `Remaining in crate: ${kept.length} (locked/kept)` : 'Crate is now empty!',
        ],
      }));
    }

    // Gear shop
    if (sub === 'gear') {
      const g = garden.gear || {};
      const lines = Object.values(GEAR_SHOP).map((item) => `${item.emoji} ${toSansBold(item.name)} (${item.id}) — ${formatMoney(item.cost)}\n   ${item.desc} [Owned: ${g[item.id] || 0}]`);
      const nextPlotCost = getPlotUpgradeCost(garden.maxPlots);
      if (nextPlotCost) {
        lines.push(`🏡 ${toSansBold('Extra Plot Slot')} — ${formatMoney(nextPlotCost)} (${garden.maxPlots}/12) via ${p}garden upgrade`);
      }
      return reply(buildCard({
        title: `🛠️ ${toSansBold('GEAR SHOP')}`,
        subtitle: `Balance: ${formatMoney(user.balance || 0)}`,
        body: lines,
        footer: `${p}garden buygear <wateringcan|sprinkler> [qty]`,
      }));
    }

    if (sub === 'buygear') {
      const id = (args[1] || '').toLowerCase();
      const qty = Math.max(1, Math.min(20, Math.floor(Number(args[2]) || 1)));
      const item = GEAR_SHOP[id];
      if (!item) return reply(`Usage: ${p}garden buygear <wateringcan|sprinkler> [qty]`);
      const cost = item.cost * qty;
      if ((user.balance || 0) < cost) return reply(`${SYMBOLS.cross} Need ${formatMoney(cost)}.`);
      const gear = { ...(garden.gear || {}) };
      gear[id] = (gear[id] || 0) + qty;
      await Promise.all([
        saveUser(user.uid, { balance: (user.balance || 0) - cost }),
        saveGarden(user.uid, { gear }),
      ]);
      return reply(`${SYMBOLS.check} Bought ${qty}× ${item.emoji} ${item.name} for ${formatMoney(cost)}!`);
    }

    // Expand plots
    if (sub === 'upgrade') {
      const cost = getPlotUpgradeCost(garden.maxPlots);
      if (!cost) return reply(`${SYMBOLS.check} Your garden is already maxed out at 12 plots!`);
      if ((user.balance || 0) < cost) return reply(`${SYMBOLS.cross} Next plot costs ${formatMoney(cost)} (you have ${formatMoney(user.balance || 0)}).`);
      await Promise.all([
        saveUser(user.uid, { balance: (user.balance || 0) - cost }),
        saveGarden(user.uid, { maxPlots: garden.maxPlots + 1 }),
      ]);
      return reply(`🏡 Expanded your garden to ${toSansBold(`${garden.maxPlots + 1}/12 plots`)} for ${formatMoney(cost)}!`);
    }

    // Remove/shovel a plot
    if (sub === 'remove' || sub === 'shovel') {
      const slot = parseInt(args[1], 10);
      const plots = [...(garden.plots || [])];
      const next = plots.filter((pl) => pl.slot !== slot);
      if (next.length === plots.length) return reply(`Usage: ${p}garden remove <plot#>`);
      await saveGarden(user.uid, { plots: next });
      return reply(`🪏 Cleared plot #${slot}.`);
    }

    // Gift a fruit to another user
    if (sub === 'gift') {
      const targetInfo = resolveTargetUid({ event, args, user, allowSelf: false });
      const targetUid = targetInfo.uid;
      const fruitId = parseInt(args.find((a) => /^\d+$/.test(a)), 10);
      if (!targetUid || targetUid === String(user.uid) || !Number.isFinite(fruitId)) {
        return reply(`Usage: ${p}garden gift <@user> <fruitId>`);
      }
      const crate = [...(garden.crate || [])];
      const idx = crate.findIndex((f) => f.id === fruitId);
      if (idx < 0) return reply(`Fruit #${fruitId} not found in your crate.`);
      const [fruit] = crate.splice(idx, 1);
      const targetGarden = await getOrCreateGarden(targetUid);
      const targetCrate = [...(targetGarden.crate || [])];
      const gifted = { ...fruit, id: Number(targetGarden.nextFruitId || 1), favorite: false };
      targetCrate.push(gifted);
      await Promise.all([
        saveGarden(user.uid, { crate }),
        saveGarden(targetUid, { crate: targetCrate.slice(-120), nextFruitId: Number(targetGarden.nextFruitId || 1) + 1 }),
      ]);
      const targetName = await getStrictUserName(api, targetUid, { mentionName: targetInfo.mentionName });
      return reply(`🎁 Gifted ${fruit.emoji} ${sizePrefix(fruit.sizeLabel)}${fruit.name} (${formatWeight(fruit.weightKg)}, ${formatMoney(fruit.value)}) to ${toSansBold(targetName)}!`);
    }

    // Feed fruit directly to your pet!
    if (sub === 'feed') {
      if (!garden.pet) return reply(`Hatch a pet first with ${p}pet hatch!`);
      const fruitId = parseInt(args[1], 10);
      const crate = [...(garden.crate || [])];
      const idx = crate.findIndex((f) => f.id === fruitId);
      if (idx < 0) return reply(`Usage: ${p}garden feed <fruitId> (check ${p}garden bag)`);
      const [fruit] = crate.splice(idx, 1);
      const xpGain = Math.max(20, Math.min(450, Math.round(18 + fruit.value / 25)));
      const bondGain = Math.max(3, Math.min(18, Math.round(3 + fruit.weightKg * 1.2)));
      const updated = applyLevelToPet(garden.pet, xpGain);
      updated.hunger = 100;
      updated.bond = Math.min(100, (updated.bond || 0) + bondGain);
      const { leveled, ...petDoc } = updated;
      await saveGarden(user.uid, { crate, pet: petDoc });
      return reply(
        `${petDoc.emoji} ${toSansBold(petDoc.name)} loved the ${fruit.emoji} ${fruit.name} (${formatWeight(fruit.weightKg)})!\n+${xpGain} XP · +${bondGain} Bond · Hunger 100%${leveled ? `\n🎉 LEVEL UP! Now Lv.${petDoc.level}!` : ''}`
      );
    }

    // Leaderboard
    if (sub === 'lb' || sub === 'top') {
      const gardens = await listGardens({ limit: 50 });
      gardens.sort((a, b) => (b.stats?.totalSold || 0) - (a.stats?.totalSold || 0));
      const top = gardens.slice(0, 10);
      if (top.length === 0) return reply('No gardeners yet!');
      const lines = [];
      for (let i = 0; i < top.length; i += 1) {
        const g = top[i];
        const u = await getOrCreateUser(g.uid);
        lines.push(`${i + 1}. ${u.name || g.uid} — ${formatMoney(g.stats?.totalSold || 0)}${g.stats?.heaviestName ? ` · Best: ${g.stats.heaviestName}` : ''}`);
      }
      return reply(buildCard({ title: `🏆 ${toSansBold('TOP GARDENERS')}`, body: lines }));
    }

    return reply(renderHelp(p));
  },
};
