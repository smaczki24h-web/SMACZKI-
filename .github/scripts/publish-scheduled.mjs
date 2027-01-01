import fs from "node:fs/promises";
import path from "node:path";

const galleryFile = "gallery.json";
const archiveIndexFile = "archive/index.json";
const payload = JSON.parse(await fs.readFile(galleryFile, "utf8"));
const artworks = Array.isArray(payload.artworks) ? payload.artworks : [];
const now = Date.now();

const due = artworks
  .filter(art => Number.isFinite(Date.parse(art.publish_at)) && Date.parse(art.publish_at) <= now)
  .sort((a, b) => Date.parse(b.publish_at) - Date.parse(a.publish_at));

let changed = false;
let archiveAdded = 0;
let archiveSkipped = 0;

let archivePayload = { items: [] };
try {
  archivePayload = JSON.parse(await fs.readFile(archiveIndexFile, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (!Array.isArray(archivePayload.items)) archivePayload.items = [];

const archivedArtworkIds = new Set(
  archivePayload.items.map(item => String(item.sourceArtworkId || item.id || ""))
);
const usedArchiveNumbers = new Set(
  archivePayload.items.map(item => Number(item.archiveNumber)).filter(Number.isFinite)
);
let nextArchiveNumber = Math.max(0, ...usedArchiveNumbers) + 1;

await fs.mkdir("archive", { recursive: true });

// Archive every newly published artwork, including the newest one that remains
// visible in the active gallery. This makes the archive update at publication
// time rather than waiting until the following artwork replaces it.
for (const art of due) {
  const artworkId = String(art.id || "");
  if (!artworkId || archivedArtworkIds.has(artworkId)) continue;

  const sourcePath = String(art.image_path || "");
  if (!sourcePath.startsWith("gallery/") || sourcePath.includes("..")) {
    console.warn("Skipping archive: invalid or missing image_path for artwork", artworkId);
    archiveSkipped++;
    continue;
  }

  const extension = path.extname(sourcePath).toLowerCase() || ".jpg";
  const archiveName = "scheduled-" + artworkId.replace(/[^a-zA-Z0-9_-]/g, "") + extension;
  const archivePath = path.posix.join("archive", archiveName);

  try {
    await fs.copyFile(sourcePath, archivePath);
  } catch (error) {
    console.warn("Skipping archive: source image could not be copied", sourcePath, error.message);
    archiveSkipped++;
    continue;
  }

  const titleNumber = String(art.title || "").match(/SMACZEK\s+NUMER:\s*(\d+)/i);
  const requestedNumber = titleNumber ? Number(titleNumber[1]) : null;
  let archiveNumber = requestedNumber;
  if (Number.isInteger(archiveNumber) && archiveNumber > 0 && usedArchiveNumbers.has(archiveNumber)) {
    console.warn("Skipping archive: archive number already exists", archiveNumber, "for artwork", artworkId);
    archiveSkipped++;
    await fs.rm(archivePath, { force: true });
    continue;
  }
  if (!Number.isInteger(archiveNumber) || archiveNumber < 1) {
    archiveNumber = nextArchiveNumber;
    while (usedArchiveNumbers.has(archiveNumber)) archiveNumber++;
  }
  usedArchiveNumbers.add(archiveNumber);
  nextArchiveNumber = Math.max(nextArchiveNumber, archiveNumber + 1);

  archivePayload.items.push({
    id: artworkId,
    name: path.basename(sourcePath),
    sourcePath,
    sourceArtworkId: artworkId,
    sourceTimestamp: Math.floor(Date.parse(art.publish_at) / 1000),
    archiveNumber,
    archivePath,
    title: art.title || "",
    description: art.description || "",
    publishAt: art.publish_at,
    views: Number(art.views) || 0,
    comments: [],
    importedAt: new Date().toISOString()
  });
  archivedArtworkIds.add(artworkId);
  archiveAdded++;
  console.log("Archived published SMACZEK", archiveNumber, "from", sourcePath);
}

if (archiveAdded > 0) {
  archivePayload.items.sort((a, b) =>
    (Number(a.archiveNumber) || 0) - (Number(b.archiveNumber) || 0)
  );
  await fs.writeFile(archiveIndexFile, JSON.stringify(archivePayload, null, 2) + "\n");
  changed = true;
}

const keepId = due[0]?.id ?? null;
const removed = artworks.filter(art =>
  Number.isFinite(Date.parse(art.publish_at)) &&
  Date.parse(art.publish_at) <= now &&
  art.id !== keepId
);

if (removed.length > 0) {
  payload.artworks = artworks.filter(art => !removed.includes(art));
  await fs.writeFile(galleryFile, JSON.stringify(payload, null, 2) + "\n");
  changed = true;
  console.log("Publication cleanup complete. Removed from active gallery:", removed.length);
}

console.log("Newly archived published images:", archiveAdded, "Skipped:", archiveSkipped);
if (process.env.GITHUB_OUTPUT) {
  await fs.appendFile(process.env.GITHUB_OUTPUT, "changed=" + String(changed) + "\n");
}
