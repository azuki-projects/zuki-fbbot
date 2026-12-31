import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, SHOP_ITEMS } from '../utils/economy.js';
import { ARROWS, buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

async function purchaseItem(user, itemId, qtyRaw) {
  const item = SHOP_ITEMS.find((i) => i.id === String(itemId || '').toLowerCase());
  if (!item) {
    return `${SYMBOLS.cross} Unknown item "${itemId}". Reply with a valid item ID.`;
  }

  const qty = item.type === 'collectible' ? Math.max(1, Math.min(20, parseInt(qtyRaw || '1', 10) || 1)) : 1;
  const totalCost = item.price * qty;
  const wallet = Math.floor(user.balance || 0);

  if (wallet < totalCost) {
    return `${SYMBOLS.cross} Insufficient coins. Need ${formatMoney(totalCost)}, wallet has ${formatMoney(wallet)}.`;
  }

  const updates = { balance: wallet - totalCost };
  const now = Date.now();
  let extraNote = '';

  if (item.id === 'padlock') {
    updates.shieldUntil = new Date(now + 12 * 60 * 60 * 1000);
    extraNote = `${SYMBOLS.shield} Vault Padlock active for 12 hours.`;
  } else if (item.id === 'clover') {
    updates.multiplierUntil = new Date(now + 6 * 60 * 60 * 1000);
    extraNote = `${SYMBOLS.spark} Lucky Clover 1.5x boost active for 6 hours.`;
  } else if (item.id === 'espresso') {
    const xpUpdate = addXp(user, 120);
    updates.xp = xpUpdate.xp;
    updates.level = xpUpdate.level;
    if (xpUpdate.leveledUp) {
      updates.balance += xpUpdate.bonus;
      extraNote = `${SYMBOLS.bolt} +120 XP! Level Up ${ARROWS.rightThin} Lv.${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)})`;
    } else {
      extraNote = `${SYMBOLS.bolt} +120 XP applied! Now ${xpUpdate.xp} XP at Lv.${xpUpdate.level}.`;
    }
  } else {
    const inv = Array.isArray(user.inventory) ? user.inventory.map((e) => ({ ...e })) : [];
    const found = inv.find((e) => e.itemId === item.id);
    if (found) found.qty += qty;
    else inv.push({ itemId: item.id, qty });
    updates.inventory = inv;
    extraNote = `${SYMBOLS.bag} Added ${qty}x ${item.name} to inventory.`;
  }

  await saveUser(user.uid, updates);
  return buildCard({
    title: `${SYMBOLS.check} ${toSansBold('PURCHASED')} ${qty}x ${item.name}`,
    body: [
      `${toSmallCaps('cost')}: ${formatMoney(totalCost)}`,
      extraNote,
      `${toSmallCaps('wallet')}: ${formatMoney(updates.balance)}`,
    ],
    footer: `Reply: buy <itemId> [qty] to buy more`,
  });
}

function renderShop(user) {
  const body = SHOP_ITEMS.map(
    (item) =>
      `${SYMBOLS.diamond} ${toSansBold(item.name)} (${item.id}) ${ARROWS.rightThin} ${formatMoney(item.price)}\n   ${item.description}`
  );
  return buildCard({
    title: `${SYMBOLS.shop} ${toSansBold('ECONOMY SHOP')}`,
    subtitle: `${toSmallCaps('wallet')}: ${formatMoney(user.balance || 0)}`,
    body,
    footer: `Reply: buy <itemId> [qty]`,
  });
}

export default {
  meta: {
    name: 'shop',
    aliases: ['store', 'buy', 'market'],
    usage: 'shop [buy <itemId> [qty]]',
    role: 0,
    category: 'Economy',
    cooldown: 3,
    description: 'Browse the styled shop and reply directly to buy items.',
  },
  async execute({ args, user, reply, registerReply }) {
    const action = (args[0] || '').toLowerCase();
    const text = action === 'buy' ? await purchaseItem(user, args[1], args[2]) : renderShop(user);
    const sent = await reply(text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'shop', ownerUid: user.uid });
    }
  },
  async onReply({ body, session, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const parts = body.trim().split(/\s+/);
    const first = (parts[0] || '').toLowerCase();
    if (first !== 'buy') return false;
    const text = await purchaseItem(user, parts[1], parts[2]);
    const sent = await reply(text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'shop', ownerUid: user.uid });
    }
    return true;
  },
};
