const https = require('node:https')
const http = require('node:http')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const ca = fs.readFileSync('keys/cert.pem')
const password = fs.readFileSync('.env','utf8').match(/^ADMIN_PASSWORD=(\S+)/m)[1]
const compose = (...args) => execFileSync('docker',['compose', ...args],{encoding:'utf8'})

function get(path, options = {}) {
  return new Promise((resolve,reject) => {
    const transport = options.port === 80 ? http : https
    const req = transport.get({hostname:'127.0.0.1', headers:{Host:'localhost'},
      ca, path, ...options}, res => {
      let body = ''
      res.on('data', chunk => body += chunk)
      res.on('end', () => resolve({status:res.statusCode,body,headers:res.headers}))
    })
    req.setTimeout(6000,()=>req.destroy(Error('timeout')))
    req.on('error',reject)
  })
}
async function check(path, status, options, text) {
  const r = await get(path,options)
  assert.equal(r.status,status)
  if (text) assert.ok(r.body.includes(text))
  console.log(options?.headers?.Host || 'localhost',path,status,r.headers['x-instance'] || text || '')
  return r
}
async function main() {
  console.log(compose('ps'))
  compose('exec','-T','front','nginx','-t')
  const redirect = await check('/docs/',301,{port:80})
  assert.equal(redirect.headers.location,'https://localhost/docs/')
  console.log(redirect.headers.location)
  await check('/',200,{},'CryptoList')
  await check('/docs/',200,{},'CryptoList API')
  await check('/admin',401)
  await check('/admin/',200,{auth:'admin:'+password},'CryptoList admin')
  await check('/',200,{headers:{Host:'info.localhost'},servername:'info.localhost'},'Coin Glossary')
  await check('/',404,{servername:'localhost',headers:{Host:'unknown.test'}})
  await check('/missing',404,{},'404 · CryptoList')
  const ids = new Set()
  for(let i=0;i<4;i++) ids.add((await check('/api',200)).headers['x-instance'])
  assert.deepEqual(ids,new Set(['A','B']))
  try {
    compose('stop','a')
    console.log('A stopped')
    for(let i=0;i<4;i++) assert.equal((await check('/api',200)).headers['x-instance'],'B')
  } finally {
    compose('start','a')
  }
  const responses = await Promise.all(Array.from({length:32},()=>get('/api')))
  const counts = responses.reduce((acc,r)=>{acc[r.status]=(acc[r.status]||0)+1;return acc},{})
  console.log('32 requests:',counts)
  assert.ok(counts[429])
}
main().catch(err=>{console.error(err.message);process.exitCode=1})
