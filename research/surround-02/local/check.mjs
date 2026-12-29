// Run against the local host. Genuine model requests require --live.
import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:43863'
const post = (turn, origin = base) => fetch(base + '/answer', {
  method:'POST', headers:{origin,'content-type':'application/json'}, body:JSON.stringify(turn)
})
const question = 'Given these venue scores, which is ahead and by how many points?'
const turn = {question,context:'Old Mill 80, Harbour Hall 60',history:[]}
const earlier = {question:'Which leads?',answer:'Old Mill.'}
for (const path of ['/', '/?local=1', '/app.mjs']) assert.equal((await fetch(base + path)).status, 200)
for (const path of ['/answer','/Answer.swift','/serve.mjs','/..%2fprivate']) assert.equal((await fetch(base + path)).status,404)
assert.equal((await post(turn,'https://example.invalid')).status,403)
for (const history of [undefined, ['text'], [{...earlier, chat:'other'}], Array(7).fill(earlier),
  [{...earlier, answer:'x'.repeat(501)}], Array(6).fill({question:'q', answer:'x'.repeat(450)})])
  assert.equal((await post({...turn, history})).status,400)
assert.equal((await post({...turn, question:' '})).status,400)
assert.equal((await post({...turn, context:'x'.repeat(33000)})).status,413)
console.log('Host routing, cross-origin, field and size checks passed')
if (process.argv.includes('--live')) {
  for (const context of [turn.context,'Old Mill 60, Harbour Hall 80']) {
    const response = await post({...turn,context})
    const reply = await response.json()
    assert.equal(response.status, 200, JSON.stringify(reply))
    assert.equal(reply.model, 'Apple SystemLanguageModel.default')
    assert.ok(reply.answer.trim())
    console.log({context,...reply})
  }
}
