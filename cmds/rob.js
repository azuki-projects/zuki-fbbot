import { getOrCreateUser, saveUser } from '../utils/db.js';
import { formatDuration, formatMoney, hasActiveBuff } from '../utils/economy.js';
import { getStrictUserName, resolveTargetUid } from '../utils/users.js';
import { ECONOMY_DEFAULTS } from '../data/config.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'rob',
    aliases: ['steal', 'heist'],
    usage: 'rob <@mention | uid> (or reply to a user)',
    role: 0,
    category: 'Economy',
    cooldown: 10,
    description: 'Attempt to steal coins from another player wallet. Blocked by Vault Padlock.',
  },
  async execute({ api, args, event, user, threadInfo, displayPrefix, reply }) {
    const now = Date.now();
    const last = user.lastRob ? new Date(user.lastRob).getTime() : 0;
    if (last && now - last < ECONOMY_DEFAULTS.robCooldownMs) {
      return reply(`${SYMBOLS.cooldown} Try another heist in ${formatDuration(ECONOMY_DEFAULTS.robCooldownMs - (now - last))}.`);
    }

    const resolved = resolveTargetUid({ event, args, user, allowSelf: false });
    const targetId = resolved.uid;
    if (!targetId) return reply(`Usage: ${displayPrefix}rob <@mention | uid> (or reply to a user)`);
    if (resolved.isSelf) return reply(`${SYMBOLS.cross} You cannot rob yourself.`);

    const wallet = Math.floor(user.balance || 0);
    if (wallet < 200) {
      return reply(`${SYMBOLS.cross} You need at least ${formatMoney(200)} in your wallet for potential fines.`);
    }

    const target = await getOrCreateUser(targetId);
    const targetName = await getStrictUserName(api, targetId, {
      threadInfo,
      mentionName: resolved.mentionName,
    });

    if (hasActiveBuff(target, 'shieldUntil')) {
      await saveUser(user.uid, { lastRob: new Date(now) });
      return reply(`${SYMBOLS.shield} ${targetName} has an active Vault Padlock! Heist blocked.`);
    }

    const targetWallet = Math.floor(target.balance || 0);
    if (targetWallet < 150) {
      return reply(`${SYMBOLS.info} ${targetName} does not have enough coins in their wallet to rob.`);
    }

    const success = Math.random() < 0.42;
    if (success) {
      const percent = 0.12 + Math.random() * 0.22;
      const stolen = Math.max(50, Math.min(Math.floor(targetWallet * percent), 5000));
      await saveUser(user.uid, {
        balance: wallet + stolen,
        wins: (user.wins || 0) + 1,
        totalWon: (user.totalWon || 0) + stolen,
        lastRob: new Date(now),
      });
      await saveUser(targetId, { balance: targetWallet - stolen });
      return reply(
        buildCard({
          title: `${SYMBOLS.check} ${toSansBold('HEIST SUCCESS')}`,
          body: [
            `Stole ${toSansBold(formatMoney(stolen))} from ${targetName}!`,
            `${toSmallCaps('wallet')}: ${formatMoney(wallet + stolen)}`,
          ],
        })
      );
    }

    const fine = Math.min(wallet, Math.max(120, Math.floor(wallet * 0.15)));
    await saveUser(user.uid, {
      balance: wallet - fine,
      losses: (user.losses || 0) + 1,
      totalLost: (user.totalLost || 0) + fine,
      lastRob: new Date(now),
    });
    return reply(
      buildCard({
        title: `${SYMBOLS.cross} ${toSansBold('CAUGHT!')}`,
        body: [
          `Failed to rob ${targetName} and paid a ${formatMoney(fine)} fine.`,
          `${toSmallCaps('wallet')}: ${formatMoney(wallet - fine)}`,
        ],
      })
    );
  },
};
