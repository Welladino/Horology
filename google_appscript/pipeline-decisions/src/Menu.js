/* The workbook keeps one entry point into the workspace, which runs on the Horology site.
 * Opening it from the sheet also records which workbook this script belongs to (see Config.js). */

function onOpen() {
  SpreadsheetApp.getUi().createAddonMenu()
    .addItem('Open Horology workspace', 'openHorologyWorkspace')
    .addToUi();
}

function openHorologyWorkspace() {
  configPipelineId_();
  const deployed = /\/exec$/.test(configWebAppUrl_());
  const body = deployed
    ? '<p>Review decisions, Pipeline items and folders in the Horology workspace. The first time on a device, ' +
      'choose Sign in with Google there.</p>' +
      '<p><a href="' + bridgeEsc_(bridgeSiteLink_()) + '" target="_blank" rel="noopener noreferrer" style="display:inline-block;' +
      'padding:11px 16px;background:#151819;color:white;border-radius:8px;text-decoration:none">Open workspace ↗</a></p>'
    : '<p>The workspace is not deployed yet.</p><p>Choose Extensions → Apps Script, then Deploy → New deployment, ' +
      'type Web app, execute as Me, access Anyone. Then open this menu again.</p>';
  const page = HtmlService.createHtmlOutput('<div style="font:15px Arial,sans-serif;padding:18px;color:#1b3037">' + body + '</div>')
    .setWidth(390).setHeight(230);
  SpreadsheetApp.getUi().showModalDialog(page, 'Open Horology workspace');
}
