import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { downloadAudio } = require('fallen-yt');
const { Innertube } = require('youtubei.js');

const app = express();
const port = Number(process.env.PORT || 10000);
const apiKey = String(process.env.PLAY_API_KEY || '');
const videoIdPattern = /^[A-Za-z0-9_-]{6,20}$/;
const maxBytes = 15 * 1024 * 1024;
let innertubePromise;

function getInnertube() {
  innertubePromise ||= Innertube.create({ retrieve_player: false, lang: 'en', location: 'US' });
  return innertubePromise;
}

function authorized(req, res, next) {
  if (!apiKey) return next();
  const supplied = req.get('x-api-key') || req.query.key || '';
  if (supplied !== apiKey) return res.status(401).json({ error: 'unauthorized' });
  next();
}

async function findVideo(query) {
  const innertube = await getInnertube();
  const results = await innertube.search(query, { type: 'video' });
  const video = results.videos?.[0];
  if (!video?.id) return null;
  const id = video.id;
  return {
    id,
    title: video.title?.toString() || 'Sem título',
    channel: video.author?.name || 'Desconhecido',
    durationText: video.duration?.text || '',
    thumbnail: video.thumbnails?.at(-1)?.url || `https://i.ytimg.com/vi/${id}/hq720.jpg`,
    webpageUrl: `https://www.youtube.com/watch?v=${id}`,
  };
}

app.get('/health', (_req, res) => res.json({
  ok: true,
  service: 'meliodas-play-api',
  provider: 'fallen-yt',
  ffmpeg: false,
}));

app.get('/v1/search', authorized, async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (!query) return res.status(400).json({ error: 'missing_query' });
  try {
    const video = await findVideo(query);
    if (!video) return res.status(404).json({ error: 'not_found' });
    return res.json({ ...video, audioUrl: `/v1/audio/${video.id}?url=${encodeURIComponent(video.webpageUrl)}` });
  } catch (error) {
    return res.status(502).json({ error: 'search_failed', message: error.message });
  }
});

app.get('/v1/audio/:id', authorized, async (req, res) => {
  const id = String(req.params.id || '');
  if (!videoIdPattern.test(id)) return res.status(400).json({ error: 'invalid_video_id' });
  try {
    const sourceUrl = String(req.query.url || `https://www.youtube.com/watch?v=${id}`);
    const parsedUrl = new URL(sourceUrl);
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(parsedUrl.hostname)) {
      return res.status(400).json({ error: 'invalid_youtube_url' });
    }
    const result = await downloadAudio(sourceUrl, '128');
    if (!result?.url) throw new Error('fallen-yt no devolvió una URL de audio');
    const audio = await fetch(result.url, {
      headers: { 'user-agent': 'MeliodasPlayAPI/1.0' },
      signal: AbortSignal.timeout(90_000),
    });
    if (!audio.ok || !audio.body) throw new Error(`URL de fallen-yt HTTP ${audio.status}`);

    const chunks = [];
    let size = 0;
    const reader = audio.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error('El audio supera el límite de WhatsApp');
      chunks.push(Buffer.from(value));
    }
    if (!size) throw new Error('fallen-yt devolvió un archivo vacío');
    const contentType = audio.headers.get('content-type') || 'audio/mpeg';
    res.setHeader('Content-Type', contentType.includes('audio') ? contentType : 'audio/mpeg');
    res.setHeader('Content-Length', String(size));
    res.setHeader('Content-Disposition', `attachment; filename="meliodas-${id}.mp3"`);
    res.end(Buffer.concat(chunks));
  } catch (error) {
    if (!res.headersSent) res.status(502).json({ error: 'audio_failed', message: error.message });
  }
});

app.listen(port, '0.0.0.0', () => console.log(`meliodas-play-api listening on ${port} using fallen-yt`));
