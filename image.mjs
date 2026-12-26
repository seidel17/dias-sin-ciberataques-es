// Dibuja las imágenes (1200x630) que salen al compartir la web en redes y WhatsApp.
import { Resvg } from "@resvg/resvg-js";

const FONTS = ["fonts/DejaVuSansMono.ttf", "fonts/DejaVuSansMono-Bold.ttf"];
const W = 1200, H = 630, X = 80, MAX = W - 2 * X;
const CHAR = 0.602; // ancho de cada letra respecto a su tamaño
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

function wrap(text, size, max = MAX) {
  const room = Math.floor(max / (size * CHAR));
  const lines = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && (last + " " + word).length <= room) lines[lines.length - 1] = last + " " + word;
    else lines.push(word);
  }
  return { lines, fits: lines.every(l => l.length <= room) };
}

// El nombre, lo más grande posible en una línea o, si no cabe, en dos.
function fitName(name) {
  for (const [size, rows] of [[128, 1], [112, 1], [96, 1], [92, 2], [80, 2], [68, 2], [56, 2]]) {
    const { lines, fits } = wrap(name, size);
    if (fits && lines.length <= rows) return { size, lines };
  }
  return { size: 48, lines: [name.length > 35 ? name.slice(0, 34).trimEnd() + "…" : name] };
}

const text = (x, y, s, fill, content, extra = "") =>
  `<text x="${x}" y="${y}" font-family="DejaVu Sans Mono" font-size="${s}" fill="${fill}" ${extra}>${esc(content)}</text>`;
const BOLD = 'font-weight="700"', MID = 'text-anchor="middle"';
const render = svg => new Resvg(svg, { font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: "DejaVu Sans Mono" } }).render().asPng();

// Portada: los días reales, con la fecha para que se entienda aunque se vea más tarde.
export function counterImage({ days, color, last, today, en }) {
  return render(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#070b0f"/>
  <rect width="${W}" height="10" fill="${color}"/>
  ${text(W / 2, 92, 34, "#94a3b8", en ? "Spain has gone" : "España lleva", MID)}
  ${text(W / 2, 330, 280, color, days, `${BOLD} ${MID}`)}
  ${text(W / 2, 410, 40, "#e2e8f0", en ? `${days === 1 ? "day" : "days"} without a major cyberattack` : `${days === 1 ? "día" : "días"} sin un ciberataque mayor confirmado`, `${BOLD} ${MID}`)}
  ${text(W / 2, 470, 28, "#94a3b8", last.length > 60 ? last.slice(0, 59) + "…" : last, MID)}
  <rect x="${X}" y="528" width="${MAX}" height="2" fill="#1e293b"/>
  ${text(X, 578, 26, "#94a3b8", `${en ? "As of" : "A"} ${today}`)}
  ${text(W - X, 578, 26, "#94a3b8", "diassinciberataques.com", 'text-anchor="end"')}
</svg>`);
}

// Guías y meses: un titular grande y una línea de apoyo.
export function titleImage({ label, title, line, color }) {
  let size = 76, fit;
  while (!(fit = wrap(title, size)).fits || fit.lines.length > 3) size -= 4;
  const lineH = size * 1.18, top = 290 - ((fit.lines.length - 1) * lineH) / 2 + size * 0.36;
  return render(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#070b0f"/>
  <rect width="${W}" height="10" fill="${color}"/>
  <rect x="${X}" y="68" width="${label.length * 28 * CHAR + 48}" height="56" rx="28" fill="${color}"/>
  ${text(X + 24, 106, 28, "#070b0f", label, BOLD)}
  ${fit.lines.map((l, n) => text(X, top + n * lineH, size, "#e2e8f0", l, BOLD)).join("\n  ")}
  ${text(X, 484, 34, color, line, BOLD)}
  <rect x="${X}" y="528" width="${MAX}" height="2" fill="#1e293b"/>
  ${text(X, 578, 26, "#94a3b8", "diassinciberataques.com")}
  ${text(W - X, 578, 26, "#94a3b8", "@linuxyciber30s", 'text-anchor="end"')}
</svg>`);
}

export function shareImage({ target, date, affected, major, unconfirmed, en }) {
  const color = unconfirmed ? "#94a3b8" : major ? "#ff4d6a" : "#ffb020";
  const label = unconfirmed ? (en ? "UNCONFIRMED" : "SIN CONFIRMAR") : (en ? "CYBERATTACK" : "CIBERATAQUE");
  const line = unconfirmed ? (en ? "What is being said so far" : "Qué se dice hasta ahora") : (en ? "What we know and what to do" : "Qué se sabe y qué hacer si te afecta");
  const { size, lines } = fitName(target);
  const lineH = size * 1.12;
  const top = 272 - ((lines.length - 1) * lineH) / 2 + size * 0.36;
  const room = Math.floor(MAX / (30 * CHAR));
  let data = affected.join(" · ");
  for (let n = affected.length - 1; data.length > room && n > 0; n--) data = affected.slice(0, n).join(" · ") + (en ? " and more" : " y más");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#070b0f"/>
  <rect width="${W}" height="10" fill="${color}"/>
  <rect x="${X}" y="68" width="${label.length * 28 * CHAR + 48}" height="56" rx="28" fill="${color}"/>
  ${text(X + 24, 106, 28, "#070b0f", label, 'font-weight="700"')}
  ${text(W - X, 106, 28, "#94a3b8", date, 'text-anchor="end"')}
  ${lines.map((l, n) => text(X, top + n * lineH, size, "#e2e8f0", l, 'font-weight="700"')).join("\n  ")}
  ${text(X, 430, 30, "#94a3b8", data)}
  ${text(X, 484, 38, color, line, 'font-weight="700"')}
  <rect x="${X}" y="528" width="${MAX}" height="2" fill="#1e293b"/>
  ${text(X, 578, 26, "#94a3b8", en ? "Days without cyberattacks in Spain" : "Días sin ciberataques en España")}
  ${text(W - X, 578, 26, "#94a3b8", "@linuxyciber30s", 'text-anchor="end"')}
</svg>`;
  return render(svg);
}
