import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isTerm, linesOf, piecesOf, termsIn } from './terms.logic.js'

test("keywords and std, cuda and CUDA names are terms; the program's own names are not", () => {
  for (const w of [
    'int',
    'constexpr',
    'std::vector',
    'std::ranges::sort',
    'cuda::std::span',
    'cub::BlockReduce',
    '__global__',
    'threadIdx',
    'cudaMalloc',
    'atomicAdd'
  ])
    assert.ok(isTerm(w), w)
  for (const w of ['total', 'count', 'main', 'values', 'std', 'cudaish']) assert.ok(!isTerm(w), w)
})

test("a line's pieces join back to the line; comments and literals hold no term", () => {
  const line = '    std::vector<int> v {1}; // int here is no term "for" \'x\''
  const p = piecesOf(line)
  assert.equal(p.map(x => (typeof x === 'string' ? x : x.term)).join(''), line)
  assert.deepEqual([...termsIn(line)], ['std::vector', 'int'])
  assert.deepEqual([...termsIn('auto s {"new int"};')], ['auto'])
  assert.deepEqual([...termsIn('x.size(); y::int_t; std::string::npos')], ['std::string::npos'])
})

test('a block comment over several lines hides its words on each line; lines keep their count', () => {
  const lines = ['/* for', 'while */ int x;', '', 'return x;']
  const out = linesOf(lines)
  assert.equal(out.length, 4)
  assert.deepEqual(
    out.map(l => l.filter(p => typeof p !== 'string').map(p => p.term)),
    [[], ['int'], [], ['return']]
  )
  assert.deepEqual(
    out.map(l => l.map(p => (typeof p === 'string' ? p : p.term)).join('')),
    lines
  )
})
