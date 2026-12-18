import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "For Kakak Sha’irah",
    short_name: "Kakak 🎂",
    description: "A birthday card from the family.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1d3a30",
    theme_color: "#1d3a30",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" }],
  };
}
