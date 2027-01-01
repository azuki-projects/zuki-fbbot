import fs from 'node:fs';
import { downloadTrackToTemp, formatTrackDuration, searchSongs } from '../utils/music.js';
import { react, sendReply } from '../utils/messenger.js';
import { ARROWS, buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const MAX_THREAD_HISTORY = 500;
const lastSongByThread = new Map();

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSongQuery(rawQuery) {
  const raw = String(rawQuery || '').trim();
  const byMatch = raw.match(/^(.+?)\s+by\s+(.+)$/i);
  const titlePart = (byMatch ? byMatch[1] : raw).trim();
  const artistPart = (byMatch ? byMatch[2] : '').trim();
  const key = `${normalizeText(titlePart)}|${normalizeText(artistPart)}`;
  return { raw, titlePart, artistPart, key };
}

function filterMatchingTracks(results, titlePart, artistPart) {
  const normReqTitle = normalizeText(titlePart);
  const normReqArtist = normalizeText(artistPart);
  if (!normReqTitle) return [];

  const firstWord = normReqTitle.split(' ')[0];

  // Prioritize tracks whose title matches the requested title before sending
  const exact = results.filter((t) => normalizeText(t.title) === normReqTitle);
  const startsWith = results.filter((t) => normalizeText(t.title).startsWith(normReqTitle));
  const includesTitle = results.filter((t) => normalizeText(t.title).includes(normReqTitle));
  const startsWithFirstWord =
    firstWord && firstWord.length >= 2
      ? results.filter((t) => normalizeText(t.title).startsWith(firstWord))
      : [];

  let matched = [];
  if (exact.length > 0) {
    const exactIds = new Set(exact.map((t) => t.id));
    matched = [...exact, ...startsWith.filter((t) => !exactIds.has(t.id))];
  } else if (startsWith.length > 0) {
    matched = startsWith;
  } else if (includesTitle.length > 0) {
    matched = includesTitle;
  } else if (startsWithFirstWord.length > 0) {
    matched = startsWithFirstWord;
  }

  if (matched.length === 0) return [];

  // Narrow by artist when "by <artist>" was provided and matches exist
  if (normReqArtist) {
    const artistMatched = matched.filter((t) => {
      const a = normalizeText(t.artist);
      return a.includes(normReqArtist) || normReqArtist.includes(a);
    });
    if (artistMatched.length > 0) return artistMatched;
  }

  return matched;
}

function pickTrackForThread(threadID, queryKey, candidates) {
  const id = String(threadID || 'global');
  const prev = lastSongByThread.get(id);

  // First request overall or different song name -> always choose the first matching track
  if (!prev || prev.key !== queryKey) {
    return { chosen: candidates[0], isRandom: false };
  }

  // Same song requested again -> choose randomly (avoid repeating the previous track when possible)
  const pool =
    candidates.length > 1
      ? candidates.filter((t) => t.id !== prev.lastId)
      : candidates;
  const pickPool = pool.length > 0 ? pool : candidates;
  const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
  return { chosen, isRandom: true };
}

function rememberThreadSong(threadID, queryKey, trackId) {
  const id = String(threadID || 'global');
  if (lastSongByThread.size >= MAX_THREAD_HISTORY && !lastSongByThread.has(id)) {
    const oldest = lastSongByThread.keys().next().value;
    lastSongByThread.delete(oldest);
  }
  lastSongByThread.set(id, { key: queryKey, lastId: trackId });
}

function buildSongInfoCard(track, sizeBytes) {
  const lines = [
    `${toSmallCaps('title')} ${ARROWS.rightThin} ${track.title}`,
    `${toSmallCaps('artist')} ${ARROWS.rightThin} ${track.artist}`,
    `${toSmallCaps('duration')} ${ARROWS.rightThin} ${formatTrackDuration(track.durationSec)}`,
  ];
  if (track.genre) {
    lines.push(`${toSmallCaps('genre')} ${ARROWS.rightThin} ${track.genre}`);
  }
  if (track.releaseYear) {
    lines.push(`${toSmallCaps('year')} ${ARROWS.rightThin} ${track.releaseYear}`);
  }
  if (track.playCount > 0) {
    lines.push(`${toSmallCaps('plays')} ${ARROWS.rightThin} ${track.playCount.toLocaleString('en-US')}`);
  }
  if (sizeBytes > 0) {
    const mb = (sizeBytes / (1024 * 1024)).toFixed(2);
    lines.push(`${toSmallCaps('size')} ${ARROWS.rightThin} ${mb} MB`);
  }

  return buildCard({
    title: `🎶 ${toSansBold('SONG INFO')}`,
    body: lines,
    footer: `${track.label || 'Full Track (Audius)'}`,
  });
}

export default {
  meta: {
    name: 'song',
    aliases: ['music', 'play', 'audio'],
    usage: 'song <title> by <artist>',
    role: 0,
    category: 'Fun',
    cooldown: 5,
    description: 'Finds matching full tracks (Audius), picks the first match for a new title and random on repeats, sends audio, then posts song info.',
  },
  async execute({ api, event, args, displayPrefix, reply }) {
    if (args.length === 0) {
      return reply(
        buildCard({
          title: `🎵 ${toSansBold('SONG SEARCH')}`,
          body: [
            `Usage: ${displayPrefix}song <title> by <artist>`,
            `Example: ${displayPrefix}song lofi beats by chill`,
          ],
          footer: 'First request picks the top title match; repeating picks randomly.',
        })
      );
    }

    const queryParts =
      args[0].toLowerCase() === 'full' && args.length > 1 ? args.slice(1) : args;
    const rawQuery = queryParts.join(' ').trim();
    const { raw, titlePart, artistPart, key } = parseSongQuery(rawQuery);
    if (!titlePart) {
      return reply(`${SYMBOLS.warn} Enter a song title or artist name.`);
    }

    react(api, '🎵', event.messageID);
    await reply(`🔍 ${toSansBold('Searching...')}`);

    let results = [];
    try {
      results = await searchSongs(raw, { source: 'audius', limit: 15 });
    } catch (err) {
      react(api, SYMBOLS.cross, event.messageID);
      return reply(`${SYMBOLS.cross} Song search failed: ${err?.message || 'Try again later.'}`);
    }

    // Ensure candidate track titles match the requested title before picking/sending
    const candidates = filterMatchingTracks(results, titlePart, artistPart);
    if (candidates.length === 0) {
      react(api, SYMBOLS.cross, event.messageID);
      return reply(`${SYMBOLS.warn} No matching full tracks found for title "${titlePart}".`);
    }

    const { chosen } = pickTrackForThread(event.threadID, key, candidates);

    await reply(`📤 ${toSansBold('Sending...')}`);

    let downloaded = null;
    let audioSent = false;
    try {
      downloaded = await downloadTrackToTemp(chosen);
      const audioStream = fs.createReadStream(downloaded.filePath);
      audioStream.on('error', () => {});
      await sendReply(
        api,
        {
          body: '',
          attachment: audioStream,
        },
        event.threadID,
        event.messageID
      );
      audioSent = true;
    } catch (err) {
      react(api, SYMBOLS.cross, event.messageID);
      return reply(
        `${SYMBOLS.cross} Could not send audio for "${chosen.title}": ${err?.message || 'Upload failed.'}`
      );
    } finally {
      if (downloaded) {
        await downloaded.cleanup();
      }
    }

    if (audioSent) {
      rememberThreadSong(event.threadID, key, chosen.id);
      react(api, SYMBOLS.check, event.messageID);
      await reply(buildSongInfoCard(chosen, downloaded?.sizeBytes || 0));
    }
  },
};
