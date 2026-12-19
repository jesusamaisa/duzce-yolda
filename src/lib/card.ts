export interface Card { name: string; no: string; color: number }
export const CARD_LEN = 11

/** 01234567890 → 01234-56789-0 (kartın üzerindeki yazım) */
export const formatCard = (s: string) => {
  const d = s.replace(/\D/g, '').slice(0, CARD_LEN)
  return [d.slice(0, 5), d.slice(5, 10), d.slice(10)].filter(Boolean).join('-')
}

/** Hata metni ya da boş. Yanlışlıkla yazılan banka kartı numarası kaydedilmez. */
export function checkCard(input: string, have: Card[]): string {
  const d = input.replace(/\D/g, '')
  if (d.length >= 13) return 'Bu bir banka kartı numarasına benziyor. Yalnızca Kentkart numaranı yaz.'
  if (d.length !== CARD_LEN) return `Kentkart numarası ${CARD_LEN} haneli; ${d.length} hane yazdın.`
  if (have.some((c) => c.no === d)) return 'Bu kart zaten ekli.'
  return ''
}
