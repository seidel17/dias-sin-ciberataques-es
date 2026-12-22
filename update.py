import json
import hashlib
import re
from datetime import datetime, timezone
from pathlib import Path
import feedparser

DATA_FILE = Path("incidents.json")

RSS_FEEDS = [
    ("INCIBE-CERT Avisos", "https://www.incibe.es/incibe-cert/alerta-temprana/avisos/feed"),
    ("Un Lado del Mal", "https://www.elladodelmal.com/feeds/posts/default?alt=rss"),
    ("Hispasec / Una al Día", "https://unaaldia.hispasec.com/feed"),
]

ATTACK_KEYWORDS = [
    "ciberataque", "ransomware", "hackeo", "hackean", "brecha de datos",
    "filtración", "fuga de datos", "secuestro de datos", "caída de servicio",
    "ataque informático", "extorsión", "ciberdelincuentes", "ddos"
]

CRITICAL_TARGETS = [
    "españa", "gobierno", "ministerio", "ayuntamiento", "comunidad autónoma",
    "generalitat", "junta de", "xunta", "sepe", "dgt", "hacienda", "seguridad social",
    "hospital", "sanidad", "salud", "universidad", "renfe", "aena", "metro",
    "iberdrola", "endesa", "naturgy", "telefónica", "movistar", "vodafone",
    "orange", "masorange", "santander", "bbva", "caixabank", "sabadell",
    "correos", "policía", "guardia civil", "ejército", "banco"
]

NOISE_KEYWORDS = [
    "guía", "cómo proteger", "consejos", "actualización", "parche",
    "vulnerabilidad", "cve-", "boletín", "webinar", "evento"
]


def load_data():
    if DATA_FILE.exists():
        return json.loads(DATA_FILE.read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    return {
        "last_updated": now,
        "last_major_incident": now,
        "record_days": 0,
        "incidents": []
    }


def save_data(data):
    data["last_updated"] = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    DATA_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def parse_entry_date(entry):
    if getattr(entry, "published_parsed", None):
        return datetime(*entry.published_parsed[:6], tzinfo=timezone.utc)
    if getattr(entry, "updated_parsed", None):
        return datetime(*entry.updated_parsed[:6], tzinfo=timezone.utc)
    return datetime.now(timezone.utc)


def classify_entry(title, summary):
    text = f"{title} {summary}".lower()

    if any(n in text for n in NOISE_KEYWORDS) and not any(
        k in text for k in ["sufre", "confirma", "afecta a", "robado", "filtrado"]
    ):
        return None

    if not any(k in text for k in ATTACK_KEYWORDS):
        return None

    return "major" if any(t in text for t in CRITICAL_TARGETS) else "minor"


def make_id(url, title):
    raw = (url or title).encode("utf-8")
    return hashlib.sha1(raw).hexdigest()[:12]


def main():
    data = load_data()
    existing_ids = {item["id"] for item in data["incidents"]}
    new_items = []

    for source_name, feed_url in RSS_FEEDS:
        try:
            feed = feedparser.parse(feed_url)
        except Exception as e:
            print(f"Error leyendo {source_name}: {e}")
            continue

        for entry in feed.entries[:25]:
            title = (getattr(entry, "title", "") or "").strip()
            summary = re.sub(r"<[^>]+>", " ", (getattr(entry, "summary", "") or "")).strip()
            link = (getattr(entry, "link", "") or "").strip()

            severity = classify_entry(title, summary)
            if not severity:
                continue

            item_id = make_id(link, title)
            if item_id in existing_ids:
                continue

            dt = parse_entry_date(entry)
            new_items.append({
                "id": item_id,
                "date": dt.isoformat().replace("+00:00", "Z"),
                "title": title,
                "target": "Infraestructura / Entidad en ES" if severity == "major" else "Incidente general / Ruido",
                "severity": severity,
                "source": source_name,
                "url": link
            })
            existing_ids.add(item_id)

    if not new_items:
        print("Sin novedades.")
        return

    all_incidents = new_items + data["incidents"]
    all_incidents.sort(key=lambda x: x["date"], reverse=True)
    data["incidents"] = all_incidents[:100]

    major_dates = [i["date"] for i in data["incidents"] if i["severity"] == "major"]
    if major_dates:
        latest_major = max(major_dates)
        old_major = data.get("last_major_incident")
        if old_major and latest_major > old_major:
            d_old = datetime.fromisoformat(old_major.replace("Z", "+00:00"))
            d_new = datetime.fromisoformat(latest_major.replace("Z", "+00:00"))
            streak = max(0, (d_new - d_old).days)
            if streak > data.get("record_days", 0):
                data["record_days"] = streak
            data["last_major_incident"] = latest_major
        elif not old_major:
            data["last_major_incident"] = latest_major

    save_data(data)
    print(f"Añadidos {len(new_items)} incidentes nuevos.")


if __name__ == "__main__":
    main()