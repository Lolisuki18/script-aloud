// Turbopack cannot bundle espeak-ng, so the page loads it as a static file.
import { cpSync } from "node:fs";

cpSync("node_modules/espeak-ng/dist", "public/espeak-ng", { recursive: true });
