import type { MetadataRoute } from "next";
import { SITE, languagesOf } from "./site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/privacy", "/terms"].flatMap((page) => {
    const languages = Object.fromEntries(Object.entries(languagesOf(page)).map(([lang, path]) => [lang, new URL(path, SITE).href]));
    return [languages.vi, languages.en].map((url) => ({ url, alternates: { languages } }));
  });
}
