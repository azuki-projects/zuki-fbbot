export const PAIR_MESSAGES = {
  low: [
    'Maybe better as acquaintances who nod in the hallway.',
    'The spark is currently on airplane mode.',
    'Even Wi-Fi has a stronger connection than this.',
    'Friendship level: polite reactions on each other’s stories.',
    'Zero drama, zero romance, pure peaceful vibes.',
  ],
  fair: [
    'There is a tiny spark—just needs a good playlist and coffee.',
    'Could turn into a fun hangout if someone texts first.',
    'Slow burn energy. Give it a few more group chat memes.',
    'Not soulmates yet, definitely solid late-night chat buddies.',
    'One good joke away from a plot twist.',
  ],
  mid: [
    'Solid chemistry! The group chat definitely notices something.',
    'Balanced energy—half teasing, half secretly rooting for each other.',
    'Strong vibe check. A casual milk tea date might go well.',
    'Already acting like a duo without even making it official.',
    'Good odds if neither of you leaves the other on seen.',
  ],
  high: [
    'Big crush energy! Everyone else in the GC is shipping this.',
    'Laughs at each other’s worst jokes—that is real compatibility.',
    'Smooth chemistry. Just stop denying it already.',
    'Certified cute pair. Screenshot this before someone unsends!',
    'Heart rate just went up a little reading this result.',
  ],
  perfect: [
    'Off the charts! Straight out of a rom-com finale.',
    'Soulmate tier unlocked—no further testing required.',
    'When is the wedding invite dropping in this group chat?',
    'Unstoppable duo. Pure main-character energy together.',
    'Rare match! Even the bot is smiling right now.',
  ],
};

export function getPairBracket(percent) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  if (p <= 20) return { label: '0–20%', key: 'low' };
  if (p <= 40) return { label: '21–40%', key: 'fair' };
  if (p <= 60) return { label: '41–60%', key: 'mid' };
  if (p <= 80) return { label: '61–80%', key: 'high' };
  return { label: '81–100%', key: 'perfect' };
}

export function pickPairMessage(percent) {
  const bracket = getPairBracket(percent);
  const list = PAIR_MESSAGES[bracket.key];
  const message = list[Math.floor(Math.random() * list.length)];
  return { bracket: bracket.label, message };
}
