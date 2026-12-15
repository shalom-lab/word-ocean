import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const shell = ['./', './manifest.json', ...readdirSync('dist/assets').map(f => './assets/' + f),
  ...readdirSync('dist/icons').map(f => './icons/' + f)]
const sw = readFileSync('public/sw.js', 'utf8')
const hash = createHash('sha256').update(sw).update(JSON.stringify(shell)).update(readFileSync('dist/index.html')).digest('hex')
writeFileSync('dist/sw.js', sw.replace('/*shell*/[]', JSON.stringify(shell)).replace('BUILD_ID', hash))
