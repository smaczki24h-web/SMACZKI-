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
const ignorePath = ".github/mega-archive-ignore.json";
const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);

await fs.mkdir(archiveDir, { recursive: true });
let manifest = { items: [] };
try {
  manifest = JSON.parse(await fs.readFile(indexPath, "utf8"));
  if (!Array.isArray(manifest.items)) manifest.items = [];
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

let ignoredPaths = [];
try {
  const ignored = JSON.parse(await fs.readFile(ignorePath, "utf8"));
  ignoredPaths = Array.isArray(ignored.paths) ? ignored.paths : [];
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const ignored = new Set(ignoredPaths.map(value => String(value).replace(/^\\/+|\\/+/g, "")));

// Files already represented in the archive are never imported or renumbered again.
const archivedPaths = new Set(manifest.items
  .filter(item => item.sourcePath)
  .map(item => String(item.sourcePath).replace(/^\\/+|\\/+/g, "")));

const root = File.fromURL(shareUrl);
await root.loadAttributes();
if (!Array.isArray(root.children)) throw new Error("The MEGA link did not resolve to a folder.");

const candidates = [];
let skipped = 0;
async function walk(folder, parentPath = "") {
  const children = Array.isArray(folder.children) ? folder.children : [];
  for (const child of children) {
    const relativePath = [parentPath, child.name || "unnamed"].filter(Boolean).join("/");
    if (child.directory) {
      await child.loadAttributes();
      await walk(child, relativePath);
      continue;
    }
    if (!imageExtensions.has(path.extname(child.name || "").toLowerCase())) continue;
    if (ignored.has(relativePath) || archivedPaths.has(relativePath)) {
      skipped++;
      continue;
    }
    candidates.push({
      child,
      relativePath,
      extension: path.extname(child.name || "").toLowerCase(),
      size: Number(child.size) || 0,
      timestamp: Number(child.timestamp) || 0
    });
  }
}
await walk(root);

// Import in the order files were added to MEGA; ties are resolved by filename.
candidates.sort((a, b) => a.timestamp - b.timestamp || a.relativePath.localeCompare(b.relativePath));

let nextNumber = manifest.items.reduce(
  (max, item) => Math.max(max, Number(item.archiveNumber) || 0),
  FIRST_ARCHIVE_NUMBER - 1
);
let added = 0;

for (const entry of candidates) {
  const megaUrl = await entry.child.link({});
  if (typeof megaUrl !== "string" || !megaUrl.startsWith("https://mega.nz/")) {
    throw new Error("MEGA did not return a usable public link for: " + entry.relativePath);
  }

  const identity = [entry.relativePath, entry.size, entry.timestamp].join("|");
  const id = crypto.createHash("sha256").update(identity).digest("hex").slice(0, 24);
  const item = {
    id,
    name: entry.child.name || "obraz",
    sourcePath: entry.relativePath,
    sourceSize: entry.size,
    sourceTimestamp: entry.timestamp,
    archiveNumber: ++nextNumber,
    megaUrl,
    storage: "mega",
    importedAt: new Date().toISOString()
  };
  manifest.items.push(item);
  added++;
  console.log("Added from MEGA:", entry.relativePath, "as archive item", item.archiveNumber);
}

await fs.writeFile(indexPath, JSON.stringify(manifest, null, 2) + "\\n");
console.log(`MEGA archive sync complete. New: ${added}; ignored/already archived: ${skipped}; total: ${manifest.items.length}`);
