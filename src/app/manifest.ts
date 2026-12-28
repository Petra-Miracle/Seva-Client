import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SevaAI",
    short_name: "SevaAI",
    description: "Customer service AI multi-mitra untuk ISP lokal.",
    start_url: "/",
    display: "standalone",
    background_color: "#092c35",
    theme_color: "#092c35",
    icons: [
      { src: "/assets/logo/png/ikon-aplikasi-mint-192.png", sizes: "192x192", type: "image/png" },
      { src: "/assets/logo/png/ikon-aplikasi-mint-512.png", sizes: "512x512", type: "image/png" },
      { src: "/assets/logo/svg/ikon-aplikasi-mint.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
