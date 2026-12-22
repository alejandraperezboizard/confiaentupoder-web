# PROJECT_STATUS · Web Confía en tu Poder®
Actualizado: 2026-12-05

## Objetivo
Web oficial del podcast (www.confiaentupoder.com): puerta de entrada a Spotify/YouTube, fuente oficial para buscadores e IA, mantenimiento casi nulo.

## Decisiones técnicas
- Sitio estático sin dependencias: `scripts/build.mjs` genera `dist/` desde `data/config.json` (contenido editorial) + `data/videos.json` (caché YouTube).
- Automatización: `scripts/sync.mjs` (RSS de YouTube sin API key + oEmbed para títulos + detección de Shorts vía /shorts/ID). Corre a diario en GitHub Actions (`.github/workflows/update.yml`), commitea la caché y publica en GitHub Pages. Si falla, conserva la caché anterior.
- Miniaturas: se enlazan desde i.ytimg.com por ID (no se guardan), así reflejan cambios.
- Categorías = playlists temáticas de YouTube + `include` − `exclude` (config). Un episodio puede estar en varias.
- Últimos episodios = playlist del podcast PLAeol305h3F8 (fallback: uploads long-form UULF…).
- Tipografías: Playfair Display (brandbook) + Albert Sans como sustituta libre de Bright Grotesk (licencia comercial).
- robots.txt permite buscadores, IA de búsqueda y de entrenamiento (editable).
- Preview privada: artifact https://claude.ai/artifact/GwmeT9gBUnXyxwANHjaKmb (build con PREVIEW=1; el visor bloquea miniaturas remotas, en el dominio real cargan).

## Fuentes de datos
- Canal YouTube UCPUztHlQIy2nEdrewLydTyw · Spotify show 7ppd8FfHVVwtELSYdtrJwp · visionarias.academy/podcast (categorías y seed) · visionarias.academy/sobre-ale y aleperezb.com (bio, libros).
- Fotos: portada (hero), retrato camisa celeste (Sobre Alejandra), set con libro (Más que un podcast), backstage estudio (Colaboraciones); Times Square (Ale la subió; foto frontal en uso; la vista amplia NO se usa por ícono de Instagram).

## Estado
- Home + 8 páginas /temas/* + 404, SEO técnico, JSON-LD, sitemap, robots, llms.txt, GA4 opcional por eventos: LISTO.
- Decidido por Ale: web personal = visionarias.academy/sobre-ale; charlas = aleperezb.com; email = info@aglaya.cl (por ahora). Wrapped 2026 integrado (6 gráficas).
- Pendiente de Ale: respaldo 300.000+ escuchas y 250+ valoraciones, fuente de Academia Spotify LATAM, fotos adicionales, ID GA4, autorización para crear repo + publicar.
- Pendiente técnico: primera ejecución real del sync en GitHub Actions (no probada aún: el entorno de desarrollo no alcanza YouTube; la lógica se probó en navegador).

## Archivos
data/config.json · data/videos.json · scripts/sync.mjs · scripts/build.mjs · src/assets/ · .github/workflows/update.yml · PUBLICAR.md

## Testimonios (dic 2026)
- Sección "Lo que dicen quienes escuchan" dentro de Impacto. Datos en `data/config.json > testimonials` (featured 4, more 9 visibles, extra + short dentro de "Ver más").
- Solo comentarios públicos de Spotify, atribución "Oyente en Spotify", sin nombres ni fotos, sin Review/aggregateRating en JSON-LD. Capturas originales en /mnt/project-files/fotos/testimonios/.
- Mensajes privados (WhatsApp/Instagram): Ale autorizó usarlos (sin nombres). Se publican como "Mensaje directo de oyente", solo fragmentos de impacto, sin datos sensibles (diagnósticos, despidos, fechas). En config son objetos {text, src:"msg"}.

## Publicación (5 dic 2026)
- Repo: https://github.com/alejandraperezboizard/confiaentupoder-web (código subido; build + sync YouTube OK en Actions).
- Pendiente de Ale: hacer público el repo, Settings → Pages → Source: GitHub Actions, Custom domain www.confiaentupoder.com, Enforce HTTPS; DNS en GoDaddy.
- La sesión no puede cambiar settings del repo ni crear repos (proxy). Tras activar Pages: re-run del workflow.

## 5 dic: Visionarias
- Bloque "Sigue el camino" tras Episodios (home) y en cada página de tema; Visionarias en footer. Texto tomado de visionarias.academy. UTM utm_source=confiaentupoder&utm_medium=web&utm_campaign=<ubicación>; evento GA4 click_visionarias (data-where).
- LinkedIn del podcast en footer y sameAs.

## Auspiciadores (22 dic 2026)
- Home: sección tras Impacto y antes de Episodios. Página `/auspiciadores/`: media kit y landing comercial. Datos en `data/config.json` (`sponsors`, `sponsorTypes`, `sponsorship`); guía en PUBLICAR.md.
- El formulario es un solo componente (`contactForm` en build.mjs) usado en Colaboraciones y en /auspiciadores/.
- Logos: MKAPAS desde mkapas.cl, Aglaya desde aglaya.cl; solo se recortó el margen transparente.
- Audiencia: solo Chile (71%) y edad, desde Spotify (capturas de Ale, 22 dic 2026). Sin desglose por país ni género.
