import csv, json, os
from pathlib import Path

root = Path("audit-artifact")
verification = root / "SYNORA_OpenAlex_PDF_verification.csv"
audit = root / "SYNORA_OpenAlex_audit.csv"
if not verification.exists() or not audit.exists():
    raise SystemExit("Fichiers CSV de vérification absents de l'artifact.")

with verification.open(encoding="utf-8-sig", newline="") as f:
    checks = list(csv.DictReader(f))
with audit.open(encoding="utf-8-sig", newline="") as f:
    metadata = {r["ID"]: r for r in csv.DictReader(f)}

confirmed = []
for row in checks:
    if row.get("Statut") != "PDF_CONFIRME" or row.get("PDF_signature") != "OUI":
        continue
    meta = metadata.get(row.get("ID", ""), {})
    title = (row.get("Titre") or meta.get("Titre") or "").strip()
    url = (row.get("URL") or "").strip()
    if not title or not url.startswith(("https://", "http://")):
        continue
    authors = [x.strip() for x in (meta.get("Auteur(s)") or "").split(";") if x.strip()]
    year = (meta.get("Année") or "").strip()
    confirmed.append({
        "audit_id": row.get("ID"),
        "title": title,
        "authors": authors,
        "publication_year": int(year) if year.isdigit() else None,
        "language": (meta.get("Langue") or "").strip() or None,
        "subject": (meta.get("Discipline") or "").strip(),
        "pdf_url": url,
        "doi": (meta.get("DOI") or "").strip() or None,
        "license_declared": (meta.get("Licence déclarée") or "").strip() or None,
        "source_url": (meta.get("Notice OpenAlex") or "").strip() or None,
        "source_repository": (meta.get("Source") or "").strip() or None,
        "http_status": row.get("HTTP"),
        "content_type": row.get("Content-Type"),
        "pdf_signature": row.get("PDF_signature")
    })

if len(confirmed) != 214:
    raise SystemExit(f"Attendu 214 PDF confirmés, obtenu {len(confirmed)}. Import annulé.")
Path("data").mkdir(exist_ok=True)
Path("data/openalex-verified-214.json").write_text(
    json.dumps(confirmed, ensure_ascii=False, indent=2), encoding="utf-8"
)
print(f"{len(confirmed)} lignes PDF_CONFIRME préparées.")
