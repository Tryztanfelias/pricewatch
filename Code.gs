/**
 * Butuan Price Watch - Price and Supply Monitoring website
 * DTI Agusan del Norte, Consumer Protection Division
 *
 * The site shows the NEWEST data file in the "ADN Price Watch Data" Google Drive folder.
 * Data files are named like: pasado-data-2026-12-07.json
 * To publish a new week: add a new data file to the folder. Nothing else changes.
 * To undo an update: delete (or rename) the newest data file.
 *
 * The web app also returns the data as JSON at  <web app URL>?format=json
 * The copy of the site hosted outside Apps Script (e.g. on Vercel) loads its prices from there.
 */

// Paste the ID of the "ADN Price Watch Data" Drive folder here (the part of the folder link after /folders/).
const FOLDER_ID = '19Qh0EOMKmJtHxDsxJcmYXBMi1LlWN68G';

// Link to the app icon (PNG). Set after the icon file in Drive is shared as "Anyone with the link".
const ICON_URL = '';

function doGet(e) {
  // JSON data for the externally hosted site.
  if (e && e.parameter && e.parameter.format === 'json') {
    return ContentService.createTextOutput(getLatestData_())
      .setMimeType(ContentService.MimeType.JSON);
  }

  const t = HtmlService.createTemplateFromFile('Index');
  t.data = getLatestData_();
  const out = t.evaluate()
    .setTitle('Butuan Price Watch')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  // Lets phones open the home-screen shortcut full screen, like an app.
  ['mobile-web-app-capable', 'apple-mobile-web-app-capable'].forEach(function (n) {
    try { out.addMetaTag(n, 'yes'); } catch (e) {}
  });
  // Home-screen / browser tab icon (a public image link). Leave blank to skip.
  if (ICON_URL) { try { out.setFaviconUrl(ICON_URL); } catch (e) {} }
  return out;
}

function getLatestData_() {
  const cache = CacheService.getScriptCache();
  const files = DriveApp.getFolderById(FOLDER_ID).getFiles();
  let newest = null;
  while (files.hasNext()) {
    const f = files.next();
    const name = f.getName();
    if (/^pasado-data-\d{4}-\d{2}-\d{2}.*\.json$/.test(name) && (!newest || name > newest.getName())) newest = f;
  }
  if (!newest) return 'null';
  // Cache by file version so a new upload shows immediately.
  const key = 'd_' + newest.getId() + '_' + newest.getLastUpdated().getTime();
  const cached = getChunks_(cache, key);
  if (cached) return cached;
  const text = newest.getBlob().getDataAsString('UTF-8').replace(/<\//g, '<\\/');
  putChunks_(cache, key, text);
  return text;
}

// CacheService allows 100 KB per value, so larger data is stored in pieces.
function putChunks_(cache, key, text) {
  const size = 90000, parts = {};
  const n = Math.ceil(text.length / size);
  for (let i = 0; i < n; i++) parts[key + '_' + i] = text.substr(i * size, size);
  parts[key + '_n'] = String(n);
  try { cache.putAll(parts, 21600); } catch (e) {}
}
function getChunks_(cache, key) {
  const n = cache.get(key + '_n');
  if (!n) return null;
  const keys = [];
  for (let i = 0; i < Number(n); i++) keys.push(key + '_' + i);
  const got = cache.getAll(keys);
  if (Object.keys(got).length !== keys.length) return null;
  return keys.map(k => got[k]).join('');
}
