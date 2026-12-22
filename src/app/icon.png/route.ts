import { createElement } from "react";
import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET(request: Request) {
  const response = await fetch(new URL("/synora-tech-logo.svg", request.url));
  if (!response.ok) return new Response("Logo SYNORA indisponible", { status: 503 });
  const source = await response.text();
  const logo = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(source)));

  const content = createElement("div", {
    style: {
      width: "100%",
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#ffffff",
      padding: 10
    }
  }, createElement("img", {
    src: logo,
    width: 480,
    height: 323,
    style: { objectFit: "contain" }
  }));

  return new ImageResponse(content, { width: 512, height: CANVAS });
}
