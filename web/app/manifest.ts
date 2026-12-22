import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ScriptAloud",
    short_name: "ScriptAloud",
    description: "Đọc kịch bản thành tiếng, ngay trên máy bạn.",
    lang: "vi",
    start_url: "/",
    display: "standalone",
    background_color: "#e6ebef",
    theme_color: "#e6ebef",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
