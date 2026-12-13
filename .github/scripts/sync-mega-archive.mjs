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
const normalize = value => String(value).split("/").filter(Boolean).join("/");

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
const ignored = new Set(ignoredPaths.map(normalize));

// Existing MEGA entries keep their numbers, but are repaired if their image
// was not downloaded into the repository yet.
const archivedPaths = new Set(manifest.items
  .filter(item => item.sourcePath)
  .map(item => normalize(item.sourcePath)));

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
    if (ignored.has(normalize(relativePath)) || archivedPaths.has(normalize(relativePath))) {
      skipped++;
      continue;
    }
    candidates.push({
      child,
      relativePath,
      size: Number(child.size) || 0,
      timestamp: Number(child.timestamp) || 0
    });
  }
}
await walk(root);

// Repair existing MEGA archive entries that only have a share URL. Store the
// actual image in the repository so the public archive does not depend on embeds.
const filesByPath = new Map();
async function indexFiles(folder, parentPath = "") {
  for (const child of (Array.isArray(folder.children) ? folder.children : [])) {
    const relativePath = [parentPath, child.name || "unnamed"].filter(Boolean).join("/");
    if (child.directory) {
      await child.loadAttributes();
      await indexFiles(child, relativePath);
    } else {
      filesByPath.set(normalize(relativePath), child);
    }
  }
}
await indexFiles(root);

let repaired = 0;
for (const item of manifest.items) {
  if (item.storage !== "mega" || item.archivePath || !item.sourcePath) continue;
  const child = filesByPath.get(normalize(item.sourcePath));
  if (!child) {
    console.warn("Cannot repair missing MEGA source:", item.sourcePath);
    continue;
  }
  const extension = path.extname(item.name || child.name || ".jpg").toLowerCase() || ".jpg";
  const archivePath = path.join(archiveDir, item.id + extension);
  const buffer = await child.downloadBuffer();
  await fs.writeFile(archivePath, buffer);
  item.archivePath = archivePath.replaceAll("\\\\", "/");
  item.storage = "github";
  repaired++;
  console.log("Repaired archive item", item.archiveNumber, "from MEGA:", item.sourcePath);
}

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
  const extension = path.extname(entry.child.name || ".jpg").toLowerCase() || ".jpg";
  const archivePath = path.join(archiveDir, id + extension);
  const buffer = await entry.child.downloadBuffer();
  await fs.writeFile(archivePath, buffer);
  const item = {
    id,
    name: entry.child.name || "obraz",
    sourcePath: entry.relativePath,
    sourceSize: entry.size,
    sourceTimestamp: entry.timestamp,
    archiveNumber: ++nextNumber,
    archivePath: archivePath.replaceAll("\\\\", "/"),
    megaUrl,
    storage: "github",
    importedAt: new Date().toISOString()
  };
  manifest.items.push(item);
  added++;
  console.log("Added from MEGA:", entry.relativePath, "as archive item", item.archiveNumber);
}

await fs.writeFile(indexPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`MEGA archive sync complete. New: ${added}; repaired: ${repaired}; ignored/already archived: ${skipped}; total: ${manifest.items.length}`);
