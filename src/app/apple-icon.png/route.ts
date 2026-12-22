import { createElement } from "react";
import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET(request: Request) {
  const response = await fetch(new URL("/synora-tech-logo.webp", request.url));
  if (!response.ok) return new Response("Logo SYNORA indisponible", { status: 503 });
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let index = 0; index < bytes.length; index++) binary += String.fromCharCode(bytes[index]);
  const logo = "data:image/webp;base64," + btoa(binary);

  const content = createElement("div", {
    style: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#f2f9ff", borderRadius: 34, padding: 7 }
  }, createElement("div", {
    style: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffffff", border: "5px solid #168bd0", borderRadius: 28, padding: 7 }
  }, createElement("img", { src: logo, width: 160, height: 106, style: { objectFit: "contain" } })));

  return new ImageResponse(content, { width: 180, height: 180 });
}
