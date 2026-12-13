import fs from "node:fs/promises";

const galleryFile = "gallery.json";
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
  console.log("No older published images to remove from the active gallery.");
  if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, "changed=false\\n");
  process.exit(0);
}

// The archive is now populated only by images manually added to MEGA.
// Keep the original gallery files in the repository as a safety copy.
payload.artworks = artworks.filter(art => !removed.includes(art));
await fs.writeFile(galleryFile, JSON.stringify(payload, null, 2) + "\\n");

console.log("Publication cleanup complete. Removed from active gallery:", removed.length);
if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, "changed=true\\n");
