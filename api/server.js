const http = require('node:http')
const { Pool } = require('pg')
const db = new Pool({ max: 6, connectionTimeoutMillis: 2000 })
db.on('error', err => console.error(err.message))

http.createServer(async (req, res) => {
  function reply(code, data) {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Instance': process.env.INSTANCE || 'local',
      'Cache-Control': 'no-store'
    })
    res.end(JSON.stringify(data))
  }

  try {
    if (req.url === '/health') {
      await db.query('SELECT 1 FROM coins LIMIT 1')
      return reply(200, { ok: true })
    }
    const match = req.url.match(/^\/api(?:\/(\d{1,9}))?$/)
    if (!match) return reply(404, {})
    const id = match[1]
    if (!id && req.method === 'GET') {
      const rows = await db.query('SELECT * FROM coins ORDER BY id DESC')
      return reply(200, rows.rows)
    }
    if (id && req.method === 'DELETE') {
      const result = await db.query('DELETE FROM coins WHERE id=$1', [id])
      return reply(result.rowCount ? 200 : 404, {})
    }
    if (req.method !== (id ? 'PUT' : 'POST')) return reply(405, {})
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      if (body.length > 4096) return reply(413, {})
    }
    const data = JSON.parse(body)
    const clean = value => typeof value === 'string' ? value.trim() : ''
    const name = clean(data?.name)
    const ticker = clean(data?.ticker).toUpperCase()
    const note = clean(data?.note)
    if (!name || name.length > 60 || !require('./ticker')(ticker) ||
        note.length > 240 || (name + note).includes('\0')) return reply(400, {})
    const values = [name, ticker, note]
    const result = id
      ? await db.query('UPDATE coins SET name=$1,ticker=$2,note=$3 WHERE id=$4 RETURNING *', [...values, id])
      : await db.query('INSERT INTO coins(name,ticker,note) VALUES($1,$2,$3) RETURNING *', values)
    if (!result.rowCount) return reply(404, {})
    reply(id ? 200 : 201, result.rows[0])
  } catch (error) {
    if (error instanceof SyntaxError) return reply(400, {})
    if (error.code === '23505') return reply(409, {})
    console.error(error.message)
    reply(503, {})
  }
}).listen(Number(process.env.PORT || 3000))
