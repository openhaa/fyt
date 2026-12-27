import { api } from "./api";

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const bytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), char => char.charCodeAt(0));
const current = async () => (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription() ?? null;

/** Este aparelho já recebe avisos? */
export const pushOn = async () => pushSupported() && Notification.permission === "granted" && (await current()) !== null;

/** Precisa ser chamada por um toque: o iPhone recusa o pedido de permissão fora disso. */
export async function enablePush() {
  if (!pushSupported()) throw new Error("Este navegador não recebe avisos com o app fechado. No iPhone, instale o fyt na Tela de Início e abra por lá.");
  if (await Notification.requestPermission() !== "granted") throw new Error("Os avisos estão bloqueados neste aparelho. Libere nos ajustes de notificações.");
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) throw new Error("O app ainda está se preparando. Recarregue a página e tente de novo.");
  const device = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(await api.push.key()) });
  const { endpoint, keys } = device.toJSON();
  await api.push.save({ endpoint: endpoint!, p256dh: keys!.p256dh, auth: keys!.auth });
}

/** Tira só este aparelho da lista. Usada também ao sair da conta. */
export async function disablePush() {
  const device = await current();
  if (!device) return;
  await api.push.remove(device.endpoint);
  await device.unsubscribe();
}
