const test = require('node:test')
const assert = require('node:assert/strict')
const valid = require('./ticker')
test('uppercase ticker', () => assert.equal(valid('BTC'), true))
test('invalid ticker', () => {
  for (const value of ['', 'x y', 'TOO_LONG', 'A'.repeat(13)]) assert.equal(valid(value), false)
})
test('ticker length boundary', () => assert.equal(valid('A'.repeat(12)), true))
test('digits in tickers', () => assert.equal(valid('1INCH'), true))
