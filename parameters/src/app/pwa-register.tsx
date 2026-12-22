"use client";
import { useEffect, useState } from "react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }> };

export default function PwaRegister() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setShowHelp(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent) {
      setShowHelp((value) => !value);
      return;
    }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstallEvent(null);
  }

  if (installed) return <div className="pwa-installed" role="status">SYNORA est installée sur cet appareil.</div>;
  return (
    <>
      <div className="pwa-banner">
        <div><strong>Installer SYNORA</strong><span>Accédez au Control Center comme à une application.</span></div>
        <button type="button" onClick={install}>Installer l’application</button>
      </div>
      {showHelp && <div className="pwa-help" role="status"><strong>Installation manuelle</strong><span>Sur Android : ouvrez le menu ⋮ du navigateur puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ». Sur ordinateur : utilisez l’icône d’installation dans la barre d’adresse ou le menu du navigateur.</span><button type="button" onClick={() => setShowHelp(false)} aria-label="Fermer">×</button></div>}
    </>
  );
}