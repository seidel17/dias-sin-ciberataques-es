"""Robot de «Días sin ciberataques en España».

  python update.py            Lee las noticias y abre una propuesta (issue) por cada posible incidente.
  python update.py --dry-run  Igual, pero solo muestra las propuestas en pantalla.
  python update.py approve    Publica la propuesta a la que se ha puesto la etiqueta «mayor», «menor» o «sin-confirmar».

El robot nunca publica un incidente por su cuenta: siempre lo confirma una persona.
"""
import hashlib
import json
import os
import re
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

DATA_FILE = Path("incidents.json")
STATUS_FILE = Path("status.json")
MAX_AGE_DAYS = 5      # noticias más antiguas no se proponen
GROUP_DAYS = 14       # misma entidad en este plazo = mismo incidente
KNOWN_DAYS = 21       # igual, para los que ya están publicados: muchas empresas avisan semanas después
MAX_PER_RUN = 8

RSS_FEEDS = [
    ("elDiario.es", "https://www.eldiario.es/rss/tecnologia/"),
    ("Escudo Digital", "https://www.escudodigital.com/rss"),
    ("Cybersecurity News", "https://cybersecuritynews.es/feed/"),
    ("Una al Día", "https://unaaldia.hispasec.com/feed"),
    ("Capital", "https://capital.es/feed/"),
    ("Forbes España", "https://forbes.es/feed/"),
    ("elhacker.NET", "https://blog.elhacker.net/feeds/posts/default?alt=rss&max-results=50"),
    ("brechas.es", "https://brechas.es/rss.xml"),
]
# Fuentes con muchas noticias de fuera: solo se proponen si el titular menciona España o una entidad española.
ONLY_SPAIN = {"elhacker.NET"}
# brechas.es ya es un registro de casos en España. De los sectores esenciales se propone todo;
# del resto, solo lo de riesgo alto, para no llenar la lista de tiendas pequeñas.
REGISTRY = "brechas.es"
KEY_SECTORS = {"administración", "transporte", "energía", "banca", "seguros", "salud", "educación", "telecomunicaciones", "pagos"}
STATUS_EVERY = timedelta(hours=1)  # cada guardado publica la web entera: con uno por hora basta


def words(*items):
    """Busca palabras completas: «metro» no coincide con «parámetro»."""
    return re.compile(r"(?<!\w)(?:" + "|".join(items) + r")(?!\w)", re.I)


ATTACK = words(
    r"ciberataques?", r"ransomware", r"hacke\w+", r"ciberincidentes?", r"ddos",
    r"brechas? de (?:datos|seguridad)", r"(?:filtraci[oó]n|fuga|robo) (?:masiva )?de datos",
    r"ataques? inform[aá]ticos?", r"incidentes? de (?:ciber)?seguridad", r"accesos? (?:masivos? )?no autorizados?",
    r"roban (?:los )?(?:datos|documentos)", r"accesos? (?:no leg[ií]timos?|il[ií]citos?|il[ií]citamente|irregular(?:es)?|indebidos?|maliciosos?)",
    r"brecha", r"ataques? de denegaci[oó]n",
)
# Consejos, informes, cursos y resúmenes: no son un incidente concreto.
NOISE = words(
    r"gu[ií]a", r"consejos", r"c[oó]mo", r"qu[eé] es", r"claves", r"medidas (?:frente|contra)", r"webinar",
    r"charla", r"jornadas?", r"curso", r"congreso", r"informe", r"estudio", r"encuesta", r"%",
    r"(?:ola|oleada) de ciberataques", r"los ciberataques", r"detenid[oa]s?", r"detienen", r"detiene",
    r"parches?", r"vulnerabilidad(?:es)?", r"cve-\d+-\d+", r"simulacro",
)
SPAIN = words(
    r"españa", r"español(?:a|es|as)?", r"ministerio", r"ayuntamiento", r"diputaci[oó]n", r"generalitat", r"xunta",
    r"junta de \w+", r"gobierno vasco", r"comunidad de madrid", r"dgt", r"sepe", r"aepd", r"incibe", r"ccn(?:-cert)?",
    r"agencia tributaria", r"seguridad social", r"guardia civil", r"polic[ií]a nacional", r"renfe", r"adif", r"aena",
    r"iberdrola", r"endesa", r"naturgy", r"repsol", r"telef[oó]nica", r"movistar", r"masorange", r"santander", r"bbva",
    r"caixabank", r"sabadell", r"bankinter", r"redsys", r"indra", r"mercadona", r"el corte ingl[eé]s", r"inditex",
    r"kutxabank", r"cajamar", r"unicaja", r"ibercaja", r"abanca", r"openbank", r"occident", r"mutua madrileña", r"ferrovial",
    r"acciona", r"vodafone", r"orange", r"digi", r"enag[aá]s", r"redeia", r"moeve", r"cepsa", r"iberia", r"vueling", r"grifols",
    r"carrefour", r"decathlon", r"mediamarkt", r"leroy merlin", r"universidad de \w+", r"mapfre", r"sanitas", r"quir[oó]nsalud", r"correos", r"seur", r"laliga", r"red\.es",
    r"madrid", r"barcelona", r"valencia", r"sevilla", r"zaragoza", r"m[aá]laga", r"bilbao", r"catalu[nñ]a",
    r"andaluc[ií]a", r"galicia", r"canarias", r"baleares", r"extremadura", r"murcia", r"asturias", r"navarra",
)
ABROAD = words(
    r"londres", r"reino unido", r"brit[aá]nic\w+", r"ee\.? ?uu\.?", r"estados unidos", r"estadounidenses?",
    r"francia", r"frances(?:a|es|as)?", r"francés", r"alemania", r"alem[aá]n\w*", r"italia\w*", r"portugal",
    r"brasil\w*", r"m[eé]xico", r"mexican\w+", r"argentin\w+", r"chile\w*", r"colombia\w*", r"per[uú]", r"china",
    r"jap[oó]n\w*", r"rusia", r"ucrania", r"suiz[ao]s?", r"pa[ií]ses bajos", r"b[eé]lgica", r"india",
)
COMMON_NAMES = {
    "españa", "ia", "navidad", "black", "friday", "internet", "gobierno", "ciberataque", "ransomware",
    "grupo", "empresa", "empresas", "clientes", "datos", "miles", "según", "qué", "banco", "seguridad", "ciberseguridad",
    "hospital", "ayuntamiento", "ministerio", "universidad", "madrid", "barcelona", "policía", "nacional",
}


def is_candidate(title, summary=""):
    """¿Merece que lo revise una persona? Ante la duda, sí: aquí no se publica nada."""
    if not ATTACK.search(title) or NOISE.search(title) or "%" in title:
        return False
    if ABROAD.search(title) and not SPAIN.search(title):
        return False
    return True


def names(title):
    """Nombres propios del titular, para no proponer dos veces el mismo incidente."""
    found = re.findall(r"\b[A-ZÁÉÍÓÚÑ][\w.&-]*\w", title)
    first = title.split()[0] if title.split() else ""
    return {
        n.lower() for n in found
        if n.lower() not in COMMON_NAMES and (n != first or n.isupper() or not n.lower() in STARTERS)
    }


STARTERS = {
    "el", "la", "los", "las", "un", "una", "tras", "roban", "nuevo", "nueva", "otro", "otra", "hackean",
    "hackeo", "filtración", "fuga", "brecha", "robo", "ataque", "incidente", "alerta", "confirman", "sufre",
    "caos", "más", "desconectar", "ciberdelincuentes", "hackers", "piratas", "así", "también", "nuevos", "nuevas",
}


def safe_url(url):
    parts = urlsplit((url or "").strip())
    return parts.geturl() if parts.scheme in ("http", "https") and parts.netloc else ""


def one_line(text, limit=220):
    text = re.sub(r"<[^>]*>", " ", text or "").replace("@", "")
    return re.sub(r"\s+", " ", text).strip()[:limit]


def load_incidents():
    return json.loads(DATA_FILE.read_text(encoding="utf-8"))["incidents"]


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


ALIASES = {"agencia tributaria": {"hacienda", "aeat"}, "dgt": {"tráfico", "midgt"}}


def registered_names(incidents, today):
    """Entidades que ya están en la web por un incidente reciente."""
    found = set()
    for i in incidents:
        if abs((today - date.fromisoformat(i["date"])).days) <= KNOWN_DAYS:
            target = i["target"].lower()
            found |= set(re.findall(r"[\w.&-]*\w", target)) | ALIASES.get(target, set())
    return found


def already_seen(title, known):
    """Repetido solo si TODAS las entidades del titular ya se conocen: «Occident se suma a Cajamar» sí se propone."""
    entities = names(title)
    return bool(entities) and entities <= known


DATA_HINTS = {
    "contacto": r"contacto|correo|tel[eé]fono|direcci[oó]n|domicilio|nombre",
    "compras": r"pedido|compra|factura|reserva",
    "identidad": r"dni|nif|nie|pasaporte|identidad|identificaci[oó]n",
    "contraseñas": r"contraseñas?|claves",
    "bancarios": r"iban|bancari[ao]s?|tarjeta",
    "salud": r"m[eé]dic\w+|salud|cl[ií]nic\w+",
}


def from_registry(entry, title, link, today):
    """Ficha de brechas.es: «Entidad · riesgo alto. DNI y contacto. Aviso del 4 de diciembre de 2026.»"""
    text = one_line(entry.get("description") or entry.get("summary"), 400)
    parts = re.match(r"(.+?) · riesgo ([\w ]+?)\. (.+?)\. Aviso del", text)
    when = re.search(r"-(\d{4}-\d\d-\d\d)/?$", link)  # la fecha del canal es la de revisión, no la del aviso
    if not parts or not when or (today - date.fromisoformat(when[1])).days > MAX_AGE_DAYS:
        return None
    entity, risk, leaked = parts.groups()
    sectors = {(t.get("term") or "").lower() for t in entry.get("tags", [])}
    if not sectors & KEY_SECTORS and "alto" not in risk:
        return None
    sure = not re.search(r"sin confirmar|sin detallar", leaked, re.I)
    data = [k for k, hint in DATA_HINTS.items() if re.search(rf"\b(?:{hint})", leaked, re.I)] if sure else []
    return {"title": title, "target": entity, "date": when[1], "source": REGISTRY, "url": link,
            "data": ", ".join(data) or "sin concretar", "entity": entity_words(entity)}


def entity_words(entity):
    return {w for w in re.findall(r"[\w&-]+", entity.lower()) if len(w) > 2 and w not in {"del", "las", "los", "universidad", "universitat", "ayuntamiento", "grupo"}}


# ---------- GitHub ----------

def github(method, path, payload=None):
    req = urllib.request.Request(
        f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}{path}",
        method=method,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={
            "Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as res:
        return json.loads(res.read() or b"null")


def ensure_labels():
    existing = {l["name"] for l in github("GET", "/labels?per_page=100")}
    for name, color, text in (
        ("candidato", "fbca04", "Posible incidente pendiente de revisar"),
        ("mayor", "d73a4a", "Confirmado: el contador vuelve a 0"),
        ("menor", "8b9bb4", "Confirmado, pero no reinicia el contador"),
        ("sin-confirmar", "6e7681", "Se publica aparte, sin contar en ninguna cifra"),
    ):
        if name not in existing:
            github("POST", "/labels", {"name": name, "color": color, "description": text})


DATA_TYPES = ["contacto", "compras", "identidad", "contraseñas", "bancarios", "salud", "servicio", "sin concretar"]


def issue_body(c):
    return (
        f"### Titular\n\n{c['title']}\n\n### Entidad afectada\n\n{c['target']}\n\n"
        f"### Fecha del incidente\n\n{c['date']}\n\n### Medio\n\n{c['source']}\n\n### Enlace\n\n{c['url']}\n\n"
        f"### Datos afectados\n\n{c.get('data', 'sin concretar')}\n\n### Resumen\n\n(opcional)\n\n"
        "---\n"
        "Antes de decidir, comprueba que la entidad afectada lo ha confirmado. Si hace falta, edita los campos de arriba "
        "(sobre todo la entidad y la fecha).\n\n"
        f"En «Datos afectados» puedes poner, separados por comas: {', '.join(DATA_TYPES)}. "
        "En «Resumen», una o dos frases para la página del ataque.\n\n"
        "- Etiqueta **mayor**: se publica y reinicia el contador.\n"
        "- Etiqueta **menor**: se publica sin reiniciar el contador.\n"
        "- Etiqueta **sin-confirmar**: se publica aparte y no cuenta en ninguna cifra.\n"
        "- **Cerrar** sin etiqueta: se descarta.\n"
    )


# ---------- Modos ----------

def collect():
    import feedparser
    import socket

    socket.setdefaulttimeout(25)
    now = datetime.now(timezone.utc)
    found, failed = [], []
    for source, url in RSS_FEEDS:
        try:
            feed = feedparser.parse(url, agent="Mozilla/5.0 (compatible; dias-sin-ciberataques-es)")
        except Exception as e:  # una fuente caída no debe parar las demás
            print(f"FALLO  {source}: {e}")
            failed.append(source)
            continue
        if not feed.entries:
            print(f"FALLO  {source}: sin noticias (estado {feed.get('status')})")
            failed.append(source)
            continue
        print(f"OK     {source}: {len(feed.entries)} noticias")
        for entry in feed.entries[:100]:
            title = one_line(entry.get("title"))
            title = re.sub(r"^[^|]{1,30}\|\s*", "", title)  # quita la sección: «ciberseguridad | …»
            link = safe_url(entry.get("link"))
            if source == REGISTRY:
                item = from_registry(entry, title, link, now.date()) if title and link else None
                if item:
                    found.append(item)
                continue
            stamp = entry.get("published_parsed") or entry.get("updated_parsed")
            when = datetime(*stamp[:6], tzinfo=timezone.utc) if stamp else now
            if not title or not link or now - when > timedelta(days=MAX_AGE_DAYS):
                continue
            if not is_candidate(title) or (source in ONLY_SPAIN and not SPAIN.search(title)):
                continue
            guess = ", ".join(sorted(n for n in re.findall(r"\b[A-ZÁÉÍÓÚÑ][\w.&-]*\w", title) if n.lower() in names(title)))
            found.append({"title": title, "target": guess or "COMPLETAR", "date": when.date().isoformat(),
                          "source": source, "url": link})
    return found, failed


def scan(dry_run=False):
    now = datetime.now(timezone.utc)
    candidates, failed = collect()
    ok = len(RSS_FEEDS) - len(failed)
    if ok == 0:
        sys.exit("Ninguna fuente responde: no se actualiza la hora de comprobación.")

    seen_urls, seen_names = set(), registered_names(
        # Un caso sin confirmar no tapa la noticia que lo confirme.
        [i for i in load_incidents() if i.get("severity") != "unconfirmed"], now.date())
    if not dry_run:
        ensure_labels()
        since = now - timedelta(days=GROUP_DAYS)
        for issue in github("GET", "/issues?labels=candidato&state=all&per_page=100"):
            seen_urls.update(re.findall(r"https?://\S+", issue["body"] or ""))
            if any(l["name"] == "sin-confirmar" for l in issue["labels"]):
                continue
            if datetime.fromisoformat(issue["created_at"].replace("Z", "+00:00")) > since:
                seen_names |= names(issue["title"])

    opened = 0
    for c in candidates:
        if opened >= MAX_PER_RUN:
            break
        entity = c.get("entity")
        if c["url"] in seen_urls or (entity <= seen_names if entity else already_seen(c["title"], seen_names)):
            continue
        seen_urls.add(c["url"])
        seen_names |= names(c["title"]) | (entity or set())
        opened += 1
        print(f"PROPUESTA  {c['title']}  [{c['source']}]")
        if not dry_run:
            github("POST", "/issues", {"title": c["title"], "body": issue_body(c), "labels": ["candidato"]})

    previous = json.loads(STATUS_FILE.read_text(encoding="utf-8"))["last_checked"]
    if not dry_run and now - datetime.fromisoformat(previous.replace("Z", "+00:00")) >= STATUS_EVERY:
        write_json(STATUS_FILE, {
            "last_checked": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "feeds_ok": ok, "feeds_total": len(RSS_FEEDS), "feeds_failed": failed,
        })
    print(f"{opened} propuestas nuevas; {ok}/{len(RSS_FEEDS)} fuentes activas.")


def parse_issue(body):
    fields = {}
    for name, value in re.findall(r"^### (.+?)\s*\n+(.*?)(?=^### |^---|\Z)", (body or "").replace("\r", ""), re.S | re.M):
        fields[name.strip().lower()] = one_line(value, 500)
    item = {
        "date": fields.get("fecha del incidente", ""), "target": fields.get("entidad afectada", ""),
        "title": fields.get("titular", ""), "source": fields.get("medio", ""), "url": safe_url(fields.get("enlace", "")),
    }
    try:
        when = date.fromisoformat(item["date"])
    except ValueError:
        raise ValueError("La fecha debe tener el formato AAAA-MM-DD.")
    if when > date.today() + timedelta(days=1):
        raise ValueError("La fecha está en el futuro.")
    if not item["title"] or not item["source"] or not item["url"]:
        raise ValueError("Faltan el titular, el medio o un enlace válido.")
    if item["target"] in ("", "COMPLETAR"):
        raise ValueError("Falta la entidad afectada.")
    listed = [d.strip().lower() for d in fields.get("datos afectados", "").split(",")]
    item["data"] = [d for d in DATA_TYPES if d in listed] or ["sin concretar"]
    summary = fields.get("resumen", "")
    if summary not in ("", "(opcional)", "_No response_"):
        item["summary"] = summary
    return item


def approve():
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    issue = event["issue"]
    severity = {"mayor": "major", "menor": "minor", "sin-confirmar": "unconfirmed"}[event["label"]["name"]]
    trusted = issue["user"]["login"] == "github-actions[bot]" or issue["author_association"] in ("OWNER", "MEMBER", "COLLABORATOR")
    if not trusted:
        sys.exit("Propuesta de una persona externa: crea la tuya con los datos comprobados.")
    try:
        item = parse_issue(issue["body"])
    except ValueError as e:
        github("POST", f"/issues/{issue['number']}/comments",
               {"body": f"No se ha publicado. {e} Edita la propuesta, quita la etiqueta y vuelve a ponerla."})
        sys.exit(str(e))
    item["id"] = hashlib.sha1(item["url"].encode()).hexdigest()[:12]
    item["severity"] = severity
    # Día en que se publica: la portada lo usa para explicar por qué baja el contador.
    item["added"] = datetime.now(ZoneInfo("Europe/Madrid")).date().isoformat()
    # Al confirmarse, sustituye al caso «sin confirmar» de la misma entidad.
    rest = [i for i in load_incidents() if i["id"] != item["id"]
            and not (i.get("severity") == "unconfirmed" and i["target"].casefold() == item["target"].casefold())]
    write_json(DATA_FILE, {"incidents": sorted(rest + [item], key=lambda i: i["date"], reverse=True)})
    print(f"Publicado como {severity}: {item['title']}")


def close_approved():
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    number = event["issue"]["number"]
    github("POST", f"/issues/{number}/comments", {"body": "Publicado. La web se actualizará en unos minutos."})
    github("PATCH", f"/issues/{number}", {"state": "closed"})


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "scan"
    {"scan": scan, "--dry-run": lambda: scan(dry_run=True), "approve": approve, "close": close_approved}[mode]()
