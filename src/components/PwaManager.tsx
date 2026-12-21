"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }> };

export default function PwaManager() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [installHelp, setInstallHelp] = useState("");

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone) {
      setInstalled(true);
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setInstallHelp("");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((error) => console.error("Service worker SYNORA:", error));
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent) {
      const ua = navigator.userAgent;
      const isAppleMobile = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      setInstallHelp(isAppleMobile
        ? "Sur iPhone ou iPad : ouvrez cette page dans Safari, touchez « Partager », puis « Sur l’écran d’accueil » et confirmez."
        : "Ouvrez le menu de votre navigateur, puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil » si cette option est proposée.");
      return;
    }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  }

  if (installed) return <div className="pwa-installed" role="status">SYNORA DIGITAL est installée sur cet appareil.</div>;

  return (
    <section className="pwa-install-panel" aria-label="Installer SYNORA DIGITAL">
      <div className="pwa-install-copy">
        <span className="pwa-install-icon" aria-hidden="true">↥</span>
        <div><strong>Emportez SYNORA avec vous</strong><p>Installez l’application sur votre appareil pour y accéder rapidement.</p></div>
      </div>
      <button type="button" className="pwa-install-button" onClick={install}>Installer l’application</button>
      {installHelp && <div className="pwa-ios-help" role="status">{installHelp}</div>}
    </section>
  );
}
