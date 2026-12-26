// Versión en inglés: /en, /en/attack/…, /en/guide/… y /en/month/…
// build.mjs la llama al final, con los mismos datos que la española.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { MONTHS_EN, ADVICE_EN, SHORT_EN, GUIDES_EN, INCIDENTS_EN } from "./en-textos.mjs";

const date = d => { const [y, m, day] = d.split("-").map(Number); return `${day} ${MONTHS_EN[m - 1]} ${y}`; };
const monthName = key => `${MONTHS_EN[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`;
const times = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Titular automático para un ataque que aún no está traducido.
function autoTitle(i) {
  if (i.data.includes("servicio")) return `Cyberattack disrupts services at ${i.target}`;
  const what = i.data.map(d => SHORT_EN[d]).filter(Boolean);
  return `Cyberattack on ${i.target}${what.length ? `: ${what.join(", ").replace(/, ([^,]*)$/, " and $1")} affected` : ""}`;
}

export function buildEnglish({ SITE, incidents, unconfirmed, UNCONFIRMED_DAYS, GUIDES, HELP, months, thisMonth, firstDate, majors, days, record, level, iconColor, now, recent, lastChecked, esc, safeUrl, head, langNav, images }) {
  for (const d of ["attack", "guide", "month"]) mkdirSync(`dist/en/${d}`, { recursive: true });
  const translate = i => {
    const [title, summary] = INCIDENTS_EN[i.slug] || [];
    if (i.severity === "unconfirmed") return { ...i, title: title || `${i.target}: possible cyberattack, not confirmed`, summary, original: summary ? "" : i.summary || i.title, image: undefined };
    return { ...i, title: title || autoTitle(i), summary, original: summary ? "" : i.summary || i.title, image: undefined };
  };
  const items = incidents.map(translate), pending = unconfirmed.map(translate);
  const guides = GUIDES.map(g => ({ data: g.data, links: g.links, es: g.slug, ...GUIDES_EN[g.slug] })).filter(g => g.slug);
  const draw = (path, fn) => {
    try { const png = fn(); if (!png) return undefined; writeFileSync(`dist${path}`, png); return path; }
    catch (e) { console.warn(`Sin imagen ${path}:`, e.message); return undefined; }
  };
  const FOOT = `<footer><p>Personal project by <strong>@linuxyciber30s</strong>, not linked to any official body.</p></footer>\n  </main>\n</body>\n</html>\n`;
  const top = es => `<body>\n  <main class="container detail">\n    <div class="topbar"><a class="back" href="/en">← See the counter</a>${langNav(es[0], es[1], "en")}</div>`;
  const page = (es, o) => head({ ...o, lang: "en", es: es[0], en: es[1], path: es[1] }) + top(es);
  const list = xs => `<ul class="others">${xs.map(i => `<li><a href="/en/attack/${i.slug}">${esc(i.target)}</a> <span>${date(i.date)}</span></li>`).join("")}</ul>`;
  const chips = gs => `<ul class="chips">${gs.map(g => `<li><a href="/en/guide/${g.slug}">${esc(g.chip)}</a></li>`).join("")}</ul>`;
  const cards = xs => xs.map(i => `<article class="item"><div class="meta"><span>${date(i.date)}</span><span>${esc(i.target)}</span></div><a href="/en/attack/${i.slug}">${esc(i.title)}</a></article>`).join("");
  const share = (text, path) => `<p class="more"><a class="wa" href="https://wa.me/?text=${encodeURIComponent(`${text} ${SITE}${path}`)}" target="_blank" rel="noopener noreferrer">Send by WhatsApp</a></p>`;

  for (const i of items) {
    const path = `/en/attack/${i.slug}`;
    const image = draw(`${path}.png`, () => images.shareImage?.({ target: i.target, date: date(i.date), affected: i.data.map(d => ADVICE_EN[d][0]), major: i.severity === "major", en: true }));
    const related = guides.filter(g => g.data.some(d => i.data.includes(d)));
    writeFileSync(`dist${path}.html`, page([`/ataque/${i.slug}`, path], {
      title: `${i.target} cyberattack, ${monthName(i.date.slice(0, 7))}: what we know and what to do`,
      description: i.summary || i.title + ".", image, alt: `Cyberattack: ${i.target}, ${date(i.date)}`,
    }) + `
    <p class="meta"><span>${date(i.date)}</span><span>${i.severity === "major" ? "Major incident" : "Minor incident"}</span></p>
    <h1>${esc(i.title)}</h1>
    <h2>What we know</h2>
    ${i.summary ? `<p>${esc(i.summary)}</p>` : `<p class="note">This summary is only available in Spanish for now:</p>\n    <p lang="es">${esc(i.original)}</p>`}
    <h2>What was affected</h2>
    <ul class="tags">${i.data.map(d => `<li>${ADVICE_EN[d][0]}</li>`).join("")}</ul>
    <h2>What to do if it affects you</h2>
    <ul class="advice">
${i.data.map(d => `      <li>${ADVICE_EN[d][1]}</li>`).join("\n")}
      <li>Don't give passwords or codes to anyone who contacts you, even if they say they are from the company.</li>
      <li>Any doubts? Call <strong>017</strong> free from Spain, the cybersecurity helpline run by INCIBE, Spain's cybersecurity institute.</li>
    </ul>
${related.length ? `    <h3>Step-by-step guides</h3>\n    ${chips(related)}\n` : ""}    ${share(`${i.title}. What we know and what to do:`, path)}
    <p class="source">Source: <a href="${esc(safeUrl(i.url))}" target="_blank" rel="noopener noreferrer">${esc(i.source)}</a> (not in English). Information may have changed since publication.</p>
    <h2>Other cyberattacks</h2>
    ${list(items.filter(o => o !== i && o.severity === "major").slice(0, 4))}
    <p class="more"><a href="/en/month/${i.date.slice(0, 7)}">All of ${monthName(i.date.slice(0, 7))} →</a></p>
    ${FOOT}`);
  }

  for (const i of pending) {
    const path = `/en/attack/${i.slug}`;
    const image = draw(`${path}.png`, () => images.shareImage?.({ target: i.target, date: date(i.date), affected: ["Not confirmed by the organisation"], unconfirmed: true, en: true }));
    writeFileSync(`dist${path}.html`, page([`/ataque/${i.slug}`, path], { title: `${i.target}: possible cyberattack, not confirmed`, description: `Unconfirmed. ${i.summary || i.title}`, image, alt: `Unconfirmed: ${i.target}` }) + `
    <p class="meta"><span>${date(i.date)}</span><span>Unconfirmed</span></p>
    <h1>${esc(i.title)}</h1>
    <p class="warning"><strong>This is not confirmed.</strong> It may be false or come to nothing. It doesn't count towards the counter or any figure on this site.</p>
    <h2>What is being said</h2>
    ${i.summary ? `<p>${esc(i.summary)}</p>` : `<p class="note">This summary is only available in Spanish for now:</p>\n    <p lang="es">${esc(i.original)}</p>`}
    <h2>What to do in the meantime</h2>
    <ul class="advice">
      <li>Nothing urgent. Wait for the organisation to confirm or deny it.</li>
      <li>If you get a notice in their name, don't tap links: check it on their official website or app.</li>
      <li>Don't give passwords or codes to anyone who contacts you about this.</li>
      <li>Any doubts? Call <strong>017</strong> free from Spain, INCIBE's cybersecurity helpline.</li>
    </ul>
    <h2>What will happen with this case</h2>
    <p>If it is confirmed, it will move to major or minor. If it is denied, or after ${UNCONFIRMED_DAYS} days without confirmation, I remove it. Do you work at ${esc(i.target)} and want to clarify it? <a href="https://x.com/linuxyciber30s" target="_blank" rel="noopener noreferrer">Write to me on X</a>.</p>
    <p class="source">Source: <a href="${esc(safeUrl(i.url))}" target="_blank" rel="noopener noreferrer">${esc(i.source)}</a> (not in English). Information may have changed since publication.</p>
    ${FOOT}`);
  }

  for (const g of guides) {
    const path = `/en/guide/${g.slug}`;
    const image = draw(`${path}.png`, () => images.titleImage?.({ label: "GUIDE", title: g.title, line: "Step by step, from official sources", color: "#3b9dff" }));
    const cases = items.filter(i => i.data.some(d => g.data.includes(d))).slice(0, 6);
    writeFileSync(`dist${path}.html`, page([`/guia/${g.es}`, path], { title: g.title, description: g.intro, image }) + `
    <h1>${esc(g.title)}</h1>
    <p class="intro">${esc(g.intro)}</p>
    <ol class="steps">
${g.steps.map(([t, d]) => `      <li><strong>${esc(t)}</strong> ${esc(d)}</li>`).join("\n")}
    </ol>
${g.ask.map(([q, a]) => `    <h2>${esc(q)}</h2>\n    <p>${esc(a)}</p>`).join("\n")}
    ${share(`${g.title}. Step-by-step guide:`, path)}
    <h2>Need help?</h2>
    <p>From Spain, call <strong>017</strong> free, INCIBE's helpline. It is open every day from 8:00 to 23:00, and also on WhatsApp at 900 116 117.</p>
    <h2>Official sources and links (mostly in Spanish)</h2>
    <ul class="others">${[...g.links, HELP].map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a></li>`).join("")}</ul>
${cases.length ? `    <h2>Recent attacks with this type of data</h2>\n    ${list(cases)}\n` : ""}    <h2>Other guides</h2>
    ${chips(guides.filter(o => o !== g))}
    <p class="source">General guidance for people living in Spain: it doesn't replace advice from your bank, a lawyer or the police. Reviewed in December 2026.</p>
    ${FOOT}`);
  }

  for (const key of months) {
    const path = `/en/month/${key}`, name = monthName(key);
    const all = items.filter(i => i.date.startsWith(key));
    const major = all.filter(i => i.severity === "major"), minor = all.filter(i => i.severity === "minor");
    const image = draw(`${path}.png`, () => images.titleImage?.({ label: name.toUpperCase(), color: "#ffb020", line: "The full list, with sources", title: major.length ? `${times(major.length, "major confirmed cyberattack", "major confirmed cyberattacks")} in Spain` : "Cyberattacks in Spain" }));
    const lead = `${key === thisMonth ? `So far in ${name}` : `In ${name}`} I have recorded ${times(major.length, "major confirmed cyberattack", "major confirmed cyberattacks")} in Spain${minor.length ? ` and ${times(minor.length, "minor incident", "minor incidents")}` : ""}.`;
    const count = Object.keys(ADVICE_EN).map(d => [ADVICE_EN[d][0], all.filter(i => i.data.includes(d)).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
    const at = months.indexOf(key), prev = months[at - 1], next = months[at + 1];
    writeFileSync(`dist${path}.html`, page([`/mes/${key}`, path], { title: `Cyberattacks in Spain in ${name}: list and data`, description: lead, image }) + `
    <h1>Cyberattacks in Spain: ${name}</h1>
    <p class="intro">${lead}</p>
    <h2>What was affected</h2>
    <table><tbody>${count.map(([t, n]) => `<tr><th scope="row">${t}</th><td>${n}</td></tr>`).join("")}</tbody></table>
    <p class="source">Number of cases. One attack can affect several types of data.</p>
${major.length ? `    <h2>Major cyberattacks (${major.length})</h2>\n    <div class="list">${cards(major)}</div>\n` : ""}${minor.length ? `    <h2>Minor incidents (${minor.length})</h2>\n    <div class="list">${cards(minor)}</div>\n` : ""}    <h2>How I count</h2>
    <p>Only confirmed cases with a source; I don't include unverified threats. “Major” is an attack on a public service, a critical operator, a hospital or a large company.${firstDate.startsWith(key) && firstDate.slice(8) !== "01" ? ` The record starts on ${date(firstDate)}, so this month is incomplete.` : ""} The list may change: some companies give notice weeks later.</p>
    <p>You can use this data by citing <strong>diassinciberataques.com</strong>.</p>
    <nav class="months" aria-label="Other months">${prev ? `<a href="/en/month/${prev}">← ${monthName(prev)}</a>` : "<span></span>"}${next ? `<a href="/en/month/${next}">${monthName(next)} →</a>` : "<span></span>"}</nav>
    ${FOOT}`);
  }

  // Portada
  const og = draw("/en/og.png", () => images.counterImage?.({ days, color: iconColor, last: `Latest: ${majors[0].target}, ${date(majors[0].date)}`, today: date(new Date(now * 86400000).toISOString().slice(0, 10)), en: true }));
  const latest = months[months.length - 1];
  const vals = {
    LEVEL: level, OG: `${SITE}${og || "/og.png"}?d=${now}`, LANG: langNav("/", "/en", "en"), DAYS: days,
    BADGE: { alert: "Counter at zero", recent: "Recent attack", calm: "No recent major attacks" }[level],
    LAST: `Latest: ${esc(majors[0].target)}, ${date(majors[0].date)}`, RECENT: recent, RECORD: times(record, "day", "days"),
    SINCE: `since ${date(majors[majors.length - 1].date)}`, SYNC: lastChecked, GUIDES: chips(guides),
    MONTH: `<p class="more"><a href="/en/month/${latest}">See all of ${monthName(latest)} →</a></p>`,
    LIST: cards(items.filter(i => i.severity === "major")),
  };
  const home = readFileSync("index.en.html", "utf8").replace(/\{\{(\w+)\}\}/g, (all, k) => {
    if (!(k in vals)) throw new Error(`index.en.html: no sé qué es ${all}`);
    return vals[k];
  });
  writeFileSync("dist/en.html", home);
  writeFileSync("dist/en/incidents.json", JSON.stringify({ incidents: [...items, ...pending].map(({ image, original, ...i }) => i), advice: ADVICE_EN }));
  return ["/en", ...months.map(m => `/en/month/${m}`), ...guides.map(g => `/en/guide/${g.slug}`), ...[...items, ...pending].map(i => `/en/attack/${i.slug}`)];
}
export const guideSlugEn = slug => GUIDES_EN[slug]?.slug;
