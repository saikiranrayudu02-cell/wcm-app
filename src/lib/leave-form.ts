export function canLeaveForm() {
  return window.dispatchEvent(new Event("wcm:leave-form", { cancelable: true }));
}
