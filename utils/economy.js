export { CURRENCY, CURRENCY_NAME, SHOP_ITEMS } from '../data/shop.js';
export { JOBS } from '../data/jobs.js';
import { CURRENCY } from '../data/shop.js';

// Suffix scale up to Number.MAX_VALUE (~1.79e308)
const SUFFIXES = [
  '', 'K', 'M', 'B', 'T',
  'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No',
  'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd', 'Ocd', 'Nod',
  'Vg', 'Uvg', 'Dvg', 'Tvg', 'Qavg', 'Qivg', 'Sxvg', 'Spvg', 'Ocvg', 'Novg',
  'Tg', 'Utg', 'Dtg', 'Ttg', 'Qatg', 'Qitg', 'Sxtg', 'Sptg', 'Octg', 'Notg',
  'Qag', 'Uqag', 'Dqag', 'Tqag', 'Qaqag', 'Qiqag', 'Sxqag', 'Spqag', 'Ocqag', 'Noqag',
  'Qig', 'Uqig', 'Dqig', 'Tqig', 'Qaqig', 'Qiqig', 'Sxqig', 'Spqig', 'Ocqig', 'Noqig',
  'Sxg', 'Usxg', 'Dsxg', 'Tsxg', 'Qasxg', 'Qisxg', 'Sxsxg', 'Spsxg', 'Ocsxg', 'Nosxg',
  'Spg', 'Uspg', 'Dspg', 'Tspg', 'Qaspg', 'Qispg', 'Sxspg', 'Spspg', 'Ocspg', 'Nospg',
  'Ocg', 'Uocg', 'Docg', 'Tocg', 'Qaocg', 'Qiocg', 'Sxocg', 'Spocg', 'Ococg', 'Noocg',
  'Nog', 'Unog', 'Dnog', 'Tnog', 'Qanog', 'Qinog', 'Sxnog', 'Spnog', 'Ocnog', 'Nonog',
  'Ce', 'Uce', 'Dce',
];

const SUFFIX_MULTIPLIERS = Object.create(null);
for (let i = 1; i < SUFFIXES.length; i += 1) {
  SUFFIX_MULTIPLIERS[SUFFIXES[i].toLowerCase()] = Math.pow(1000, i);
}

export function formatCompactNumber(amount, decimals = 2) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '∞';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(Math.floor(num));

  if (abs < 1000) return `${sign}${abs}`;

  const rawTier = Math.floor(Math.log10(abs) / 3);
  const tier = Math.min(rawTier, SUFFIXES.length - 1);
  const scale = Math.pow(1000, tier);
  let scaled = abs / scale;

  // Handle rounding overflow (e.g., 999.999K -> 1M)
  let finalTier = tier;
  if (Number(scaled.toFixed(decimals)) >= 1000 && finalTier < SUFFIXES.length - 1) {
    finalTier += 1;
    scaled = abs / Math.pow(1000, finalTier);
  }

  const formatted = scaled.toFixed(decimals).replace(/\.?0+$/, '');
  return `${sign}${formatted}${SUFFIXES[finalTier]}`;
}

export function formatMoney(amount, { compact = true } = {}) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return `${CURRENCY}0`;
  if (!compact) return formatMoneyFull(num);
  return `${CURRENCY}${formatCompactNumber(num, 2)}`;
}

export function formatMoneyFull(amount) {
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

export function parseBetAmount(rawInput, walletBalance, maxBet = Number.MAX_SAFE_INTEGER) {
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

  const match = text.match(/^(\d+(?:\.\d+)?)([a-z]{1,6})?$/);
  if (!match) return null;

  const num = parseFloat(match[1]);
  const suffix = match[2] || '';
  const multiplier = suffix ? SUFFIX_MULTIPLIERS[suffix] : 1;
  if (!multiplier) return null;

  const intAmount = Math.floor(num * multiplier);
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
