import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hriadka",
    short_name: "Hriadka",
    description: "Komunitná záhrada · community garden",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f3f5ef",
    theme_color: "#2e6b3e",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
