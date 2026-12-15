export const books = ['初中', '高中', 'CET-4', 'CET-6', '考研', '托福', 'SAT']
export const levels = ['陌生', '模糊', '认识', '掌握'] as const
export type Level = typeof levels[number]
export type Card = { word: string; mean: string; source: number }
export type Change =
  | { kind: 'star'; value: boolean }
  | { kind: 'book'; name: string; value: boolean }
  | { kind: 'note' | 'ai'; value: string }
  | { kind: 'review'; value: Level; due: number }
export type Entry = Card & Change & { at: number; uid: string }
export type Item = Card & {
  at: number; star: boolean; groups: string[]; note: string; ai: Entry[]
  review?: Entry & { kind: 'review' }
}
export const normalize = (word: string) => word.trim().toLowerCase()

// Each membership and editable field has a separate clock. Reviews and AI responses are immutable.
export function key(e: Entry) {
  return JSON.stringify([normalize(e.word), e.kind, e.kind === 'book' ? e.name :
    e.kind === 'ai' || e.kind === 'review' ? e.uid : ''])
}
export const newer = (a: Entry, b?: Entry) => !b || a.at > b.at || (a.at === b.at && a.uid > b.uid)

export function combine(...lists: Entry[][]) {
  const result = new Map<string, Entry>()
  for (const list of lists) for (const row of list) {
    const id = key(row)
    if (newer(row, result.get(id))) result.set(id, row)
  }
  return result
}

export function pack(rows: Entry[]) {
  return JSON.stringify({ schema: 'word-ocean/1', rows }, null, 1)
}
const time = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v < 8640000000000000
export function unpack(raw: string): Entry[] {
  const data = JSON.parse(raw)
  const invalid = new Error('文件格式不兼容，已停止合并以保护原有数据')
  if (data?.schema !== 'word-ocean/1' || !Array.isArray(data.rows)) throw invalid
  return data.rows.map((row: Entry) => {
    if (!row || typeof row.word !== 'string' || !row.word.trim() || typeof row.mean !== 'string' ||
      !Number.isInteger(row.source) || !books[row.source] || !time(row.at) ||
      typeof row.uid !== 'string' || !row.uid) throw invalid
    const { word, mean, source, at, uid, kind, value } = row
    const base = { word, mean, source, at, uid }
    if (kind === 'book' && typeof row.name === 'string' && row.name.trim() && typeof value === 'boolean')
      return { ...base, kind, value, name: row.name }
    if (kind === 'star' && typeof value === 'boolean') return { ...base, kind, value }
    if ((kind === 'note' || kind === 'ai') && typeof value === 'string') return { ...base, kind, value }
    if (kind === 'review' && levels.includes(value) && time(row.due)) return { ...base, kind, value, due: row.due }
    throw invalid
  })
}

export function library(rows: Entry[]) {
  const items = new Map<string, Item>()
  for (const row of rows.slice().sort((a,b) => b.at - a.at || (a.uid === b.uid ? 0 : a.uid < b.uid ? 1 : -1))) {
    const id = normalize(row.word)
    const { word, mean, source, at } = row
    const item: Item = items.get(id) ?? { word, mean, source, at, star: false, groups: [], note: '', ai: [] }
    if (row.kind === 'star') item.star = row.value
    if (row.kind === 'book' && row.value) item.groups.push(row.name)
    if (row.kind === 'note') item.note = row.value
    if (row.kind === 'ai') item.ai.push(row)
    if (row.kind === 'review' && !item.review) item.review = row
    items.set(id, item)
  }
  return items
}
export function grade(value: Level, last?: Item['review'], now = Date.now()): Change {
  const day = 86400000
  const mastered = last?.value === '掌握' ? Math.min(30, (last.due - last.at) / day * 2) : 7
  return { kind: 'review', value, due: now + [600000, day, 3*day, mastered*day][levels.indexOf(value)] }
}
