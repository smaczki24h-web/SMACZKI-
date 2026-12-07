import fs from "node:fs";

const file = "gallery.json";
const payload = JSON.parse(fs.readFileSync(file, "utf8"));
const artworks = Array.isArray(payload.artworks) ? payload.artworks : [];
const now = Date.now();

const due = artworks
  .filter((art) => Number.isFinite(Date.parse(art.publish_at)) && Date.parse(art.publish_at) <= now)
  .sort((a, b) => Date.parse(b.publish_at) - Date.parse(a.publish_at));

// Keep the newest due publication and every future publication.
// Remove every older publication and its image from the repository.
const keepId = due[0]?.id ?? null;
const removed = artworks.filter((art) =>
  Date.parse(art.publish_at) <= now && art.id !== keepId
);

if (removed.length === 0) {
  console.log("No older published images to remove.");
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "changed=false\\n");
  process.exit(0);
}

const removedPaths = [];
for (const art of removed) {
  if (typeof art.image_path === "string" &&
      art.image_path.startsWith("gallery/") &&
      !art.image_path.includes("..")) {
    try {
      if (fs.existsSync(art.image_path)) {
        fs.unlinkSync(art.image_path);
        removedPaths.push(art.image_path);
      }
    } catch (error) {
      console.error("Could not remove image:", art.image_path, error);
      throw error;
    }
  }
}

payload.artworks = artworks.filter((art) => !removed.includes(art));
fs.writeFileSync(file, JSON.stringify(payload, null, 2) + "\n");
console.log("Kept current publication:", keepId, "Removed:", removed.length, "image files:", removedPaths.length);\nif (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "changed=true\\n");
