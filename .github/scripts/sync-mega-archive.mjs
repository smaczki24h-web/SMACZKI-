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

// Zachowaj istniejące numery. Starszym wpisom bez numeru nadaj je
// chronologicznie według daty dodania pliku do MEGA.
const unnumbered = manifest.items.filter(item => !Number.isInteger(Number(item.archiveNumber)) || Number(item.archiveNumber) < 1)
  .sort((a, b) => (Number(a.sourceTimestamp) || 0) - (Number(b.sourceTimestamp) || 0)
    || Date.parse(a.importedAt || "") - Date.parse(b.importedAt || ""));
let nextNumber = manifest.items.reduce((max, item) => Math.max(max, Number(item.archiveNumber) || 0), FIRST_ARCHIVE_NUMBER - 1);
for (const item of unnumbered) item.archiveNumber = ++nextNumber;

const known = new Set(manifest.items.map(item =>
  [item.sourcePath, item.sourceSize, item.sourceTimestamp].join("|")
));
const imageExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const MAX_FILE_SIZE = 25 * 1024 * 1024;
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
    const extension = path.extname(child.name || "").toLowerCase();
    if (!imageExtensions.has(extension)) continue;
    const size = Number(child.size) || 0;
    const timestamp = Number(child.timestamp) || 0;
    const key = [relativePath, size, timestamp].join("|");
    if (known.has(key)) {
      skipped++;
      continue;
    }
    if (size > MAX_FILE_SIZE) {
      console.warn("Skipping image larger than 25 MB:", relativePath, size);
      continue;
    }
    candidates.push({ child, relativePath, extension, size, timestamp, key });
  }
}

await walk(root);
// Nowe pliki numeruj w kolejności ich dat dodania do MEGA.
candidates.sort((a, b) => a.timestamp - b.timestamp || a.relativePath.localeCompare(b.relativePath));

let added = 0;
for (const entry of candidates) {
  const digest = crypto.createHash("sha256").update(entry.key).digest("hex").slice(0, 24);
  const archivePath = path.posix.join(archiveDir, digest + entry.extension);
  const data = await entry.child.downloadBuffer();
  if (!Buffer.isBuffer(data) || data.length === 0) {
    throw new Error("Downloaded image is empty: " + entry.relativePath);
  }
  await fs.writeFile(archivePath, data);
  manifest.items.push({
    id: digest,
    name: entry.child.name || "obraz",
    sourcePath: entry.relativePath,
    sourceSize: entry.size,
    sourceTimestamp: entry.timestamp,
    archiveNumber: ++nextNumber,
    archivePath,
    importedAt: new Date().toISOString()
  });
  known.add(entry.key);
  added++;
  console.log("Archived:", entry.relativePath, "->", archivePath);
}

await fs.writeFile(indexPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`MEGA archive sync complete. Added: ${added}; already archived: ${skipped}; total: ${manifest.items.length}`);
