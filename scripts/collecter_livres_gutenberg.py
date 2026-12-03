import csv,time,requests
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill
from openpyxl.worksheet.table import Table,TableStyleInfo
from collections import Counter

PAR_THEME=66
API="https://gutendex.com/books"
THEMES={
 "Sociologie":"sociology","Sciences politiques":"political science","Philosophie":"philosophy",
 "Histoire":"history","Géographie":"geography","Économie":"economics","Anthropologie":"anthropology",
 "Psychologie":"psychology","Éducation":"education","Droit":"law","Physique":"physics",
 "Chimie":"chemistry","Biologie":"biology","Géologie et sciences de la Terre":"geology",
 "Mathématiques":"mathematics","Astronomie":"astronomy","Botanique et zoologie":"natural history",
 "Médecine":"medicine","Santé et hygiène":"hygiene"}
QUOTAS={"fr":26,"en":23,"es":17}

def get(url,params=None):
    for attempt in range(4):
        try:
            r=requests.get(url,params=params,timeout=35); r.raise_for_status(); return r.json()
        except requests.RequestException:
            time.sleep(2*(attempt+1))
    return None

def find_format(formats,prefixes):
    for prefix in prefixes:
        for key,url in formats.items():
            if key.startswith(prefix) and not url.endswith(".zip"): return url,key
    return "",""

def make_book(b,discipline):
    fm=b.get("formats") or {}
    html,_=find_format(fm,["text/html"])
    download,fmt=find_format(fm,["application/epub+zip","application/pdf","text/plain"])
    if not html or not download or not b.get("authors") or b.get("copyright") is not False: return None
    authors="; ".join(a.get("name","") for a in b.get("authors",[]) if a.get("name"))
    if not authors:return None
    return {"gutenberg_id":b["id"],"titre":b.get("title",""),"auteur":authors,
      "langue":(b.get("languages") or ["?"])[0],"discipline":discipline,
      "lecture_html":html,"telechargement":download,"format":fmt,
      "notice":f"https://www.gutenberg.org/ebooks/{b['id']}","downloads":b.get("download_count",0)}

def collect():
    results=[]; seen=set()
    def fill(disc,topic,lang,quota):
        count=0; url=API; params={"topic":topic,"languages":lang,"copyright":"false"}
        pages=0
        while url and count<quota and pages<30:
            data=get(url,params); params=None
            if not data or not data.get("results"):break
            pages+=1
            for b in data["results"]:
                row=make_book(b,disc)
                if not row or row["gutenberg_id"] in seen:continue
                seen.add(row["gutenberg_id"]);results.append(row);count+=1
                if count>=quota:break
            url=data.get("next");time.sleep(.2)
    for disc,topic in THEMES.items():
        for lang in ("fr","en","es"):fill(disc,topic,lang,QUOTAS[lang])
    # Complément discipline par discipline, sans dépasser 66.
    for disc,topic in THEMES.items():
        have=sum(1 for x in results if x["discipline"]==disc)
        for lang in ("fr","en","es"):
            if have>=PAR_THEME:break
            before=len(results);fill(disc,topic,lang,PAR_THEME-have);have+=len(results)-before
    return results

def export(rows):
    cols=["ID","Titre","Auteur(s)","Langue","Discipline","Lecture HTML","Téléchargement","Format","Notice Gutenberg","Téléchargements","Source","Statut des droits"]
    wb=Workbook();ws=wb.active;ws.title="CATALOGUE";ws.append(cols)
    with open("SYNORA_Gutendex_audit.csv","w",newline="",encoding="utf-8-sig") as f:
        cw=csv.writer(f);cw.writerow(cols)
        for i,x in enumerate(rows,1):
            row=[f"SYN-GUT-{i:04d}",x["titre"],x["auteur"],x["langue"],x["discipline"],x["lecture_html"],x["telechargement"],x["format"],x["notice"],x["downloads"],"Project Gutenberg","copyright=false selon Gutendex; statut légal à vérifier selon le pays."]
            ws.append(row);cw.writerow(row)
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.font=Font(name="Arial",size=10)
            if c.column in (6,7,9) and c.value:c.hyperlink=c.value;c.font=Font(name="Arial",size=10,color="0563C1",underline="single")
    for c in ws[1]:c.font=Font(name="Arial",size=10,bold=True,color="FFFFFF");c.fill=PatternFill("solid",fgColor="1F3A5F")
    for i,width in enumerate([14,50,34,9,30,48,48,22,42,16,20,70],1):ws.column_dimensions[chr(64+i)].width=width
    ws.freeze_panes="C2"
    if rows:
        t=Table(displayName="CatalogueGutendex",ref=f"A1:L{len(rows)+1}");t.tableStyleInfo=TableStyleInfo(name="TableStyleMedium2",showRowStripes=True);ws.add_table(t)
    wb.save("SYNORA_livres_gratuits.xlsx")
    print("TOTAL:",len(rows),"/",PAR_THEME*len(THEMES))
    print("PAR DISCIPLINE:",dict(Counter(x["discipline"] for x in rows)))
    print("PAR LANGUE:",dict(Counter(x["langue"] for x in rows)))
if __name__=="__main__":
    rows=collect();export(rows)
