"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function moduleForPath(path: string) {
  if (path.startsWith("/bibliotheque")) return { key: "library", label: "Bibliothèque" };
  if (path.startsWith("/ai")) return { key: "ai", label: "SYNORA AI" };
  if (path.startsWith("/connexion") || path.startsWith("/mon-espace") || path.startsWith("/profil")) {
    return { key: "account", label: "Compte utilisateur" };
  }
  if (path.startsWith("/eritaj-litere")) return { key: "platform", label: "Héritage littéraire" };
  if (path.startsWith("/tchala-ueh")) return { key: "platform", label: "TCHALA UEH" };
  if (path.startsWith("/baccalaureat")) return { key: "platform", label: "Baccalauréat" };
  return { key: "platform", label: "Plateforme" };
}

function deviceLabel(userAgent: string) {
  if (/tablet|ipad/i.test(userAgent)) return "Tablette";
  if (/mobile|android|iphone/i.test(userAgent)) return "Mobile";
  return "Ordinateur";
}

export default function ActivityTracker() {
  const pathname = usePathname();
  const sessionId = useRef<string | null>(null);
  const trackedUserId = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let heartbeat: ReturnType<typeof setInterval> | undefined;

    async function recordVisit() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;

        const now = new Date().toISOString();
        const agent = navigator.userAgent || "";
        if (!sessionId.current || trackedUserId.current !== user.id) {
          const { data: session, error } = await supabase
            .from("user_sessions")
            .insert({
              user_id: user.id,
              user_agent: agent.slice(0, 500),
              device_label: deviceLabel(agent),
              last_seen_at: now
            })
            .select("id")
            .single();
          if (error || !session || cancelled) return;
          sessionId.current = session.id;
          trackedUserId.current = user.id;
          await supabase.from("activity_events").insert({
            user_id: user.id,
            session_id: session.id,
            module: moduleForPath(pathname).key,
            event_type: "login",
            metadata: { device: deviceLabel(agent) }
          });
        } else {
          await supabase.from("user_sessions").update({ last_seen_at: now }).eq("id", sessionId.current).eq("user_id", user.id);
        }

        const module = moduleForPath(pathname);
        await supabase.from("activity_events").insert({
          user_id: user.id,
          session_id: sessionId.current,
          module: module.key,
          event_type: "page_view",
          metadata: {
            path: pathname,
            page_title: document.title || module.label,
            module_label: module.label,
            device: deviceLabel(agent)
          }
        });

        heartbeat = setInterval(() => {
          if (sessionId.current) {
            void supabase.from("user_sessions")
              .update({ last_seen_at: new Date().toISOString() })
              .eq("id", sessionId.current)
              .eq("user_id", user.id);
          }
        }, 60_000);
      } catch {
        // Le suivi ne doit jamais bloquer la navigation de l'utilisateur.
      }
    }

    void recordVisit();
    return () => {
      cancelled = true;
      if (heartbeat) clearInterval(heartbeat);
    };
  }, [pathname]);

  return null;
}
