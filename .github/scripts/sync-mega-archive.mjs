import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { File } from "megajs";

const shareUrl = process.env.MEGA_FOLDER_URL;
if (!shareUrl) {
  console.log("MEGA_FOLDER_URL is not configured; archive sync skipped.");
  process.exit(0);
}
const FIRST_ARCHIVE_NUMBER = 504;
const archiveDir = "archive";
const indexPath = path.join(archiveDir, "index.json");
await fs.mkdir(archiveDir, { recursive: true });
let manifest = { items: [] };
try {
  manifest = JSON.parse(await fs.readFile(indexPath, "utf8"));
  if (!Array.isArray(manifest.items)) manifest.items = [];
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const unnumbered = manifest.items.filter(item => !Number.isInteger(Number(item.archiveNumber)) || Number(item.archiveNumber) < 1)
  .sort((a, b) => (Number(a.sourceTimestamp) || 0) - (Number(b.sourceTimestamp) || 0)
    || Date.parse(a.importedAt || "") - Date.parse(b.importedAt || ""));
let nextNumber = manifest.items.reduce((max, item) => Math.max(max, Number(item.archiveNumber) || 0), FIRST_ARCHIVE_NUMBER - 1);
for (const item of unnumbered) item.archiveNumber = ++nextNumber;
const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const root = File.fromURL(shareUrl);
await root.loadAttributes();
if (!Array.isArray(root.children)) throw new Error("The MEGA link did not resolve to a folder.");
const existingByKey = new Map(manifest.items.filter(item => item.sourcePath)
  .map(item => [[item.sourcePath, item.sourceSize, item.sourceTimestamp].join("|"), item]));
const candidates = [];
let skipped = 0;
async function walk(folder, parentPath = "") {
  const children = Array.isArray(folder.children) ? folder.children : [];
  for (const child of children) {
    const relativePath = [parentPath, child.name || "unnamed"].filter(Boolean).join("/");
    if (child.directory) { await child.loadAttributes(); await walk(child, relativePath); continue; }
    const extension = path.extname(child.name || "").toLowerCase();
    if (!imageExtensions.has(extension)) continue;
    const size = Number(child.size) || 0;
    const timestamp = Number(child.timestamp) || 0;
    const key = [relativePath, size, timestamp].join("|");
    const existing = existingByKey.get(key);
    if (existing?.megaUrl) { skipped++; continue; }
    candidates.push({ child, relativePath, extension, size, timestamp, key, existing });
  }
}
await walk(root);
candidates.sort((a, b) => a.timestamp - b.timestamp || a.relativePath.localeCompare(b.relativePath));
let added = 0, linked = 0;
for (const entry of candidates) {
  const megaUrl = await entry.child.link({});
  if (typeof megaUrl !== "string" || !megaUrl.startsWith("https://mega.nz/"))
    throw new Error("MEGA did not return a usable public link for: " + entry.relativePath);
  let item = entry.existing;
  if (item) {
    item.megaUrl = megaUrl;
    item.storage = "mega";
    if (item.archivePath) { await fs.rm(item.archivePath, { force: true }); delete item.archivePath; }
    linked++;
  } else {
    const id = crypto.createHash("sha256").update(entry.key).digest("hex").slice(0, 24);
    item = { id, name: entry.child.name || "obraz", sourcePath: entry.relativePath,
      sourceSize: entry.size, sourceTimestamp: entry.timestamp, archiveNumber: ++nextNumber,
      megaUrl, storage: "mega", importedAt: new Date().toISOString() };
    manifest.items.push(item); added++;
  }
  console.log("MEGA-linked:", entry.relativePath, "as archive item", item.archiveNumber);
}
await fs.writeFile(indexPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`MEGA archive sync complete. New: ${added}; linked existing: ${linked}; already linked: ${skipped}; total: ${manifest.items.length}`);
