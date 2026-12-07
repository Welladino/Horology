/* Settings. A web-app request has no open spreadsheet, so the script remembers which workbook it is
 * bound to: the first time it runs from the sheet (the menu, a trigger) it saves the Pipeline's ID in
 * the script properties. A copied Pipeline gets its own script, so it finds its own workbook.
 * The ORIGINAL_* values apply only to the original Horology project (ORIGINAL_SCRIPT_ID), which
 * predates this lookup; a copy never falls back to them.
 */
const DECISIONS_CONFIG = {
  ENABLE_WRITES: true, // false makes applyDecisions behave like previewDecisions.
  CHECK_EVERY_MINUTES: 10, // Time trigger interval: 1, 5, 10, 15 or 30.
  ORIGINAL_SCRIPT_ID: '16wWrpPS5GnmZck7ZSKXPV61by7_Vy8vXjAj-ddSAt5N7pDtMnxv5m5Iy',
  ORIGINAL_PIPELINE_SHEET_ID: '1aL678ACs97YpLIGrGU5LbpXHc7jQBxl64ED-sLyehvI',
  ORIGINAL_WEB_APP_URL: 'https://script.google.com/a/macros/welladino.com/s/AKfycbxNK7mEVHiTBH-X_Upl8dOYA5sD6ATfEWCnyHrw8u5_fZzxyQuCMm4maiHUn1qJGD4Z2A/exec',
  get WEB_PIPELINE_SHEET_ID() { return this.pipelineOverride || configPipelineId_(); },
  set WEB_PIPELINE_SHEET_ID(id) { this.pipelineOverride = id; },
  get WEB_APP_URL() { return configWebAppUrl_(); }
};

let CONFIG_PIPELINE_ID = '';
function configIsOriginal_() {
  try { return ScriptApp.getScriptId() === DECISIONS_CONFIG.ORIGINAL_SCRIPT_ID; } catch (err) { return false; }
}

function configPipelineId_() {
  if (CONFIG_PIPELINE_ID) return CONFIG_PIPELINE_ID;
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('setup.pipelineId') || '';
  if (!id) {
    try { const book = SpreadsheetApp.getActiveSpreadsheet(); id = book ? book.getId() : ''; } catch (err) { id = ''; }
    if (id) props.setProperty('setup.pipelineId', id);
  }
  if (!id && configIsOriginal_()) id = DECISIONS_CONFIG.ORIGINAL_PIPELINE_SHEET_ID;
  if (!id) throw Error('This workspace does not know its Pipeline yet. Open the Pipeline and choose Extensions → Horology → Open Horology workspace once.');
  return (CONFIG_PIPELINE_ID = id);
}

function configWebAppUrl_() {
  let url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (err) { url = ''; }
  return url || (configIsOriginal_() ? DECISIONS_CONFIG.ORIGINAL_WEB_APP_URL : '');
}
