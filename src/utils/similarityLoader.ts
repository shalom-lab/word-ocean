interface SimilarWord { word: string; similarity: number }
const cache = new Map<number, Record<string, SimilarWord[]>>()

export async function getSimilarWordsForWord(word: string, signal: AbortSignal) {
  let hash = 0
  for (const c of word) hash = hash * 31 + c.charCodeAt(0) | 0
  const id = hash & 127
  let data = cache.get(id)
  if (!data) {
    const res = await fetch(import.meta.env.BASE_URL + 'similar/' + id + '.json', { signal })
    if (!res.ok) throw new Error('语义关联暂不可用')
    data = await res.json() as Record<string, SimilarWord[]>
    if (cache.size >= 10) cache.delete(cache.keys().next().value!)
    cache.set(id, data)
  }
  return Object.hasOwnProperty.call(data, word) ? data[word] : []
}
