import { readFile } from "fs/promises";
import path from "path";
import { isChristmasTheme } from "@/lib/seasonal-icon-theme";

// Força reavaliação a cada request (ver app/manifest.ts).
export const dynamic = "force-dynamic";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  const file = isChristmasTheme() ? "apple-icon-christmas.png" : "apple-icon-default.png";
  const buf = await readFile(path.join(process.cwd(), "app", file));
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "image/png" },
  });
}
