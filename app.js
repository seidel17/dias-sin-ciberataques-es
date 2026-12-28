"use strict";
const $ = id => document.getElementById(id);
const DAY = 86400000;
const STALE_HOURS = 24;
// La portada en inglés usa este mismo archivo: t(español, inglés) elige según el idioma de la página.
const EN = document.documentElement.lang === "en";
const t = (es, en) => (EN ? en : es);
const LOCALE = t("es-ES", "en-GB");
const ATTACK = t("/ataque/", "/en/attack/");
let incidents = [];
let advice = {};
let filter = "major";
let state = null;

// Días de calendario en hora peninsular, igual para todos los visitantes.
const dayNumber = iso => Date.parse(iso + "T00:00:00Z") / DAY;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const longDate = iso => new Date(iso + "T12:00:00Z").toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const plural = n => `${n} ${n === 1 ? t("día", "day") : t("días", "days")}`;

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

// Reloj con segundos. Cuenta desde las 00:00 (hora peninsular) del día del último ataque, para que cuadre con los días.
const clockFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
function renderClock() {
  if (!state) return;
  if (dayNumber(today()) - dayNumber(state.last.date) !== state.days) render();
  const [h, m, s] = clockFormat.format(new Date()).split(":");
  $("cDays").textContent = state.days;
  $("cHours").textContent = h; $("cMins").textContent = m; $("cSecs").textContent = s;
}

// Si el último ataque se registró hace poco, explica de cuántos días a cuántos bajó el contador.
const WHY_DAYS = 7;
function renderWhy() {
  const { last } = state;
  const added = last.added || last.date;
  const before = incidents.filter(i => i.severity === "major" && i.date < last.date && (i.added || i.date) < added).sort((a, b) => b.date.localeCompare(a.date))[0];
  const from = before ? dayNumber(added) - dayNumber(before.date) : 0;
  const to = dayNumber(added) - dayNumber(last.date);
  const show = Boolean(last.added) && from > to && dayNumber(today()) - dayNumber(added) < WHY_DAYS;
  $("whyNow").hidden = !show;
  $("whyTitle").textContent = show ? t(`¿Por qué ha bajado de ${from} a ${to}?`, `Why did it drop from ${from} to ${to}?`) : t("¿Cómo funciona este contador?", "How does this counter work?");
  if (!show) return;
  $("whyNow").textContent = to
    ? t(`El ${longDate(added)} el contador pasó de ${from} a ${plural(to)}. No es un error: ese día añadí el ciberataque a ${last.target}, que es del ${longDate(last.date)}.`,
        `On ${longDate(added)} the counter went from ${from} to ${plural(to)}. It is not a mistake: that day I added the cyberattack on ${last.target}, which dates from ${longDate(last.date)}.`)
    : t(`El ${longDate(added)} el contador pasó de ${from} a 0 días por el ciberataque a ${last.target}, de ese mismo día.`,
        `On ${longDate(added)} the counter went from ${from} to 0 days because of the cyberattack on ${last.target} that same day.`);
}

function render() {
  state = compute();
  if (!state) { $("last").textContent = t("Todavía no hay incidentes en el registro.", "There are no incidents on record yet."); return; }
  document.body.className = state.level;
  $("badge").textContent = { alert: t("Contador a cero", "Counter at zero"), recent: t("Ataque reciente", "Recent attack"), calm: t("Sin ataques mayores recientes", "No recent major attacks") }[state.level];
  $("days").textContent = state.days;
  $("last").textContent = `${t("Último", "Latest")}: ${state.last.target}, ${longDate(state.last.date)}`;
  $("recent").textContent = state.recent;
  $("record").textContent = plural(state.record);
  $("since").textContent = `${t("desde el", "since")} ${longDate(state.first.date)}`;
  renderTab();
  renderWhy();
}

// Icono y título de la pestaña con los días reales.
let tabDrawn = "";
function renderTab() {
  const key = state.days + state.level;
  if (key === tabDrawn) return;
  tabDrawn = key;
  document.title = `${plural(state.days)} ${t("sin ciberataques en España", "without cyberattacks in Spain")}`;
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
  tips.append(...known.map(d => make("li", advice[d][1])), make("li", t("No des claves ni códigos a nadie que te contacte, aunque diga ser de la empresa.", "Don't give passwords or codes to anyone who contacts you, even if they say they are from the company.")));
  const full = make("a", t("Ver la página completa y la fuente →", "See the full page and the source →"));
  full.href = ATTACK + i.slug;
  body.append(
    make("h3", t("Qué se sabe", "What we know")), make("p", i.summary || i.title + "."),
    make("p", `${t("Afectado", "Affected")}: ${known.map(d => advice[d][0].toLowerCase().replace("dni/nie", "DNI/NIE").replace("dni", "DNI").replace(" id ", " ID ")).join(", ")}.`, "note"),
    make("h3", t("Qué hacer si te afecta", "What to do if it affects you")), tips, full);
  const title = make("summary", t("Qué se sabe y qué hacer", "What we know and what to do"));
  box.append(title, body);
  return box;
}

const TAG = { minor: t("menor", "minor"), unconfirmed: t("sin confirmar", "unconfirmed") };

function renderList() {
  const query = plain($("q").value.trim());
  // Al buscar se miran todos: mayores, menores y sin confirmar.
  const items = incidents.filter(i => query ? plain(`${i.target} ${i.title}`).includes(query) : i.severity === filter)
    .sort((a, b) => b.date.localeCompare(a.date));
  document.querySelector(".tabs").hidden = Boolean(query);
  $("listNote").hidden = Boolean(query) || filter !== "unconfirmed";
  // textContent en lugar de innerHTML: un titular externo nunca puede ejecutar código.
  $("list").replaceChildren(...items.map(i => {
    const card = document.createElement("article");
    card.className = "item";
    const meta = document.createElement("div");
    meta.className = "meta";
    for (const text of [longDate(i.date), query && TAG[i.severity] ? `${i.target} · ${TAG[i.severity]}` : i.target]) {
      const span = document.createElement("span");
      span.textContent = text;
      meta.append(span);
    }
    const link = document.createElement("a");
    link.textContent = i.title;
    link.href = ATTACK + i.slug;
    card.append(meta, link);
    if (i.severity === "unconfirmed") {
      if (i.summary) card.append(make("p", i.summary, "said"));
    } else card.append(preview(i));
    return card;
  }));
  if (!items.length) $("list").textContent = query
    ? t("No está en el registro. Eso no garantiza que no haya tenido un incidente: solo recojo casos desde septiembre de 2026.", "Not on record. That doesn't guarantee it hasn't had an incident: I only collect cases since September 2026.")
    : t("No hay incidentes en esta categoría.", "There are no incidents in this category.");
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
    const name = new Date(k + "-15T12:00:00Z").toLocaleDateString(LOCALE, { month: "long", year: "numeric", timeZone: "UTC" });
    const bar = document.createElement(incidents.some(i => i.severity !== "unconfirmed" && i.date.startsWith(k)) ? "a" : "div");
    bar.className = "bar";
    if (bar.tagName === "A") bar.href = t("/mes/", "/en/month/") + k;
    bar.setAttribute("aria-label", `${name}: ${n} ${t("ataques mayores", "major attacks")}`);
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
  const start = shown[0] === months[0] ? longDate(major.map(i => i.date).sort()[0]) : "";
  $("chartNote").textContent = EN
    ? `Tap a month to see the list. ${start ? `The record starts on ${start}. ` : ""}The current month isn't over yet. “Major in 30 days” also includes part of last month.`
    : `Pulsa un mes para ver la lista. ${start ? `El registro empieza el ${start}. ` : ""}El mes actual aún no ha terminado. «Mayores en 30 días» incluye también parte del mes anterior.`;
}

function renderStatus(status) {
  const checked = new Date(status.last_checked);
  $("sync").textContent = checked.toLocaleString(LOCALE, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
  if (Date.now() - checked > STALE_HOURS * 3600000) $("badge").textContent = t("Datos sin actualizar", "Data not up to date");
}

const shareText = () => EN
  ? (state.days === 0 ? `The counter is back to 0: ${state.last.title}.` : `Spain has gone ${plural(state.days)} without a confirmed major cyberattack. The latest: ${state.last.target}.`) +
    ` In the last 30 days: ${state.recent}.`
  : (state.days === 0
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
  text(t("España lleva", "Spain has gone"), 52, 500, "#e2e8f0", mid - 330);
  font(800, 400); ctx.fillStyle = accent; ctx.shadowColor = accent; ctx.shadowBlur = 50;
  ctx.fillText(state.days, 540, mid + 40);
  ctx.shadowBlur = 0;
  text(`${state.days === 1 ? t("día", "day") : t("días", "days")} ${t("sin un ciberataque mayor confirmado", "without a confirmed major cyberattack")}`, 52, 700, "#e2e8f0", mid + 140);
  text(`${t("Último", "Latest")}: ${state.last.target}, ${longDate(state.last.date)}`, 34, 400, "#a9b6c9", mid + 300);
  text("@linuxyciber30s", 38, 700, accent, mid + 410);
  text(location.host, 26, 400, "#a9b6c9", mid + 465);
  return new Promise(done => c.toBlob(done, "image/png"));
}

async function saveImage(height, name) {
  const url = URL.createObjectURL(await drawImage(height));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  $("shareMsg").textContent = t("Imagen descargada.", "Image downloaded.");
}

async function share() {
  const url = location.origin + t("/", "/en");
  if (navigator.share) {
    try { await navigator.share({ text: shareText(), url }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  try {
    await navigator.clipboard.writeText(`${shareText()} ${url}`);
    $("shareMsg").textContent = t("Texto y enlace copiados. Pégalos en tu red social.", "Text and link copied. Paste them on your social network.");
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
    ({ incidents, advice = {} } = await getJson(t("/incidents.json", "/en/incidents.json")));
    render(); renderClock(); renderChart(); renderList();
    setInterval(renderClock, 1000);
  } catch { $("badge").textContent = t("Sin conexión", "No connection"); $("last").textContent = t("No se ha podido cargar el registro. Recarga la página.", "The record could not be loaded. Reload the page."); return; }
  let status = null;
  try { status = await getJson("/status.json"); renderStatus(status); } catch { $("sync").textContent = t("No disponible", "Not available"); }
  setInterval(() => { render(); if (status) renderStatus(status); }, 60000);
})();
