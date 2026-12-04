"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function AuthActions() {
  const [signedIn, setSignedIn] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => { setSignedIn(Boolean(data.user)); setReady(true); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
      setReady(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function logout() {
    setBusy(true);
    const { error } = await createClient().auth.signOut();
    setBusy(false);
    if (!error) window.location.assign("/connexion");
  }

  if (!ready) return null;
  return signedIn
    ? <button type="button" className="back-link" onClick={logout} disabled={busy}>{busy ? "Déconnexion…" : "Se déconnecter"}</button>
    : <Link className="back-link" href="/connexion">Mon compte ↗</Link>;
}
