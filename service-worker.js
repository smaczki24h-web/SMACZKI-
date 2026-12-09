self.addEventListener("push", event => {
 let data = {};
 try { data = event.data ? event.data.json() : {}; }
 catch (_) { data = { body: event.data ? event.data.text() : "Pojawił się nowy Smaczek." }; }
 const title = data.title || "NOWY SMACZEK NA SMACZKI24H!";
 const options = {
  body: data.body || "Pojawił się nowy obrazek w galerii.",
  icon: "./logo-smaczki.jpg",
  badge: "./logo-smaczki.jpg",
  image: data.image,
  tag: data.tag || "smaczki24h-new-artwork",
  renotify: true,
  data: { url: data.url || "https://smaczki24h-web.github.io/SMACZKI/" }
 };
 event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
 event.notification.close();
 const target = event.notification.data && event.notification.data.url
  ? event.notification.data.url
  : "https://smaczki24h-web.github.io/SMACZKI/";
 event.waitUntil((async () => {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) {
   if ("focus" in client) {
    await client.focus();
    if ("navigate" in client) await client.navigate(target);
    return;
   }
  }
  if (self.clients.openWindow) await self.clients.openWindow(target);
 })());
});
