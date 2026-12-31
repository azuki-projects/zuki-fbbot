import { saveUser } from '../utils/db.js';
import { formatDuration, formatMoney, hasActiveBuff, SHOP_ITEMS } from '../utils/economy.js';

export default {
  meta: {
    name: 'inventory',
    aliases: ['inv', 'bag', 'sell'],
    usage: 'inventory [sell <itemId> [qty]]',
    role: 0,
    category: 'Economy',
    cooldown: 3,
    description: 'Inspect owned collectibles and active buffs, or sell items back to the shop.',
  },
  async execute({ args, user, displayPrefix, reply }) {
    const action = (args[0] || '').toLowerCase();

    if (action === 'sell') {
      const itemId = (args[1] || '').toLowerCase();
      const item = SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) return reply(`Unknown item "${itemId}".`);

      const inv = Array.isArray(user.inventory) ? user.inventory.map((e) => ({ ...e })) : [];
      const entry = inv.find((e) => e.itemId === itemId);
      if (!entry || entry.qty <= 0) {
        return reply(`You do not own any ${item.name}.`);
      }

      const qty = Math.max(1, Math.min(entry.qty, parseInt(args[2] || '1', 10) || 1));
      entry.qty -= qty;
      const updatedInv = inv.filter((e) => e.qty > 0);
      const payout = item.sellPrice * qty;

      await saveUser(user.uid, {
        inventory: updatedInv,
        balance: Math.floor(user.balance || 0) + payout,
      });

      return reply(`Sold ${qty}x ${item.name} for ${formatMoney(payout)}.\nWallet: ${formatMoney((user.balance || 0) + payout)}`);
    }

    const lines = [`INVENTORY · ${user.name}`, '────────────────────'];

    const activeBuffs = [];
    if (hasActiveBuff(user, 'shieldUntil')) {
      activeBuffs.push(`Vault Padlock (${formatDuration(new Date(user.shieldUntil).getTime() - Date.now())} left)`);
    }
    if (hasActiveBuff(user, 'multiplierUntil')) {
      activeBuffs.push(`Lucky Clover 1.5x (${formatDuration(new Date(user.multiplierUntil).getTime() - Date.now())} left)`);
    }

    lines.push(`Active Buffs: ${activeBuffs.length ? activeBuffs.join(' · ') : 'None'}`);
    lines.push('');

    const inv = Array.isArray(user.inventory) ? user.inventory : [];
    if (inv.length === 0) {
      lines.push('Collectibles: Empty');
      lines.push(`Visit ${displayPrefix}shop to buy items.`);
    } else {
      lines.push('Owned Items:');
      for (const entry of inv) {
        const meta = SHOP_ITEMS.find((i) => i.id === entry.itemId);
        const label = meta ? meta.name : entry.itemId;
        const sellVal = meta ? formatMoney(meta.sellPrice) : '—';
        lines.push(`• ${label} (${entry.itemId}) × ${entry.qty} · Sell: ${sellVal}`);
      }
      lines.push(`Sell: ${displayPrefix}inv sell <itemId> [qty]`);
    }

    return reply(lines.join('\n'));
  },
};
