import fs from 'node:fs';
import { downloadTrackToTemp, formatTrackDuration, searchSongs } from '../utils/music.js';
import { react, sendReply } from '../utils/messenger.js';
import { ARROWS, buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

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
    description: 'Randomly picks a matching full track (Audius, free/no-login), sends the audio, then posts song info.',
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
          footer: 'Randomly sends a matching full track (Audius)',
        })
      );
    }

    const queryParts =
      args[0].toLowerCase() === 'full' && args.length > 1 ? args.slice(1) : args;
    const query = queryParts.join(' ').trim();
    if (!query) {
      return reply(`${SYMBOLS.warn} Enter a song title or artist name.`);
    }

    react(api, '🎵', event.messageID);
    await reply(`🔍 ${toSansBold('Searching...')}`);

    let results = [];
    try {
      results = await searchSongs(query, { source: 'audius', limit: 10 });
    } catch (err) {
      react(api, SYMBOLS.cross, event.messageID);
      return reply(`${SYMBOLS.cross} Song search failed: ${err?.message || 'Try again later.'}`);
    }

    if (results.length === 0) {
      react(api, SYMBOLS.cross, event.messageID);
      return reply(`${SYMBOLS.warn} No full tracks found for "${query}".`);
    }

    // Randomly pick one matching full track
    const chosen = results[Math.floor(Math.random() * results.length)];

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
      react(api, SYMBOLS.check, event.messageID);
      await reply(buildSongInfoCard(chosen, downloaded?.sizeBytes || 0));
    }
  },
};
