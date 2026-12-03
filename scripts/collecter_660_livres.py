#!/usr/bin/env python3
"""Audit de livres Project Gutenberg via Gutendex pour SYNORA Bibliothèque.
Ne modifie aucune base de données. Produit Excel/CSV/JSON et un bilan réel.
"""
import csv
import json
import time
from collections import Counter
from pathlib import Path

import requests
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.worksheet.table import Table, TableStyleInfo

API = "https://gutendex.com/books/"
CIBLE = 660
MAX_PAGES_PAR_REQUETE = 30
PAUSE = 0.25
LANGUES = {"fr": 26, "es": 16, "en": 24}  # total = 66 par discipline
THEMES = {
    "Sociologie": ["sociology", "social sciences"],
    "Sciences politiques": ["political science", "politics", "government"],
    "Philosophie": ["philosophy"],
    "Histoire": ["history"],
    "Géographie": ["geography"],
    "Économie": ["economics", "political economy"],
    "Anthropologie": ["anthropology", "ethnology"],
    "Psychologie": ["psychology"],
    "Éducation": ["education", "teaching"],
    "Droit": ["law", "jurisprudence"],
}
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "SYNORA-Bibliotheque-Catalogue-Audit/1.0 (open access metadata research)"})

def api_page(url, params=None):
    for attempt in range(4):
        try:
            response = SESSION.get(url, params=params, timeout=35)
            response.raise_for_status()
            return response.json()
        except (requests.RequestException, ValueError) as exc:
            if attempt == 3:
                print(f"API_ERROR: {exc}")
                return None
            time.sleep(2 * (attempt + 1))
    return None

def pick_format(formats, prefixes):
    for prefix in prefixes:
        for mime, url in formats.items():
            if mime.lower().startswith(prefix) and isinstance(url, str) and url.startswith("http"):
                return url
    return ""

def normalize(book, discipline, topic):
    authors = "; ".join(a.get("name", "").strip() for a in book.get("authors", []) if a.get("name"))
    if not authors:
        return None
    formats = book.get("formats") or {}
    html = pick_format(formats, ["text/html"])
    epub = pick_format(formats, ["application/epub+zip"])
    pdf = pick_format(formats, ["application/pdf"])
    plain = pick_format(formats, ["text/plain"])
    download = epub or pdf or plain
    if not html or not download:
        return None
    language = (book.get("languages") or ["?"])[0]
    return {
        "gutenberg_id": book["id"],
        "titre": book.get("title", "").strip(),
        "auteur": authors,
        "langue": language,
        "discipline": discipline,
        "sujet_recherche": topic,
        "lecture_html": html,
        "telechargement": download,
        "lien_pdf": pdf,
        "format_telechargement": "EPUB" if epub else ("PDF" if pdf else "TXT"),
        "notice": f"https://www.gutenberg.org/ebooks/{book['id']}",
        "telechargements_30j": book.get("download_count", 0),
        "statut_copyright_api": book.get("copyright"),
        "source": "Project Gutenberg via Gutendex",
        "note_droits": "Gutendex indique domaine public aux États-Unis (copyright=false); vérifier la législation applicable en Haïti."
    }

def fetch_topic(topic, language, target, discipline, seen, rows):
    url, params, added, pages = API, {
        "topic": topic, "languages": language, "copyright": "false", "sort": "popular"
    }, 0, 0
    while url and added < target and pages < MAX_PAGES_PAR_REQUETE and len(rows) < CIBLE:
        data = api_page(url, params)
        params = None
        if not data:
            break
        pages += 1
        for book in data.get("results", []):
            book_id = book.get("id")
            if not book_id or book_id in seen or book.get("copyright") is not False:
                continue
            row = normalize(book, discipline, topic)
            if not row:
                continue
            seen.add(book_id)
            rows.append(row)
            added += 1
            if added >= target or len(rows) >= CIBLE:
                break
        url = data.get("next")
        time.sleep(PAUSE)
    return added

def collect():
    rows, seen = [], set()
    # Première passe : 66 par discipline, répartis par langue.
    for discipline, topics in THEMES.items():
        before = len(rows)
        for lang, quota in LANGUES.items():
            remaining = min(quota, CIBLE - len(rows))
            if remaining <= 0:
                break
            for topic in topics:
                if remaining <= 0:
                    break
                added = fetch_topic(topic, lang, remaining, discipline, seen, rows)
                remaining -= added
        print(f"DISCIPLINE {discipline}: {len(rows) - before}/66 candidats")
    # Deuxième passe : combler les déficits de chaque discipline sans quota linguistique.
    for discipline, topics in THEMES.items():
        current = sum(1 for row in rows if row["discipline"] == discipline)
        missing = 66 - current
        if missing <= 0:
            continue
        for lang in LANGUES:
            for topic in topics:
                if missing <= 0 or len(rows) >= CIBLE:
                    break
                added = fetch_topic(topic, lang, missing, discipline, seen, rows)
                missing -= added
    # Dernier complément : chercher dans tous les thèmes/langues sans dépasser 660.
    for discipline, topics in THEMES.items():
        if len(rows) >= CIBLE:
            break
        for lang in LANGUES:
            for topic in topics:
                if len(rows) >= CIBLE:
                    break
                fetch_topic(topic, lang, CIBLE - len(rows), discipline, seen, rows)
    return rows

def write_outputs(rows):
    fields = list(rows[0].keys()) if rows else [
        "gutenberg_id", "titre", "auteur", "langue", "discipline", "sujet_recherche",
        "lecture_html", "telechargement", "lien_pdf", "format_telechargement",
        "notice", "telechargements_30j", "statut_copyright_api", "source", "note_droits"
    ]
    with open("SYNORA_Gutendex_audit.csv", "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)
    with open("SYNORA_Gutendex_audit.json", "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)
    wb = Workbook()
    ws = wb.active
    ws.title = "CATALOGUE"
    headers = ["ID Gutenberg", "Titre", "Auteur(s)", "Langue", "Discipline", "Sujet recherché",
               "Lien lecture HTML", "Téléchargement", "Lien PDF", "Format", "Notice", "Téléchargements",
               "Copyright API", "Source", "Note sur les droits"]
    ws.append(headers)
    for row in rows:
        ws.append([row.get(k, "") for k in fields])
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="1F3A5F")
    for line in ws.iter_rows(min_row=2):
        for cell in line:
            if isinstance(cell.value, str) and cell.value.startswith("http"):
                cell.hyperlink = cell.value
                cell.font = Font(color="0563C1", underline="single")
    for col, width in enumerate([14, 48, 34, 9, 22, 24, 48, 48, 48, 14, 42, 16, 16, 30, 65], 1):
        ws.column_dimensions[chr(64 + col)].width = width
    ws.freeze_panes = "B2"
    if rows:
        table = Table(displayName="CatalogueGutendex", ref=f"A1:O{len(rows)+1}")
        table.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
        ws.add_table(table)
    wb.save("SYNORA_Gutendex_audit.xlsx")

def main():
    rows = collect()
    write_outputs(rows)
    by_discipline = Counter(r["discipline"] for r in rows)
    by_language = Counter(r["langue"] for r in rows)
    by_format = Counter(r["format_telechargement"] for r in rows)
    print("\n=== BILAN SYNORA GUTENDEX ===")
    print(f"TOTAL_CANDIDATS_UNIQUES={len(rows)}")
    print(f"OBJECTIF={CIBLE}")
    print(f"MANQUANTS={max(0, CIBLE-len(rows))}")
    print("PAR_DISCIPLINE=" + json.dumps(by_discipline, ensure_ascii=False))
    print("PAR_LANGUE=" + json.dumps(by_language, ensure_ascii=False))
    print("PAR_FORMAT=" + json.dumps(by_format, ensure_ascii=False))
    print("FICHIERS: SYNORA_Gutendex_audit.xlsx, .csv, .json")

if __name__ == "__main__":
    main()
