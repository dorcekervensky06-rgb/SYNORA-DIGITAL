"use client";

import { useState } from "react";

type Message={role:"user"|"assistant";content:string};

export default function AIPage(){
  const [messages,setMessages]=useState<Message[]>([]);
  const [prompt,setPrompt]=useState("");
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  async function send(e:React.FormEvent){
    e.preventDefault(); const text=prompt.trim(); if(!text||loading)return;
    const next=[...messages,{role:"user" as const,content:text}]; setMessages(next);setPrompt("");setLoading(true);setError("");
    try{
      const res=await fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:next})});
      const data=await res.json(); if(!res.ok)throw new Error(data.error||"Erreur de l’assistant.");
      setMessages([...next,{role:"assistant",content:data.reply}]);
    }catch(err){setError(err instanceof Error?err.message:"Erreur.");}
    finally{setLoading(false);}
  }
  return <main className="shell"><header className="topbar"><a className="brand" href="/">SYNORA <b>DIGITAL</b></a><a href="/">Accueil</a></header><section className="hero"><p className="eyebrow">SYNORA · INTELLIGENCE ARTIFICIELLE</p><h1>Réfléchir avec<br/><em>un assistant.</em></h1><p className="intro">Posez une question, demandez une explication ou travaillez sur une idée.</p></section><section className="chat" aria-live="polite">{messages.map((m,i)=><article className={`message ${m.role}`} key={i}><b>{m.role==="user"?"Vous":"SYNORA AI"}</b><p>{m.content}</p></article>)}{loading&&<p className="intro">SYNORA AI prépare une réponse…</p>}</section>{error&&<p role="alert" className="error">{error}</p>}<form className="search" onSubmit={send}><input value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Écrivez votre question…" aria-label="Votre question"/><button disabled={loading}>Envoyer</button></form></main>;
}
