import type { MetadataRoute } from "next";

/** Lets students and teachers install Spanglish on their phone or desktop. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Spanglish Academy",
    short_name: "Spanglish",
    description: "Live Spanish classes with native teachers, plus practice with Luna.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#FA896B",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
