import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const MAX_AUDIO_BYTES = 24 * 1024 * 1024; // Keep below Messenger's ~25 MB upload limit
const AUDIUS_APP_NAME = 'mintbot';
const FETCH_TIMEOUT_MS = 15000;

export function isAllowedAudioUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.itunes.apple.com') ||
      host.endsWith('.mzstatic.com') ||
      host === 'api.audius.co' ||
      host.endsWith('.audius.co')
    );
  } catch {
    return false;
  }
}

export function formatTrackDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function searchItunes(query, limit = 5) {
  const clean = String(query || '').trim();
  if (!clean) return [];
  const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 10);
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&media=music&entity=song&limit=${safeLimit}`;

  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`iTunes search failed (${res.status}).`);
  const data = await res.json();

  const items = Array.isArray(data?.results) ? data.results : [];
  return items
    .filter((item) => item?.kind === 'song' && item?.previewUrl && isAllowedAudioUrl(item.previewUrl))
    .map((item) => ({
      id: `itunes_${item.trackId}`,
      title: String(item.trackName || 'Unknown Title').trim(),
      artist: String(item.artistName || 'Unknown Artist').trim(),
      album: String(item.collectionName || '').trim(),
      durationSec: 30,
      source: 'itunes',
      label: '30s Preview (iTunes)',
      streamUrl: String(item.previewUrl),
      ext: 'm4a',
      contentType: 'audio/mp4',
      artworkUrl: typeof item.artworkUrl100 === 'string' ? item.artworkUrl100 : '',
    }));
}

export async function searchAudius(query, limit = 5) {
  const base = String(query || '').replace(/\s+by\s+/gi, ' ').replace(/\s+/g, ' ').trim();
  if (!base) return [];
  const stripped = base
    .replace(/\b(full\s+song|full\s+track|full\s+audio|official\s+audio|official\s+video|music\s+video|lyrics?\s+video|lyrics?)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const clean = stripped || base;
  const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 15);
  const url = `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(clean)}&app_name=${AUDIUS_APP_NAME}`;

  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`Audius search failed (${res.status}).`);
  const data = await res.json();

  const items = Array.isArray(data?.data) ? data.data : [];
  return items
    .filter((item) => item?.id && item?.title && Number(item.duration) > 0 && Number(item.duration) <= 600)
    .slice(0, safeLimit)
    .map((item) => {
      const releaseDate = typeof item.release_date === 'string' ? item.release_date : '';
      const releaseYear = releaseDate && /^\d{4}/.test(releaseDate) ? releaseDate.slice(0, 4) : '';
      const playCount = Number.isFinite(Number(item.play_count)) ? Math.max(0, Math.floor(Number(item.play_count))) : 0;
      return {
        id: `audius_${item.id}`,
        title: String(item.title || 'Unknown Title').trim(),
        artist: String(item.user?.name || item.user?.handle || 'Unknown Artist').trim(),
        album: '',
        genre: typeof item.genre === 'string' ? item.genre.trim() : '',
        releaseYear,
        playCount,
        durationSec: Math.floor(Number(item.duration) || 0),
        source: 'audius',
        label: 'Full Track (Audius)',
        streamUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(String(item.id))}/stream?app_name=${AUDIUS_APP_NAME}`,
        ext: 'mp3',
        contentType: 'audio/mpeg',
        artworkUrl:
          typeof item.artwork?.['150x150'] === 'string'
            ? item.artwork['150x150']
            : typeof item.artwork?.['480x480'] === 'string'
              ? item.artwork['480x480']
              : '',
      };
    });
}

export async function searchSongs(query, { source = 'audius', limit = 5 } = {}) {
  const clean = String(query || '').trim();
  if (!clean) return [];

  const mode = String(source || 'audius').toLowerCase();
  if (mode === 'itunes') {
    return searchItunes(clean, limit);
  }
  if (mode === 'audius' || mode === 'full') {
    return searchAudius(clean, limit);
  }

  // Auto: try Audius full tracks first, fallback to iTunes preview if none found
  try {
    const audius = await searchAudius(clean, limit);
    if (audius.length > 0) return audius;
  } catch {
    // Fall through to iTunes
  }
  return searchItunes(clean, limit);
}

/**
 * Fetches an allowed audio URL (following safe redirects), verifies size <= 24 MB,
 * and returns a Response object ready to stream or save.
 */
export async function fetchTrackAudioResponse(track) {
  const rawUrl = typeof track?.streamUrl === 'string' ? track.streamUrl.trim() : '';
  if (!isAllowedAudioUrl(rawUrl)) {
    throw new Error('Unsupported or disallowed audio stream URL.');
  }

  const res = await fetchWithTimeout(rawUrl, { redirect: 'follow' }, 25000);
  if (!res.ok || !res.body) {
    throw new Error(`Could not fetch audio stream (${res.status}).`);
  }

  const contentLength = Number(res.headers.get('content-length') || 0);
  if (contentLength > MAX_AUDIO_BYTES) {
    res.body.cancel?.().catch?.(() => {});
    throw new Error('Audio file exceeds Messenger 24 MB upload limit. Try a shorter track or iTunes preview.');
  }

  return res;
}

export async function downloadTrackToTemp(track) {
  const res = await fetchTrackAudioResponse(track);
  const ext = track?.ext === 'mp3' ? 'mp3' : 'm4a';
  const safeId = String(track?.id || 'song').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'song';
  const filePath = path.join(os.tmpdir(), `mintbot_${safeId}_${Date.now()}.${ext}`);

  let downloadedBytes = 0;
  const reader = Readable.fromWeb(res.body);
  reader.on('data', (chunk) => {
    downloadedBytes += chunk.length;
    if (downloadedBytes > MAX_AUDIO_BYTES) {
      reader.destroy(new Error('Audio file exceeded 24 MB Messenger limit.'));
    }
  });

  const writer = fs.createWriteStream(filePath);
  try {
    await pipeline(reader, writer);
  } catch (err) {
    fs.unlink(filePath, () => {});
    throw err;
  }

  return {
    filePath,
    sizeBytes: downloadedBytes,
    ext,
    cleanup: () => fs.promises.unlink(filePath).catch(() => {}),
  };
}
