// Restrict privileged messages to specific extension pages and top-level
// content scripts. All message payloads still require validation at use.
const GAME_ORIGIN = 'https://akvarijs.uzkapajam.lv';
const STATS_ORIGIN = 'https://akvastats.vps.webdock.cloud';
const GAME_MESSAGES = new Set([
 'akvDayCount', 'profile199', 'akvDailyGet', 'akvWsReset195',
 'akvDailyBalance', 'akvWsActivity189', 'akvHospital190',
 'akvBillsObserve', 'akvBillsWireStatus'
]);
const PAGE_MESSAGES = new Map([
 ['popup.html', new Set(['akvSyncInfo', 'claim199'])],
 ['history.html', new Set(['akvSyncInfo', 'akvImportBackup', 'akvExportBackup'])],
 ['journal.html', new Set(['akvJournalGet'])],
 ['bills.html', new Set(['akvBillsGet'])]
]);
function topLevelSender(sender, origin) {
 if (sender?.id !== chrome.runtime.id || sender.frameId !== 0 ||
     !Number.isInteger(sender.tab?.id) || sender.tab.id < 0 ||
     typeof sender.documentId !== 'string' || !sender.documentId ||
     typeof sender.url !== 'string') return false;
 try {
  return new URL(sender.url).origin === origin &&
    (sender.origin === undefined || sender.origin === origin);
 } catch { return false; }
}
function gameSender(sender) {
 return topLevelSender(sender, GAME_ORIGIN);
}
function authReturnSender(sender) {
 return topLevelSender(sender, STATS_ORIGIN) &&
   sender.url === STATS_ORIGIN + '/auth/';
}
function extensionPage(sender, page, compact = false) {
 if (sender?.id !== chrome.runtime.id) return false;
 const url = chrome.runtime.getURL(page);
 return sender.url === url || (compact && sender.url === url + '?compact=1');
}
function ownMessage(sender, type) {
 for (const [page, types] of PAGE_MESSAGES) {
  if (types.has(type) && extensionPage(sender, page, page !== 'popup.html')) return true;
 }
 return false;
}
