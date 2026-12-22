// Genera el sitio estático en dist/ a partir de data/config.json y data/videos.json.
// Sin dependencias. Uso: SITE_URL=https://dominio.com node scripts/build.mjs
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
const tTxt = (t) => (typeof t === 'string' ? t : t.text);
const tSrc = (t) => (typeof t === 'object' && t.src === 'msg' ? '' : '');


const root = new URL('..', import.meta.url);
const read = async (p) => JSON.parse(await readFile(new URL(p, root), 'utf8'));
const cfg = await read('data/config.json');
const cache = await read('data/videos.json');
const icons = await read('data/icons.json');
const S = cfg.site, L = cfg.links, H = cfg.host;
const SITE = (process.env.SITE_URL || S.siteUrl || '').replace(/\/$/, '');
const GA4 = process.env.GA4_ID || S.ga4 || '';
const out = new URL('dist/', root);
const YEAR = new Date().getFullYear();

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (p) => (SITE ? SITE + p : p);
const thumb = (id, q = 'hqdefault') => `https://i.ytimg.com/vi/${id}/${q}.jpg`;
const watch = (id) => `https://www.youtube.com/watch?v=${id}`;
const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
const svg = (name, cls) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;

// ---------- Episodios ----------
const blocked = new Set([...(cache.shorts || []), ...(cfg.youtube.exclude || [])]);
function parse(id, raw) {
  let t = raw.replace(/\s+/g, ' ').trim().replace(/^#\d+\s*/, '');
  let guest = cfg.youtube.guestOverrides?.[id] || null;
  let m = t.match(/^(.*\S)\s*-\s*([^-:?¿!¡]{3,60})$/);
  if (m) { t = m[1]; guest ||= m[2].trim(); }
  else if ((m = t.match(/^(.*?)[.\s]+[Cc]on\s+([A-ZÁÉÍÓÚÑ][^?¿]{2,50})$/))) { t = m[1]; guest ||= m[2].trim(); }
  return { title: t.replace(/\s*-\s*$/, '').trim(), guest };
}
const V = {};
for (const [id, v] of Object.entries(cache.videos)) {
  if (blocked.has(id) || v.unavailable) continue;
  V[id] = { id, raw: v.title, published: v.published, ...parse(id, v.title) };
}
const byDate = (a, b) => (b.published || '').localeCompare(a.published || '');
const pl = (id) => (cache.playlists[id] || []).filter((x) => V[x]);
let latestIds = pl(cfg.youtube.podcastPlaylist);
if (!latestIds.length) latestIds = pl(cfg.youtube.uploadsLongForm);
const latest = latestIds.map((id) => V[id]).sort(byDate).slice(0, cfg.youtube.latestCount || 6);

const cats = cfg.categories.map((c) => {
  const ids = new Set([...c.playlists.flatMap(pl), ...c.include.filter((x) => V[x])]);
  c.exclude.forEach((x) => ids.delete(x));
  return { ...c, eps: [...ids].map((id) => V[id]).sort(byDate) };
});
const catsOf = (id) => cats.filter((c) => c.eps.some((e) => e.id === id));

// ---------- Componentes ----------
const rel = (depth) => (depth ? '../'.repeat(depth) : './');
const track = (ev, extra = '') => `data-ev="${ev}"${extra ? ' ' + extra : ''}`;
// Tráfico hacia Visionarias: enlaces con UTM y evento GA4 click_visionarias.
const utm = (url, camp, medium = 'web', content = '') => { const [base, hash] = url.split('#'); return `${base}${base.includes('?') ? '&' : '?'}utm_source=confiaentupoder&utm_medium=${medium}&utm_campaign=${camp}${content ? '&utm_content=' + content : ''}${hash ? '#' + hash : ''}`; };
const visLink = (url, camp, where, cls, label) => `<a class="${cls}" href="${utm(url, camp)}" target="_blank" rel="noopener" ${track('click_visionarias', `data-where="${where}"`)}>${label}</a>`;
const visBlock = (where) => `<aside class="vis" aria-label="Visionarias®"><div class="wrap"><div class="vis__in">
<div><p class="kicker">Sigue el camino · Visionarias® The Creative Power Academy</p>
<p class="vis__t">Despierta tu <em>poder creador.</em></p>
<p class="vis__d">Una academia para aprender a transformar tus ideas, talentos y sueños en realidad.</p></div>
<div class="btns">${visLink(L.visionariasPrograms, where, where, 'btn btn--light', 'Explorar programas')}${visLink(L.visionarias, where, where + '-home', 'btn btn--ghost', 'Conoce Visionarias®')}</div>
</div></div></aside>`;
// Auspiciadores: se gestionan en data/config.json > sponsors (ver PUBLICAR.md). Fuera de su vigencia (from/until) dejan de mostrarse solos.
const todayCL = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });
const sponsors = cfg.sponsors.filter((s) => (!s.from || s.from <= todayCL) && (!s.until || s.until >= todayCL));
// Misma superficie visual para todos los logos, sea cual sea su proporción.
const LOGO_AREA = 18000;
const logoWidth = ({ w, h }) => Math.round(Math.sqrt(LOGO_AREA * (w / h)));
const sponsorLabel = (s) => cfg.sponsorTypes[s.type] + (s.founder ? ` · Marca fundada por ${s.founder}` : '');
const sponsorCard = (s, d, where, full = false) => `<li class="spon"><a class="spon__logo" href="${esc(utm(s.url, 'auspiciadores', 'auspicio', where))}" target="_blank" rel="sponsored noopener" ${track('click_sponsor', `data-sponsor="${s.id}" data-where="${where}"`)}><img src="${rel(d)}assets/img/${s.logo.img}" width="${s.logo.w}" height="${s.logo.h}" style="width:${logoWidth(s.logo)}px" loading="lazy" decoding="async" alt="${esc(s.logo.alt)}"><span class="sr"> (abre la web de ${esc(s.name)})</span></a>
<p class="spon__type">${esc(sponsorLabel(s))}</p>${full ? `<h3>${esc(s.name)}</h3><p class="spon__d">${esc(s.description)}</p>` : ''}</li>`;
const sponsorList = (d, where, full) => `<ul class="spons${full ? ' spons--full' : ''}" data-sponsors="${where}">${sponsors.map((s) => sponsorCard(s, d, where, full)).join('')}</ul>`;
const ctaSpotify = (cls = 'btn--dark', label = 'Escúchanos en Spotify', where = '') =>
  `<a class="btn ${cls}" href="${L.spotify}" target="_blank" rel="noopener" ${track('click_spotify', `data-where="${where}"`)}>${svg('spotify', 'ico-sp')}<span>${label}</span></a>`;
const ctaYouTube = (cls = 'btn--line', label = 'Suscríbete en YouTube', where = '') =>
  `<a class="btn ${cls}" href="${L.youtubeSubscribe}" target="_blank" rel="noopener" ${track('click_youtube', `data-where="${where}"`)}>${svg('youtube', 'ico-yt')}<span>${label}</span></a>`;

function epCard(e, { h = 'h3', where = '', date = true } = {}) {
  const alt = e.guest ? `Miniatura del episodio con ${e.guest}` : `Miniatura del episodio ${e.title}`;
  return `<article class="ep"><a href="${watch(e.id)}" target="_blank" rel="noopener" ${track('click_episode', `data-id="${e.id}" data-where="${where}"`)}>
<div class="ep__img"><img src="${thumb(e.id, 'mqdefault')}" srcset="${thumb(e.id, 'mqdefault')} 320w, ${thumb(e.id)} 480w" sizes="(max-width:700px) 100vw, 380px" width="480" height="270" loading="lazy" decoding="async" onerror="this.parentNode.classList.add('noimg')" alt="${esc(alt)}"><span class="ep__play">${svg('youtube', '')}Ver</span></div>
${e.guest ? `<span class="ep__guest">${esc(e.guest)}</span>` : ''}<${h} class="ep__title">${esc(e.title)}<span class="sr"> (abre en YouTube)</span></${h}>
${date ? `<time class="ep__date" datetime="${(e.published || '').slice(0, 10)}">${fmtDate(e.published)}</time>` : ''}</a></article>`;
}

const navItems = (d) => [
  ['Episodios', `${rel(d)}#episodios`], ['Temas', `${rel(d)}#temas`], ['Sobre el podcast', `${rel(d)}#podcast`],
  ['Impacto', `${rel(d)}#impacto`], ['Testimonios', `${rel(d)}#testimonios`], ['Colaboraciones', `${rel(d)}#colaboraciones`], ['Auspiciadores', `${rel(d)}auspiciadores/`],
];
function header(d) {
  const links = navItems(d).map(([t, u]) => `<a href="${u}">${t}</a>`).join('');
  return `<a class="skip" href="#main">Saltar al contenido</a>
<header class="top"><div class="wrap top__bar">
<a class="brand" href="${rel(d)}" aria-label="Confía en tu Poder®, inicio"><img src="${rel(d)}assets/img/logo-confia-en-tu-poder.svg" alt="Confía en tu Poder" width="90" height="56"></a>
<nav class="navlinks" aria-label="Principal">${links}</nav>
<div class="top__cta">
<a class="iconbtn" href="${L.spotify}" target="_blank" rel="noopener" aria-label="Escuchar en Spotify" title="Escuchar en Spotify" ${track('click_spotify', 'data-where="nav"')}>${svg('spotify', 'ico-sp')}</a>
<a class="btn btn--dark btn--yt" href="${L.youtubeSubscribe}" target="_blank" rel="noopener" ${track('click_youtube', 'data-where="nav"')}>${svg('youtube', 'ico-yt')}<span>Suscríbete</span></a>
<details class="menu"><summary aria-label="Abrir menú"><span class="burger" aria-hidden="true"></span></summary><div class="menu__panel"><nav aria-label="Menú móvil">${links}</nav><div class="btns">${ctaYouTube('btn--dark', 'Suscríbete en YouTube', 'menu')}${ctaSpotify('btn--line', 'Escúchanos en Spotify', 'menu')}</div></div></details>
</div></div></header>`;
}

function footer(d) {
  return `<footer class="foot"><div class="wrap">
<div><img src="${rel(d)}assets/img/logo-blanco.png" alt="Confía en tu Poder con Ale Pérez" width="150" height="118" loading="lazy"><p class="small" style="margin-top:20px;max-width:22em">${esc(S.tagline)}</p></div>
<div><h4>Escucha</h4><ul>
<li><a href="${L.youtubeSubscribe}" target="_blank" rel="noopener" ${track('click_youtube', 'data-where="footer"')}>Suscribirse en YouTube</a></li>
<li><a href="${L.spotify}" target="_blank" rel="noopener" ${track('click_spotify', 'data-where="footer"')}>Seguir en Spotify</a></li></ul></div>
<div><h4>Temas</h4><ul>${cats.map((c) => `<li><a href="${rel(d)}temas/${c.slug}/">${esc(c.name)}</a></li>`).join('')}</ul></div>
<div><h4>Conecta</h4><ul>
<li>${visLink(L.visionarias, 'footer', 'footer', '', 'Visionarias®')}</li>
<li><a href="${utm(L.personalWeb, 'footer')}" target="_blank" rel="noopener" ${track('click_personal_web', 'data-where="footer"')}>Sobre ${esc(H.name)}</a></li>
<li><a href="${L.speaking}" target="_blank" rel="noopener" ${track('click_speaking', 'data-where="footer"')}>Charlas y conferencias</a></li>
<li><a href="${L.instagramPodcast}" target="_blank" rel="noopener" ${track('click_social', 'data-net="instagram-podcast"')}>Instagram</a></li>
<li><a href="${L.linkedinPodcast}" target="_blank" rel="noopener" ${track('click_social', 'data-net="linkedin-podcast"')}>LinkedIn</a></li>
<li><a href="${rel(d)}auspiciadores/">Auspiciadores</a></li>
<li><a href="${rel(d)}#contacto">Contacto</a></li></ul></div>
<div class="foot__legal"><span>© ${YEAR} Confía en tu Poder®. Todos los derechos reservados. Confía en tu Poder® es una marca registrada.</span>
<span>Spotify y YouTube son marcas de sus respectivos propietarios. ${GA4 ? 'Este sitio usa Google Analytics para medir visitas de forma agregada.' : 'Este sitio no usa cookies propias.'}</span></div>
</div></footer>`;
}

function analytics() {
  if (!GA4) return '';
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA4}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA4}',{anonymize_ip:true});
document.addEventListener('click',function(e){var a=e.target.closest('[data-ev]');if(!a)return;var p={link_url:a.href||''};for(var k in a.dataset){if(k!=='ev')p[k]=a.dataset[k]}gtag('event',a.dataset.ev,p)});
document.addEventListener('toggle',function(e){var d=e.target;if(d.dataset&&d.dataset.topic&&d.open)gtag('event','explore_category',{category:d.dataset.topic})},true);
${'{{PAGE_EVENT}}'}</script>`;
}

function page({ d, path, title, desc, ogDesc, body, ld, pageEvent = '' }) {
  const canon = abs(path);
  const ga = analytics().replace('{{PAGE_EVENT}}', pageEvent);
  return `<!doctype html>
<html lang="${S.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${SITE ? `<link rel="canonical" href="${canon}">` : ''}
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="theme-color" content="#F0E7DE">
<meta property="og:type" content="website"><meta property="og:locale" content="${S.locale}">
<meta property="og:site_name" content="${esc(S.name)}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(ogDesc || desc)}">${SITE ? `<meta property="og:url" content="${canon}">` : ''}
<meta property="og:image" content="${abs('/assets/img/og-confia-en-tu-poder.jpg')}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(ogDesc || desc)}">
<link rel="icon" href="${rel(d)}assets/img/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="${rel(d)}assets/img/favicon.png">
<link rel="preconnect" href="https://i.ytimg.com">
<link rel="preload" href="${rel(d)}assets/fonts/playfair-display-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${rel(d)}assets/site.css?v={{V}}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
${ga}
</head>
<body>
${header(d)}
<main id="main">
${body}
</main>
${footer(d)}
${body.includes('id="contacto"') ? `<script>{const s=document.getElementById('cf-tipo');document.querySelectorAll('[data-tipo]').forEach(a=>a.addEventListener('click',()=>{if(s)s.value=a.dataset.tipo;setTimeout(()=>document.getElementById('cf-nombre')?.focus({preventScroll:true}),400)}));const f=document.getElementById('contacto');f&&f.addEventListener('submit',()=>{window.gtag&&gtag('event','generate_lead',{type:s?s.value:'',form_location:f.dataset.where})})}</script>` : ''}
${body.includes('data-sponsors') ? `<script>{const l=document.querySelector('[data-sponsors]');if(window.gtag&&window.IntersectionObserver)new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){o.disconnect();l.querySelectorAll('[data-sponsor]').forEach(a=>gtag('event','view_sponsor',{sponsor:a.dataset.sponsor,where:l.dataset.sponsors}))}},{threshold:.5}).observe(l)}</script>` : ''}
</body>
</html>`;
}

// ---------- Datos estructurados ----------
const ID = { site: abs('/#website'), pod: abs('/#podcast'), host: 'https://www.aleperezb.com/#ale', vis: 'https://visionarias.academy/#visionarias', agl: 'https://www.aglaya.cl/#aglaya' };
const epLd = (e) => ({
  '@type': 'PodcastEpisode', name: e.title, url: watch(e.id), datePublished: (e.published || '').slice(0, 10),
  image: thumb(e.id), inLanguage: 'es', partOfSeries: { '@id': ID.pod },
  ...(e.guest ? { actor: { '@type': 'Person', name: e.guest } } : {}),
  associatedMedia: { '@type': 'VideoObject', name: e.raw, contentUrl: watch(e.id), embedUrl: `https://www.youtube.com/embed/${e.id}`, thumbnailUrl: thumb(e.id), uploadDate: e.published },
});
const personLd = {
  '@type': 'Person', '@id': ID.host, name: H.name, alternateName: H.shortName, jobTitle: 'Autora, emprendedora y conferencista',
  url: L.personalWeb, image: abs('/assets/img/alejandra-perez-boizard-retrato-900.jpg'), nationality: { '@type': 'Country', name: 'Chile' },
  sameAs: H.sameAs, founder: [{ '@id': ID.vis }, { '@id': ID.agl }],
  alumniOf: [
    { '@type': 'CollegeOrUniversity', name: 'Pontificia Universidad Católica de Chile' },
    { '@type': 'CollegeOrUniversity', name: 'Universitat Pompeu Fabra' },
    { '@type': 'CollegeOrUniversity', name: 'Universidad Adolfo Ibáñez' },
  ],
  hasCredential: H.credentials.map((c) => ({ '@type': 'EducationalOccupationalCredential', name: c.title, recognizedBy: { '@type': 'Organization', name: c.org } })),
  knowsAbout: ['Liderazgo', 'Innovación', 'Design Thinking', 'Emprendimiento', 'Creatividad', 'Psicología', 'Marca personal'],
};
const podLd = {
  '@type': 'PodcastSeries', '@id': ID.pod, name: S.name, alternateName: [S.plainName, 'Confía en tu Poder con Ale Pérez'],
  description: S.description, url: abs('/'), inLanguage: 'es', image: abs('/assets/img/portada-confia-en-tu-poder.jpg'),
  author: { '@id': ID.host }, creator: { '@id': ID.host },
  countryOfOrigin: { '@type': 'Country', name: 'Chile' },
  genre: ['Desarrollo personal', 'Liderazgo', 'Emprendimiento', 'Psicología', 'Creatividad', 'Espiritualidad'],
  sameAs: [L.spotify, L.youtube, L.instagramPodcast, L.linkedinPodcast],
};
const orgLd = [
  { '@type': 'Organization', '@id': ID.vis, name: 'Visionarias', url: L.visionarias, founder: { '@id': ID.host } },
  { '@type': 'Organization', '@id': ID.agl, name: 'Aglaya', url: L.aglaya, founder: { '@id': ID.host } },
];
const sponsorsLd = sponsors.map((s) => (s.id === 'aglaya' ? { '@id': ID.agl } : { '@type': 'Organization', name: s.name, url: s.url, description: s.description, ...(s.founder ? { founder: { '@type': 'Person', name: s.founder } } : {}) }));
podLd.sponsor = sponsorsLd;
const siteLd = { '@type': 'WebSite', '@id': ID.site, name: S.name, url: abs('/'), inLanguage: 'es', publisher: { '@id': ID.host }, about: { '@id': ID.pod } };

// ---------- Home ----------
const M = cfg.metrics;
const statGroup = (g) => `<div class="stats__group${g.label ? '' : ' stats__group--plain'}">${g.label ? `<h3>${esc(g.label)}${g.asOf ? ` <span>Actualizado: ${esc(g.asOf)}</span>` : ''}</h3>` : ''}
${g.items.map((i) => `<div class="stat"><span class="stat__n">${esc(i.value)}</span><span class="stat__l">${esc(i.label)}${i.note ? `<span class="stat__s">${esc(i.note)}</span>` : ''}</span></div>`).join('')}</div>`;

const milestone = (m) => `<div class="mil"><span class="mil__d">${esc(m.date || '')}</span><div><h4 class="mil__t">${m.url ? `<a href="${m.url}" target="_blank" rel="noopener">${esc(m.title)}</a>` : esc(m.title)}</h4><p>${esc(m.text)}</p></div></div>`;


const collabs = [
  ['Auspicios', 'Marcas que comparten nuestra mirada y quieren llegar a una comunidad curiosa y comprometida.'],
  ['Alianzas estratégicas', 'Proyectos conjuntos con organizaciones, universidades y empresas.'],
  ['Colaboraciones editoriales', 'Series, episodios especiales y contenidos en coautoría.'],
  ['Prensa', 'Entrevistas, información del podcast y material para medios.'],
  ['Propuestas de invitados', 'Personas con una idea, una historia o una perspectiva que expanda la conversación.'],
];

// Un solo formulario para toda la web: Colaboraciones (home) y /auspiciadores/ cambian solo título y opciones.
const contactForm = ({ where, title, subject, options, other, submit, orgRequired = false, tipoLabel = 'Tipo de propuesta', orgLabel = 'Organización', placeholder = '' }) => `<form class="cform" id="contacto" data-where="${where}" action="${L.contactForm}" method="POST">
<input type="hidden" name="_subject" value="${esc(subject)}">
<input type="hidden" name="_template" value="table"><input type="hidden" name="_captcha" value="false">
<input type="hidden" name="_next" value="${abs('/gracias/')}">
<input type="hidden" name="origen" value="${where}">
<input type="text" name="_honey" class="sr" tabindex="-1" autocomplete="off" aria-hidden="true">
<h3 class="cform__t">${title}</h3>
<div class="cform__row"><label for="cf-nombre">Nombre</label><input id="cf-nombre" name="nombre" required autocomplete="name"></div>
<div class="cform__row"><label for="cf-email">Email</label><input id="cf-email" name="email" type="email" required autocomplete="email"></div>
<div class="cform__row"><label for="cf-org">${orgLabel}${orgRequired ? '' : ' <span>(opcional)</span>'}</label><input id="cf-org" name="organizacion" autocomplete="organization"${orgRequired ? ' required' : ''}></div>
<div class="cform__row"><label for="cf-tipo">${tipoLabel}</label><select id="cf-tipo" name="tipo" required>${placeholder ? `<option value="">${placeholder}</option>` : ''}${options.map((t) => `<option>${esc(t)}</option>`).join('')}<option>${other}</option></select></div>
<div class="cform__row"><label for="cf-msg">Mensaje</label><textarea id="cf-msg" name="mensaje" rows="5" required></textarea></div>
<button class="btn btn--dark" type="submit">${submit}</button>
</form>`;

const homeBody = `
<section class="hero"><div class="wrap">
<div>
<h1><span class="hero__l">Expande tu mente.</span> <em class="hero__l">Expande tus posibilidades.</em></h1>
<p class="lead">Conversaciones con expertos, líderes y personas extraordinarias que te invitan a cuestionar lo establecido, descubrir nuevas perspectivas y confiar en tu capacidad de crear la vida que imaginas.</p>
<p class="hero__by">Un podcast creado y conducido por Ale Pérez.</p>
<div class="btns">${ctaYouTube('btn--dark', 'Suscribirme en YouTube', 'hero')}${ctaSpotify('btn--line', 'Escuchar en Spotify', 'hero')}</div>
</div>
<figure class="hero__photo"><picture><source type="image/webp" srcset="assets/img/ale-hero-600.webp 600w, assets/img/ale-hero-900.webp 900w" sizes="(max-width:900px) 100vw, 40vw"><img src="assets/img/ale-hero-900.jpg" width="900" height="1237" alt="${esc(H.name)}, creadora y host de Confía en tu Poder, sentada en un sofá de cuero" fetchpriority="high"></picture>
</figure>
</div></section>

<section class="alt" id="impacto-cifras" aria-labelledby="t-cifras"><div class="wrap">
<div class="sec-head"><div><p class="kicker"><b>02</b> Nuestro impacto</p><h2 id="t-cifras">Ideas que viajan.</h2></div>
<p class="lead">Cada vez somos más quienes elegimos cuestionar lo establecido, expandir nuestra manera de pensar y descubrir nuevas posibilidades para nuestra vida.</p></div>
<div class="stats">${statGroup(M.cumulative)}${statGroup(M.annual)}</div>
<div class="wrapped" role="list" aria-label="Gráficas originales de Spotify Wrapped 2026">${M.annual.graphics.map(([n, alt]) => `<figure role="listitem"><picture><source type="image/webp" srcset="assets/img/spotify-wrapped-2026-${n}.webp"><img src="assets/img/spotify-wrapped-2026-${n}.jpg" width="600" height="800" loading="lazy" decoding="async" alt="Spotify Wrapped 2026, Confía en tu Poder. ${esc(alt)}"></picture></figure>`).join('')}</div>
</div></section>

<section class="spon-sec" id="auspiciadores" aria-labelledby="t-aus"><div class="wrap">
<div class="spon-head"><p class="kicker">Auspiciadores</p><h2 id="t-aus">Marcas que creen en el poder de las ideas.</h2>
<p class="lead">Gracias a quienes nos acompañan a expandir perspectivas y generar un impacto positivo.</p></div>
${sponsorList(0, 'home')}
<p class="spon-cta"><a class="arrow" href="./auspiciadores/" ${track('click_become_sponsor', 'data-where="home"')}>Conviértete en auspiciador</a></p>
</div></section>

<section id="episodios" aria-labelledby="t-ultimas"><div class="wrap">
<div class="sec-head"><div><p class="kicker"><b>03</b> Episodios</p><h2 id="t-ultimas">Últimas conversaciones.</h2></div></div>
<div class="grid">${latest.map((e) => epCard(e, { where: 'latest', date: false })).join('')}</div>
<div class="more">${ctaYouTube('btn--dark', 'Ver todos en YouTube', 'latest')}${ctaSpotify('btn--line', 'Escuchar en Spotify', 'latest')}</div>
</div></section>
${visBlock('home-episodios')}

<section class="alt" id="temas" aria-labelledby="t-temas"><div class="wrap">
<div class="sec-head"><div><p class="kicker"><b>04</b> Temas</p><h2 id="t-temas">Sigue tu curiosidad.</h2></div>
<p class="lead">Distintas disciplinas. Nuevas perspectivas. Infinitas posibilidades.</p></div>
<div class="topics">${cats.map((c, i) => `<details class="topic" data-topic="${c.slug}"><summary><span class="topic__n">${String(i + 1).padStart(2, '0')}</span><span><span class="topic__name">${esc(c.name)}</span><span class="topic__short">${esc(c.short)}</span></span><span class="topic__plus" aria-hidden="true">+</span></summary>
<div class="topic__body"><div class="grid">${c.eps.slice(0, 4).map((e) => epCard(e, { where: 'home-' + c.slug })).join('')}</div>
<p class="topic__foot"><a class="arrow" href="temas/${c.slug}/">Ver los episodios de ${esc(c.name)} →</a></p></div></details>`).join('')}</div>
</div></section>

<section id="invitados" aria-labelledby="t-inv"><div class="wrap">
<div class="sec-head"><div><p class="kicker"><b>05</b> Invitados</p><h2 id="t-inv">Grandes mentes. <em>Nuevas perspectivas.</em></h2></div>
<p class="lead">Científicas, emprendedoras, atletas, escritoras y pensadores que llegan desde disciplinas distintas a una misma conversación.</p></div>
<div class="guests">${cfg.guests.filter((g) => V[g.id]).map((g) => `<article class="guest"><a href="${watch(g.id)}" target="_blank" rel="noopener" ${track('click_episode', `data-id="${g.id}" data-where="guests"`)}>
<div class="guest__img"><img src="${thumb(g.id)}" width="480" height="300" loading="lazy" decoding="async" onerror="this.parentNode.classList.add('noimg')" alt="${esc(g.name)} en Confía en tu Poder"></div>
<h3 class="guest__name">${esc(g.name)}</h3><span class="guest__role">${esc(g.role)}</span><span class="guest__topic">${esc(g.topic)}<span class="sr"> (abre en YouTube)</span></span></a></article>`).join('')}</div>
</div></section>

<section class="dark manifesto" id="podcast" aria-labelledby="t-man"><div class="wrap">
<div><p class="kicker"><b>06</b> Manifiesto</p>
<h2 id="t-man" class="sr">Más que un podcast</h2>
<blockquote>Más que un podcast. <em class="hero__l">Una manera de ver el mundo.</em></blockquote>
<p>Confía en tu Poder® nace de la convicción de que, cuando expandimos nuestra manera de pensar, también expandimos nuestras posibilidades.</p>
<p>Un espacio donde el liderazgo, la psicología, la neurociencia, la filosofía, la espiritualidad, la creatividad, la innovación, el emprendimiento y el bienestar se encuentran para abrir nuevas preguntas y explorar el potencial humano.</p>
<p>Para quienes sienten curiosidad por el mundo, se atreven a cuestionar lo establecido y creen que siempre hay algo nuevo por aprender, descubrir y crear.</p>
<p class="man-close">Porque expandir nuestra manera de ver el mundo también transforma nuestra manera de vivirlo.</p>
<ul class="pillars"><li>Autoconocimiento</li><li>Mentalidad</li><li>Filosofía</li><li>Creatividad</li><li>Liderazgo</li><li class="pillars__br" aria-hidden="true"></li><li>Autenticidad</li><li>Neurociencia</li><li>Espiritualidad</li><li>Innovación</li><li>Abundancia</li><li class="pillars__br" aria-hidden="true"></li><li>Psicología</li><li>Inteligencia emocional</li><li>Propósito</li><li>Emprendimiento</li><li>Educación financiera</li><li class="pillars__br" aria-hidden="true"></li><li>Bienestar</li><li>Crecimiento personal</li><li>Manifestación</li><li>Conciencia</li><li>Potencial humano</li></ul>
</div>
<figure class="man-fig"><picture><source type="image/webp" srcset="assets/img/alejandra-perez-boizard-estudio-confia-en-tu-poder-560.webp 560w, assets/img/alejandra-perez-boizard-estudio-confia-en-tu-poder-900.webp 900w" sizes="(max-width:900px) 90vw, 380px"><img src="assets/img/alejandra-perez-boizard-estudio-confia-en-tu-poder-900.jpg" width="900" height="1599" loading="lazy" decoding="async" alt="${esc(H.name)} en el set de grabación de Confía en tu Poder, con micrófono y su libro El Éxito de Ser Tú"></picture><figcaption class="small">En el set de grabación.</figcaption></figure>
</div></section>

<section class="about" id="alejandra" aria-labelledby="t-ale"><div class="wrap">
<figure><picture><source type="image/webp" srcset="assets/img/alejandra-perez-boizard-retrato-560.webp 560w, assets/img/alejandra-perez-boizard-retrato-900.webp 900w" sizes="(max-width:900px) 100vw, 34vw"><img src="assets/img/alejandra-perez-boizard-retrato-900.jpg" width="900" height="1200" loading="lazy" decoding="async" alt="Retrato de ${esc(H.name)} sentada junto a una mesa de madera con flores"></picture></figure>
<div><p class="kicker"><b>07</b> Creadora y host</p>
<h2 id="t-ale">Ale Pérez</h2>
<ul class="roles"><li>Autora bestseller</li><li>Fundadora de Visionarias® y Aglaya®</li><li>Conferencista internacional</li></ul>
${H.bio.map((p) => `<p class="lead">${esc(p)}</p>`).join('')}
<div class="creds" aria-label="Formación">${H.credentials.map((c) => `<div class="cred"><b>${esc(c.title)}</b><span>${esc(c.org)}</span></div>`).join('')}</div>
<p>Es autora de cuatro libros, entre ellos <em>El Éxito de Ser Tú</em> (Editorial Planeta, 2025), y sus libros suman más de 25.000 ejemplares vendidos.</p>
<div class="btns" style="margin-top:30px"><a class="btn btn--dark" href="${utm(L.personalWeb, 'about')}" target="_blank" rel="noopener" ${track('click_personal_web', 'data-where="about"')}>Conoce más sobre ${esc(H.name)}</a></div>
<div class="links-inline"><a class="arrow" href="${L.speaking}" target="_blank" rel="noopener" ${track('click_speaking', 'data-where="about"')}>Charlas y conferencias</a><a class="arrow" href="${L.linkedin}" target="_blank" rel="noopener" ${track('click_social', 'data-net="linkedin"')}>LinkedIn</a><a class="arrow" href="${L.instagram}" target="_blank" rel="noopener" ${track('click_social', 'data-net="instagram"')}>Instagram</a><a class="arrow" href="${utm(L.visionarias, 'about')}" target="_blank" rel="noopener" ${track('click_visionarias', 'data-where="about"')}>Visionarias®</a><a class="arrow" href="${L.aglaya}" target="_blank" rel="noopener" ${track('click_project', 'data-p="aglaya"')}>Aglaya®</a><a class="arrow" href="${utm(L.book, 'about')}" target="_blank" rel="noopener" ${track('click_visionarias', 'data-where="about-libro"')}>El Éxito de Ser Tú</a></div>
</div></div></section>

<section class="alt" id="impacto" aria-labelledby="t-imp"><div class="wrap">
<div class="sec-head"><div><p class="kicker"><b>08</b> Impacto</p><h2 id="t-imp">El poder de amplificar ideas.</h2></div>
</div>
<div class="impact">
<div><h3>+350.000 escuchas</h3>${cfg.recognitions.podcast.map(milestone).join('')}
<figure class="ts"><picture><source type="image/webp" srcset="assets/img/times-square-confia-en-tu-poder-600.webp 600w, assets/img/times-square-confia-en-tu-poder-1000.webp 1000w" sizes="(max-width:900px) 100vw, 45vw"><img src="assets/img/times-square-confia-en-tu-poder-1000.jpg" width="1000" height="1136" loading="lazy" alt="Valla de Confía en tu Poder en Times Square, Nueva York, con el sello de Spotify; Alejandra Pérez Boizard de espaldas frente a la pantalla"></picture>
<figcaption class="small">Times Square, Nueva York. Octubre de 2024.</figcaption></figure></div>
<div><h3>+25.000 libros vendidos</h3>${cfg.recognitions.founder.map((m) => milestone({ ...m, date: (m.text.match(/\d{4}/) || [''])[0] })).join('')}</div>
</div>
</div></section>
<section class="testi-sec" aria-labelledby="t-testi"><div class="wrap">
<div class="testi" id="testimonios">
<h3 id="t-testi">Lo que dicen quienes escuchan</h3>
<div class="testi__feat">${cfg.testimonials.featured.map((t) => `<figure><blockquote>“${esc(tTxt(t))}”</blockquote><figcaption>${t.name ? esc(t.name) : tSrc(t)}</figcaption></figure>`).join('')}</div>
<p class="testi__lbl">Algunos de sus comentarios en Spotify</p>
<div class="testi__wall">${cfg.testimonials.screens.map((x) => `<figure><img src="assets/img/${x.img}" width="${x.w}" height="${x.h}" alt="${esc(x.alt)}" loading="lazy" decoding="async"></figure>`).join('')}</div>
<p class="testi__lbl">Mensajes recibidos por Instagram</p>
<div class="testi__wall testi__wall--msg">${cfg.testimonials.msgScreens.map((x) => `<figure><img src="assets/img/${x.img}" width="${x.w}" height="${x.h}" alt="${esc(x.alt)}" loading="lazy" decoding="async"></figure>`).join('')}</div>
<details class="testi__all"><summary>Ver más comentarios <span>(${cfg.testimonials.extra.length + cfg.testimonials.short.length})</span></summary>
<ul class="testi__more">${cfg.testimonials.extra.map((t) => `<li><q>${esc(tTxt(t))}</q><span>${t.name ? esc(t.name) : tSrc(t)}</span></li>`).join('')}</ul>
${cfg.testimonials.short.length ? `<p class="testi__short">${cfg.testimonials.short.map((t) => `<q>${esc(tTxt(t))}</q>`).join('<span aria-hidden="true"> · </span>')}</p>` : ''}
</details>
</div></div></section>

<section id="colaboraciones" aria-labelledby="t-col"><div class="wrap">
<div class="sec-head"><div><p class="kicker"><b>09</b> Colaboraciones</p><h2 id="t-col">Creemos algo extraordinario juntos.</h2></div>
<div class="lead collab-lead"><p>Conecta tu marca con una comunidad inteligente, curiosa y comprometida con su crecimiento personal y profesional.</p><p>Juntos podemos crear contenidos, conversaciones y experiencias que generen valor, fortalezcan tu marca y dejen una huella positiva.</p><p><a class="btn btn--dark" href="#contacto" ${track('click_partner', 'data-where="collab"')}>Conviértete en partner →</a></p></div></div>
<div class="collab-wrap"><figure class="collab-fig"><picture><source type="image/webp" srcset="assets/img/grabacion-confia-en-tu-poder-560.webp 560w, assets/img/grabacion-confia-en-tu-poder-900.webp 900w" sizes="(max-width:900px) 100vw, 40vw"><img src="assets/img/grabacion-confia-en-tu-poder-900.jpg" width="900" height="1200" loading="lazy" decoding="async" alt="Set de grabación de Confía en tu Poder durante una conversación, con cámaras, luces y monitores"></picture><figcaption class="small">Detrás de cámaras: producción en audio y video.</figcaption></figure><div><div class="collab">${collabs.map(([t, d]) => `<a href="#contacto" data-tipo="${esc(t)}"><b>${t}</b><span>${d}</span></a>`).join('')}</div>
${contactForm({ where: 'colaboraciones', title: 'Escríbenos', subject: 'Nueva propuesta · Confía en tu Poder', options: collabs.map(([t]) => t), other: 'Otro', submit: 'Enviar propuesta' })}
<p class="small" style="margin-top:22px">¿Buscas una charla o conferencia de ${esc(H.name)}? <a class="arrow" href="${L.speaking}" target="_blank" rel="noopener" ${track('click_speaking', 'data-where="collab"')}>Conoce sus charlas</a></p></div></div>
</div></section>

<section class="alt" id="preguntas" aria-labelledby="t-faq"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Preguntas frecuentes</p><h2 id="t-faq">Sobre el podcast.</h2></div></div>
<div class="faq">${cfg.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>
</div></section>

<section class="ig" aria-labelledby="t-ig"><div class="wrap ig__in">
<div><p class="kicker">Instagram</p><h2 id="t-ig">La conversación sigue en <a href="${L.instagramPodcast}" target="_blank" rel="noopener" ${track('click_social', 'data-net="instagram-podcast" data-where="ig-band"')}>@confiaentupoder_podcast</a></h2></div>
<a class="btn btn--line" href="${L.instagramPodcast}" target="_blank" rel="noopener" ${track('click_social', 'data-net="instagram-podcast" data-where="ig-band"')}>Síguenos en Instagram</a>
</div></section>

<section class="dark close" aria-labelledby="t-close"><div class="wrap">
<p class="kicker" style="justify-content:center">Comunidad</p>
<h2 id="t-close">Una conversación puede <em>cambiar</em> tu manera de ver el mundo.</h2>
<p class="lead" style="margin:0 auto 34px">Súmate a una comunidad de personas curiosas, conscientes y creativas.</p>
<div class="btns">${ctaYouTube('btn--light', 'Suscribirse en YouTube', 'close')}${ctaSpotify('btn--ghost', 'Seguir en Spotify', 'close')}</div>
</div></section>`;

const homeLd = {
  '@context': 'https://schema.org',
  '@graph': [
    siteLd,
    { '@type': 'WebPage', '@id': abs('/#webpage'), url: abs('/'), name: `${S.name} · Podcast de ${H.name}`, isPartOf: { '@id': ID.site }, about: { '@id': ID.pod }, inLanguage: 'es', primaryImageOfPage: abs('/assets/img/portada-confia-en-tu-poder.jpg') },
    podLd, personLd, ...orgLd,
    { '@type': 'ItemList', name: 'Últimas conversaciones', itemListElement: latest.map((e, i) => ({ '@type': 'ListItem', position: i + 1, item: epLd(e) })) },
    { '@type': 'FAQPage', mainEntity: cfg.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ],
};

// ---------- Escritura ----------
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(new URL('src/assets/', root), new URL('assets/', out), { recursive: true });
const ver = (cache.updatedAt || '').replace(/\D/g, '').slice(0, 12) || String(Date.now());
const PREVIEW = !!process.env.PREVIEW;
const fixLinks = (h) => PREVIEW ? h.replace(/href="((?:\.\.\/|\.\/|temas\/)[^"#:]*\/)(#[^"]*)?"/g, (m, u, hash = '') => `href="${u}index.html${hash}"`).replace(/href="\.\/(#[^"]*)?"/g, (m, hash = '') => `href="./index.html${hash}"`) : h;
const W = async (p, html) => { await mkdir(new URL(p.replace(/[^/]*$/, ''), out), { recursive: true }); await writeFile(new URL(p, out), p.endsWith('.html') ? fixLinks(html.replaceAll('{{V}}', ver)) : html); };

await W('index.html', page({ d: 0, path: '/', title: `${S.name} · Podcast de ${H.name}`, desc: S.description, ogDesc: S.shareDescription, body: homeBody, ld: homeLd }));

for (const c of cats) {
  const others = cats.filter((x) => x.slug !== c.slug);
  const guests = [...new Set(c.eps.map((e) => e.guest).filter(Boolean))];
  const body = `
<section class="t-hero"><div class="wrap">
<nav class="crumbs" aria-label="Ruta"><ol><li><a href="../../">Inicio</a></li><li><a href="../../#temas">Temas</a></li><li aria-current="page">${esc(c.name)}</li></ol></nav>
<p class="kicker">Tema del podcast</p>
<h1>${esc(c.name)}</h1>
<p class="lead">${esc(c.intro)}</p>
<p class="meta">${c.eps.length} episodios · Confía en tu Poder® con ${esc(H.name)}</p>
<div class="btns">${ctaYouTube('btn--dark', 'Suscríbete en YouTube', 'topic-' + c.slug)}${ctaSpotify('btn--line', 'Escúchanos en Spotify', 'topic-' + c.slug)}</div>
</div></section>
<section class="t-list" aria-labelledby="t-eps"><div class="wrap">
<h2 id="t-eps" class="sr">Episodios de ${esc(c.name)}</h2>
<div class="grid">${c.eps.map((e) => epCard(e, { where: 'topic-' + c.slug })).join('')}</div>
${guests.length ? `<p class="small" style="margin-top:48px;max-width:60em">En este tema conversamos con ${esc(guests.slice(0, -1).join(', '))}${guests.length > 1 ? ' y ' : ''}${esc(guests.slice(-1)[0])}.</p>` : ''}
</div></section>
${visBlock('topic-' + c.slug)}
<section class="alt"><div class="wrap">
<p class="kicker">Sigue explorando</p><h2 style="margin-bottom:34px">Otros temas.</h2>
<div class="othertopics">${others.map((o) => `<a href="../${o.slug}/">${esc(o.name)}</a>`).join('')}</div>
</div></section>
<section class="dark close"><div class="wrap">
<h2>Una conversación puede <em>cambiar</em> tu manera de ver el mundo.</h2>
<div class="btns">${ctaYouTube('btn--light', 'Suscribirse en YouTube', 'topic-close')}${ctaSpotify('btn--ghost', 'Seguir en Spotify', 'topic-close')}</div>
</div></section>`;
  const path = `/temas/${c.slug}/`;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': abs(path + '#webpage'), url: abs(path), name: `${c.name} · ${S.name}`, description: c.metaDescription, inLanguage: 'es', isPartOf: { '@id': ID.site }, about: { '@id': ID.pod },
        mainEntity: { '@type': 'ItemList', numberOfItems: c.eps.length, itemListElement: c.eps.map((e, i) => ({ '@type': 'ListItem', position: i + 1, item: epLd(e) })) } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: abs('/') },
        { '@type': 'ListItem', position: 2, name: 'Temas', item: abs('/#temas') },
        { '@type': 'ListItem', position: 3, name: c.name, item: abs(path) }] },
      { ...podLd, author: { '@id': ID.host } }, { '@type': 'Person', '@id': ID.host, name: H.name, url: L.personalWeb, sameAs: H.sameAs }, siteLd,
    ],
  };
  await W(`temas/${c.slug}/index.html`, page({
    d: 2, path, title: `${c.name}: episodios del podcast | ${S.plainName}`, desc: c.metaDescription, body, ld,
    pageEvent: `gtag('event','view_category',{category:'${c.slug}'});`,
  }));
}

// ---------- Auspiciadores (media kit y landing comercial) ----------
const P = cfg.sponsorship, A = P.audience;
const bars = (title, src, rows) => { const max = Math.max(...rows.map((r) => r[1])); return `<div class="bars"><h3>${title} <span>en ${src}</span></h3><dl>${rows.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd><span class="bars__b" style="width:${Math.round(v / max * 100)}%" aria-hidden="true"></span><span class="bars__v">${String(v).replace('.', ',')}%</span></dd></div>`).join('')}</dl></div>`; };
const spBody = `
<section class="t-hero sp-hero"><div class="wrap">
<nav class="crumbs" aria-label="Ruta"><ol><li><a href="../">Inicio</a></li><li aria-current="page">Auspiciadores</li></ol></nav>
<p class="kicker">Auspiciadores y alianzas</p>
<h1>Tu marca, en conversaciones que expanden.</h1>
<p class="lead">${esc(P.intro)}</p>
<div class="btns"><a class="btn btn--dark" href="#contacto" ${track('click_become_sponsor', 'data-where="auspiciadores-hero"')}>Solicita una propuesta comercial</a><a class="btn btn--line" href="#audiencia">Conoce la audiencia</a></div>
</div></section>

<section class="alt" id="marcas" aria-labelledby="t-marcas"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Auspiciadores actuales</p><h2 id="t-marcas">Quienes nos acompañan hoy.</h2></div></div>
${sponsorList(1, 'auspiciadores', true)}
<p class="small spon-note">${visLink(L.visionarias, 'auspiciadores', 'auspiciadores', '', 'Visionarias®')}, la academia de ${esc(H.name)}, es parte del ecosistema propio del podcast y no un auspiciador externo.</p>
</div></section>

<section aria-labelledby="t-valor"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Por qué auspiciar</p><h2 id="t-valor">Una audiencia que se queda, comenta y comparte.</h2></div></div>
<div class="why">${P.reasons.map((r) => `<div><span class="stat__n">${esc(r.value)}</span><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p></div>`).join('')}</div>
<p class="small why__src">${esc(P.reasonsSource)}</p>
<div class="wrapped" role="list" aria-label="Gráficas originales de Spotify Wrapped 2026">${M.annual.graphics.filter(([n]) => n !== 'paises-principales').map(([n, alt]) => `<figure role="listitem"><picture><source type="image/webp" srcset="../assets/img/spotify-wrapped-2026-${n}.webp"><img src="../assets/img/spotify-wrapped-2026-${n}.jpg" width="600" height="800" loading="lazy" decoding="async" alt="Spotify Wrapped 2026, Confía en tu Poder. ${esc(alt)}"></picture></figure>`).join('')}</div>
</div></section>

<section class="alt" id="audiencia" aria-labelledby="t-aud"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Audiencia y alcance</p><h2 id="t-aud">En Spotify, una audiencia chilena con alcance internacional.</h2></div></div>
<div class="aud-main"><p class="aud-main__n"><span>${esc(A.main.value)}</span> ${esc(A.main.label)}</p>
<div><p class="lead">${esc(A.main.text)}</p><p>${esc(A.main.reach)}</p></div></div>
<div class="figs">${M.cumulative.items.map((i) => `<div><span class="stat__n">${esc(i.value)}</span><span class="stat__l">${esc(i.label)}</span></div>`).join('')}</div>
<div class="bars-grid">${bars('País', 'Spotify', A.countries)}${bars('Edad', 'Spotify', A.age)}${bars('Género', 'YouTube', A.gender)}</div>
<p class="small bars__src">${esc(A.source)}</p>
</div></section>

<section aria-labelledby="t-can"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Canales</p><h2 id="t-can">Dónde vive la conversación.</h2></div></div>
<ul class="chan">${P.channels.map((c) => `<li><h3>${c.link ? `<a href="${L[c.link]}" target="_blank" rel="noopener" ${track(c.ev, 'data-where="auspiciadores"')}>${esc(c.name)}</a>` : esc(c.name)}</h3><p>${esc(c.text)}</p></li>`).join('')}</ul>
</div></section>

<section class="dark" id="modalidades" aria-labelledby="t-mod"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Modalidades</p><h2 id="t-mod">Cuatro formas de colaborar.</h2></div><p class="lead">${esc(P.modalitiesNote)}</p></div>
<div class="mods">${P.modalities.map((m) => `<a href="#contacto" data-tipo="${esc(m.name)}" ${track('select_modality', `data-modality="${esc(m.name)}"`)}><h3>${esc(m.name)}</h3><p>${esc(m.text)}</p><ul>${m.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></a>`).join('')}</div>
</div></section>

<section aria-labelledby="t-prop"><div class="wrap sp-form">
<div><p class="kicker">Hablemos</p><h2 id="t-prop">Conversemos sobre tu marca.</h2>
<p class="lead">Cuéntanos qué hace tu marca y qué te gustaría lograr. Con eso preparamos una propuesta a la medida.</p>
<p class="sp-principle">${esc(P.principle)}</p></div>
${contactForm({ where: 'auspiciadores', title: 'Solicita una propuesta comercial', subject: 'Solicitud de propuesta comercial · Auspiciadores', options: P.modalities.map((m) => m.name), other: 'Aún no lo sé', submit: 'Enviar solicitud', orgRequired: true, orgLabel: 'Marca o empresa', tipoLabel: 'Modalidad de interés', placeholder: 'Elige una opción' })}
</div></section>`;
await W('auspiciadores/index.html', page({ d: 1, path: '/auspiciadores/', title: P.title, desc: P.metaDescription, body: spBody, ld: {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebPage', '@id': abs('/auspiciadores/#webpage'), url: abs('/auspiciadores/'), name: P.title, description: P.metaDescription, inLanguage: 'es', isPartOf: { '@id': ID.site }, about: { '@id': ID.pod } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: abs('/') },
      { '@type': 'ListItem', position: 2, name: 'Auspiciadores', item: abs('/auspiciadores/') }] },
    podLd, { '@type': 'Person', '@id': ID.host, name: H.name, url: L.personalWeb, sameAs: H.sameAs }, orgLd[1], siteLd,
  ],
} }));

await W('404.html', page({ d: 0, path: '/404.html', title: `Página no encontrada · ${S.name}`, desc: S.description, ld: { '@context': 'https://schema.org', ...siteLd },
  body: `<section class="t-hero"><div class="wrap"><p class="kicker">Error 404</p><h1>Esta página no existe.</h1><p class="lead">Pero hay muchas conversaciones esperándote.</p><div class="btns"><a class="btn btn--dark" href="/">Ir al inicio</a>${ctaSpotify('btn--line', 'Escuchar en Spotify', '404')}</div></div></section>` })
  .replace(/(href|src)="\.\/(?!\/)/g, '$1="/'));

await W('gracias/index.html', page({ d: 1, path: '/gracias/', title: `Gracias · ${S.name}`, desc: S.description, ld: { '@context': 'https://schema.org', ...siteLd },
  body: `<section class="t-hero"><div class="wrap"><p class="kicker">Mensaje enviado</p><h1>Gracias por escribirnos.</h1><p class="lead">Recibimos tu propuesta y te responderemos pronto. Mientras tanto, te invitamos a seguir la conversación.</p><div class="btns">${ctaYouTube('btn--dark', 'Suscríbete en YouTube', 'gracias')}${ctaSpotify('btn--line', 'Escúchanos en Spotify', 'gracias')}</div></div></section>` })
  .replace('content="index,follow,max-image-preview:large"', 'content="noindex,follow"'));

// robots.txt: buscadores e IA de búsqueda permitidos. Los rastreadores de entrenamiento se controlan en config si se desea.
const robots = `# Buscadores
User-agent: *
Allow: /

# Rastreadores de búsqueda y respuesta de IA (citan y enlazan la fuente)
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: PerplexityBot
User-agent: Claude-SearchBot
User-agent: Claude-User
Allow: /

# Rastreadores de entrenamiento de modelos (permitidos para que los modelos conozcan el podcast).
# Para bloquearlos, cambia "Allow" por "Disallow".
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
Allow: /
${SITE ? `\nSitemap: ${SITE}/sitemap.xml\n` : ''}`;
await W('robots.txt', robots);
// Verificación de Google Search Console (archivo HTML de la cuenta de Ale; no borrar).
await writeFile(new URL('google38d2853041ae5a9d.html', out), 'google-site-verification: google38d2853041ae5a9d.html');

if (SITE) {
  const today = (cache.updatedAt || new Date().toISOString()).slice(0, 10);
  const urls = ['/', '/auspiciadores/', ...cats.map((c) => `/temas/${c.slug}/`)];
  await W('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
} else console.warn('⚠ SITE_URL vacío: se omiten canonical, og:url y sitemap.xml (solo para preview).');

await W('llms.txt', `# ${S.name}

> ${S.description}

- Creadora y host: ${H.name} (${L.personalWeb})
- Origen: Chile. Idioma: español. Reproducido en 55 países en 2026 (Spotify Wrapped).
- Escuchar: Spotify ${L.spotify}
- Ver: YouTube ${L.youtube}

## Temas
${cats.map((c) => `- [${c.name}](${abs(`/temas/${c.slug}/`)}): ${c.metaDescription}`).join('\n')}

## Auspiciadores y alianzas
- [Auspiciar el podcast](${abs('/auspiciadores/')}): ${A.main.value} ${A.main.label}; audiencia, canales, modalidades de colaboración y contacto comercial.
${sponsors.map((s) => `- ${s.name} (${s.url}): ${sponsorLabel(s)}. ${s.description}`).join('\n')}

## Últimos episodios
${latest.map((e) => `- [${e.title}${e.guest ? ' — ' + e.guest : ''}](${watch(e.id)})`).join('\n')}
`);

console.log(`OK · ${Object.keys(V).length} episodios · últimos: ${latest.length} · temas: ${cats.map((c) => c.slug + '=' + c.eps.length).join(', ')}`);
const uncategorized = Object.values(V).filter((e) => !catsOf(e.id).length).map((e) => e.id + ' ' + e.title);
if (uncategorized.length) console.log('Sin tema:', uncategorized.join(' | '));
