export { CURRENCY, CURRENCY_NAME, SHOP_ITEMS } from '../data/shop.js';
export { JOBS } from '../data/jobs.js';
import { CURRENCY } from '../data/shop.js';

export function formatMoney(amount) {
  const value = Math.floor(Number(amount) || 0);
  return `${CURRENCY}${value.toLocaleString('en-US')}`;
}

export function xpForNextLevel(level) {
  const lvl = Math.max(1, Number(level) || 1);
  return Math.floor(150 * Math.pow(lvl, 1.35));
}

export function addXp(user, amount) {
  let xp = (user.xp || 0) + Math.max(0, Math.floor(amount));
  let level = Math.max(1, user.level || 1);
  let leveledUp = false;
  let bonus = 0;

  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    leveledUp = true;
    bonus += level * 250;
  }

  return { xp, level, leveledUp, bonus };
}

export function parseBetAmount(rawInput, walletBalance, maxBet = 500000) {
  if (!rawInput) return null;
  const text = String(rawInput).trim().toLowerCase().replace(/[,₱$]/g, '');
  if (!text) return null;

  if (text === 'all' || text === 'max') {
    const val = Math.min(Math.floor(walletBalance), maxBet);
    return val > 0 ? val : null;
  }
  if (text === 'half') {
    const val = Math.min(Math.floor(walletBalance / 2), maxBet);
    return val > 0 ? val : null;
  }

  const multiplierMatch = text.match(/^(\d+(?:\.\d+)?)(k|m)?$/);
  if (!multiplierMatch) return null;

  const num = parseFloat(multiplierMatch[1]);
  const suffix = multiplierMatch[2];
  let total = num;
  if (suffix === 'k') total *= 1000;
  if (suffix === 'm') total *= 1_000_000;

  const intAmount = Math.floor(total);
  if (!Number.isFinite(intAmount) || intAmount <= 0 || intAmount > maxBet) return null;
  return intAmount;
}

export function hasActiveBuff(user, field) {
  const value = user?.[field];
  if (!value) return false;
  return new Date(value).getTime() > Date.now();
}

export function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function renderProgressBar(current, total, width = 10) {
  const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
  const filled = Math.round(ratio * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}
