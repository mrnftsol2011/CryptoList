const { request } = require('node:https')
const { readFileSync } = require('node:fs')
const { randomBytes } = require('node:crypto')
const assert = require('node:assert/strict')

const ca = readFileSync('keys/cert.pem')
function api(method, path, expected, data) {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: 'localhost', family: 4, ca, method, path,
      headers: { 'Content-Type': 'application/json' }
    }, res => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', part => body += part)
      res.on('end', () => {
        try {
          console.log(method, path, res.statusCode, res.headers['x-instance'])
          assert.equal(res.statusCode, expected)
          resolve(JSON.parse(body))
        } catch (error) { reject(error) }
      })
    })
    req.setTimeout(5000, () => req.destroy(Error('timeout')))
    req.on('error', reject)
    req.end(JSON.stringify(data))
  })
}

async function main() {
  const ticker = 'QA' + randomBytes(5).toString('hex').toUpperCase()
  const item = { name: 'Test', ticker, note: 'Проверка' }
  const { id } = await api('POST', '/api', 201, item)
  assert.ok(Number.isInteger(id))
  try {
    await api('POST', '/api', 409, item)
    await api('POST', '/api', 400, { ...item, ticker: '' })
    item.note = 'Обновлено'
    await api('PUT', '/api/' + id, 200, item)
    const rows = await api('GET', '/api', 200)
    assert.deepEqual(rows.find(row => row.id === id), { ...item, id })
  } finally {
    await api('DELETE', '/api/' + id, 200)
  }
  assert.ok(!(await api('GET', '/api', 200)).some(row => row.id === id))
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
