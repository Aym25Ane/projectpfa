/**
 * Custom Service Worker for Push Notifications
 * 
 * This file is included by next-pwa into the final service worker.
 * It handles Web Push events and forwards them to the client.
 */

// Handle push events from Web Push
self.addEventListener("push", (event) => {
  console.log("[SW] Push notification received:", event);

  let data = {};
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      console.error("[SW] Error parsing push data:", e);
      data = {
        title: "Notification",
        body: event.data.text() || "You have a new notification",
      };
    }
  }

  const title = data.title || "NourHijab";
  const options = {
    body: data.body || "",
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-192x192.png",
    tag: data.id || Date.now().toString(),
    data: {
      ...data,
      url: data.url || data.action_url || "/",
    },
    requireInteraction: data.priority === "urgent" || data.priority === "high",
    actions: [
      {
        action: "view",
        title: "View",
      },
      {
        action: "dismiss",
        title: "Dismiss",
      },
    ],
  };

  // Show native notification
  event.waitUntil(
    self.registration.showNotification(title, options).then(() => {
      // Post message to all clients (open tabs)
      return self.clients.matchAll({ type: "window" }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({
            type: "PUSH_NOTIFICATION",
            payload: data,
          });
        });
      });
    })
  );
});

// Handle notification click
self.addEventListener("notificationclick", (event) => {
  console.log("[SW] Notification clicked:", event);
  
  event.notification.close();

  const url = event.notification.data?.url || "/";
  
  // Handle action buttons
  if (event.action === "dismiss") {
    return;
  }

  // Open or focus the relevant page
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clients) => {
      // Check if there's already a window open
      for (const client of clients) {
        if (client.url.includes(url) && "focus" in client) {
          return client.focus();
        }
      }
      // Open new window if none exists
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
    })
  );
});

// Handle notification close
self.addEventListener("notificationclose", (event) => {
  console.log("[SW] Notification closed:", event.notification.tag);
});

console.log("[SW] Custom push notification handlers registered");
