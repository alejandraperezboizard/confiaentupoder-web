# Publicar www.confiaentupoder.com (costo $0)

1. GitHub: crear repositorio **público** `confiaentupoder-web` y subir esta carpeta (sin `dist/`).
2. Settings → Pages → Source: **GitHub Actions**. Settings → Pages → Custom domain: `www.confiaentupoder.com` + "Enforce HTTPS".
3. (Opcional) Settings → Secrets and variables → Actions → Variables: `GA4_ID` = `G-XXXXXXX`.
4. GoDaddy → DNS del dominio:
   - `CNAME` · nombre `www` · valor `<usuario-github>.github.io`
   - `A` · nombre `@` · 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 (redirige confiaentupoder.com → www)
5. Actions → "Actualizar y publicar" → Run workflow. Desde ahí corre solo cada día.
6. Google Search Console y Bing Webmaster Tools: agregar la propiedad, verificar por DNS y enviar `https://www.confiaentupoder.com/sitemap.xml`.

## Mantenimiento
- Nuevo episodio: súbelo a YouTube y agrégalo a la playlist del podcast y a su playlist temática. Aparece al día siguiente.
- Mover un episodio de tema: cambia sus playlists en YouTube, o edita `include`/`exclude` en `data/config.json`.
- Cifras, invitados destacados, textos y reconocimientos: `data/config.json`.

## Formulario de contacto (FormSubmit, gratis, sin cuenta)
- El primer envío real desde www.confiaentupoder.com manda un correo de activación a info@aglaya.cl: hay que confirmarlo una vez.
- Tras activar, FormSubmit entrega un alias aleatorio: reemplaza `links.contactForm` en `data/config.json` por `https://formsubmit.co/<alias>` para que el email no aparezca ni en el código.
