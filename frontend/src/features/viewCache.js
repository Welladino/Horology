const views = new Map()
export const getCachedView = name => views.get(name)
export const setCachedView = (name, value) => views.set(name, value)
