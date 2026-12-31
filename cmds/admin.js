import { getOrCreateUser, saveConfig, saveUser } from '../utils/db.js';
import { formatMoney } from '../utils/economy.js';
import { isValidUid } from '../utils/validator.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'admin',
    aliases: ['cfg', 'config', 'sys'],
    usage: 'admin <prefix|noprefix|nick|addadmin|rmadmin|give|take> <value>',
    role: 2,
    category: 'Admin',
    cooldown: 2,
    description: 'Configure bot prefix, no-prefix mode, auto-nickname, admin UIDs, or adjust player balances.',
  },
  async execute({ args, config, event, displayPrefix, reply }) {
    const sub = (args[0] || '').toLowerCase();
    const rest = args.slice(1).join(' ').trim();

    if (sub === 'prefix') {
      if (!rest) return reply(`Current prefix: "${config.prefix}"`);
      await saveConfig({ prefix: rest.slice(0, 6), noPrefix: false });
      return reply(`${SYMBOLS.check} Prefix updated to "${rest.slice(0, 6)}".`);
    }

    if (sub === 'noprefix') {
      const toggle = rest.toLowerCase();
      const next = toggle === 'on' || toggle === 'true' ? true : toggle === 'off' || toggle === 'false' ? false : !config.noPrefix;
      await saveConfig({ noPrefix: next });
      return reply(`${SYMBOLS.check} No-prefix mode is now ${next ? 'ENABLED' : 'DISABLED'}.`);
    }

    if (sub === 'nick' || sub === 'nickname') {
      if (!rest) return reply(`Current auto-nickname: "${config.botNickname}"`);
      await saveConfig({ botNickname: rest.slice(0, 64) });
      return reply(`${SYMBOLS.check} Auto-nickname updated to "${rest.slice(0, 64)}".`);
    }

    if (sub === 'addadmin') {
      const uid = Object.keys(event.mentions || {})[0] || args[1];
      if (!isValidUid(uid)) return reply(`${SYMBOLS.cross} Provide a valid numeric Facebook UID.`);
      const admins = [...new Set([...(config.adminUids || []), uid])];
      await saveConfig({ adminUids: admins });
      return reply(`${SYMBOLS.check} Added ${uid} as Bot Admin (${admins.length} total).`);
    }

    if (sub === 'rmadmin' || sub === 'removeadmin') {
      const uid = Object.keys(event.mentions || {})[0] || args[1];
      const admins = (config.adminUids || []).filter((id) => id !== uid);
      await saveConfig({ adminUids: admins });
      return reply(`${SYMBOLS.check} Removed ${uid} from Bot Admins (${admins.length} total).`);
    }

    if (sub === 'give' || sub === 'take') {
      const mentionId = Object.keys(event.mentions || {})[0];
      const uid = mentionId || args[1];
      const amt = Math.floor(Number(args[args.length - 1]));
      if (!isValidUid(uid) || !Number.isFinite(amt) || amt <= 0) {
        return reply(`Usage: ${displayPrefix}admin ${sub} <@mention | uid> <amount>`);
      }
      const target = await getOrCreateUser(uid);
      const next = sub === 'give' ? Math.floor(target.balance || 0) + amt : Math.max(0, Math.floor(target.balance || 0) - amt);
      await saveUser(uid, { balance: next });
      return reply(`${SYMBOLS.check} ${sub === 'give' ? 'Added' : 'Removed'} ${formatMoney(amt)} for ${target.name}.\nWallet: ${formatMoney(next)}`);
    }

    return reply(
      buildCard({
        title: `${SYMBOLS.gear} ${toSansBold('ADMIN CONTROLS')}`,
        body: treeList([
          `${displayPrefix}admin prefix <symbol>`,
          `${displayPrefix}admin noprefix <on|off>`,
          `${displayPrefix}admin nick <nickname>`,
          `${displayPrefix}admin addadmin <uid>`,
          `${displayPrefix}admin rmadmin <uid>`,
          `${displayPrefix}admin give <uid> <amount>`,
          `${displayPrefix}admin take <uid> <amount>`,
        ]),
      })
    );
  },
};
