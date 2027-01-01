import {
  PET_SPECIES_BY_ID,
  rollPetSpecies,
  getPetPower,
  getPetXpNeeded,
  getPetUpgradeCost,
  getPetPerks,
} from '../data/garden.js';
import { getOrCreateGarden, saveGarden, getOrCreateUser, saveUser, listGardens } from '../utils/db.js';
import { formatMoney, formatDuration, renderProgressBar } from '../utils/economy.js';
import { resolveTargetUid, getStrictUserName } from '../utils/users.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const REHATCH_COST = 2500;
const TRAIN_COOLDOWN_MS = 2 * 60 * 1000;
const PLAY_COOLDOWN_MS = 60 * 1000;

function applyPetXp(pet, gain) {
  let xp = (pet.xp || 0) + Math.max(0, Math.floor(gain));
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
  return { pet: { ...pet, xp, level, hp, atk, def, spd }, leveled };
}

function renderPetCard(pet, ownerName = 'You') {
  const species = PET_SPECIES_BY_ID[pet.speciesId];
  const power = getPetPower(pet);
  const xpNeed = getPetXpNeeded(pet.level);
  const perks = getPetPerks(pet);
  const perkSummary = [
    perks.valueBonus ? `+${Math.round(perks.valueBonus * 100)}% value` : '',
    perks.weightBonus ? `+${Math.round(perks.weightBonus * 100)}% weight` : '',
    perks.speedBonus ? `+${Math.round(perks.speedBonus * 100)}% grow` : '',
    perks.mutBonus ? `+${Math.round(perks.mutBonus * 100)}% mut` : '',
    perks.variantBonus ? `+${Math.round(perks.variantBonus * 100)}% gold/rb` : '',
  ].filter(Boolean).join(' · ') || species?.perk || 'Garden buddy';

  return buildCard({
    title: `${pet.emoji} ${toSansBold(pet.name.toUpperCase())}`,
    subtitle: `${pet.speciesName} · ${pet.rarity} · Owner: ${ownerName}`,
    body: [
      ...(pet.bio ? [`"${pet.bio}"`] : []),
      `${toSmallCaps('level')} ${toSansBold(String(pet.level))} (${pet.xp}/${xpNeed} XP) ${renderProgressBar(pet.xp, xpNeed, 8)}`,
      `${toSmallCaps('power')}: ${toSansBold(String(power))} · Record: ${pet.wins || 0}W / ${pet.losses || 0}L`,
      `❤️ HP: ${pet.hp} · ⚔ ATK: ${pet.atk} · 🛡 DEF: ${pet.def} · ⚡ SPD: ${pet.spd}`,
      `Bond: ${pet.bond || 0}/100 · Hunger: ${pet.hunger ?? 100}%`,
      `🌱 Perk: ${perkSummary}`,
    ],
  });
}

function renderPetHelp(p) {
  return buildCard({
    title: `🐾 ${toSansBold('PET SYSTEM (1 PET ONLY)')}`,
    body: [
      `${p}pet — View your pet stats & perk`,
      `${p}pet hatch — Hatch your 1 pet (first hatch FREE)`,
      `${p}pet name <name> — Rename your pet`,
      `${p}pet emoji <emoji> — Customize your pet emoji`,
      `${p}pet bio <text> — Set a short pet motto`,
      `${p}pet upgrade <hp|atk|def|spd> — Upgrade stats`,
      `${p}pet feed — Quick treat (₱50) or use ${p}garden feed <id>`,
      `${p}pet play — Raise bond & mood`,
      `${p}pet train — Train for XP & bond`,
      `${p}pet heal — Restore full hunger`,
      `${p}pet duel <@user> [bet] — GC turn-based pet duel!`,
      `${p}pet lb — Top pets leaderboard`,
      `${p}pet release confirm — Release pet to hatch again`,
    ],
  });
}

function isSingleEmoji(raw) {
  const clean = String(raw || '').trim();
  if (!clean || clean.length > 16) return false;
  // Must contain an emoji/pictograph and no ASCII letters/digits/spaces
  if (/[a-zA-Z0-9\s]/.test(clean)) return false;
  return /\p{Extended_Pictographic}/u.test(clean);
}

function simulateDuel(petA, nameA, petB, nameB) {
  const hungerMult = (h) => (h < 25 ? 0.85 : h < 60 ? 0.94 : 1.0);
  let hpA = Math.round(petA.hp * hungerMult(petA.hunger ?? 100));
  let hpB = Math.round(petB.hp * hungerMult(petB.hunger ?? 100));
  const critA = 0.08 + ((petA.bond || 0) / 100) * 0.14;
  const critB = 0.08 + ((petB.bond || 0) / 100) * 0.14;

  const log = [];
  let turnA = (petA.spd || 10) >= (petB.spd || 10);

  for (let round = 1; round <= 12 && hpA > 0 && hpB > 0; round += 1) {
    const atk = turnA ? petA : petB;
    const def = turnA ? petB : petA;
    const aName = turnA ? nameA : nameB;
    const critChance = turnA ? critA : critB;

    const baseDmg = Math.max(6, Math.round(atk.atk * (0.9 + Math.random() * 0.25) - def.def * 0.35));
    const isCrit = Math.random() < critChance;
    const dmg = isCrit ? Math.round(baseDmg * 1.55) : baseDmg;

    if (turnA) hpB = Math.max(0, hpB - dmg);
    else hpA = Math.max(0, hpA - dmg);

    if (round <= 6 || hpA === 0 || hpB === 0) {
      log.push(`${atk.emoji} ${aName} hits for ${dmg}${isCrit ? ' CRIT!' : ''}`);
    }
    turnA = !turnA;
  }

  const aWon = hpA > hpB || (hpA === hpB && getPetPower(petA) >= getPetPower(petB));
  return { aWon, hpA, hpB, log };
}

export default {
  meta: {
    name: 'pet',
    aliases: ['mypet', 'hatch'],
    usage: 'pet [hatch|name|emoji|bio|upgrade|feed|play|train|heal|duel|lb|release|help]',
    role: 0,
    category: 'Games',
    cooldown: 2,
    description: '1-pet companion system tied to your garden: hatch, name, emoji, upgrade stats, and duel friends in GC.',
  },
  async execute({ api, event, args, user, displayPrefix, reply, registerReply }) {
    const p = displayPrefix || '';
    const sub = (args[0] || 'view').toLowerCase();
    const garden = await getOrCreateGarden(user.uid);
    const pet = garden.pet;

    if (sub === 'help' || sub === 'cmds') return reply(renderPetHelp(p));

    // Hatch strictly 1 pet
    if (sub === 'hatch' || sub === 'egg') {
      if (pet) {
        return reply(`${SYMBOLS.warn} You can only own **1 pet** at a time! Your pet is ${pet.emoji} ${toSansBold(pet.name)} (${pet.rarity}). Use ${p}pet release confirm if you want to hatch a new egg.`);
      }
      const hatchCount = Number(garden.stats?.petHatches || 0);
      const fee = hatchCount > 0 ? REHATCH_COST : 0;
      if (fee > 0 && (user.balance || 0) < fee) {
        return reply(`${SYMBOLS.cross} Re-hatching a new egg costs ${formatMoney(fee)} (you have ${formatMoney(user.balance || 0)}).`);
      }
      const sp = rollPetSpecies();
      const newPet = {
        speciesId: sp.id,
        speciesName: sp.name,
        rarity: sp.rarity,
        name: sp.name,
        emoji: sp.emoji,
        bio: '',
        level: 1,
        xp: 0,
        bond: 15,
        hunger: 100,
        hp: sp.hp,
        atk: sp.atk,
        def: sp.def,
        spd: sp.spd,
        upgrades: { hp: 0, atk: 0, def: 0, spd: 0 },
        wins: 0,
        losses: 0,
        hatchedAt: Date.now(),
        lastTrainedAt: 0,
        lastPlayedAt: 0,
      };
      const nextStats = { ...(garden.stats || {}), petHatches: hatchCount + 1 };
      const writes = [saveGarden(user.uid, { pet: newPet, stats: nextStats })];
      if (fee > 0) writes.push(saveUser(user.uid, { balance: (user.balance || 0) - fee }));
      await Promise.all(writes);
      const ownerName = await getStrictUserName(api, user.uid, { mentionName: user?.name });
      return reply(
        `🥚 Hatching${fee > 0 ? ` (-${formatMoney(fee)})` : ' (FREE first pet!)'}... You got a **${sp.rarity}** ${sp.emoji} ${toSansBold(sp.name)}!\n\n` +
        renderPetCard(newPet, ownerName)
      );
    }

    // Leaderboard works even without owning a pet
    if (sub === 'lb' || sub === 'top') {
      const gardens = (await listGardens({ limit: 80 })).filter((g) => g.pet);
      gardens.sort((a, b) => getPetPower(b.pet) - getPetPower(a.pet));
      const top = gardens.slice(0, 10);
      if (top.length === 0) return reply(`No pets hatched yet! Be first with ${p}pet hatch`);
      const lines = [];
      for (let i = 0; i < top.length; i += 1) {
        const g = top[i];
        const u = await getOrCreateUser(g.uid);
        lines.push(`${i + 1}. ${g.pet.emoji} ${g.pet.name} (Lv.${g.pet.level} · ⚡${getPetPower(g.pet)}) — ${u.name || g.uid}`);
      }
      return reply(buildCard({ title: `🏆 ${toSansBold('TOP PETS')}`, body: lines }));
    }

    if (!pet) {
      return reply(`You don't have a pet yet! Hatch your 1 free pet with ${toSansBold(p + 'pet hatch')}.`);
    }

    // View stats
    if (sub === 'view' || sub === 'stats' || sub === 'info') {
      const ownerName = await getStrictUserName(api, user.uid, { mentionName: user?.name });
      return reply(renderPetCard(pet, ownerName));
    }

    // Rename
    if (sub === 'name' || sub === 'rename') {
      const nextName = args.slice(1).join(' ').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 20);
      if (!nextName) return reply(`Usage: ${p}pet name <new name>`);
      const updated = { ...pet, name: nextName };
      await saveGarden(user.uid, { pet: updated });
      return reply(`${SYMBOLS.check} Renamed your pet to ${updated.emoji} ${toSansBold(updated.name)}!`);
    }

    // Set emoji
    if (sub === 'emoji' || sub === 'icon') {
      const raw = (args[1] || '').trim();
      if (!isSingleEmoji(raw)) {
        return reply(`Usage: ${p}pet emoji <emoji> (example: ${p}pet emoji 🦊)`);
      }
      const updated = { ...pet, emoji: raw };
      await saveGarden(user.uid, { pet: updated });
      return reply(`${SYMBOLS.check} Updated your pet's icon to ${raw} ${toSansBold(updated.name)}!`);
    }

    // Set short bio/motto
    if (sub === 'bio' || sub === 'motto') {
      const bio = args.slice(1).join(' ').replace(/[\r\n]+/g, ' ').trim().slice(0, 60);
      if (!bio) return reply(`Usage: ${p}pet bio <short motto>`);
      await saveGarden(user.uid, { pet: { ...pet, bio } });
      return reply(`${SYMBOLS.check} Updated ${pet.emoji} ${pet.name}'s motto!`);
    }

    // Upgrade stat (supports hp/atk/def/spd or 1/2/3/4)
    if (sub === 'upgrade' || sub === 'up') {
      const statMap = { '1': 'hp', '2': 'atk', '3': 'def', '4': 'spd', hp: 'hp', atk: 'atk', def: 'def', spd: 'spd' };
      const stat = statMap[(args[1] || '').toLowerCase()] || '';
      const upgrades = { hp: 0, atk: 0, def: 0, spd: 0, ...(pet.upgrades || {}) };
      if (!stat) {
        const sent = await reply(buildCard({
          title: `⬆ ${toSansBold('PET UPGRADES')}`,
          subtitle: `Balance: ${toSansBold(formatMoney(user.balance || 0))}`,
          body: [
            `${toSansBold('1.')} ❤️ HP (+18): ${formatMoney(getPetUpgradeCost(upgrades.hp))} [Lv.${upgrades.hp}]`,
            `${toSansBold('2.')} ⚔ ATK (+4): ${formatMoney(getPetUpgradeCost(upgrades.atk))} [Lv.${upgrades.atk}]`,
            `${toSansBold('3.')} 🛡 DEF (+3): ${formatMoney(getPetUpgradeCost(upgrades.def))} [Lv.${upgrades.def}]`,
            `${toSansBold('4.')} ⚡ SPD (+3): ${formatMoney(getPetUpgradeCost(upgrades.spd))} [Lv.${upgrades.spd}]`,
          ],
          footer: `Reply: upgrade <1-4> (or just 1-4) · view · train · feed`,
        }));
        if (sent?.messageID) registerReply(sent.messageID, { commandName: 'pet', mode: 'upgrade', ownerUid: String(user.uid) });
        return sent;
      }
      const cost = getPetUpgradeCost(upgrades[stat]);
      if ((user.balance || 0) < cost) {
        return reply(`${SYMBOLS.cross} Upgrading ${stat.toUpperCase()} costs ${formatMoney(cost)} (you have ${formatMoney(user.balance || 0)}).`);
      }
      const gains = { hp: 18, atk: 4, def: 3, spd: 3 };
      const updated = {
        ...pet,
        [stat]: (pet[stat] || 10) + gains[stat],
        upgrades: { ...upgrades, [stat]: upgrades[stat] + 1 },
      };
      await Promise.all([
        saveUser(user.uid, { balance: (user.balance || 0) - cost }),
        saveGarden(user.uid, { pet: updated }),
      ]);
      const sent = await reply(`${SYMBOLS.check} Upgraded ${updated.emoji} ${toSansBold(updated.name)}'s ${stat.toUpperCase()} by +${gains[stat]} (now ${updated[stat]}) for ${formatMoney(cost)}! Power: ⚡${getPetPower(updated)}\nReply: 1-4 · view · train · duel`);
      if (sent?.messageID) registerReply(sent.messageID, { commandName: 'pet', mode: 'upgrade', ownerUid: String(user.uid) });
      return sent;
    }

    // Feed quick treat
    if (sub === 'feed' || sub === 'treat') {
      const treatCost = 50;
      if ((user.balance || 0) < treatCost) {
        return reply(`${SYMBOLS.warn} Quick treat costs ${formatMoney(treatCost)}. Or feed a garden fruit free with ${p}garden feed <fruitId>!`);
      }
      const { pet: nextPet, leveled } = applyPetXp(pet, 25);
      nextPet.hunger = Math.min(100, (nextPet.hunger ?? 100) + 45);
      nextPet.bond = Math.min(100, (nextPet.bond || 0) + 4);
      await Promise.all([
        saveUser(user.uid, { balance: (user.balance || 0) - treatCost }),
        saveGarden(user.uid, { pet: nextPet }),
      ]);
      return reply(`🍖 Fed ${nextPet.emoji} ${toSansBold(nextPet.name)} a treat! (-${formatMoney(treatCost)})\n+25 XP · +4 Bond · Hunger ${nextPet.hunger}%${leveled ? `\n🎉 LEVEL UP! Now Lv.${nextPet.level}!` : ''}`);
    }

    // Heal
    if (sub === 'heal' || sub === 'rest') {
      const updated = { ...pet, hunger: 100 };
      await saveGarden(user.uid, { pet: updated });
      return reply(`💚 ${updated.emoji} ${updated.name} is rested and back to 100% hunger!`);
    }

    // Play
    if (sub === 'play') {
      const rem = PLAY_COOLDOWN_MS - (Date.now() - (pet.lastPlayedAt || 0));
      if (rem > 0) return reply(`${SYMBOLS.cooldown} Let ${pet.name} catch their breath (${formatDuration(rem)}).`);
      const updated = { ...pet, bond: Math.min(100, (pet.bond || 0) + 5), lastPlayedAt: Date.now() };
      await saveGarden(user.uid, { pet: updated });
      return reply(`🎾 You played with ${updated.emoji} ${toSansBold(updated.name)}! Bond is now ${updated.bond}/100.`);
    }

    // Train
    if (sub === 'train') {
      const rem = TRAIN_COOLDOWN_MS - (Date.now() - (pet.lastTrainedAt || 0));
      if (rem > 0) return reply(`${SYMBOLS.cooldown} ${pet.name} is still resting from training (${formatDuration(rem)}).`);
      const bonusXp = pet.speciesId === 'owl' ? 50 : 35;
      const { pet: nextPet, leveled } = applyPetXp(pet, bonusXp);
      nextPet.hunger = Math.max(0, (nextPet.hunger ?? 100) - 12);
      nextPet.bond = Math.min(100, (nextPet.bond || 0) + 3);
      nextPet.lastTrainedAt = Date.now();
      await saveGarden(user.uid, { pet: nextPet });
      return reply(`💪 Trained ${nextPet.emoji} ${toSansBold(nextPet.name)}! +${bonusXp} XP · +3 Bond · Hunger ${nextPet.hunger}%${leveled ? `\n🎉 LEVEL UP! Now Lv.${nextPet.level}!` : ''}`);
    }

    // Release (so user can re-hatch a new pet for REHATCH_COST)
    if (sub === 'release') {
      if ((args[1] || '').toLowerCase() !== 'confirm') {
        return reply(`${SYMBOLS.warn} Are you sure? Releasing ${pet.emoji} ${pet.name} is permanent (and re-hatching costs ${formatMoney(REHATCH_COST)}).\nType: ${p}pet release confirm`);
      }
      await saveGarden(user.uid, { pet: null });
      return reply(`🍃 You said goodbye to ${pet.emoji} ${pet.name}. Hatch a new egg anytime with ${p}pet hatch!`);
    }

    // GC Pet Duel!
    if (sub === 'duel' || sub === 'fight' || sub === 'battle') {
      if (!event.isGroup) {
        return reply(`${SYMBOLS.warn} Pet duels only work inside a group chat!`);
      }
      const targetInfo = resolveTargetUid({ event, args: args.slice(1), user, allowSelf: false, preferReply: true });
      const targetUid = targetInfo.uid;
      if (!targetUid || String(targetUid) === String(user.uid)) {
        return reply(`Usage: reply to someone with ${p}pet duel [bet] OR ${p}pet duel <@user> [bet]`);
      }
      const rawBet = args.slice(1).find((a) => /^\d+$/.test(a) && a !== targetUid && a.length < 10);
      const bet = rawBet ? Math.max(0, Math.floor(Number(rawBet))) : 0;
      if (bet > 0 && (user.balance || 0) < bet) {
        return reply(`${SYMBOLS.cross} You don't have ${formatMoney(bet)} for this wager.`);
      }
      const targetGarden = await getOrCreateGarden(targetUid);
      if (!targetGarden.pet) {
        return reply(`${SYMBOLS.warn} That player hasn't hatched a pet yet! Tell them to run ${p}pet hatch.`);
      }
      const targetUser = await getOrCreateUser(targetUid);
      if (bet > 0 && (targetUser.balance || 0) < bet) {
        return reply(`${SYMBOLS.warn} Opponent doesn't have ${formatMoney(bet)} to match the bet.`);
      }

      const challengerName = await getStrictUserName(api, user.uid, { mentionName: user?.name });
      const targetName = await getStrictUserName(api, targetUid, { mentionName: targetInfo.mentionName });

      const sent = await reply(buildCard({
        title: `⚔ ${toSansBold('PET DUEL CHALLENGE')}`,
        body: [
          `${pet.emoji} ${pet.name} (⚡${getPetPower(pet)}) — ${challengerName}`,
          `vs`,
          `${targetGarden.pet.emoji} ${targetGarden.pet.name} (⚡${getPetPower(targetGarden.pet)}) — ${targetName}`,
          `Wager: ${bet > 0 ? toSansBold(formatMoney(bet)) : 'Friendly (₱0)'}`,
        ],
        footer: `${targetName}: reply "accept" or "decline"`,
      }));

      if (sent?.messageID) {
        registerReply(sent.messageID, {
          commandName: 'pet',
          mode: 'duel',
          challengerUid: String(user.uid),
          targetUid: String(targetUid),
          challengerName,
          targetName,
          bet,
          done: false,
        });
      }
      return sent;
    }

    return reply(renderPetHelp(p));
  },
  async onReply({ api, event, body, session, user, displayPrefix, reply, registerReply }) {
    if (session?.mode === 'upgrade') {
      if (session.ownerUid && String(event.senderID || '') !== session.ownerUid) return false;
      const clean = String(body || '').trim();
      const tokens = clean.split(/\s+/).filter(Boolean);
      const first = (tokens[0] || '').toLowerCase();
      if (/^[1-4]$/.test(first)) {
        await this.execute({ api, event, args: ['upgrade', first], user, displayPrefix, reply, registerReply });
        return true;
      }
      if (['upgrade', 'up', 'view', 'stats', 'feed', 'play', 'train', 'heal', 'lb', 'help'].includes(first)) {
        await this.execute({ api, event, args: tokens, user, displayPrefix, reply, registerReply });
        return true;
      }
      return false;
    }
    if (session?.mode !== 'duel' || session.done) return false;
    const replyUid = String(event.senderID || '');
    if (replyUid !== session.targetUid) return false;

    const choice = String(body || '').trim().toLowerCase();
    if (choice === 'decline' || choice === 'no') {
      session.done = true;
      await reply(`${SYMBOLS.cross} ${session.targetName} declined the pet duel.`);
      return true;
    }
    if (choice !== 'accept' && choice !== 'yes') return false;

    session.done = true;
    const [gA, gB, uA, uB] = await Promise.all([
      getOrCreateGarden(session.challengerUid),
      getOrCreateGarden(session.targetUid),
      getOrCreateUser(session.challengerUid),
      getOrCreateUser(session.targetUid),
    ]);

    if (!gA.pet || !gB.pet) {
      await reply(`${SYMBOLS.warn} One of the pets is missing — duel cancelled.`);
      return true;
    }

    const bet = Math.max(0, Number(session.bet) || 0);
    if (bet > 0 && ((uA.balance || 0) < bet || (uB.balance || 0) < bet)) {
      await reply(`${SYMBOLS.warn} One player no longer has ${formatMoney(bet)} — duel cancelled.`);
      return true;
    }

    const result = simulateDuel(gA.pet, gA.pet.name, gB.pet, gB.pet.name);
    const winnerUid = result.aWon ? session.challengerUid : session.targetUid;
    const loserUid = result.aWon ? session.targetUid : session.challengerUid;
    const winnerName = result.aWon ? session.challengerName : session.targetName;
    const wPetRaw = result.aWon ? gA.pet : gB.pet;
    const lPetRaw = result.aWon ? gB.pet : gA.pet;
    const wUser = result.aWon ? uA : uB;
    const lUser = result.aWon ? uB : uA;

    const { pet: wPet, leveled: wLvl } = applyPetXp(wPetRaw, 65);
    wPet.wins = (wPet.wins || 0) + 1;
    wPet.bond = Math.min(100, (wPet.bond || 0) + 5);
    wPet.hunger = Math.max(0, (wPet.hunger ?? 100) - 10);

    const { pet: lPet } = applyPetXp(lPetRaw, 20);
    lPet.losses = (lPet.losses || 0) + 1;
    lPet.hunger = Math.max(0, (lPet.hunger ?? 100) - 10);

    const saves = [
      saveGarden(winnerUid, { pet: wPet }),
      saveGarden(loserUid, { pet: lPet }),
    ];
    if (bet > 0) {
      saves.push(
        saveUser(winnerUid, { balance: (wUser.balance || 0) + bet, wins: (wUser.wins || 0) + 1, totalWon: (wUser.totalWon || 0) + bet }),
        saveUser(loserUid, { balance: Math.max(0, (lUser.balance || 0) - bet), losses: (lUser.losses || 0) + 1, totalLost: (lUser.totalLost || 0) + bet })
      );
    }
    await Promise.all(saves);

    await reply(buildCard({
      title: `🏆 ${toSansBold('DUEL RESULT')}`,
      body: [
        ...result.log,
        '',
        `${wPet.emoji} ${toSansBold(wPet.name)} (${winnerName}) WINS!`,
        `HP left — ${gA.pet.name}: ${result.hpA} · ${gB.pet.name}: ${result.hpB}`,
        bet > 0 ? `${SYMBOLS.money} Payout: +${formatMoney(bet)} to ${winnerName}` : `Reward: +65 XP · +5 Bond`,
        ...(wLvl ? [`🎉 ${wPet.name} leveled up to Lv.${wPet.level}!`] : []),
      ],
    }));
    return true;
  },
};
