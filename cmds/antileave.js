import { saveThread } from '../utils/db.js';
import { getStrictUserName, isBotUser, resolveTargetUid } from '../utils/users.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const IGNORE_SUBS = new Set(['ignore', 'addignore', 'exempt', 'skip', 'exclude']);
const ALLOW_SUBS = new Set(['allow', 'unignore', 'removeignore', 'include', 'unexempt']);

export default {
  meta: {
    name: 'antileave',
    aliases: ['al', 'anti-leave'],
    usage: 'antileave <on | off | ignore | allow | list | status>',
    role: 1,
    category: 'Group',
    cooldown: 3,
    description: 'Admin-only, per-GC. Automatically re-adds members who leave this group chat unless ignored.',
  },
  async execute({ api, event, args, user, thread, botUid, displayPrefix, reply }) {
    if (!event.isGroup) {
      return reply(`${SYMBOLS.cross} This command can only be used inside a group chat.`);
    }

    const sub = (args[0] || 'status').toLowerCase();
    const isEnabled = Boolean(thread.antiLeaveEnabled);
    const ignored = Array.isArray(thread.antiLeaveIgnored)
      ? [...new Set(thread.antiLeaveIgnored.map(String))]
      : [];

    if (sub === 'on' || sub === 'enable') {
      await saveThread(thread.threadID, { antiLeaveEnabled: true });
      return reply(
        `${SYMBOLS.check} Anti-leave is now ${toSansBold('ENABLED')} for this group chat.\nMembers who leave (unless ignored) will be added back automatically.`
      );
    }

    if (sub === 'off' || sub === 'disable') {
      await saveThread(thread.threadID, { antiLeaveEnabled: false });
      return reply(`${SYMBOLS.warn} Anti-leave is now ${toSansBold('DISABLED')} for this group chat.`);
    }

    if (IGNORE_SUBS.has(sub) || ALLOW_SUBS.has(sub)) {
      const isIgnore = IGNORE_SUBS.has(sub);
      const resolved = resolveTargetUid({
        event,
        args: args.slice(1),
        user,
        allowSelf: false,
        botUid,
      });

      if (!resolved.uid) {
        return reply(
          `${SYMBOLS.warn} Reply to a user, @mention them, or pass their UID.\nExample: ${displayPrefix}antileave ${isIgnore ? 'ignore' : 'allow'} @user`
        );
      }

      const targetUid = String(resolved.uid);
      if (isBotUser(targetUid, botUid)) {
        return reply(`${SYMBOLS.info} The bot is already excluded from anti-leave.`);
      }

      const targetName = await getStrictUserName(api, targetUid, {
        mentionName: resolved.mentionName,
      });

      if (isIgnore) {
        if (!ignored.includes(targetUid)) ignored.push(targetUid);
        await saveThread(thread.threadID, { antiLeaveIgnored: ignored });
        return reply(
          `${SYMBOLS.check} ${targetName} is now ${toSansBold('IGNORED')} by anti-leave in this group chat.`
        );
      }

      const nextIgnored = ignored.filter((id) => id !== targetUid);
      await saveThread(thread.threadID, { antiLeaveIgnored: nextIgnored });
      return reply(
        `${SYMBOLS.check} ${targetName} was ${toSansBold('REMOVED')} from the anti-leave ignore list in this group chat.`
      );
    }

    if (sub === 'list' || sub === 'ignored') {
      if (ignored.length === 0) {
        return reply(`${SYMBOLS.info} No users are ignored by anti-leave in this group chat.`);
      }
      const lines = [];
      for (const uid of ignored.slice(0, 25)) {
        const name = await getStrictUserName(api, uid);
        lines.push(`${SYMBOLS.smallDot} ${name} (${uid})`);
      }
      return reply(
        buildCard({
          title: `${SYMBOLS.info} ${toSansBold('ANTI-LEAVE IGNORE LIST')}`,
          body: lines,
          footer: `${ignored.length} ignored in this group chat`,
        })
      );
    }

    return reply(
      buildCard({
        title: `${SYMBOLS.info} ${toSansBold('ANTI-LEAVE STATUS')}`,
        body: [
          `${toSmallCaps('group')}: ${isEnabled ? `${SYMBOLS.check} Enabled` : `${SYMBOLS.cross} Disabled`}`,
          `${toSmallCaps('ignored')}: ${ignored.length} user(s)`,
          `${toSmallCaps('scope')}: This group chat only (admins only)`,
        ],
        footer: `${displayPrefix}antileave on/off ${SYMBOLS.smallDot} ignore/allow (reply or @mention) ${SYMBOLS.smallDot} list`,
      })
    );
  },
};
