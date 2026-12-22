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

## Auspiciadores
Todo se edita en `data/config.json`. Cada marca es un bloque de `sponsors`:
- `name`, `description`, `url`: nombre, descripción y web. El seguimiento UTM se agrega solo.
- `type`: `sponsor` (Auspiciador) o `partner` (Aliado estratégico). Los textos están en `sponsorTypes`.
- `founder`: quién fundó la marca. Agrega «· Marca fundada por …» a la etiqueta. Opcional.
- `logo`: archivo en `src/assets/img/auspiciadores/`, con fondo transparente y sin márgenes. `w` y `h` son su tamaño en píxeles; la web iguala el peso visual de todos los logos.
- `from` y `until`: vigencia en formato `2027-03-31`. Fuera de esas fechas la marca deja de mostrarse sola. Vacío = sin límite.

Cifras de audiencia, canales y modalidades: `sponsorship`, en el mismo archivo.

Eventos en GA4: `view_sponsor` (logo visto), `click_sponsor` (clic a la marca), `click_become_sponsor`, `select_modality` y `generate_lead` (envío del formulario, con `form_location`).
Enlaces a las marcas: `utm_source=confiaentupoder`, `utm_medium=auspicio`, `utm_campaign=auspiciadores`, `utm_content=home` o `auspiciadores`.
