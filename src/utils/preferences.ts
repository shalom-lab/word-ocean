// Reading a dictionary must keep working when the browser blocks site storage.
export function preference(name: string) {
  try { return localStorage.getItem(name) }
  catch { return null }
}
export function remember(name: string, value: string) {
  try { localStorage.setItem(name, value) }
  catch { /* Nonessential preferences can remain in React state for this visit. */ }
}
