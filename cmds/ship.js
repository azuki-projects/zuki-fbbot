import { getThreadInfoSafe } from '../utils/messenger.js';
import { getStrictUserName, isBotUser, resolveMentions, resolveTargetUid } from '../utils/users.js';
import { renderProgressBar } from '../utils/economy.js';
import { pickPairMessage } from '../data/pairMessages.js';
import { ARROWS, BOX, LINES, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const NO_ADMIN_FLAGS = new Set(['noadmin', 'no-admin', 'noadmins', 'dontadmin', 'skipadmin', 'no_admin']);
const TWO_RANDOM_FLAGS = new Set(['random', '2random', 'two', 'any2']);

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

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function formatShipCard({ firstName, secondName, percent, bracket, message, modeLabel }) {
  const bar = renderProgressBar(percent, 100, 10);
  const heart = percent >= 81 ? '💘' : percent >= 61 ? '💖' : percent >= 41 ? '💗' : percent >= 21 ? '💓' : '💔';

  return [
    `${BOX.tl}${LINES.heavy}${BOX.tr}`,
    `${BOX.v} ${heart} ${toSansBold('SHIP MATCH')}`,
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
    `${BOX.v} ${ARROWS.reply} Reply: again ${SYMBOLS.smallDot} noadmin ${SYMBOLS.smallDot} random`,
    `${BOX.bl}${LINES.heavy}${BOX.br}`,
  ].join('\n');
}

async function executeShip({
  api,
  threadID,
  eventIsGroup,
  senderUid,
  senderName,
  config,
  botUid,
  mentions = [],
  replyTargetUid = '',
  noAdmin = false,
  twoRandom = false,
}) {
  const threadInfo = await getThreadInfoSafe(api, threadID);
  if (!threadInfo) {
    return { error: `${SYMBOLS.cross} Could not fetch group members from getThreadInfo. Please try again.` };
  }

  if (!eventIsGroup && !threadInfo.isGroup) {
    return { error: `${SYMBOLS.warn} This command works in group chats only.` };
  }

  const adminSet = resolveAdminSet(config, threadInfo);
  const infoIds = Array.isArray(threadInfo.userInfo) ? threadInfo.userInfo.map((i) => String(i?.id || '')) : [];
  const participantIDs = [
    ...new Set([
      ...(Array.isArray(threadInfo.participantIDs) ? threadInfo.participantIDs.map((id) => String(id)) : []),
      ...infoIds,
    ]),
  ].filter(Boolean);

  let firstUid = String(senderUid);
  let secondUid = '';
  let firstMentionName = '';
  let secondMentionName = '';
  let modeLabel = noAdmin ? 'Random (no admins)' : 'Random GC member';

  if (mentions.length >= 2) {
    firstUid = String(mentions[0].uid);
    firstMentionName = mentions[0].name;
    secondUid = String(mentions[1].uid);
    secondMentionName = mentions[1].name;
    modeLabel = 'Mentioned pair';
  } else if (mentions.length === 1) {
    secondUid = String(mentions[0].uid);
    secondMentionName = mentions[0].name;
    if (secondUid === String(senderUid)) {
      return { error: `${SYMBOLS.warn} You cannot ship yourself. Mention or reply to someone else.` };
    }
    if (isBotUser(secondUid, botUid)) {
      return { error: `${SYMBOLS.warn} You cannot ship with the bot. Pick a group member instead.` };
    }
    if (noAdmin && adminSet.has(secondUid)) {
      return { error: `${SYMBOLS.warn} That user is an admin and excluded by noadmin mode.` };
    }
    modeLabel = 'Selected match';
  } else if (replyTargetUid) {
    secondUid = String(replyTargetUid).trim();
    if (secondUid === String(senderUid)) {
      return { error: `${SYMBOLS.warn} You cannot ship yourself. Reply to someone else.` };
    }
    if (isBotUser(secondUid, botUid)) {
      return { error: `${SYMBOLS.warn} You cannot ship with the bot. Pick a group member instead.` };
    }
    if (noAdmin && adminSet.has(secondUid)) {
      return { error: `${SYMBOLS.warn} That user is an admin and excluded by noadmin mode.` };
    }
    modeLabel = 'Replied match';
  } else if (twoRandom) {
    const pool = participantIDs.filter((uid) => {
      if (isBotUser(uid, botUid)) return false;
      if (noAdmin && adminSet.has(uid)) return false;
      return true;
    });
    if (pool.length < 2) {
      return {
        error: noAdmin
          ? `${SYMBOLS.warn} Need at least 2 non-admin members in this group to ship randomly.`
          : `${SYMBOLS.warn} Need at least 2 members in this group to ship randomly.`,
      };
    }
    firstUid = pickRandom(pool);
    const remaining = pool.filter((uid) => uid !== firstUid);
    secondUid = pickRandom(remaining);
    modeLabel = noAdmin ? 'Two random (no admins)' : 'Two random GC members';
  } else {
    const pool = participantIDs.filter((uid) => {
      if (uid === String(senderUid)) return false;
      if (isBotUser(uid, botUid)) return false;
      if (noAdmin && adminSet.has(uid)) return false;
      return true;
    });
    if (pool.length === 0) {
      return {
        error: noAdmin
          ? `${SYMBOLS.warn} No non-admin members are available to ship with in this group.`
          : `${SYMBOLS.warn} No other group members are available to ship with right now.`,
      };
    }
    secondUid = pickRandom(pool);
  }

  const firstName = await getStrictUserName(api, firstUid, {
    threadInfo,
    mentionName: firstMentionName || (firstUid === String(senderUid) ? senderName : ''),
  });
  const secondName = await getStrictUserName(api, secondUid, {
    threadInfo,
    mentionName: secondMentionName,
  });

  const percent = Math.floor(Math.random() * 101);
  const { bracket, message } = pickPairMessage(percent);

  return {
    text: formatShipCard({ firstName, secondName, percent, bracket, message, modeLabel }),
    noAdmin,
    twoRandom,
  };
}

export default {
  meta: {
    name: 'ship',
    aliases: ['pair', 'match', 'couple', 'lovecheck', 'compat'],
    usage: 'ship [noadmin | random | @user | @user1 @user2] (or reply to a user)',
    role: 0,
    category: 'Games',
    cooldown: 5,
    description: 'Randomly pairs you (or two members) in a group chat using getThreadInfo with a bordered love meter.',
  },
  async execute({ api, event, args, config, user, botUid, reply, registerReply }) {
    const joined = args.join(' ').toLowerCase();
    const noAdmin =
      args.some((arg) => NO_ADMIN_FLAGS.has(arg.toLowerCase())) ||
      joined.includes('no admin') ||
      joined.includes('dont admin') ||
      joined.includes("don't admin");
    const twoRandom = args.some((arg) => TWO_RANDOM_FLAGS.has(arg.toLowerCase()));

    const mentions = resolveMentions(event);
    const target = resolveTargetUid({ event, args: [], user, allowSelf: false, botUid });
    const replyTargetUid = mentions.length === 0 && target.source === 'reply' ? target.uid : '';

    const result = await executeShip({
      api,
      threadID: event.threadID,
      eventIsGroup: Boolean(event.isGroup),
      senderUid: user.uid,
      senderName: user.name,
      config,
      botUid,
      mentions,
      replyTargetUid,
      noAdmin,
      twoRandom,
    });

    if (result.error) return reply(result.error);

    const sent = await reply(result.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'ship',
        ownerUid: user.uid,
        botUid,
        noAdmin: result.noAdmin,
        twoRandom: result.twoRandom,
      });
    }
  },
  async onReply({ api, event, body, session, config, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;

    const action = body.trim().toLowerCase();
    let noAdmin = Boolean(session.noAdmin);
    let twoRandom = Boolean(session.twoRandom);

    if (NO_ADMIN_FLAGS.has(action) || action === 'no admin' || action === 'dont admin' || action === "don't admin") {
      noAdmin = true;
    } else if (TWO_RANDOM_FLAGS.has(action)) {
      twoRandom = true;
    } else if (['again', 'reship', 'repair', 're', 'next', 'ship', 'pair'].includes(action)) {
      // keep previous mode
    } else if (action === 'all' || action === 'any') {
      noAdmin = false;
      twoRandom = false;
    } else {
      return false;
    }

    const result = await executeShip({
      api,
      threadID: event.threadID,
      eventIsGroup: Boolean(event.isGroup),
      senderUid: user.uid,
      senderName: user.name,
      config,
      botUid: session.botUid,
      noAdmin,
      twoRandom,
    });

    if (result.error) {
      await reply(result.error);
      return true;
    }

    const sent = await reply(result.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'ship',
        ownerUid: user.uid,
        botUid: session.botUid,
        noAdmin: result.noAdmin,
        twoRandom: result.twoRandom,
      });
    }
    return true;
  },
};
