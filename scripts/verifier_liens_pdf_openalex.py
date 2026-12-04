import csv, re, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlparse
import requests

INPUT = "SYNORA_OpenAlex_audit.csv"
OUTPUT = "SYNORA_OpenAlex_PDF_verification.csv"
TIMEOUT = (12, 25)
WORKERS = 8
HEADERS = {
    "User-Agent": "SYNORA-Library-PDF-Audit/1.0 (link verification; educational catalog)",
    "Range": "bytes=0-2047",
    "Accept": "application/pdf,application/octet-stream;q=0.9,*/*;q=0.5",
}

def candidate(url):
    return bool(re.search(r"\\.pdf(?:$|[?#])", str(url or "").strip(), re.I))

def verify(row):
    url = (row.get("Lien accès ouvert") or "").strip()
    result = {
        "ID": row.get("ID", ""), "Titre": row.get("Titre", ""),
        "URL": url, "HTTP": "", "Content-Type": "", "Taille_recue": 0,
        "PDF_signature": "NON", "Statut": "", "Erreur": ""
    }
    try:
        with requests.get(url, headers=HEADERS, timeout=TIMEOUT, allow_redirects=True, stream=True) as r:
            result["HTTP"] = r.status_code
            result["Content-Type"] = r.headers.get("Content-Type", "")
            data = bytearray()
            for chunk in r.iter_content(chunk_size=512):
                if chunk:
                    data.extend(chunk)
                    if len(data) >= 4096:
                        break
            result["Taille_recue"] = len(data)
            is_pdf = b"%PDF-" in bytes(data[:1024])
            result["PDF_signature"] = "OUI" if is_pdf else "NON"
            if r.status_code >= 400:
                result["Statut"] = "HTTP_ERROR"
            elif is_pdf:
                result["Statut"] = "PDF_CONFIRME"
            elif "text/html" in result["Content-Type"].lower() or b"<html" in bytes(data[:1024]).lower():
                result["Statut"] = "PAGE_HTML_PAS_PDF"
            else:
                result["Statut"] = "PAS_PDF_CONFIRME"
    except requests.RequestException as e:
        result["Statut"] = "ERREUR_RESEAU"
        result["Erreur"] = str(e)[:400]
    except Exception as e:
        result["Statut"] = "ERREUR_TEST"
        result["Erreur"] = str(e)[:400]
    return result

def main():
    with open(INPUT, newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    targets = [r for r in rows if candidate(r.get("Lien accès ouvert"))]
    print(f"CANDIDATS_PDF={len(targets)}", flush=True)
    results = []
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futures = [pool.submit(verify, row) for row in targets]
        for i, future in enumerate(as_completed(futures), 1):
            results.append(future.result())
            if i % 25 == 0 or i == len(futures):
                print(f"PROGRESSION={i}/{len(futures)}", flush=True)
    order = {r.get("ID", ""): i for i, r in enumerate(targets)}
    results.sort(key=lambda x: order.get(x["ID"], 10**9))
    fields = ["ID","Titre","URL","HTTP","Content-Type","Taille_recue","PDF_signature","Statut","Erreur"]
    with open(OUTPUT, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(results)
    from collections import Counter
    counts = Counter(r["Statut"] for r in results)
    print("RESULTATS=" + repr(dict(counts)), flush=True)
    print(f"PDF_CONFIRME={counts.get('PDF_CONFIRME',0)}", flush=True)
    print(f"NON_PDF_OU_ERREUR={len(results)-counts.get('PDF_CONFIRME',0)}", flush=True)

if __name__ == "__main__":
    main()
