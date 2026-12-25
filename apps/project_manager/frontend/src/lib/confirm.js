// One "are you sure?" for the whole app (M13 U6): `if (!(await confirmAction({...}))) return;` before an action that
// deletes or loses something. AppShell mounts ConfirmHost, which draws the question with ConfirmDialog. Where no host is
// mounted (a screen tested on its own), the browser's own confirm box answers instead.
import { reactive } from "vue";

export const pending = reactive({ open: false, title: "", message: "", confirmText: "Đồng ý", danger: false });
let resolver = null;
let hosts = 0;

/** ConfirmHost calls this when it mounts; the returned function when it goes away. */
export function registerHost() {
  hosts += 1;
  return () => {
    hosts = Math.max(0, hosts - 1);
  };
}

/** Ask, and resolve true only if the person confirms. A new question answers the previous one with false. */
export function confirmAction({ title = "Xác nhận", message = "", confirmText = "Đồng ý", danger = false } = {}) {
  if (!hosts) return Promise.resolve(Boolean(window.confirm?.(message || title)));
  if (resolver) answer(false);
  Object.assign(pending, { open: true, title, message, confirmText, danger });
  return new Promise((resolve) => {
    resolver = resolve;
  });
}

export function answer(value) {
  const resolve = resolver;
  resolver = null;
  pending.open = false;
  resolve?.(Boolean(value));
}
