"use client";

import { useEffect, useState } from "react";

type StatusData = {
  tchala: { total: number; verified: number; rightsPending: number; published: number };
  baccalaureat: { total: number; fileVerified: number; catalogueVerified: number; published: number };
  heritage: {
    academicTotal: number; academicPublished: number;
    legalTotal: number; legalPublished: number;
    resourcesTotal: number; resourcesPublished: number;
  };
};

export default function CatalogueStatus({ module }: { module: "tchala" | "baccalaureat" | "heritage" }) {
  const [data, setData] = useState<StatusData | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/catalogue-status", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Indicateurs indisponibles");
        return response.json();
      })
      .then((result: StatusData) => { if (active) setData(result); })
      .catch(() => { if (active) setData(null); });
    return () => { active = false; };
  }, []);

  if (!data) return null;

  if (module === "tchala") {
    return <aside className="catalogue-status-note" aria-live="polite">
      <strong>Catalogue connecté à la base SYNORA :</strong> {data.tchala.total} examens enregistrés, dont {data.tchala.verified} vérifiés. {data.tchala.rightsPending} attendent encore le contrôle des droits. {data.tchala.published} sont publiés.
    </aside>;
  }

  if (module === "baccalaureat") {
    return <aside className="catalogue-status-note" aria-live="polite">
      <strong>Catalogue connecté à la base SYNORA :</strong> {data.baccalaureat.total} examens enregistrés, dont {data.baccalaureat.fileVerified} fichiers vérifiés et {data.baccalaureat.catalogueVerified} notices vérifiées. {data.baccalaureat.published} sont publiés. Les documents non publiés restent en contrôle avant leur mise à disposition.
    </aside>;
  }

  return <aside className="catalogue-status-note" aria-live="polite">
    <strong>Collections connectées à la base SYNORA :</strong> {data.heritage.resourcesPublished} œuvres haïtiennes publiées sur {data.heritage.resourcesTotal} ressources patrimoniales, {data.heritage.academicPublished} travaux scientifiques publiés sur {data.heritage.academicTotal}, et {data.heritage.legalPublished} textes juridiques publiés sur {data.heritage.legalTotal} notices enregistrées.
  </aside>;
}
