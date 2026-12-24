const KEY = "fyt-notifications";

export const notificationsSupported = () => "Notification" in window;
export const notificationsOn = () => notificationsSupported() && Notification.permission === "granted" && localStorage.getItem(KEY) === "on";

/** No celular, alertas só funcionam pelo service worker; no computador, os dois caminhos servem. */
export async function notify(body: string) {
  if (!notificationsOn()) return;
  const options = { body, icon: "/icons/icon-192.png", tag: "fyt" };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification("fyt", options);
    else new Notification("fyt", options);
  } catch { /* o aviso na tela continua valendo */ }
}

export async function enableNotifications() {
  if (!notificationsSupported() || (await Notification.requestPermission()) !== "granted") return false;
  localStorage.setItem(KEY, "on");
  return true;
}
