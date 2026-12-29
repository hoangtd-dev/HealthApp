const SYNONYMS: Record<string, string[]> = {
  'cá': ['nước mắm'],
  'hải sản': ['cá', 'tôm', 'cua', 'ghẹ', 'mực', 'bạch tuộc', 'nghêu', 'sò', 'ốc', 'hàu', 'nước mắm', 'mắm tôm'],
  'tôm': ['mắm tôm', 'tép'],
  'đậu phộng': ['lạc'],
  'lạc': ['đậu phộng'],
  'sữa': ['phô mai', 'phô-mai', 'bơ lạt', 'kem tươi'],
  'đậu nành': ['đậu phụ', 'đậu hũ', 'tàu hũ', 'nước tương', 'xì dầu'],
  'gluten': ['bánh mì', 'mì', 'lúa mì', 'bột mì'],
  'thịt bò': ['bò'],
  'thịt heo': ['heo', 'lợn', 'thịt lợn'],
}

const normalize = (s: string) => s.normalize('NFC').toLowerCase().trim()
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Tìm từ nguyên vẹn, giữ nguyên dấu tiếng Việt: 'cá' không khớp 'cà chua'. */
export function containsTerm(text: string, term: string) {
  const t = normalize(term)
  if (!t) return false
  return new RegExp(`(?<![\\p{L}\\p{M}])${escape(t)}(?![\\p{L}\\p{M}])`, 'u').test(normalize(text))
}

/** Trả về món cần tránh đầu tiên xuất hiện trong văn bản, hoặc null. */
export function findBlocked(text: string, avoid: string[]): string | null {
  for (const item of avoid) {
    const key = normalize(item)
    const terms = [key, ...(SYNONYMS[key] ?? [])]
    if (key.startsWith('hải sản') || key.startsWith('cá ')) terms.push(...SYNONYMS['hải sản'])
    if (terms.some((t) => containsTerm(text, t))) return item
  }
  return null
}
