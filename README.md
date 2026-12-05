# Confía en tu Poder® · Web oficial

Web oficial de Confía en tu Poder®, podcast creado y conducido por Alejandra Pérez Boizard. Plataforma editorial optimizada para posicionamiento SEO y GEO, construcción de autoridad, descubrimiento de episodios por temáticas y conversión hacia Spotify y YouTube, con actualización automática de contenidos y mínimo mantenimiento.

Sitio: https://www.confiaentupoder.com

## Cómo funciona

- `data/config.json`: textos, enlaces, temas, invitados, testimonios y preguntas frecuentes.
- `data/videos.json`: caché de episodios de YouTube (la actualiza la automatización).
- `scripts/sync.mjs`: lee los feeds públicos de YouTube (sin claves) y excluye Shorts.
- `scripts/build.mjs`: genera el sitio estático en `dist/`.
- `.github/workflows/update.yml`: cada día sincroniza YouTube, genera el sitio y lo publica en GitHub Pages.

Para editar un texto, cambia `data/config.json` y guarda: la web se vuelve a publicar sola.
Más detalle en `PUBLICAR.md` y `PROJECT_STATUS.md`.
