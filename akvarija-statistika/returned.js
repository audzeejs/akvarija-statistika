// Observe only the project's exact authorization result page.
if (location.pathname === '/auth/' && !location.search && !location.hash) {
 document.addEventListener('DOMContentLoaded', async () => {
  if (!document.querySelector('a[href="/auth/logout"]')) return;
  try {
   await chrome.runtime.sendMessage({cloud: 'returned'});
  } catch {
   // Leave the actual authorization result visible if the extension is unavailable.
  }
 }, {once: true});
}
