// Hides: which words of a line of C++ are terms: a keyword, or
// a name from the standard library, CUDA or CUB. A comment, a string and a character literal hold
// none. A line becomes its pieces: plain text, and each term as `{ term }`.

/** The keywords of C++23 ([lex.key]) and the alternative tokens ([lex.digraph]) the course uses. */
const KEYWORDS = new Set(
  `alignas alignof and and_eq asm auto bitand bitor bool break case catch char char8_t char16_t
  char32_t class compl concept const consteval constexpr constinit const_cast continue co_await
  co_return co_yield decltype default delete do double dynamic_cast else enum explicit export extern
  false float for friend goto if inline int long mutable namespace new noexcept not not_eq nullptr
  operator or or_eq private protected public register reinterpret_cast requires return short signed
  sizeof static static_assert static_cast struct switch template this thread_local throw true try
  typedef typeid typename union unsigned using virtual void volatile wchar_t while xor xor_eq final
  override import module`.split(/\s+/)
)

/** CUDA's own names that carry no prefix of their own. */
const CUDA = new Set(['threadIdx', 'blockIdx', 'blockDim', 'gridDim', 'warpSize'])

// A comment, a string or character literal (skipped), or a word with its `::` parts.
const PIECE =
  /(\/\/.*|\/\*[\s\S]*?(?:\*\/|$(?![\s\S]))|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?)|((?<![\w:])[A-Za-z_]\w*(?:::\w+)*)/g

/**
 * Whether a word is a term: a keyword, a qualified name under std, cuda or cub, a compiler or
 * CUDA name that begins with `__`, or one of CUDA's runtime names.
 * @param {string} w
 */
export const isTerm = w =>
  KEYWORDS.has(w) ||
  CUDA.has(w) ||
  /^(?:std|cuda|cub)::/.test(w) ||
  /^__\w+/.test(w) ||
  /^(?:cuda|atomic)[A-Z]/.test(w)

/**
 * A text as its pieces, a term as `{ term }` and the rest as text, in order; joined, the pieces
 * give the text back.
 * @param {string} text
 * @returns {(string | { term: string })[]}
 */
export function piecesOf(text) {
  /** @type {(string | { term: string })[]} */
  const out = []
  let at = 0
  for (const m of text.matchAll(PIECE)) {
    const word = m[2]
    if (!word || !isTerm(word)) continue
    if (m.index > at) out.push(text.slice(at, m.index))
    out.push({ term: word })
    at = m.index + word.length
  }
  if (at < text.length) out.push(text.slice(at))
  return out
}

/**
 * A program's lines, each as its pieces; a comment may run over several lines.
 * @param {readonly string[]} lines
 */
export function linesOf(lines) {
  /** @type {(string | { term: string })[]} */
  let line = []
  const out = [line]
  for (const p of piecesOf(lines.join('\n'))) {
    if (typeof p !== 'string') {
      line.push(p)
      continue
    }
    p.split('\n').forEach((part, i) => {
      if (i) out.push((line = []))
      if (part) line.push(part)
    })
  }
  return out
}

/**
 * Every term a text uses.
 * @param {string} text
 */
export const termsIn = text =>
  new Set(piecesOf(text).flatMap(p => (typeof p === 'string' ? [] : [p.term])))
