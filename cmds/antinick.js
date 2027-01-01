import { saveThread } from '../utils/db.js';
import { getThreadInfoSafe } from '../utils/messenger.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

function snapshotNicknames(threadInfo) {
  const locked = {};
  const nicknames =
    threadInfo && threadInfo.nicknames && typeof threadInfo.nicknames === 'object'
      ? threadInfo.nicknames
      : {};
  const participants = Array.isArray(threadInfo?.participantIDs)
    ? threadInfo.participantIDs.map(String)
    : [];

  for (const uid of participants) {
    locked[uid] = typeof nicknames[uid] === 'string' ? nicknames[uid] : '';
  }
  for (const [uid, nick] of Object.entries(nicknames)) {
    const cleanUid = String(uid);
    if (!Object.prototype.hasOwnProperty.call(locked, cleanUid)) {
      locked[cleanUid] = typeof nick === 'string' ? nick : '';
    }
  }
  return locked;
}

export default {
  meta: {
    name: 'antinick',
    aliases: ['an', 'antichangenick', 'locknick'],
    usage: 'antinick <on | off | refresh | status>',
    role: 1,
    category: 'Group',
    cooldown: 3,
    description: 'Admin-only, per-GC. Snapshots every member nickname in this group chat and reverts any changes.',
  },
  async execute({ api, event, args, thread, displayPrefix, reply }) {
    if (!event.isGroup) {
      return reply(`${SYMBOLS.cross} This command can only be used inside a group chat.`);
    }

    const sub = (args[0] || 'status').toLowerCase();
    const isEnabled = Boolean(thread.antiNickEnabled);
    const currentLocked =
      thread.lockedNicknames && typeof thread.lockedNicknames === 'object'
        ? thread.lockedNicknames
        : {};
    const lockedCount = Object.keys(currentLocked).length;

    if (sub === 'on' || sub === 'enable' || sub === 'lock' || sub === 'refresh' || sub === 'sync') {
      const threadInfo = await getThreadInfoSafe(api, event.threadID);
      if (!threadInfo) {
        return reply(`${SYMBOLS.cross} Could not fetch group chat info to lock nicknames. Try again.`);
      }

      const snapshot = snapshotNicknames(threadInfo);
      const count = Object.keys(snapshot).length;
      if (count === 0) {
        return reply(`${SYMBOLS.warn} No members found to lock nicknames for.`);
      }

      await saveThread(thread.threadID, {
        name: threadInfo.name || thread.name,
        antiNickEnabled: true,
        lockedNicknames: snapshot,
      });

      const verb = sub === 'refresh' || sub === 'sync' ? 'REFRESHED' : 'ENABLED';
      return reply(
        buildCard({
          title: `🔒 ${toSansBold(`ANTI-NICK ${verb}`)}`,
          body: [
            `${toSmallCaps('locked members')}: ${count}`,
            `${toSmallCaps('scope')}: This group chat only`,
            `Any nickname changes in this GC will be automatically reverted.`,
          ],
          footer: `Use ${displayPrefix}antinick off to unlock`,
        })
      );
    }

    if (sub === 'off' || sub === 'disable' || sub === 'unlock') {
      await saveThread(thread.threadID, {
        antiNickEnabled: false,
        lockedNicknames: {},
      });
      return reply(
        `${SYMBOLS.warn} Anti-change-nickname is now ${toSansBold('DISABLED')} for this group chat. Nicknames are unlocked.`
      );
    }

    return reply(
      buildCard({
        title: `🔒 ${toSansBold('ANTI-NICK STATUS')}`,
        body: [
          `${toSmallCaps('group')}: ${isEnabled ? `${SYMBOLS.check} Locked` : `${SYMBOLS.cross} Unlocked`}`,
          `${toSmallCaps('locked members')}: ${lockedCount}`,
          `${toSmallCaps('scope')}: This group chat only (admins only)`,
        ],
        footer: `${displayPrefix}antinick on/off ${SYMBOLS.smallDot} ${displayPrefix}antinick refresh`,
      })
    );
  },
};
