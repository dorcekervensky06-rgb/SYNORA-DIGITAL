"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function PwaManager() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [installHelp, setInstallHelp] = useState("");
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) setInstalled(true);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      setInstallHelp("");
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setInstallHelp("");
      setInstalling(false);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" })
        .catch((error) => console.error("Service worker SYNORA:", error));
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    setInstallHelp("");
    if (!installEvent) {
      const ua = navigator.userAgent;
      const isAppleMobile = /iPhone|iPad|iPod/i.test(ua)
        || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const isAndroid = /Android/i.test(ua);
      setInstallHelp(isAppleMobile
        ? "Sur iPhone ou iPad : ouvrez cette page dans Safari, touchez « Partager », puis « Sur l’écran d’accueil » et confirmez avec « Ajouter »."
        : isAndroid
          ? "Sur Android : ouvrez le menu ⋮ de Chrome, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil », puis confirmez."
          : "Ouvrez le menu de votre navigateur et choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ». L’installation dépend des options proposées par votre navigateur.");
      return;
    }

    setInstalling(true);
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      else setInstallHelp("L’installation n’a pas été confirmée. Vous pourrez réessayer depuis ce bouton.");
    } catch {
      setInstallHelp("Le navigateur n’a pas pu ouvrir la fenêtre d’installation. Utilisez son menu pour ajouter SYNORA à l’écran d’accueil.");
    } finally {
      setInstallEvent(null);
      setInstalling(false);
    }
  }

  if (installed) return <div className="pwa-installed" role="status">SYNORA DIGITAL est installée sur cet appareil.</div>;

  return (
    <section className="pwa-install-panel" aria-label="Installer SYNORA DIGITAL">
      <div className="pwa-install-copy">
        <span className="pwa-install-icon" aria-hidden="true">↥</span>
        <div>
          <strong>Emportez SYNORA avec vous</strong>
          <p>Installez l’application sur votre appareil pour y accéder rapidement.</p>
        </div>
      </div>
      <button type="button" className="pwa-install-button" onClick={install} disabled={installing}>
        {installing ? "Ouverture de l’installation…" : "Installer l’application"}
      </button>
      {installHelp && <div className="pwa-ios-help" role="status">{installHelp}</div>}
    </section>
  );
}
