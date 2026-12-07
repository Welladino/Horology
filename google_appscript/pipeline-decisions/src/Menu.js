/* The workbook keeps one entry point into the web workspace. Opening it from the sheet also
 * records which workbook this script belongs to (see Config.js). */

function onOpen() {
  SpreadsheetApp.getUi().createAddonMenu()
    .addItem('Open Horology workspace', 'openHorologyWorkspace')
    .addToUi();
}

function openHorologyWorkspace() {
  configPipelineId_();
  const url = DECISIONS_CONFIG.WEB_APP_URL;
  const body = url
    ? '<p>Review decisions, Pipeline items, and folders in the Horology workspace.</p>' +
      '<p><a href="' + url + '" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 16px;' +
      'background:#151819;color:white;border-radius:8px;text-decoration:none">Open workspace ↗</a></p>'
    : '<p>The workspace is not deployed yet.</p><p>Choose Extensions → Apps Script, then Deploy → New deployment, ' +
      'type Web app, execute as Me, access Only myself. Then open this menu again.</p>';
  const page = HtmlService.createHtmlOutput('<div style="font:15px Arial,sans-serif;padding:18px;color:#1b3037">' + body + '</div>')
    .setWidth(390).setHeight(215);
  SpreadsheetApp.getUi().showModalDialog(page, 'Open Horology workspace');
}
