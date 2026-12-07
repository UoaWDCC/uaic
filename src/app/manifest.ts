import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "UAIC",
    short_name: "UAIC",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#005EAF",
    icons: [
      { src: "/assets/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/assets/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/assets/icons/icon-1024.png", sizes: "1024x1024", type: "image/png" },
      {
        src: "/assets/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
