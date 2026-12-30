self.addEventListener("push", (event) => {
  let data = { title: "Olive Grove", body: "You have a new order." };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    data.body = event.data?.text() || data.body;
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "New order", {
      body: data.body || "",
      icon: "/favicon.svg",
      badge: "/favicon.svg",
      data,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.includes("/retailer") && "focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow("/retailer/orders");
    })
  );
});
