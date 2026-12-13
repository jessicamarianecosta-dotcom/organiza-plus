import { readFile } from "fs/promises";
import path from "path";
import { isChristmasTheme } from "@/lib/seasonal-icon-theme";

// Força reavaliação a cada request (ver app/manifest.ts).
export const dynamic = "force-dynamic";
export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default async function Icon() {
  const file = isChristmasTheme() ? "icon-christmas.png" : "icon-default.png";
  const buf = await readFile(path.join(process.cwd(), "app", file));
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "image/png" },
  });
}
