import { getOrCreateUser, saveUser } from '../utils/db.js';
import { getThreadInfoSafe, getUserName } from '../utils/messenger.js';
import { renderProgressBar } from '../utils/economy.js';
import { pickPairMessage } from '../data/pairMessages.js';
import { ARROWS, BOX, LINES, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const NO_ADMIN_FLAGS = new Set(['noadmin', 'no-admin', 'noadmins', 'dontadmin', 'skipadmin', 'no_admin']);

function resolveAdminSet(config, threadInfo) {
  const admins = new Set();
  if (Array.isArray(config?.adminUids)) {
    for (const id of config.adminUids) {
      if (id) admins.add(String(id).trim());
    }
  }
  if (Array.isArray(threadInfo?.adminIDs)) {
    for (const entry of threadInfo.adminIDs) {
      const id = typeof entry === 'string' ? entry : entry?.id;
      if (id) admins.add(String(id).trim());
    }
  }
  return admins;
}

function buildNameLookup(threadInfo) {
  const map = new Map();
  if (Array.isArray(threadInfo?.userInfo)) {
    for (const info of threadInfo.userInfo) {
      if (info?.id && info?.name) {
        map.set(String(info.id), String(info.name).trim());
      }
    }
  }
  return map;
}

async function resolveMemberName(api, uid, nameLookup) {
  const cleanUid = String(uid);
  const fromThread = nameLookup.get(cleanUid);
  if (fromThread) return fromThread;

  const stored = await getOrCreateUser(cleanUid);
  if (stored?.name && stored.name !== 'Messenger User') {
    return stored.name;
  }

  const fetched = await getUserName(api, cleanUid);
  if (fetched && fetched !== 'Messenger User') {
    await saveUser(cleanUid, { name: fetched });
    return fetched;
  }
  return cleanUid;
}

function formatPairCard({ firstName, secondName, percent, bracket, message, modeLabel }) {
  const bar = renderProgressBar(percent, 100, 10);
  const heart = percent >= 81 ? '💘' : percent >= 61 ? '💖' : percent >= 41 ? '💗' : percent >= 21 ? '💓' : '💔';

  return [
    `${BOX.tl}${LINES.heavy}${BOX.tr}`,
    `${BOX.v} ${heart} ${toSansBold('LOVE PAIR MATCH')}`,
    `${BOX.sep}${LINES.thin}`,
    `${BOX.v} ${SYMBOLS.user} ${firstName}`,
    `${BOX.v} ${ARROWS.both} ${secondName}`,
    `${BOX.sep}${LINES.dashed}`,
    `${BOX.v} ${toSmallCaps('love')} ${ARROWS.rightThin} ${toSansBold(`${percent}%`)} (${bracket})`,
    `${BOX.v} [${bar}]`,
    `${BOX.v} ${toSmallCaps('mode')} ${ARROWS.rightThin} ${modeLabel}`,
    `${BOX.sep}${LINES.dashed}`,
    `${BOX.v} "${message}"`,
    `${BOX.sep}${LINES.thin}`,
    `${BOX.v} ${ARROWS.reply} Reply: again ${SYMBOLS.smallDot} noadmin`,
    `${BOX.bl}${LINES.heavy}${BOX.br}`,
  ].join('\n');
}

async function executePair({ api, threadID, senderUid, senderName, config, botUid, targetUid = '', noAdmin = false }) {
  const threadInfo = await getThreadInfoSafe(api, threadID);
  if (!threadInfo) {
    return { error: `${SYMBOLS.cross} Could not fetch group members right now. Please try again.` };
  }

  const nameLookup = buildNameLookup(threadInfo);
  const adminSet = resolveAdminSet(config, threadInfo);
  const participantIDs = Array.isArray(threadInfo.participantIDs)
    ? threadInfo.participantIDs.map((id) => String(id))
    : [...nameLookup.keys()];

  let chosenUid = '';
  let modeLabel = noAdmin ? 'Random (no admins)' : 'Random GC member';

  if (targetUid) {
    const cleanTarget = String(targetUid).trim();
    if (cleanTarget === String(senderUid)) {
      return { error: `${SYMBOLS.warn} You cannot pair with yourself. Mention or reply to someone else.` };
    }
    if (botUid && cleanTarget === String(botUid)) {
      return { error: `${SYMBOLS.warn} You cannot pair with the bot. Pick a group member instead.` };
    }
    if (noAdmin && adminSet.has(cleanTarget)) {
      return { error: `${SYMBOLS.warn} That user is an admin and excluded by noadmin mode.` };
    }
    chosenUid = cleanTarget;
    modeLabel = 'Selected match';
  } else {
    const pool = participantIDs.filter((uid) => {
      if (!uid) return false;
      if (uid === String(senderUid)) return false;
      if (botUid && uid === String(botUid)) return false;
      if (noAdmin && adminSet.has(uid)) return false;
      return true;
    });

    const uniquePool = [...new Set(pool)];
    if (uniquePool.length === 0) {
      return {
        error: noAdmin
          ? `${SYMBOLS.warn} No non-admin members are available to pair with in this group.`
          : `${SYMBOLS.warn} No other group members are available to pair with right now.`,
      };
    }

    chosenUid = uniquePool[Math.floor(Math.random() * uniquePool.length)];
  }

  const firstName =
    senderName && senderName !== 'Messenger User'
      ? senderName
      : await resolveMemberName(api, senderUid, nameLookup);
  const secondName = await resolveMemberName(api, chosenUid, nameLookup);

  const percent = Math.floor(Math.random() * 101);
  const { bracket, message } = pickPairMessage(percent);

  return {
    text: formatPairCard({ firstName, secondName, percent, bracket, message, modeLabel }),
    noAdmin,
  };
}

export default {
  meta: {
    name: 'pair',
    aliases: ['match', 'couple'],
    usage: 'pair [noadmin | @mention] (or reply to a user)',
    role: 0,
    category: 'Games',
    cooldown: 5,
    description: 'Pairs you with a random group member (or replied/mentioned user) with a bordered love meter.',
  },
  async execute({ api, event, args, config, user, botUid, reply, registerReply }) {
    if (!event.isGroup) {
      return reply(`${SYMBOLS.warn} This command works in group chats only.`);
    }

    const joined = args.join(' ').toLowerCase();
    const noAdmin =
      args.some((arg) => NO_ADMIN_FLAGS.has(arg.toLowerCase())) ||
      joined.includes('no admin') ||
      joined.includes('dont admin') ||
      joined.includes("don't admin");

    let targetUid = '';
    const mentionIds = Object.keys(event.mentions || {});
    if (mentionIds.length > 0) {
      targetUid = String(mentionIds[0]);
    } else if (event.type === 'message_reply' && event.messageReply?.senderID) {
      targetUid = String(event.messageReply.senderID);
    }

    const result = await executePair({
      api,
      threadID: event.threadID,
      senderUid: user.uid,
      senderName: user.name,
      config,
      botUid,
      targetUid,
      noAdmin,
    });

    if (result.error) return reply(result.error);

    const sent = await reply(result.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'pair',
        ownerUid: user.uid,
        botUid,
        noAdmin: result.noAdmin,
      });
    }
  },
  async onReply({ api, event, body, session, config, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    if (!event.isGroup) return false;

    const action = body.trim().toLowerCase();
    let noAdmin = Boolean(session.noAdmin);
    if (NO_ADMIN_FLAGS.has(action) || action === 'no admin' || action === 'dont admin' || action === "don't admin") {
      noAdmin = true;
    } else if (['again', 'repair', 're', 'next', 'pair'].includes(action)) {
      noAdmin = Boolean(session.noAdmin);
    } else if (action === 'all' || action === 'any') {
      noAdmin = false;
    } else {
      return false;
    }

    const result = await executePair({
      api,
      threadID: event.threadID,
      senderUid: user.uid,
      senderName: user.name,
      config,
      botUid: session.botUid,
      noAdmin,
    });

    if (result.error) {
      await reply(result.error);
      return true;
    }

    const sent = await reply(result.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'pair',
        ownerUid: user.uid,
        botUid: session.botUid,
        noAdmin: result.noAdmin,
      });
    }
    return true;
  },
};
