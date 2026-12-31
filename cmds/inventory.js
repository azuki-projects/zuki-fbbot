import { saveUser } from '../utils/db.js';
import { formatDuration, formatMoney, hasActiveBuff, SHOP_ITEMS } from '../utils/economy.js';
import { ARROWS, buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

async function sellItem(user, itemIdRaw, qtyRaw) {
  const itemId = String(itemIdRaw || '').toLowerCase();
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) return `${SYMBOLS.cross} Unknown item "${itemId}".`;

  const inv = Array.isArray(user.inventory) ? user.inventory.map((e) => ({ ...e })) : [];
  const entry = inv.find((e) => e.itemId === itemId);
  if (!entry || entry.qty <= 0) {
    return `${SYMBOLS.cross} You do not own any ${item.name}.`;
  }

  const qty = Math.max(1, Math.min(entry.qty, parseInt(qtyRaw || '1', 10) || 1));
  entry.qty -= qty;
  const updatedInv = inv.filter((e) => e.qty > 0);
  const payout = item.sellPrice * qty;
  const nextWallet = Math.floor(user.balance || 0) + payout;

  await saveUser(user.uid, { inventory: updatedInv, balance: nextWallet });

  return buildCard({
    title: `${SYMBOLS.check} ${toSansBold('SOLD')} ${qty}x ${item.name}`,
    body: [
      `${toSmallCaps('payout')}: +${formatMoney(payout)}`,
      `${toSmallCaps('wallet')}: ${formatMoney(nextWallet)}`,
    ],
    footer: `Reply: sell <itemId> [qty] to sell more`,
  });
}

function renderInventory(user, displayPrefix) {
  const body = [];
  const activeBuffs = [];
  if (hasActiveBuff(user, 'shieldUntil')) {
    activeBuffs.push(`${SYMBOLS.shield} Vault Padlock (${formatDuration(new Date(user.shieldUntil).getTime() - Date.now())})`);
  }
  if (hasActiveBuff(user, 'multiplierUntil')) {
    activeBuffs.push(`${SYMBOLS.spark} Lucky Clover 1.5x (${formatDuration(new Date(user.multiplierUntil).getTime() - Date.now())})`);
  }

  body.push(`${toSmallCaps('active buffs')}: ${activeBuffs.length ? activeBuffs.join(` ${SYMBOLS.smallDot} `) : 'None'}`);
  body.push('');

  const inv = Array.isArray(user.inventory) ? user.inventory : [];
  if (inv.length === 0) {
    body.push(`Collectibles: Empty`);
    body.push(`${ARROWS.rightThin} Visit ${displayPrefix}shop to buy items.`);
  } else {
    body.push(...treeList(inv.map((entry) => {
      const meta = SHOP_ITEMS.find((i) => i.id === entry.itemId);
      const label = meta ? meta.name : entry.itemId;
      const sellVal = meta ? formatMoney(meta.sellPrice) : '—';
      return `${toSansBold(label)} (${entry.itemId}) × ${entry.qty} ${SYMBOLS.smallDot} Sell ${sellVal}`;
    })));
  }

  return buildCard({
    title: `${SYMBOLS.bag} ${toSansBold('INVENTORY')} ${SYMBOLS.smallDot} ${user.name}`,
    body,
    footer: inv.length ? `Reply: sell <itemId> [qty]` : '',
  });
}

export default {
  meta: {
    name: 'inventory',
    aliases: ['inv', 'bag', 'sell'],
    usage: 'inventory [sell <itemId> [qty]]',
    role: 0,
    category: 'Economy',
    cooldown: 3,
    description: 'Inspect owned collectibles and active buffs, or reply to sell items.',
  },
  async execute({ args, user, displayPrefix, reply, registerReply }) {
    const action = (args[0] || '').toLowerCase();
    const text = action === 'sell' ? await sellItem(user, args[1], args[2]) : renderInventory(user, displayPrefix);
    const sent = await reply(text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'inventory', ownerUid: user.uid });
    }
  },
  async onReply({ body, session, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const parts = body.trim().split(/\s+/);
    if ((parts[0] || '').toLowerCase() !== 'sell') return false;
    const text = await sellItem(user, parts[1], parts[2]);
    const sent = await reply(text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'inventory', ownerUid: user.uid });
    }
    return true;
  },
};
