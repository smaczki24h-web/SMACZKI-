import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.log("TELEGRAM_BOT_TOKEN is not configured; Telegram import skipped.");
  process.exit(0);
}
const channelUsername = (process.env.TELEGRAM_CHANNEL_USERNAME || "SMACZKI").replace(/^@/, "").toLowerCase();
const FIRST_ARCHIVE_NUMBER = 504;
const archiveDir = "archive";
const indexPath = path.join(archiveDir, "index.json");
const offsetPath = path.join(archiveDir, "telegram-offset.json");
await fs.mkdir(archiveDir, { recursive: true });

let manifest = { items: [] };
try {
  manifest = JSON.parse(await fs.readFile(indexPath, "utf8"));
  if (!Array.isArray(manifest.items)) manifest.items = [];
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
let offset = 0;
try {
  const saved = JSON.parse(await fs.readFile(offsetPath, "utf8"));
  offset = Number(saved.offset) || 0;
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const api = `https://api.telegram.org/bot${token}`;
async function telegram(method, params = {}) {
  const response = await fetch(`${api}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(params)
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) {
    // Do not print request URLs or the bot token into Actions logs.
    throw new Error(`Telegram API request failed (${method}); check bot token, permissions and webhook configuration.`);
  }
  return payload.result;
}

const updates = await telegram("getUpdates", {
  offset,
  timeout: 0,
  allowed_updates: ["channel_post"]
});
let nextOffset = offset;
let added = 0;
const knownTelegramIds = new Set(manifest.items.map(item => String(item.telegramFileUniqueId || "")).filter(Boolean));
let nextNumber = manifest.items.reduce((max, item) => Math.max(max, Number(item.archiveNumber) || 0), FIRST_ARCHIVE_NUMBER - 1);

for (const update of updates) {
  nextOffset = Math.max(nextOffset, Number(update.update_id) + 1);
  const message = update.channel_post;
  if (!message || String(message.chat?.username || "").toLowerCase() !== channelUsername) continue;

  const photo = Array.isArray(message.photo) && message.photo.length
    ? message.photo[message.photo.length - 1]
    : null;
  const document = message.document && String(message.document.mime_type || "").startsWith("image/")
    ? message.document
    : null;
  const media = photo || document;
  if (!media?.file_id) continue;

  const uniqueId = String(media.file_unique_id || media.file_id);
  if (knownTelegramIds.has(uniqueId)) continue;

  const fileInfo = await telegram("getFile", { file_id: media.file_id });
  if (!fileInfo.file_path) throw new Error("Telegram did not return a file path.");
  const downloadUrl = `https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`;
  const response = await fetch(downloadUrl);
  if (!response.ok) throw new Error("Could not download an image from Telegram.");
  const data = Buffer.from(await response.arrayBuffer());
  if (!data.length) throw new Error("Telegram returned an empty image.");
  if (data.length > 25 * 1024 * 1024) {
    console.warn("Skipping Telegram image larger than 25 MB.");
    continue;
  }

  const extensionFromPath = path.extname(fileInfo.file_path).toLowerCase();
  const mimeExtension = ({
    "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"
  })[document?.mime_type] || "";
  const extension = [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(extensionFromPath)
    ? extensionFromPath
    : (mimeExtension || ".jpg");
  const digest = crypto.createHash("sha256")
    .update(`telegram|${message.chat.id}|${message.message_id}|${uniqueId}`)
    .digest("hex").slice(0, 24);
  const archivePath = path.posix.join(archiveDir, `${digest}${extension}`);
  await fs.writeFile(archivePath, data);

  manifest.items.push({
    id: digest,
    name: document?.file_name || `telegram-${message.message_id}${extension}`,
    source: "telegram",
    sourceChannel: `@${channelUsername}`,
    telegramMessageId: message.message_id,
    telegramFileUniqueId: uniqueId,
    sourceTimestamp: Number(message.date) || Math.floor(Date.now() / 1000),
    archiveNumber: ++nextNumber,
    archivePath,
    caption: message.caption || "",
    importedAt: new Date().toISOString()
  });
  knownTelegramIds.add(uniqueId);
  added++;
  console.log(`Archived Telegram image from message ${message.message_id}.`);
}

// Persist the update offset only after all eligible downloads succeeded.
await fs.writeFile(indexPath, JSON.stringify(manifest, null, 2) + "\n");
await fs.writeFile(offsetPath, JSON.stringify({ offset: nextOffset }, null, 2) + "\n");
console.log(`Telegram sync complete. Added: ${added}; updates processed: ${updates.length}; total archive items: ${manifest.items.length}`);
