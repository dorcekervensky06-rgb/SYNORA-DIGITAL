"use client";
import { useEffect, useState } from "react";
type Check = { name: string; status: "ok" | "warning" | "error"; detail: string };
type Health = { checkedAt: string; environment: string; checks: Check[]; summary: { ok: number; warning: number; error: number } };
export default function SystemHealth() {
 const [data,setData]=useState<Health|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function refresh() {
  setBusy(true);setError("");
  try {
   const response=await fetch("/api/admin/health",{cache:"no-store"});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"Vérification impossible.");
   setData(result);
  } catch(e) { setError(e instanceof Error?e.message:"Vérification impossible."); }
  finally { setBusy(false); }
 }
 useEffect(()=>{void refresh();},[]);
 return <section className="section" id="system-health">
  <div className="section-head"><div><p className="eyebrow">INFRASTRUCTURE ET SÉCURITÉ</p><h2>Diagnostic des services</h2></div><button className="ghost" disabled={busy} onClick={()=>void refresh()}>{busy?"Vérification…":"Relancer le diagnostic"}</button></div>
  {error&&<p className="notice error" role="alert">{error}</p>}
  {!data&&!error?<p className="muted">Vérification des connexions en cours…</p>:null}
  {data&&<><p className="muted">Environnement : {data.environment} · Dernière vérification : {new Date(data.checkedAt).toLocaleString("fr-FR")}</p><div className="metrics"><article className="metric"><small>Services opérationnels</small><strong>{data.summary.ok}</strong></article><article className="metric"><small>Avertissements</small><strong>{data.summary.warning}</strong></article><article className="metric"><small>Erreurs</small><strong>{data.summary.error}</strong></article></div><div className="health-list">{data.checks.map(item=><article className="health-item" key={item.name}><div><strong>{item.name}</strong><small>{item.detail}</small></div><span className={"health-status health-"+item.status}>{item.status==="ok"?"Opérationnel":item.status==="warning"?"À vérifier":"Erreur"}</span></article>)}</div></>}
  <p className="muted">Ce diagnostic vérifie les connexions API et les fonctions principales. Il ne remplace pas un audit de sécurité complet ni une surveillance continue de l’hébergeur.</p>
 </section>;
}
