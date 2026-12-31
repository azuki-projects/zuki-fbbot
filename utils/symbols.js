export const ARROWS = {
  right: '➜',
  rightThin: '→',
  rightBold: '➤',
  rightDouble: '»',
  left: '←',
  leftDouble: '«',
  up: '↑',
  down: '↓',
  both: '⇄',
  swap: '⇆',
  branch: '├─',
  branchEnd: '└─',
  reply: '↳',
};

export const SYMBOLS = {
  dot: '•',
  smallDot: '·',
  diamond: '◆',
  diamondOutline: '◇',
  star: '★',
  starOutline: '☆',
  spark: '✦',
  check: '✔',
  cross: '✖',
  warn: '⚠',
  info: 'ⓘ',
  cooldown: '⏳',
  coin: '₱',
  trophy: '🏆',
  crown: '👑',
  shield: '🛡',
  bolt: '⚡',
  fire: '🔥',
  dice: '🎲',
  cards: '🃏',
  slot: '🎰',
  money: '💰',
  bank: '🏦',
  bag: '🎒',
  shop: '🛒',
  book: '📖',
  lock: '🔒',
  ban: '⛔',
  gear: '⚙',
  group: '👥',
  user: '👤',
};

export const LINES = {
  thin: '────────────────────',
  double: '════════════════════',
  dashed: '┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄',
  heavy: '━━━━━━━━━━━━━━━━━━━━',
  short: '────────────',
};

export const BOX = {
  tl: '╭',
  tr: '╮',
  bl: '╰',
  br: '╯',
  h: '─',
  v: '│',
  sep: '├',
};

/**
 * Formats a clean stylized Messenger card with optional header, body lines, and reply footer.
 */
export function buildCard({ title, subtitle = '', body = [], footer = '' }) {
  const parts = [];
  parts.push(`${BOX.tl}${BOX.h} ${title}`);
  if (subtitle) {
    parts.push(`${BOX.v} ${subtitle}`);
  }
  parts.push(LINES.thin);
  for (const line of body) {
    parts.push(line);
  }
  if (footer) {
    parts.push(LINES.dashed);
    parts.push(`${ARROWS.reply} ${footer}`);
  }
  parts.push(`${BOX.bl}${LINES.short}`);
  return parts.join('\n');
}

export function treeList(items) {
  return items.map((item, idx) => {
    const prefix = idx === items.length - 1 ? ARROWS.branchEnd : ARROWS.branch;
    return `${prefix} ${item}`;
  });
}
