"use client";

import { useEffect, useState } from "react";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function ParametersPwa() {
  const [promptEvent, setPromptEvent] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(isStandalone);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPrompt);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
      setStatus("SYNORA Parameters est installée sur cet appareil.");
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/parameters/sw.js", { scope: "/parameters/" })
        .catch(() => setStatus("L’installation hors ligne sera disponible après vérification du service worker."));
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) {
      setStatus("Sur Android : ouvrez le menu du navigateur, puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».");
      return;
    }
    const current = promptEvent;
    setPromptEvent(null);
    await current.prompt();
    const choice = await current.userChoice;
    setStatus(choice.outcome === "accepted" ? "Installation acceptée." : "Installation annulée.");
  }

  return (
    <aside aria-label="Installation de SYNORA Parameters" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, padding: "12px 16px", margin: "14px auto", maxWidth: 1450, border: "1px solid #35577d", borderRadius: 12, background: "#102544", color: "#dce8fa" }}>
      <div>
        <strong style={{ fontSize: 13 }}>SYNORA Parameters · Application privée</strong>
        <p style={{ margin: "4px 0 0", fontSize: 11, color: "#9fb4d1" }}>Installez l’espace d’administration sur votre appareil. Connexion et rôle administrateur requis.</p>
        {status && <p role="status" style={{ margin: "6px 0 0", fontSize: 11 }}>{status}</p>}
      </div>
      {!installed && <button type="button" onClick={install} style={{ border: "1px solid #d6b66a", borderRadius: 8, padding: "9px 13px", background: "#d6b66a", color: "#102544", fontWeight: 700, cursor: "pointer" }}>Installer l’application</button>}
      {installed && <span role="status" style={{ color: "#d6b66a", fontSize: 12 }}>Application installée</span>}
    </aside>
  );
}
