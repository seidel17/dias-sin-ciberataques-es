"use strict";
const $ = id => document.getElementById(id);
const DAY = 86400000;
const STALE_HOURS = 24;
let incidents = [];
let advice = {};
let filter = "major";
let state = null;

// Días de calendario en hora peninsular, igual para todos los visitantes.
const dayNumber = iso => Date.parse(iso + "T00:00:00Z") / DAY;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const longDate = iso => new Date(iso + "T12:00:00Z").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const plural = n => `${n} ${n === 1 ? "día" : "días"}`;

function compute() {
  const major = incidents.filter(i => i.severity === "major").sort((a, b) => b.date.localeCompare(a.date));
  if (!major.length) return null;
  const now = dayNumber(today());
  const days = Math.max(0, now - dayNumber(major[0].date));
  let record = days;
  for (let i = 1; i < major.length; i++) {
    record = Math.max(record, dayNumber(major[i - 1].date) - dayNumber(major[i].date));
  }
  return {
    days, record, last: major[0], first: major[major.length - 1],
    recent: major.filter(i => now - dayNumber(i.date) < 30).length,
    level: days === 0 ? "alert" : days < 7 ? "recent" : "calm",
  };
}

function render() {
  state = compute();
  if (!state) { $("last").textContent = "Todavía no hay incidentes en el registro."; return; }
  document.body.className = state.level;
  $("badge").textContent = { alert: "Contador a cero", recent: "Ataque reciente", calm: "Sin ataques mayores recientes" }[state.level];
  $("days").textContent = state.days;
  $("last").textContent = `Último: ${state.last.target}, ${longDate(state.last.date)}`;
  $("recent").textContent = state.recent;
  $("record").textContent = plural(state.record);
  $("since").textContent = `desde el ${longDate(state.first.date)}`;
  renderTab();
}

// Icono y título de la pestaña con los días reales.
let tabDrawn = "";
function renderTab() {
  const key = state.days + state.level;
  if (key === tabDrawn) return;
  tabDrawn = key;
  document.title = `${plural(state.days)} sin ciberataques en España`;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const color = { alert: "#ff4d6a", recent: "#ffb020", calm: "#00ff88" }[state.level];
  ctx.fillStyle = "#070b0f";
  ctx.beginPath(); ctx.roundRect(0, 0, 64, 64, 14); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(3, 3, 58, 58, 12); ctx.stroke();
  const label = String(state.days);
  ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `800 ${[48, 40, 29, 22][label.length - 1] || 18}px Arial, sans-serif`;
  ctx.fillText(label, 32, 35);
  const icon = document.querySelector('link[rel="icon"]');
  icon.type = "image/png";
  icon.href = c.toDataURL("image/png");
}

const make = (tag, text, className) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
};

// Vista previa que se despliega en la propia lista.
function preview(i) {
  const box = make("details", "", "preview");
  const body = make("div", "", "preview-body");
  const tips = make("ul");
  const known = i.data.filter(d => advice[d]);
  tips.append(...known.map(d => make("li", advice[d][1])), make("li", "No des claves ni códigos a nadie que te contacte, aunque diga ser de la empresa."));
  const full = make("a", "Ver la página completa y la fuente →");
  full.href = `/ataque/${i.slug}`;
  body.append(
    make("h3", "Qué se sabe"), make("p", i.summary || i.title + "."),
    make("p", `Afectado: ${known.map(d => advice[d][0].toLowerCase().replace("dni", "DNI")).join(", ")}.`, "note"),
    make("h3", "Qué hacer si te afecta"), tips, full);
  const title = make("summary", "Qué se sabe y qué hacer");
  box.append(title, body);
  return box;
}

function renderList() {
  const query = plain($("q").value.trim());
  // Al buscar se miran todos, mayores y menores.
  const items = incidents.filter(i => query ? plain(`${i.target} ${i.title}`).includes(query) : i.severity === filter)
    .sort((a, b) => b.date.localeCompare(a.date));
  document.querySelector(".tabs").hidden = Boolean(query);
  // textContent en lugar de innerHTML: un titular externo nunca puede ejecutar código.
  $("list").replaceChildren(...items.map(i => {
    const card = document.createElement("article");
    card.className = "item";
    const meta = document.createElement("div");
    meta.className = "meta";
    for (const text of [longDate(i.date), query && i.severity === "minor" ? `${i.target} · menor` : i.target]) {
      const span = document.createElement("span");
      span.textContent = text;
      meta.append(span);
    }
    const link = document.createElement("a");
    link.textContent = i.title;
    link.href = `/ataque/${i.slug}`;
    card.append(meta, link, preview(i));
    return card;
  }));
  if (!items.length) $("list").textContent = query
    ? "No está en el registro. Eso no garantiza que no haya tenido un incidente: solo recogemos casos confirmados desde septiembre de 2026."
    : "No hay incidentes en esta categoría.";
}

function renderChart() {
  const major = incidents.filter(i => i.severity === "major");
  if (!major.length) return;
  const count = {};
  for (const i of major) count[i.date.slice(0, 7)] = (count[i.date.slice(0, 7)] || 0) + 1;
  const months = [];
  const end = today().slice(0, 7);
  let [y, m] = major.map(i => i.date).sort()[0].split("-").map(Number);
  for (let key; (key = `${y}-${String(m).padStart(2, "0")}`) <= end; m === 12 ? (y++, m = 1) : m++) months.push(key);
  const shown = months.slice(-12);
  const max = Math.max(...shown.map(k => count[k] || 0));
  $("bars").replaceChildren(...shown.map(k => {
    const n = count[k] || 0;
    const name = new Date(k + "-15T12:00:00Z").toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
    const bar = document.createElement(incidents.some(i => i.date.startsWith(k)) ? "a" : "div");
    bar.className = "bar";
    if (bar.tagName === "A") bar.href = `/mes/${k}`;
    bar.setAttribute("aria-label", `${name}: ${n} ataques mayores`);
    bar.title = `${name}: ${n}`;
    const value = document.createElement("span");
    value.textContent = n;
    const fill = document.createElement("i");
    fill.style.height = `${(n / max) * 110}px`;
    const label = document.createElement("small");
    label.textContent = name.slice(0, 3);
    bar.append(value, fill, label);
    return bar;
  }));
  $("chartNote").textContent = `Pulsa un mes para ver la lista. ${shown[0] === months[0] ? `El registro empieza el ${longDate(major.map(i => i.date).sort()[0])}. ` : ""}El mes actual aún no ha terminado. «Mayores en 30 días» incluye también parte del mes anterior.`;
}

function renderStatus(status) {
  const checked = new Date(status.last_checked);
  $("sync").textContent = checked.toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
  if (Date.now() - checked > STALE_HOURS * 3600000) $("badge").textContent = "Datos sin actualizar";
}

const shareText = () =>
  (state.days === 0
    ? `El contador vuelve a 0: ${state.last.title}.`
    : `España lleva ${plural(state.days)} sin un ciberataque mayor confirmado. El último: ${state.last.target}.`) +
  ` En los últimos 30 días: ${state.recent}.`;

function wrap(ctx, text, max) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const next = (lines[lines.length - 1] + " " + word).trim();
    if (ctx.measureText(next).width > max && lines[lines.length - 1]) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

function drawImage(height) {
  const c = document.createElement("canvas");
  c.width = 1080; c.height = height;
  const ctx = c.getContext("2d");
  const accent = { alert: "#ff4d6a", recent: "#ffb020", calm: "#00ff88" }[state.level];
  const font = (weight, size) => { ctx.font = `${weight} ${size}px ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace`; };
  const mid = height / 2;
  const bg = ctx.createRadialGradient(540, 0, 0, 540, 0, height);
  bg.addColorStop(0, "#15202c"); bg.addColorStop(1, "#070b0f");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, height);
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";

  const text = (value, size, weight, color, y) => {
    ctx.fillStyle = color; font(weight, size);
    wrap(ctx, value, 920).forEach((line, i) => ctx.fillText(line, 540, y + i * size * 1.3));
  };
  text("España lleva", 52, 500, "#e2e8f0", mid - 330);
  font(800, 400); ctx.fillStyle = accent; ctx.shadowColor = accent; ctx.shadowBlur = 50;
  ctx.fillText(state.days, 540, mid + 40);
  ctx.shadowBlur = 0;
  text(`${state.days === 1 ? "día" : "días"} sin un ciberataque mayor confirmado`, 52, 700, "#e2e8f0", mid + 140);
  text(`Último: ${state.last.target}, ${longDate(state.last.date)}`, 34, 400, "#a9b6c9", mid + 300);
  text("@linuxyciber30s", 38, 700, accent, mid + 410);
  text(location.host, 26, 400, "#a9b6c9", mid + 465);
  return new Promise(done => c.toBlob(done, "image/png"));
}

async function saveImage(height, name) {
  const url = URL.createObjectURL(await drawImage(height));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  $("shareMsg").textContent = "Imagen descargada.";
}

async function share() {
  const url = location.origin + "/";
  if (navigator.share) {
    try { await navigator.share({ text: shareText(), url }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  try {
    await navigator.clipboard.writeText(`${shareText()} ${url}`);
    $("shareMsg").textContent = "Texto y enlace copiados. Pégalos en tu red social.";
  } catch { $("shareMsg").textContent = `${shareText()} ${url}`; }
}

document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(t => t.setAttribute("aria-pressed", String(t === tab)));
  filter = tab.dataset.filter;
  renderList();
}));
$("q").addEventListener("input", renderList);
$("shareBtn").addEventListener("click", () => state && share());
$("postBtn").addEventListener("click", () => state && saveImage(1080, "dias-sin-ciberataques-post.png"));
$("storyBtn").addEventListener("click", () => state && saveImage(1920, "dias-sin-ciberataques-story.png"));

// Las imágenes para redes solo se muestran al abrir la web con #redes al final.
const toggleImages = () => { $("postBtn").hidden = $("storyBtn").hidden = location.hash !== "#redes"; };
addEventListener("hashchange", toggleImages);
toggleImages();

const getJson = async path => { const r = await fetch(path, { cache: "no-cache" }); if (!r.ok) throw new Error(r.status); return r.json(); };

(async () => {
  try {
    ({ incidents, advice = {} } = await getJson("/incidents.json"));
    render(); renderChart(); renderList();
  } catch { $("badge").textContent = "Sin conexión"; $("last").textContent = "No se ha podido cargar el registro. Recarga la página."; return; }
  let status = null;
  try { status = await getJson("/status.json"); renderStatus(status); } catch { $("sync").textContent = "No disponible"; }
  setInterval(() => { render(); if (status) renderStatus(status); }, 60000);
})();
