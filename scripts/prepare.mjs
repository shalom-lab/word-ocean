import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const dest = 'public/similar'
mkdirSync(dest, { recursive: true })
const data = JSON.parse(readFileSync('public/json/word_top_similar.json', 'utf8'))
const parts = Array.from({length: 128}, () => Object.create(null))
for (const [word, values] of Object.entries(data)) {
  let hash = 0
  for (const c of word) hash = hash * 31 + c.charCodeAt(0) | 0
  parts[hash & 127][word] = values
}
parts.forEach((part, i) => writeFileSync(dest + '/' + i + '.json', JSON.stringify(part)))
