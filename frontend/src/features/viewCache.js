// The last data each page showed, kept in memory until the browser page reloads. A page shows it at once and refreshes
// behind it, so coming back never starts with an empty screen.
// Keys: list:Pipeline, list:Decisions, overview, goals, activity, knowledge, documents, entities, pages, folders, agents, mcp, setup.
const views = new Map()
export const getCachedView = name => views.get(name)
export const setCachedView = (name, value) => views.set(name, value)
export const dropCachedView = name => views.delete(name)
