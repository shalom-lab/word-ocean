import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({server:{middlewareMode:true, hmr:false},optimizeDeps:{noDiscovery:true,include:[]},configFile:false})
after(() => server.close())
const { combine, grade, pack, unpack, library } = await server.ssrLoadModule('/src/learning.ts')
const { shard, createSync } = await server.ssrLoadModule('/src/github.ts')
const card = {word:'Ocean',source:3,mean:'海洋',at:100}
const star = {...card,kind:'star',value:true,uid:'1'}
const off = {...star,word:'ocean',source:2,at:101,uid:'2',value:false}
const note = {...card,kind:'note',value:'🌊 词海',uid:'3'}
const ai = {...card,kind:'ai',value:'联想',uid:'4'}

test('cross-book merge preserves independent updates, removals and AI versions', () => {
  const rows = [...combine([off,note,ai],[star,ai,{...ai,uid:'5'}]).values()]
  const item = library(unpack(pack(rows))).get('ocean')
  assert.equal(item.star,false)
  assert.equal(item.note,note.value)
  assert.equal(item.ai.length,2)
  assert.equal(shard(' Ocean '),shard('ocean'))
  assert.equal(unpack(pack([{...ai, token:'fake'}]))[0].token,undefined)
  assert.throws(() => unpack('{"schema":"unknown","rows":[]}'))
  assert.throws(() => unpack(pack([{...ai,value:5}])))
})
test('review intervals and mastery cap', () => {
  assert.equal(grade('陌生',null,100).due,600100)
  let last
  for (const days of [7,14,28,30,30]) {
    last = {...grade('掌握',last,100),at:100}
    assert.equal(last.due,100+days*86400000)
  }
})
test('GitHub conflict retries with a fresh SHA and merges both devices', async t => {
  let sha = 'A', puts = 0
  const name = shard(card.word)
  const pulled = []
  t.mock.method(globalThis,'fetch',async (url,opts) => {
    if (url.includes('/git/ref/')) return Response.json({object:{sha}})
    if (url.includes('/learning?')) return Response.json([{name,sha}])
    if (opts.method === 'GET') return new Response(pack(sha === 'A' ? [star] : [off,ai]))
    const body = JSON.parse(opts.body)
    assert.equal(body.branch,'word-ocean-data')
    assert.equal(body.sha,sha)
    if (++puts === 1) { sha = 'B'; return new Response(null,{status:409}) }
    const decoded = unpack(Buffer.from(body.content,'base64').toString())
    assert.equal(decoded.length,3)
    assert.ok(decoded.some(row => row.value === note.value))
    assert.ok(decoded.some(row => row.value === false))
    return Response.json({content:{sha:'C'}})
  })
  const sync = createSync({repo:'example/ocean',token:'fake'})
  const run = () => sync([note], rows => pulled.push(...rows))
  await assert.rejects(run,/重新合并/)
  await run()
  assert.equal(puts,2)
  assert.ok(pulled.some(row => row.kind === 'ai'))
})
test('permission failure stops writes', async t => {
  t.mock.method(globalThis,'fetch',async () => new Response(null,{status:403}))
  await assert.rejects(createSync({repo:'example/ocean',token:'fake'})([star]),/权限/)
})
