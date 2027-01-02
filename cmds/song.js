import fs from 'node:fs';
import { downloadTrackToTemp, formatTrackDuration, searchSongs } from '../utils/music.js';
import { react, sendReply } from '../utils/messenger.js';
import { SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

function buildShortSongInfo(track) {
  return `🎵 ${track.title}\n⏱ ${formatTrackDuration(track.durationSec)}`;
}

export default {
  meta: {
    name: 'song',
    aliases: ['music', 'play', 'audio'],
    usage: 'song <title>',
    role: 0,
    category: 'Fun',
    cooldown: 5,
    description: 'Searches full tracks (Audius), sends the first match with Searching.../Sending..., then posts title and duration.',
  },
  async execute({ api, event, args, displayPrefix, reply }) {
    if (args.length === 0) {
      return reply(`🎵 Usage: ${displayPrefix}song <title>\nExample: ${displayPrefix}song paraluman full song`);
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
      return reply(`${SYMBOLS.warn} No songs found for "${query}".`);
    }

    const chosen = results[0];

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
        event.messageID,
        { isSingleUser: event.isGroup === false }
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
      await reply(buildShortSongInfo(chosen));
    }
  },
};
