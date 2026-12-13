import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const galleryFile = "gallery.json";
const archiveDir = "archive";
const archiveIndexFile = path.join(archiveDir, "index.json");
const FIRST_ARCHIVE_NUMBER = 504;

const payload = JSON.parse(await fs.readFile(galleryFile, "utf8"));
const artworks = Array.isArray(payload.artworks) ? payload.artworks : [];
const now = Date.now();

const due = artworks
  .filter(art => Number.isFinite(Date.parse(art.publish_at)) && Date.parse(art.publish_at) <= now)
  .sort((a, b) => Date.parse(b.publish_at) - Date.parse(a.publish_at));

const keepId = due[0]?.id ?? null;
const removed = artworks.filter(art =>
  Number.isFinite(Date.parse(art.publish_at)) &&
  Date.parse(art.publish_at) <= now &&
  art.id !== keepId
);

if (removed.length === 0) {
  console.log("No older published images to archive or remove.");
  if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, "changed=false\n");
  process.exit(0);
}

await fs.mkdir(archiveDir, { recursive: true });
let manifest = { items: [] };
try {
  manifest = JSON.parse(await fs.readFile(archiveIndexFile, "utf8"));
  if (!Array.isArray(manifest.items)) manifest.items = [];
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const existingIds = new Set(manifest.items.map(item => String(item.id)));
const usedNumbers = new Set(manifest.items.map(item => Number(item.archiveNumber)).filter(Number.isInteger));
let nextNumber = manifest.items.reduce((max, item) => Math.max(max, Number(item.archiveNumber) || 0), FIRST_ARCHIVE_NUMBER - 1);

async function obtainImage(art) {
  const sourcePath = typeof art.image_path === "string" && art.image_path.startsWith("gallery/") && !art.image_path.includes("..")
    ? art.image_path : null;
  if (sourcePath) {
    try {
      const data = await fs.readFile(sourcePath);
      if (data.length) return data;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  if (!art.image_url) throw new Error("Artwork " + art.id + " has no readable image; refusing to remove it.");
  const response = await fetch(art.image_url);
  if (!response.ok) throw new Error("Could not download artwork " + art.id + " (HTTP " + response.status + ").");
  const data = Buffer.from(await response.arrayBuffer());
  if (!data.length) throw new Error("Downloaded artwork " + art.id + " is empty.");
  return data;
}

const prepared = [];
for (const art of removed) {
  const id = String(art.id || "");
  if (!id) throw new Error("An artwork without an ID cannot be archived.");
  const digest = crypto.createHash("sha256").update("website|" + id).digest("hex").slice(0, 24);
  if (existingIds.has(digest)) {
    console.log("Already archived:", id);
    continue;
  }

  // Fetch every comment before touching the published image.
  const imageData = await obtainImage(art);
  const sourceName = art.image_path || art.image_url || "";
  const extension = (path.extname(new URL(sourceName, "https://archive.invalid/").pathname).toLowerCase() || ".jpg");
  const safeExtension = [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(extension) ? extension : ".jpg";
  const archivePath = path.posix.join(archiveDir, digest + safeExtension);

  const titleNumber = String(art.title || "").match(/(?:SMACZEK\s*(?:NUMER)?\s*:?\s*)(\d+)/i);
  let archiveNumber = titleNumber ? Number(titleNumber[1]) : 0;
  if (!Number.isInteger(archiveNumber) || archiveNumber < FIRST_ARCHIVE_NUMBER || usedNumbers.has(archiveNumber)) {
    archiveNumber = nextNumber + 1;
    while (usedNumbers.has(archiveNumber)) archiveNumber++;
  }
  usedNumbers.add(archiveNumber);
  nextNumber = Math.max(nextNumber, archiveNumber);

  prepared.push({
    art, id, digest, archivePath, imageData, archiveNumber,
    sourceTimestamp: Math.floor(Date.parse(art.publish_at) / 1000)
  });
}

for (const entry of prepared) {
  await fs.writeFile(entry.archivePath, entry.imageData);
  manifest.items.push({
    id: entry.digest,
    name: path.basename(entry.archivePath),
    source: "website",
    sourceArtworkId: entry.id,
    sourceTimestamp: entry.sourceTimestamp,
    archiveNumber: entry.archiveNumber,
    archivePath: entry.archivePath,
    importedAt: new Date().toISOString()
  });
  existingIds.add(entry.digest);
  console.log("Archived: SMACZEK NUMER", entry.archiveNumber);
}

const removedPaths = [];
for (const art of removed) {
  if (typeof art.image_path === "string" &&
      art.image_path.startsWith("gallery/") &&
      !art.image_path.includes("..")) {
    try {
      await fs.unlink(art.image_path);
      removedPaths.push(art.image_path);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

payload.artworks = artworks.filter(art => !removed.includes(art));
await fs.writeFile(archiveIndexFile, JSON.stringify(manifest, null, 2) + "\n");
await fs.writeFile(galleryFile, JSON.stringify(payload, null, 2) + "\n");

console.log("Publication cleanup complete. Archived:", prepared.length, "removed:", removed.length, "images:", removedPaths.length);
if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, "changed=true\n");
