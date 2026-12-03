import csv, time, requests
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.worksheet.table import Table, TableStyleInfo

EMAIL = ""
PAR_THEME = 66
DEPUIS = "2015-01-01"
API = "https://api.openalex.org/works"
THEMES = {
 "Sociologie":{"fr":"sociologie","en":"sociology","es":"sociología"},
 "Sciences politiques":{"fr":"science politique","en":"political science","es":"ciencia política"},
 "Philosophie":{"fr":"philosophie","en":"philosophy","es":"filosofía"},
 "Histoire":{"fr":"histoire","en":"history","es":"historia"},
 "Géographie":{"fr":"géographie","en":"geography","es":"geografía"},
 "Économie et développement":{"fr":"développement économique","en":"development economics","es":"desarrollo económico"},
 "Anthropologie":{"fr":"anthropologie","en":"anthropology","es":"antropología"},
 "Psychologie sociale":{"fr":"psychologie sociale","en":"social psychology","es":"psicología social"},
 "Éducation":{"fr":"éducation","en":"education","es":"educación"},
 "Gouvernance et politiques publiques":{"fr":"politiques publiques","en":"public policy","es":"políticas públicas"},
 "Physique":{"fr":"physique","en":"physics","es":"física"},
 "Chimie":{"fr":"chimie","en":"chemistry","es":"química"},
 "Biologie":{"fr":"biologie","en":"biology","es":"biología"},
 "Géologie et sciences de la Terre":{"fr":"géologie","en":"geology earth science","es":"geología"},
 "Mathématiques":{"fr":"mathématiques","en":"mathematics","es":"matemáticas"},
 "Environnement et écologie":{"fr":"écologie environnement","en":"ecology environment","es":"ecología medio ambiente"},
 "Médecine":{"fr":"médecine","en":"medicine","es":"medicina"},
 "Santé publique":{"fr":"santé publique","en":"public health","es":"salud pública"},
 "Sciences infirmières":{"fr":"soins infirmiers","en":"nursing","es":"enfermería"}}
# Quotas exacts par thème : 26 FR, 23 EN, 17 ES = 66.
QUOTAS = {"fr":26,"en":23,"es":17}

def get(params):
    if EMAIL: params["mailto"] = EMAIL
    for attempt in range(4):
        try:
            r=requests.get(API,params=params,timeout=45); r.raise_for_status(); return r.json()
        except requests.RequestException:
            time.sleep(2*(attempt+1))
    return None

def make_notice(w, discipline, lang):
    title=w.get("title")
    authors="; ".join(a.get("author",{}).get("display_name","") for a in w.get("authorships",[]) if a.get("author",{}).get("display_name"))
    oa=w.get("open_access") or {}
    locs=w.get("locations") or []
    best=w.get("best_oa_location") or w.get("primary_location") or {}
    # Retenir une licence explicitement déclarée dans une localisation OA.
    license_value=best.get("license") or next((x.get("license") for x in locs if x.get("is_oa") and x.get("license")),None)
    url=oa.get("oa_url") or best.get("landing_page_url") or best.get("pdf_url")
    if not (title and authors and url and license_value): return None
    return {"titre":title,"auteur":authors,"annee":w.get("publication_year"),"langue":lang,"discipline":discipline,
      "lien":url,"doi":w.get("doi") or "","licence":license_value,
      "source":(best.get("source") or {}).get("display_name") or "Non renseigné","openalex":w.get("id","")}

def collect():
    results=[]; seen=set()
    def fill(disc,lang,term,quota):
        count=0; cursor="*"; pages=0
        while cursor and count<quota and pages<30:
            params={"search":term,"per-page":100,"cursor":cursor,
              "filter":f"type:book,open_access.is_oa:true,language:{lang},from_publication_date:{DEPUIS}"}
            data=get(params)
            if not data or not data.get("results"): break
            pages+=1
            for w in data["results"]:
                key=(w.get("doi") or w.get("id") or "").lower()
                if not key or key in seen: continue
                row=make_notice(w,disc,lang)
                if not row: continue
                seen.add(key); results.append(row); count+=1
                if count>=quota: break
            cursor=(data.get("meta") or {}).get("next_cursor")
            time.sleep(.15)
    # 1) quotas langue par discipline.
    for disc,terms in THEMES.items():
        for lang in ("fr","en","es"): fill(disc,lang,terms[lang],QUOTAS[lang])
    # 2) compléter chaque discipline à 66 avec les langues disponibles.
    for disc,terms in THEMES.items():
        have=sum(1 for x in results if x["discipline"]==disc)
        for lang in ("fr","en","es"):
            if have>=PAR_THEME: break
            before=len(results); fill(disc,lang,terms[lang],PAR_THEME-have); have+=len(results)-before
    return results

def export(rows):
    cols=["ID","Titre","Auteur(s)","Année","Langue","Discipline","Lien accès ouvert","DOI","Licence déclarée","Source","Notice OpenAlex","Statut des droits"]
    wb=Workbook(); ws=wb.active; ws.title="CATALOGUE"; ws.append(cols)
    with open("SYNORA_OpenAlex_audit.csv","w",newline="",encoding="utf-8-sig") as f:
        cw=csv.writer(f); cw.writerow(cols)
        for i,x in enumerate(rows,1):
            row=[f"SYN-OA-{i:04d}",x["titre"],x["auteur"],x["annee"],x["langue"],x["discipline"],x["lien"],x["doi"],x["licence"],x["source"],x["openalex"],"Licence indiquée par OpenAlex; vérifier les conditions de réutilisation."]
            ws.append(row); cw.writerow(row)
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.font=Font(name="Arial",size=10)
            if c.column in (7,8,11) and c.value: c.hyperlink=c.value; c.font=Font(name="Arial",size=10,color="0563C1",underline="single")
    for c in ws[1]: c.font=Font(name="Arial",size=10,bold=True,color="FFFFFF"); c.fill=PatternFill("solid",fgColor="1F3A5F")
    for i,width in enumerate([14,50,34,9,9,30,48,32,20,30,42,65],1): ws.column_dimensions[chr(64+i)].width=width
    ws.freeze_panes="C2"
    if rows:
        t=Table(displayName="CatalogueOpenAlex",ref=f"A1:L{len(rows)+1}"); t.tableStyleInfo=TableStyleInfo(name="TableStyleMedium2",showRowStripes=True); ws.add_table(t)
    wb.save("SYNORA_livres_recents_open_access.xlsx")
    from collections import Counter
    print("TOTAL:",len(rows),"/",PAR_THEME*len(THEMES))
    print("PAR DISCIPLINE:",dict(Counter(x["discipline"] for x in rows)))
    print("PAR LANGUE:",dict(Counter(x["langue"] for x in rows)))
if __name__=="__main__":
    rows=collect(); export(rows)
