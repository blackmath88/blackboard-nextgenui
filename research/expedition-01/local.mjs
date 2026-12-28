// A single stateless question read from standard input. No files, credentials or network.
import { compare, reverse, valid, reply, permitted } from './site/contract.js'
export function respond(request) {
  if (
    !request ||
    typeof request.question !== 'string' ||
    !request.question.trim() ||
    request.question.length > 240 ||
    !Number.isSafeInteger(request.revision) ||
    request.revision < 0 ||
    Object.keys(request).some((k) => !['question', 'revision', 'comparison'].includes(k))
  )
    throw Error('Invalid packet')
  const { question, revision, comparison } = request
  if (comparison !== undefined && !valid(comparison)) throw Error('Invalid fixture')
  const response = reply(question, { revision, comparison })
  if (!permitted(response, revision)) throw Error('Invalid reply')
  return {
    ...response,
    ...(comparison && response.action !== 'say' ? { summary: compare(comparison) } : {}),
    ...(response.action === 'preview' ? { choices: reverse(comparison) } : {}),
  }
}
if (import.meta.main) {
  try {
    let input = ''
    for await (const chunk of process.stdin.setEncoding('utf8')) {
      input += chunk
      if (input.length > 2000) throw Error('Oversize packet')
    }
    console.log(JSON.stringify(respond(JSON.parse(input))))
  } catch {
    console.error('Expected a bounded JSON question, revision and optional synthetic comparison on stdin.')
    process.exitCode = 2
  }
}
