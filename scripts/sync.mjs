// Sincroniza episodios desde YouTube sin API key (RSS + oEmbed).
// - Lee el RSS de la playlist del podcast, de los uploads long-form (UULF) y de cada playlist temática.
// - Excluye Shorts (comprueba /shorts/ID), conserva siempre la última información válida.
// - Actualiza títulos de todos los videos en caché vía oEmbed (refleja cambios en YouTube).
// Uso: node scripts/sync.mjs
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('data/config.json', root), 'utf8'));
const cachePath = new URL('data/videos.json', root);
const cache = JSON.parse(await readFile(cachePath, 'utf8'));
cache.videos ||= {}; cache.playlists ||= {}; cache.shorts ||= [];

const UA = { 'user-agent': 'Mozilla/5.0 (compatible; ConfiaEnTuPoderSync/1.0)', 'accept-language': 'es' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

async function get(url, opts = {}, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, ...opts });
      if (r.status < 500) return r;
    } catch (e) { /* reintenta */ }
    await sleep(1500 * (i + 1));
  }
  return null;
}

async function feed(playlistId) {
  const r = await get(`https://www.youtube.com/feeds/videos.xml?playlist_id=${playlistId}`);
  if (!r || !r.ok) return null;
  const xml = await r.text();
  return xml.split('<entry>').slice(1).map((e) => ({
    id: e.match(/<yt:videoId>([^<]+)/)?.[1],
    title: decode(e.match(/<title>([^<]*)/)?.[1] || ''),
    published: e.match(/<published>([^<]+)/)?.[1] || '',
  })).filter((x) => x.id);
}

async function isShort(id) {
  const r = await get(`https://www.youtube.com/shorts/${id}`, { redirect: 'manual' }, 2);
  if (!r) return null; // desconocido
  if (r.status === 200) return true;
  if (r.status >= 300 && r.status < 400) {
    const loc = r.headers.get('location') || '';
    if (loc.includes('/watch')) return false;
  }
  return null;
}

const report = { feedsOk: 0, feedsFailed: [], newVideos: [], titleChanges: [], shorts: [], removedFromYouTube: [] };
const playlistIds = [cfg.youtube.podcastPlaylist, cfg.youtube.uploadsLongForm, ...Object.keys(cfg.playlists)];

for (const pl of playlistIds) {
  const items = await feed(pl);
  if (!items) { report.feedsFailed.push(pl); continue; }
  report.feedsOk++;
  const ids = [];
  for (const it of items) {
    if (cache.shorts.includes(it.id)) continue;
    if (!cache.videos[it.id]) {
      const s = await isShort(it.id);
      if (s === true) { cache.shorts.push(it.id); report.shorts.push(it.id); continue; }
      cache.videos[it.id] = { title: it.title, published: it.published };
      report.newVideos.push(`${it.id} ${it.title}`);
    } else if (it.title && cache.videos[it.id].title !== it.title) {
      report.titleChanges.push(`${it.id}: ${cache.videos[it.id].title} → ${it.title}`);
      cache.videos[it.id].title = it.title;
    }
    if (it.published) cache.videos[it.id].published = it.published;
    ids.push(it.id);
  }
  // El RSS entrega como máximo 15 entradas: si trae menos, es la lista completa y se reemplaza;
  // si trae 15, se unen con lo ya conocido para no perder episodios antiguos.
  const prev = cache.playlists[pl] || [];
  cache.playlists[pl] = items.length < 15 ? ids : [...new Set([...ids, ...prev])];
  await sleep(300);
}

// Títulos de todos los videos en caché (incluye episodios antiguos que ya no salen en el RSS).
for (const [id, v] of Object.entries(cache.videos)) {
  const r = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, {}, 2);
  if (r && r.ok) {
    const j = await r.json();
    if (j.title && j.title !== v.title) { report.titleChanges.push(`${id}: ${v.title} → ${j.title}`); v.title = j.title; }
    delete v.unavailable;
  } else if (r && (r.status === 404 || r.status === 401 || r.status === 403)) {
    // 401/403: embed deshabilitado o privado; 404: eliminado. Se oculta, pero se conserva en caché.
    v.unavailable = true; report.removedFromYouTube.push(id);
  }
  await sleep(120);
}

if (report.feedsOk === 0) {
  console.error('Ningún feed respondió: se conserva la caché anterior sin cambios.');
  process.exit(0);
}
cache.updatedAt = new Date().toISOString();
cache.source = 'sync';
await writeFile(cachePath, JSON.stringify(cache, null, 1) + '\n');
console.log(JSON.stringify(report, null, 2));
