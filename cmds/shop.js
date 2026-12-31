import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, SHOP_ITEMS } from '../utils/economy.js';

export default {
  meta: {
    name: 'shop',
    aliases: ['store', 'buy', 'market'],
    usage: 'shop [buy <itemId> [qty]]',
    role: 0,
    category: 'Economy',
    cooldown: 3,
    description: 'Browse and purchase vault padlocks, Lucky Clovers, XP boosts, and collectibles.',
  },
  async execute({ args, user, displayPrefix, reply }) {
    const action = (args[0] || '').toLowerCase();

    if (action !== 'buy') {
      const lines = [
        `ECONOMY SHOP`,
        `Your Wallet: ${formatMoney(user.balance || 0)}`,
        `────────────────────`,
      ];
      for (const item of SHOP_ITEMS) {
        lines.push(`${item.name} (${item.id}) — ${formatMoney(item.price)}`);
        lines.push(`  ${item.description}`);
      }
      lines.push('────────────────────');
      lines.push(`Buy: ${displayPrefix}shop buy <itemId> [qty]`);
      return reply(lines.join('\n'));
    }

    const itemId = (args[1] || '').toLowerCase();
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) {
      return reply(`Unknown item "${itemId}". Use ${displayPrefix}shop to view valid item IDs.`);
    }

    const qty = item.type === 'collectible' ? Math.max(1, Math.min(20, parseInt(args[2] || '1', 10) || 1)) : 1;
    const totalCost = item.price * qty;
    const wallet = Math.floor(user.balance || 0);

    if (wallet < totalCost) {
      return reply(`Insufficient coins. You need ${formatMoney(totalCost)}, wallet has ${formatMoney(wallet)}.`);
    }

    const updates = { balance: wallet - totalCost };
    const now = Date.now();
    let extraNote = '';

    if (item.id === 'padlock') {
      updates.shieldUntil = new Date(now + 12 * 60 * 60 * 1000);
      extraNote = 'Vault Padlock is now active for 12 hours.';
    } else if (item.id === 'clover') {
      updates.multiplierUntil = new Date(now + 6 * 60 * 60 * 1000);
      extraNote = 'Lucky Clover 1.5x boost is now active for 6 hours.';
    } else if (item.id === 'espresso') {
      const xpUpdate = addXp(user, 120);
      updates.xp = xpUpdate.xp;
      updates.level = xpUpdate.level;
      if (xpUpdate.leveledUp) {
        updates.balance += xpUpdate.bonus;
        extraNote = `+120 XP applied! Leveled up to Lv.${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)} bonus).`;
      } else {
        extraNote = `+120 XP applied! Now ${xpUpdate.xp} XP at Lv.${xpUpdate.level}.`;
      }
    } else {
      const inv = Array.isArray(user.inventory) ? user.inventory.map((e) => ({ ...e })) : [];
      const found = inv.find((e) => e.itemId === item.id);
      if (found) found.qty += qty;
      else inv.push({ itemId: item.id, qty });
      updates.inventory = inv;
      extraNote = `Added ${qty}x ${item.name} to your inventory.`;
    }

    await saveUser(user.uid, updates);
    return reply(
      `PURCHASED ${qty}x ${item.name}\nCost: ${formatMoney(totalCost)}\n${extraNote}\nWallet: ${formatMoney(updates.balance)}`
    );
  },
};
