import { dictionaryResponse } from './cacheManager'
import type { WordData } from '../types'
import { books } from '../learning'

export async function loadDictionary(source: number): Promise<WordData[]> {
  const file = (source + 1) + '-' + books[source].replace('-', '') + '-顺序.json'
  const response = await dictionaryResponse(import.meta.env.BASE_URL + 'json/' + file)
  if (!response.ok) throw new Error('无法打开词库')
  const words = await response.json()
  if (!Array.isArray(words) || !words.length) throw new Error('词库格式错误')
  return words
}

export function formatWordMeaning(word: WordData): string {
  return word.translations?.map(t => t.translation.trim()).join(' / ') || '未知'
}
