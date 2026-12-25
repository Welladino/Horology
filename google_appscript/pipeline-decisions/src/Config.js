/* Settings. A web-app request has no open spreadsheet, so the script remembers which workbook it is
 * bound to: the first time it runs from the sheet (the menu, a trigger) it saves the Pipeline's ID in
 * the script properties. A copied Pipeline gets its own script, so it finds its own workbook. No
 * workbook ID or web app address is written in the code.
 */
const DECISIONS_CONFIG = {
  ENABLE_WRITES: true, // false makes applyDecisions behave like previewDecisions.
  CHECK_EVERY_MINUTES: 10, // Time trigger interval: 1, 5, 10, 15 or 30.
  get WEB_PIPELINE_SHEET_ID() { return this.pipelineOverride || configPipelineId_(); },
  set WEB_PIPELINE_SHEET_ID(id) { this.pipelineOverride = id; },
  get WEB_APP_URL() { return configWebAppUrl_(); }
};

let CONFIG_PIPELINE_ID = '';

function configPipelineId_() {
  if (CONFIG_PIPELINE_ID) return CONFIG_PIPELINE_ID;
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('setup.pipelineId') || '';
  if (!id) {
    try { const book = SpreadsheetApp.getActiveSpreadsheet(); id = book ? book.getId() : ''; } catch (err) { id = ''; }
    if (id) props.setProperty('setup.pipelineId', id);
  }
  if (!id) throw Error('This workspace does not know its Pipeline yet. Open the Pipeline and choose Extensions → Horology → Open Horology workspace once.');
  return (CONFIG_PIPELINE_ID = id);
}

function configWebAppUrl_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (err) { return ''; }
}
