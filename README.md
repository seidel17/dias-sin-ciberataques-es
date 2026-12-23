# Días sin ciberataques en España

Web estática con un contador y un registro de incidentes confirmados.

## Cómo se añade un incidente

1. Cada 15 minutos (o cuando GitHub lo permite), GitHub Actions lee las noticias y abre una propuesta en la pestaña **Issues**.
2. Comprueba que la entidad afectada lo ha confirmado y corrige los campos si hace falta.
3. Pon la etiqueta **mayor** (reinicia el contador) o **menor** (no lo reinicia). Para descartarla, ciérrala.

Para añadir uno a mano: **Issues → New issue → Añadir un incidente** y ponle la etiqueta.
Para corregir o retirar uno ya publicado, edita `incidents.json`.

## Publicación en Cloudflare

**Workers & Pages → Create → importar este repositorio**. Sin comando de compilación;
comando de despliegue: `npx wrangler deploy`. Cada cambio en `main` se publica solo.

La dirección oficial es https://diassinciberataques.com (dominio personalizado del Worker `es`).
Si cambia, hay que tocar `SITE` en `build.mjs`, `index.html`, `robots.txt` y `redirect.js`.

## Probar en el ordenador

    node build.mjs && python3 -m http.server 8000 -d dist
    pip install feedparser && python3 update.py --dry-run

## Ver visitas e intentos sospechosos

Todo se ve en la cuenta de Cloudflare; la web no tiene panel ni acceso privado.

- **Visitas:** Web Analytics → `diassinciberataques.com`. Cloudflare añade solo el código en todas las páginas.
- **Cosas raras:** Workers & Pages → `es` → Observability. Filtra por `sospechoso = true` y agrupa por `tipo`, `pais` o `ruta`.

## Imágenes para redes

Abre la web añadiendo `#redes` al final de la dirección: aparecen los botones para descargar las imágenes de post y story.
