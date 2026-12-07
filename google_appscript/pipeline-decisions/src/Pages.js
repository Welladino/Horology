/* Pages page. Lists the private pages agents have published, from the Pages tab of the
 * Document Index. Each row is written by the skill that publishes, after a verified deploy. */
const PAGES_COLUMNS = ['Pipeline ID', 'Document ID', 'Title', 'Description', 'URL', 'Published', 'Run ID'];

function pagesRows_(values) {
  const headers = (values[0] || []).map(h => String(h).trim());
  const missing = ['Title', 'URL'].filter(h => !headers.includes(h));
  if (missing.length) return {pages: [], warning: 'The Pages tab is missing ' + missing.join(' and ') + '.'};
  const at = name => headers.indexOf(name);
  const cell = (row, name) => at(name) < 0 ? '' : String(row[at(name)] == null ? '' : row[at(name)]).trim();
  const pages = values.slice(1).map((row, i) => ({
    row: i + 2, pipelineId: cell(row, 'Pipeline ID'), documentId: cell(row, 'Document ID'), title: cell(row, 'Title'),
    description: cell(row, 'Description'), url: cell(row, 'URL'), published: cell(row, 'Published'), runId: cell(row, 'Run ID')
  })).filter(page => page.title || page.url);
  // Only https links are shown as links; anything else is listed without one.
  pages.forEach(page => { if (!/^https:\/\/[^\s]+$/i.test(page.url)) page.url = ''; });
  return {pages: pages};
}

function getPublishedPages(request) {
  return cachedList('publishedPages', !!(request && request.fresh), () => {
    const ids = knowledgeRegisterIds();
    if (!ids.DOCUMENTS_ID) return {pages: [], warnings: ['No Document Index row on the Registers tab.']};
    const tab = openBook(ids.DOCUMENTS_ID).getSheetByName('Pages');
    if (!tab) return {pages: [], warnings: ['The Document Index has no Pages tab yet. It appears when an agent publishes its first page.']};
    const result = pagesRows_(tab.getDataRange().getDisplayValues());
    return {pages: result.pages, warnings: result.warning ? [result.warning] : []};
  });
}
