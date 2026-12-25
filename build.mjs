// Genera la web publicada en dist/: portada, páginas de ataques, meses y guías, y sitemap.
// Cloudflare lo ejecuta solo en cada despliegue.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { GUIDES, HELP } from "./guias.mjs";

const SITE = "https://diassinciberataques.com";
const COPY = ["app.js", "redirect.js", "style.css", "og.png", "robots.txt", "status.json", "_headers"];

// Consejos según lo que se vio en cada caso.
const ADVICE = {
  contacto: ["Datos personales o de contacto", "Desconfía de correos, SMS y llamadas en su nombre, aunque sepan tu nombre o tu pedido. No pulses enlaces: entra tú en la web o la app oficial."],
  compras: ["Compras o pedidos", "Cuidado con avisos falsos de entregas, devoluciones o pagos pendientes que mencionen una compra real."],
  identidad: ["Nombre y DNI", "Vigila que nadie contrate nada a tu nombre. Si recibes un contrato, una factura o una deuda que no reconoces, reclama a la empresa y denúncialo."],
  "contraseñas": ["Contraseñas", "Cambia la contraseña en ese servicio y en cualquier otro donde la repitas. Activa la verificación en dos pasos."],
  bancarios: ["Tarjetas o datos bancarios", "Revisa los movimientos y activa los avisos de tu banco. Si ves un cargo extraño o tu banco te lo aconseja, bloquea la tarjeta y pide otra."],
  salud: ["Datos de salud", "Desconfía de quien mencione tu historial médico para pedirte dinero o datos. Si te amenazan, no pagues, guarda las pruebas y denuncia."],
  servicio: ["Servicios interrumpidos", "Consulta el estado en la web o las redes oficiales antes de hacer un trámite, y guarda justificantes si se te pasa un plazo."],
  "sin concretar": ["Sin concretar", "Todavía no se sabe qué datos hay afectados, o la fuente no lo detalla. Atento a si te avisan directamente y comprueba ese aviso en el canal oficial."],
};
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slugify = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const longDate = d => { const [y, m, day] = d.split("-").map(Number); return `${day} de ${MONTHS[m - 1]} de ${y}`; };
const safeUrl = u => (/^https?:\/\//i.test(u) ? u : "#");

// Si la herramienta de imágenes falla, la web se publica igual con la imagen general.
let shareImage = null, counterImage, titleImage;
try { ({ shareImage, counterImage, titleImage } = await import("./image.mjs")); }
catch (e) { console.warn("Sin imágenes por ataque:", e.message); }

const { incidents } = JSON.parse(readFileSync("incidents.json", "utf8"));
const used = new Set();
for (const i of incidents) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date)) throw new Error(`Fecha incorrecta en ${i.target}: ${i.date}`);
  let slug = `${slugify(i.target)}-${i.date}`;
  for (let n = 2; used.has(slug); n++) slug = `${slugify(i.target)}-${i.date}-${n}`;
  used.add(slug);
  i.slug = slug;
  i.data = (i.data || []).filter(d => ADVICE[d]);
  if (!i.data.length) i.data = ["sin concretar"];
}
// Por fecha; si coinciden, primero el último que se añadió (está más abajo en el archivo).
incidents.reverse().sort((a, b) => b.date.localeCompare(a.date));

// Las cifras van ya escritas para que se vean sin esperar y las lean los buscadores. app.js las recalcula al abrir.
const DAY = 86400000;
const num = d => Date.parse(d + "T00:00:00Z") / DAY;
const now = num(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()));
const majors = incidents.filter(i => i.severity === "major");
const days = Math.max(0, now - num(majors[0].date));
const record = majors.reduce((max, i, n) => n ? Math.max(max, num(majors[n - 1].date) - num(i.date)) : max, days);
const level = days === 0 ? "alert" : days < 7 ? "recent" : "calm";
// Icono de la pestaña con los días reales. El número en la dirección evita que el navegador guarde el viejo.
const ICON = `/favicon.svg?d=${days}`;
const iconColor = { alert: "#ff4d6a", recent: "#ffb020", calm: "#00ff88" }[level];
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#070b0f"/><rect x="3" y="3" width="58" height="58" rx="12" fill="none" stroke="${iconColor}" stroke-width="3"/><text x="32" y="${[49, 46, 43][String(days).length - 1] || 40}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="${[48, 40, 29][String(days).length - 1] || 22}" fill="${iconColor}">${days}</text></svg>`;

const head = ({ path, title, description, image, alt }) => `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#070b0f">
  <link rel="canonical" href="${SITE}${path}">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="es_ES">
  <meta property="og:url" content="${SITE}${path}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${SITE}${image || "/og.png"}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(alt || "Días sin ciberataques en España")}">
  <meta name="twitter:creator" content="@linuxyciber30s">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${ICON}" type="image/svg+xml">
  <link rel="stylesheet" href="/style.css">
  <script src="/redirect.js"></script>
</head>
`;
const FOOT = `<footer><p>Proyecto personal de <strong>@linuxyciber30s</strong>, sin relación con ningún organismo oficial.</p></footer>
  </main>
</body>
</html>
`;
const monthName = key => `${MONTHS[Number(key.slice(5)) - 1]} de ${key.slice(0, 4)}`;
const capital = s => s[0].toUpperCase() + s.slice(1);
const linkList = items => `<ul class="others">${items.map(i => `<li><a href="/ataque/${i.slug}">${esc(i.target)}</a> <span>${longDate(i.date)}</span></li>`).join("")}</ul>`;
const guidesFor = data => GUIDES.filter(g => g.data.some(d => data.includes(d)));
const chips = guides => `<ul class="chips">${guides.map(g => `<li><a href="/guia/${g.slug}">${esc(g.chip)}</a></li>`).join("")}</ul>`;

// Enlace normal de WhatsApp: no carga nada suyo en la web.
const share = (text, path) => `<p class="more"><a class="wa" href="https://wa.me/?text=${encodeURIComponent(`${text} ${SITE}${path}`)}" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a></p>`;

function page(i) {
  const [y, m] = i.date.split("-").map(Number);
  const title = `Ciberataque ${i.target}, ${MONTHS[m - 1]} de ${y}: qué se sabe y qué hacer`;
  const summary = i.summary || i.title + ".";
  const others = incidents.filter(o => o !== i && o.severity === "major").slice(0, 4);
  return head({ path: `/ataque/${i.slug}`, title, description: summary, image: i.image, alt: i.image && `Ciberataque: ${i.target}, ${longDate(i.date)}` }) + `<body>
  <main class="container detail">
    <a class="back" href="/">← Ver el contador</a>
    <p class="meta"><span>${longDate(i.date)}</span><span>${i.severity === "major" ? "Incidente mayor" : "Incidente menor"}</span></p>
    <h1>${esc(i.title)}</h1>
    <h2>Qué se sabe</h2>
    <p>${esc(summary)}</p>
    <h2>Qué se vio afectado</h2>
    <ul class="tags">${i.data.map(d => `<li>${ADVICE[d][0]}</li>`).join("")}</ul>
    <h2>Qué hacer si te afecta</h2>
    <ul class="advice">
${i.data.map(d => `      <li>${ADVICE[d][1]}</li>`).join("\n")}
      <li>No des claves ni códigos a nadie que te contacte, aunque diga ser de la empresa.</li>
      <li>¿Dudas? Llama gratis al <strong>017</strong>, la línea de ayuda en ciberseguridad de INCIBE.</li>
    </ul>
${guidesFor(i.data).length ? `    <h3>Guías paso a paso</h3>\n    ${chips(guidesFor(i.data))}\n` : ""}    ${share(`${i.title}. Qué se sabe y qué hacer:`, `/ataque/${i.slug}`)}
    <p class="source">Fuente: <a href="${esc(safeUrl(i.url))}" target="_blank" rel="noopener noreferrer">${esc(i.source)}</a>. La información puede haber cambiado desde su publicación.</p>
    <h2>Otros ciberataques</h2>
    ${linkList(others)}
    <p class="more"><a href="/mes/${i.date.slice(0, 7)}">Todos los de ${monthName(i.date.slice(0, 7))} →</a></p>
    <footer><p>Proyecto personal de <strong>@linuxyciber30s</strong>, sin relación con ${esc(i.target)} ni con ningún organismo oficial.</p></footer>
  </main>
</body>
</html>
`;
}

function guidePage(g) {
  const cases = incidents.filter(i => i.data.some(d => g.data.includes(d))).slice(0, 6);
  return head({ path: `/guia/${g.slug}`, title: g.title, description: g.intro, image: g.image }) + `<body>
  <main class="container detail">
    <a class="back" href="/">← Ver el contador</a>
    <h1>${esc(g.title)}</h1>
    <p class="intro">${esc(g.intro)}</p>
    <ol class="steps">
${g.steps.map(([t, d]) => `      <li><strong>${esc(t)}</strong> ${esc(d)}</li>`).join("\n")}
    </ol>
${g.ask.map(([q, a]) => `    <h2>${esc(q)}</h2>\n    <p>${esc(a)}</p>`).join("\n")}
    ${share(`${g.title}. Guía paso a paso:`, `/guia/${g.slug}`)}
    <h2>¿Necesitas ayuda?</h2>
    <p>Llama gratis al <strong>017</strong>, la línea de INCIBE. Atienden todos los días de 8:00 a 23:00, y también por WhatsApp en el 900 116 117.</p>
    <h2>Fuentes oficiales y enlaces</h2>
    <ul class="others">${[...g.links, HELP].map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a></li>`).join("")}</ul>
${cases.length ? `    <h2>Ataques recientes con este tipo de datos</h2>\n    ${linkList(cases)}\n` : ""}    <h2>Otras guías</h2>
    ${chips(GUIDES.filter(o => o !== g))}
    <p class="source">Guía orientativa: no sustituye el consejo de tu banco, un abogado o la policía. Revisada en diciembre de 2026.</p>
    ${FOOT}`;
}

const months = [...new Set(incidents.map(i => i.date.slice(0, 7)))].sort();
const firstDate = incidents[incidents.length - 1].date;
const thisMonth = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
const monthImages = {};
function monthPage(key) {
  const all = incidents.filter(i => i.date.startsWith(key));
  const major = all.filter(i => i.severity === "major"), minor = all.filter(i => i.severity === "minor");
  const name = monthName(key);
  const count = Object.keys(ADVICE).map(d => [ADVICE[d][0], all.filter(i => i.data.includes(d)).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const times = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const open = key === thisMonth ? " hasta ahora" : "";
  const lead = `En ${name} he registrado${open} ${times(major.length, "ciberataque mayor confirmado", "ciberataques mayores confirmados")} en España${minor.length ? ` y ${times(minor.length, "incidente menor", "incidentes menores")}` : ""}.`;
  const at = months.indexOf(key), near = [[months[at - 1], "←"], [months[at + 1], "→"]];
  const cards = items => `<div class="list">${items.map(i => `<article class="item"><div class="meta"><span>${longDate(i.date)}</span><span>${esc(i.target)}</span></div><a href="/ataque/${i.slug}">${esc(i.title)}</a></article>`).join("")}</div>`;
  return head({ path: `/mes/${key}`, title: `Ciberataques en España en ${name}: lista y datos`, description: lead, image: monthImages[key] }) + `<body>
  <main class="container detail">
    <a class="back" href="/">← Ver el contador</a>
    <h1>Ciberataques en España: ${name}</h1>
    <p class="intro">${lead}</p>
    <h2>Qué se vio afectado</h2>
    <table><tbody>${count.map(([t, n]) => `<tr><th scope="row">${t}</th><td>${n}</td></tr>`).join("")}</tbody></table>
    <p class="source">Número de casos. Un mismo ataque puede afectar a varios tipos de datos.</p>
${major.length ? `    <h2>Ciberataques mayores (${major.length})</h2>\n    ${cards(major)}\n` : ""}${minor.length ? `    <h2>Incidentes menores (${minor.length})</h2>\n    ${cards(minor)}\n` : ""}    <h2>Cómo cuento</h2>
    <p>Solo casos confirmados y con fuente; no incluyo amenazas sin verificar. «Mayor» es un ataque a un servicio público, un operador crítico, un hospital o una gran empresa.${firstDate.startsWith(key) && firstDate.slice(8) !== "01" ? ` El registro empieza el ${longDate(firstDate)}, así que este mes está incompleto.` : ""} La lista puede cambiar: algunas empresas avisan semanas después.</p>
    <p>Puedes usar estos datos citando <strong>diassinciberataques.com</strong>.</p>
    <nav class="months" aria-label="Otros meses">${near.map(([m, arrow]) => m ? `<a href="/mes/${m}">${arrow === "←" ? "← " : ""}${capital(monthName(m))}${arrow === "→" ? " →" : ""}</a>` : "<span></span>").join("")}</nav>
    ${FOOT}`;
}

rmSync("dist", { recursive: true, force: true });
for (const d of ["ataque", "guia", "mes"]) mkdirSync(`dist/${d}`, { recursive: true });
for (const f of COPY) copyFileSync(f, `dist/${f}`);
writeFileSync("dist/favicon.svg", icon);
let images = 0;
for (const i of incidents) {
  if (!shareImage) break;
  try {
    const png = shareImage({ target: i.target, date: longDate(i.date), affected: i.data.includes("sin concretar") ? ["Datos afectados sin concretar"] : i.data.map(d => ADVICE[d][0]), major: i.severity === "major" });
    writeFileSync(`dist/ataque/${i.slug}.png`, png);
    i.image = `/ataque/${i.slug}.png`;
    images++;
  } catch (e) { console.warn(`Sin imagen para ${i.target}:`, e.message); }
}
// Si alguna falla, esa página usa la imagen general.
const saveImage = (path, draw) => {
  if (!shareImage) return undefined;
  try { writeFileSync(`dist${path}`, draw()); images++; return path; }
  catch (e) { console.warn(`Sin imagen ${path}:`, e.message); return undefined; }
};
for (const g of GUIDES) g.image = saveImage(`/guia/${g.slug}.png`, () => titleImage({ label: "GUÍA", title: g.title, line: "Paso a paso y con fuentes oficiales", color: "#3b9dff" }));
for (const m of months) {
  const n = majors.filter(i => i.date.startsWith(m)).length;
  monthImages[m] = saveImage(`/mes/${m}.png`, () => titleImage({
    label: monthName(m).toUpperCase(), color: "#ffb020", line: "La lista completa, con sus fuentes",
    title: n ? `${n} ${n === 1 ? "ciberataque mayor confirmado" : "ciberataques mayores confirmados"} en España` : "Ciberataques en España",
  }));
}
saveImage("/og.png", () => counterImage({ days, color: iconColor, last: `Último: ${majors[0].target}, ${longDate(majors[0].date)}`, today: longDate(new Date(now * DAY).toISOString().slice(0, 10)) }));

for (const i of incidents) writeFileSync(`dist/ataque/${i.slug}.html`, page(i));
for (const g of GUIDES) writeFileSync(`dist/guia/${g.slug}.html`, guidePage(g));
for (const m of months) writeFileSync(`dist/mes/${m}.html`, monthPage(m));
writeFileSync("dist/incidents.json", JSON.stringify({ incidents: incidents.map(({ image, ...i }) => i), advice: ADVICE }));

// La lista va ya escrita en la portada para que los buscadores vean los enlaces.
const list = incidents.filter(i => i.severity === "major").map(i =>
  `<article class="item"><div class="meta"><span>${longDate(i.date)}</span><span>${esc(i.target)}</span></div><a href="/ataque/${i.slug}">${esc(i.title)}</a></article>`).join("");
const home = readFileSync("index.html", "utf8");
const slot = '<div id="list" class="list"></div>';
if (!home.includes(slot)) throw new Error("Falta la lista en index.html");
const checked = new Date(JSON.parse(readFileSync("status.json", "utf8")).last_checked)
  .toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
let front = home;
const fill = (from, to) => {
  if (!front.includes(from)) throw new Error(`Falta en index.html: ${from}`);
  front = front.replace(from, () => to);
};
fill('href="/favicon.svg"', `href="${ICON}"`);
fill("https://diassinciberataques.com/og.png", `${SITE}/og.png?d=${now}`);
fill("<body>", `<body class="${level}">`);
fill('class="badge">Cargando<', `class="badge">${{ alert: "Contador a cero", recent: "Ataque reciente", calm: "Sin ataques mayores recientes" }[level]}<`);
fill('class="counter">–<', `class="counter">${days}<`);
fill("Cargando el registro…", `Último: ${esc(majors[0].target)}, ${longDate(majors[0].date)}`);
fill('id="recent" class="val">–<', `id="recent" class="val">${majors.filter(i => now - num(i.date) < 30).length}<`);
fill('id="record" class="val">–<', `id="record" class="val">${record} ${record === 1 ? "día" : "días"}<`);
fill('id="since" class="note"><', `id="since" class="note">desde el ${longDate(majors[majors.length - 1].date)}<`);
fill('id="sync" class="val">–<', `id="sync" class="val">${checked}<`);

const guideSlot = "<!-- guias -->";
if (!home.includes(guideSlot)) throw new Error("Falta el hueco de las guías en index.html");
const latest = months[months.length - 1];
writeFileSync("dist/index.html", front.replace(slot, () => `<div id="list" class="list">${list}</div>`)
  .replace(guideSlot, () => `${chips(GUIDES)}\n      <p class="more"><a href="/mes/${latest}">Ver todos los de ${monthName(latest)} →</a></p>`));

const urls = [`  <url><loc>${SITE}/</loc></url>`, ...months.map(m => `  <url><loc>${SITE}/mes/${m}</loc></url>`), ...GUIDES.map(g => `  <url><loc>${SITE}/guia/${g.slug}</loc></url>`), ...incidents.map(i => `  <url><loc>${SITE}/ataque/${i.slug}</loc></url>`)];
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);

const rfcDate = d => new Date(d + "T12:00:00Z").toUTCString();
const feed = incidents.slice(0, 30).map(i => `  <item><title>${esc(i.title)}</title><link>${SITE}/ataque/${i.slug}</link><guid>${SITE}/ataque/${i.slug}</guid><pubDate>${rfcDate(i.date)}</pubDate><description>${esc(i.summary || i.title)}</description></item>`);
writeFileSync("dist/feed.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Días sin ciberataques en España</title><link>${SITE}/</link><description>Ciberataques confirmados en España, con su fuente</description><language>es</language>\n${feed.join("\n")}\n</channel></rss>\n`);
console.log(`dist/ listo: portada y ${incidents.length} páginas de ataques, ${months.length} meses, ${GUIDES.length} guías, ${images} imágenes`);
