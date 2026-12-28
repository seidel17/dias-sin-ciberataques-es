// Dibuja las imágenes (1200x630) que salen al compartir la web en redes y WhatsApp.
// Mismo estilo que la portada: un cartel de color con letra oscura.
import { Resvg } from "@resvg/resvg-js";

// Archivo (Omnibus-Type, licencia SIL OFL 1.1). DejaVu queda de reserva para signos poco habituales.
const FONTS = ["archivo-titulo.ttf", "archivo-texto.ttf", "fonts/DejaVuSansMono.ttf"];
const TITLE = "Archivo Titulo", BODY = "Archivo Texto";
const W = 1200, H = 630, X = 72, MAX = W - 2 * X;
const INK = "#0a1220", NAVY = "#0b1a33";
// Colores del cartel, a partir de los que usa el resto de la web.
const PANEL = { "#ff4d6a": "#ff6b5e", "#ffb020": "#ffc21a", "#00ff88": "#35d07f", "#3b9dff": "#93c2ff" };

// Ancho de cada letra (milésimas del tamaño), del espacio (32) al carácter 255.
const WIDTHS = {
  "Archivo Titulo": [161,292,430,568,499,874,705,238,371,371,392,594,276,296,276,290,547,521,543,546,542,547,547,528,542,547,290,290,594,594,594,532,876,649,641,654,656,602,544,703,675,295,549,664,539,820,677,704,609,704,650,601,589,670,628,870,638,632,596,361,290,361,594,465,225,541,550,530,550,538,317,539,546,258,257,538,258,814,546,550,550,550,354,499,337,546,497,754,534,496,469,381,238,381,594,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,161,292,544,555,629,570,238,543,295,701,359,532,594,296,701,266,400,594,336,336,225,549,582,284,216,336,352,532,835,835,835,532,649,649,649,649,649,649,892,654,602,602,602,602,295,295,295,295,656,677,704,704,704,704,704,594,704,670,670,670,670,632,614,574,541,541,541,541,541,541,828,530,538,538,538,538,258,258,258,258,554,546,550,550,550,550,550,594,550,546,546,546,546,496,549,496],
  "Archivo Texto": [200,292,444,583,541,966,729,246,357,357,407,636,300,333,300,298,575,576,576,576,577,575,576,576,576,575,336,336,636,636,636,613,998,709,706,721,728,672,609,794,732,282,585,695,570,844,732,782,670,782,717,667,619,724,671,954,686,677,634,339,298,339,636,507,209,556,592,547,592,561,307,591,584,252,250,543,252,861,584,598,592,592,362,541,314,583,529,758,546,529,509,394,245,394,636,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,600,200,292,577,580,580,572,245,579,313,764,397,571,636,333,764,305,400,636,357,357,209,587,590,333,232,357,391,571,855,855,855,613,709,709,709,709,709,709,999,721,672,672,672,672,282,282,282,282,728,732,782,782,782,782,782,636,782,724,724,724,724,677,690,625,556,556,556,556,556,556,895,547,561,561,561,561,252,252,252,252,614,584,598,598,598,598,598,636,598,583,583,583,583,529,592,529],
};

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const width = (s, size, font) => [...String(s)].reduce((n, c) => n + (WIDTHS[font][c.codePointAt(0) - 32] ?? 700), 0) / 1000 * size;

function wrap(text, size, max = MAX) {
  const lines = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && width(last + " " + word, size, TITLE) <= max) lines[lines.length - 1] = last + " " + word;
    else lines.push(word);
  }
  return { lines, fits: lines.every(l => width(l, size, TITLE) <= max) };
}

// El texto, lo más grande posible sin pasarse de líneas.
function fit(text, sizes) {
  for (const [size, rows] of sizes) {
    const { lines, fits } = wrap(text, size);
    if (fits && lines.length <= rows) return { size, lines };
  }
  let cut = text;
  while (width(cut + "…", 60, TITLE) > MAX) cut = cut.slice(0, -1).trimEnd();
  return { size: 60, lines: [cut + "…"] };
}

const text = (x, y, size, fill, content, { font = BODY, anchor = "start" } = {}) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${esc(content)}</text>`;
const block = ({ size, lines }, middle, fill) => {
  const lineH = size * 1.02, top = middle - ((lines.length - 1) * lineH) / 2 + size * 0.36;
  return lines.map((l, n) => text(X, top + n * lineH, size, fill, l, { font: TITLE })).join("\n  ");
};
// Pie oscuro. X tapa parte de él con el título, así que aquí no va nada imprescindible.
const footer = right => `<rect y="534" width="${W}" height="96" fill="${INK}"/>
  <rect x="${X}" y="558" width="48" height="48" rx="11" fill="${INK}" stroke="#00ff88" stroke-width="3"/>
  <path d="M${X + 13} 572l10 10-10 10M${X + 27} 593h10" fill="none" stroke="#00ff88" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  ${text(X + 66, 592, 28, "#ffffff", "diassinciberataques.com")}
  ${text(W - X, 592, 28, "#a8b9d6", right, { anchor: "end" })}`;
const render = body => new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  ${body}
</svg>`, { font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: BODY } }).render().asPng();

// Portada: los días reales, con la fecha para que se entienda aunque se vea más tarde.
export function counterImage({ days, color, last, today, en }) {
  const panel = PANEL[color] || color;
  const size = 400, tile = Math.max(330, width(days, size, TITLE) + 90), left = X + tile + 56;
  const words = days === 1 ? (en ? "day" : "día") : en ? "days" : "días";
  const title = en ? [words[0].toUpperCase() + words.slice(1) + " without", "a confirmed major", "cyberattack", "in Spain"]
    : [words[0].toUpperCase() + words.slice(1) + " sin un", "ciberataque mayor", "confirmado", "en España"];
  let ts = 76;
  while (title.some(l => width(l, ts, TITLE) > W - X - left)) ts -= 2;
  return render(`<rect width="${W}" height="${H}" fill="${panel}"/>
  <rect x="${X}" y="60" width="${tile}" height="414" rx="22" fill="${INK}"/>
  ${text(X + tile / 2, 267 + size * 0.36, size, panel, days, { font: TITLE, anchor: "middle" })}
  <rect x="${X}" y="265" width="${tile}" height="4" fill="${panel}" opacity=".35"/>
  ${title.map((l, n) => text(left, 60 + ts * 0.8 + n * ts * 1.04, ts, INK, l, { font: TITLE })).join("\n  ")}
  ${last.split(", ").map((l, n) => text(left, 432 + n * 38, 30, INK, l)).join("\n  ")}
  ${footer(`${en ? "As of" : "A"} ${today}`)}`);
}

// Guías y meses: un titular grande y una línea de apoyo.
export function titleImage({ label, title, line, color }) {
  const plain = label[0] + label.slice(1).toLowerCase();
  const sizes = []; for (let s = 104; s >= 56; s -= 4) sizes.push([s, 3]);
  return render(`<rect width="${W}" height="${H}" fill="${PANEL[color] || color}"/>
  ${text(X, 104, 34, INK, plain)}
  ${block(fit(title, sizes), 278, INK)}
  ${text(X, 486, 36, INK, line)}
  ${footer("@linuxyciber30s")}`);
}

export function shareImage({ target, date, affected, major, unconfirmed, en }) {
  const back = unconfirmed ? NAVY : major ? PANEL["#ff4d6a"] : PANEL["#ffb020"];
  const ink = unconfirmed ? "#ffffff" : INK;
  const label = unconfirmed ? (en ? "Unconfirmed" : "Sin confirmar") : (en ? "Cyberattack" : "Ciberataque");
  const line = unconfirmed ? (en ? "What is being said so far" : "Qué se dice hasta ahora") : (en ? "What we know and what to do" : "Qué se sabe y qué hacer si te afecta");
  const lower = (d, i) => i && !/^[A-Z]{2}/.test(d) ? d[0].toLowerCase() + d.slice(1) : d;
  const join = n => affected.slice(0, n).map(lower).join(", ") + (n < affected.length ? (en ? " and more" : " y más") : "");
  let n = affected.length;
  while (n > 1 && width(join(n), 34, BODY) > MAX) n--;
  const pill = width(label, 34, BODY) + 56;
  return render(`<rect width="${W}" height="${H}" fill="${back}"/>
  ${unconfirmed ? `<rect x="24" y="24" width="${W - 48}" height="486" rx="20" fill="none" stroke="#a8b9d6" stroke-width="4" stroke-dasharray="18 14"/>` : ""}
  <rect x="${X}" y="58" width="${pill}" height="64" rx="32" fill="${unconfirmed ? "#ffffff" : INK}"/>
  ${text(X + 28, 102, 34, unconfirmed ? INK : "#ffffff", label)}
  ${text(W - X, 102, 32, ink, date, { anchor: "end" })}
  ${block(fit(target, [[190, 1], [168, 1], [148, 1], [128, 1], [110, 2], [102, 2], [96, 2], [84, 2], [72, 3], [60, 3]]), 272, ink)}
  ${text(X, 436, 34, ink, join(n))}
  ${text(X, 490, 40, ink, line, { font: TITLE })}
  ${footer("@linuxyciber30s")}`);
}
