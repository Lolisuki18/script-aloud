import type { MetadataRoute } from "next";
import { LANGUAGES, SITE } from "./site";

const languages = Object.fromEntries(Object.entries(LANGUAGES).map(([lang, path]) => [lang, new URL(path, SITE).href]));

export default function sitemap(): MetadataRoute.Sitemap {
  return [languages.vi, languages.en].map((url) => ({ url, alternates: { languages } }));
}
