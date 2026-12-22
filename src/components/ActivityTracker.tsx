"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type SupabaseClient = ReturnType<typeof createClient>;

function moduleFor(path: string): "library" | "ai" | "account" | "platform" {
  if (path.startsWith("/bibliotheque")) return "library";
  if (path.startsWith("/ai")) return "ai";
  if (path.startsWith("/connexion") || path.startsWith("/mon-espace")) return "account";
  return "platform";
}

export default function ActivityTracker() {
  const pathname = usePathname();
  const sessionRef = useRef<string | null>(null);
  const userRef = useRef<string | null>(null);
  const clientRef = useRef<SupabaseClient | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeSeconds = 0;
    let lastTick = Date.now();
    const supabase = clientRef.current ?? createClient();
    clientRef.current = supabase;

    async function ensureSession() {
      if (sessionRef.current && userRef.current) return true;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return false;
      userRef.current = user.id;
      const device = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "Mobile" : "Ordinateur";
      const { data, error } = await supabase.from("user_sessions")
        .insert({ user_id: user.id, device_label: device })
        .select("id")
        .single();
      if (error || !data || cancelled) return false;
      sessionRef.current = data.id;
      return true;
    }

    async function logEvent(eventType: string, metadata: Record<string, unknown> = {}) {
      if (!await ensureSession() || cancelled || !userRef.current || !sessionRef.current) return;
      await supabase.from("activity_events").insert({
        user_id: userRef.current,
        session_id: sessionRef.current,
        module: moduleFor(pathname),
        event_type: eventType,
        metadata: { page_path: pathname, ...metadata }
      });
    }

    async function flushActiveTime() {
      const now = Date.now();
      const elapsed = Math.max(0, Math.min(90, Math.floor((now - lastTick) / 1000)));
      lastTick = now;
      if (document.visibilityState === "visible" && elapsed > 0) activeSeconds += elapsed;
      if (activeSeconds >= 30) {
        const seconds = activeSeconds;
        activeSeconds = 0;
        await logEvent("active_time", { duration_seconds: seconds });
      }
      if (userRef.current && sessionRef.current) {
        await supabase.from("user_sessions")
          .update({ last_seen_at: new Date().toISOString() })
          .eq("id", sessionRef.current)
          .eq("user_id", userRef.current);
      }
    }

    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      const element = target?.closest("a,button,[role='button']");
      if (!element) return;
      const label = (element.getAttribute("aria-label") || element.getAttribute("title") || element.textContent || element.tagName)
        .replace(/\\s+/g, " ").trim().slice(0, 80);
      const href = element instanceof HTMLAnchorElement ? element.getAttribute("href") : null;
      void logEvent("click", { element_label: label, destination: href?.startsWith("/") ? href.split("?")[0] : null });
      if (/lire|lecture|ouvrir|consulter|pdf|télécharger/i.test(label)) {
        void logEvent("reading_start", { element_label: label });
      }
    }

    function onVisibility() {
      if (document.visibilityState === "hidden") void flushActiveTime();
      else lastTick = Date.now();
    }

    function onPageHide() {
      void flushActiveTime();
      if (userRef.current && sessionRef.current) {
        void supabase.from("user_sessions")
          .update({ ended_at: new Date().toISOString(), last_seen_at: new Date().toISOString() })
          .eq("id", sessionRef.current)
          .eq("user_id", userRef.current);
      }
    }

    void (async () => {
      if (!await ensureSession() || cancelled) return;
      await logEvent("page_view");
    })();

    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === "visible") void flushActiveTime();
    }, 30_000);

    return () => {
      cancelled = true;
      window.clearInterval(heartbeat);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      // Route changes end this page segment; the session remains open.
      if (userRef.current && sessionRef.current) {
        void supabase.from("user_sessions")
          .update({ last_seen_at: new Date().toISOString() })
          .eq("id", sessionRef.current)
          .eq("user_id", userRef.current);
      }
    };
  }, [pathname]);

  return null;
}
