"use client";
import { useEffect, useState } from "react";
export function CatalogCount() {
  const [count, setCount] = useState("9 373");
  useEffect(() => {
    fetch("/api/books").then(async response => {
      if (!response.ok) return;
      const data = await response.json();
      if (typeof data.total === "number") setCount(data.total.toLocaleString("fr-FR"));
    }).catch(() => undefined);
  }, []);
  return <strong>{count}</strong>;
}
