import { addUserToGroup, react } from '../utils/messenger.js';
import { getStrictUserName, isBotUser } from '../utils/users.js';
import { logger } from '../utils/logger.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

const UID_REGEX = /^\d{5,25}$/;
const MAX_ADD_PER_CMD = 10;

export default {
  meta: {
    name: 'add',
    aliases: ['invite', 'adduser'],
    usage: 'add <uid> [uid...]',
    role: 0,
    category: 'Group',
    cooldown: 5,
    description: 'Adds one or more Facebook users to this group chat by numeric UID.',
  },
  async execute({ api, event, args, botUid, displayPrefix, reply }) {
    if (!event.isGroup) {
      return reply(`${SYMBOLS.cross} This command can only be used inside a group chat.`);
    }

    const uids = [];
    const seen = new Set();
    for (const raw of args) {
      const parts = String(raw || '').split(/[,\s]+/);
      for (const p of parts) {
        const clean = p.trim();
        if (UID_REGEX.test(clean) && !seen.has(clean)) {
          seen.add(clean);
          uids.push(clean);
        }
      }
    }

    if (uids.length === 0) {
      return reply(
        `${SYMBOLS.warn} Provide a valid numeric Facebook UID.\nUsage: ${displayPrefix}add <uid>`
      );
    }

    const batch = uids.slice(0, MAX_ADD_PER_CMD);
    const lines = [];
    let addedCount = 0;

    for (const uid of batch) {
      if (isBotUser(uid, botUid)) {
        lines.push(`${SYMBOLS.info} Skipped bot UID (${uid}).`);
        continue;
      }

      const name = await getStrictUserName(api, uid);
      const res = await addUserToGroup(api, uid, event.threadID);
      if (res.ok) {
        addedCount += 1;
        lines.push(`${SYMBOLS.check} Added ${name} (${uid})`);
        logger.info('add', `Added ${name} (${uid}) to thread ${event.threadID}.`);
      } else {
        lines.push(`${SYMBOLS.cross} ${name} (${uid}): ${res.error || 'Could not add user.'}`);
        logger.warn('add', `Failed to add ${uid} to thread ${event.threadID}: ${res.error}`);
      }
    }

    react(api, addedCount > 0 ? SYMBOLS.check : SYMBOLS.cross, event.messageID);

    if (batch.length === 1) {
      return reply(lines[0]);
    }

    return reply(
      buildCard({
        title: `${SYMBOLS.info} ${toSansBold('ADD MEMBERS')}`,
        body: lines,
        footer: `Added ${addedCount}/${batch.length}`,
      })
    );
  },
};
