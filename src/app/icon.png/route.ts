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
    style: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#f2f9ff", borderRadius: 96, padding: 18 }
  }, createElement("div", {
    style: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffffff", border: "12px solid #168bd0", borderRadius: 82, padding: 18 }
  }, createElement("img", { src: logo, width: 470, height: 310, style: { objectFit: "contain" } })));

  return new ImageResponse(content, { width: 512, height: 512 });
}
