"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function PwaManager() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [message, setMessage] = useState("");
  const [installing, setInstalling] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) setInstalled(true);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      setMessage("");
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setMessage("SYNORA DIGITAL est maintenant installée sur cet appareil.");
      setInstalling(false);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" })
        .catch((error) => console.error("Service worker SYNORA:", error));
    }
    setChecked(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent || installing) {
      setMessage("L’installation directe n’est pas proposée par ce navigateur pour le moment.");
      return;
    }

    setMessage("");
    setInstalling(true);
    const promptEvent = installEvent;
    setInstallEvent(null);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
        setMessage("SYNORA DIGITAL est en cours d’installation.");
      } else {
        setMessage("Installation annulée. Vous pouvez réessayer lorsque le navigateur proposera l’installation.");
      }
    } catch {
      setMessage("Le navigateur n’a pas pu ouvrir la fenêtre d’installation. Réessayez plus tard.");
    } finally {
      setInstalling(false);
    }
  }

  if (installed) return <div className="pwa-installed" role="status">SYNORA DIGITAL est installée sur cet appareil.</div>;

  return (
    <section className="pwa-install-panel" aria-label="Installer SYNORA DIGITAL">
      <div className="pwa-install-copy">
        <span className="pwa-install-icon" aria-hidden="true">↓</span>
        <div>
          <strong>Installer SYNORA DIGITAL</strong>
          <p>Ajoutez l’application à votre appareil et ouvrez-la depuis votre écran d’accueil.</p>
        </div>
      </div>
      <button
        type="button"
        className="pwa-install-button"
        onClick={install}
        disabled={installing || !checked}
        aria-label="Lancer l’installation de SYNORA DIGITAL"
      >
        {installing ? "Installation en cours…" : "Installer maintenant"}
      </button>
      {message && <p className="pwa-install-status" role="status" style={{ flexBasis: "100%", margin: "4px 0 0", color: "#365d75", fontSize: "12px", lineHeight: 1.6 }}>{message}</p>}
    </section>
  );
}
