const limitMessages: Record<string, string> = {
  deck_limit_reached: 'มีชุดการ์ดครบ 300 ชุดแล้ว ลบชุดที่ไม่ใช้ก่อนแล้วลองใหม่',
  card_limit_reached: 'ชุดนี้มีการ์ดครบ 2,000 ใบแล้ว แยกเป็นชุดใหม่ได้เลย',
  daily_card_limit: 'วันนี้สร้างการ์ดครบ 3,000 ใบแล้ว พรุ่งนี้มาต่อได้เลย',
  daily_review_limit: 'วันนี้ทบทวนครบ 5,000 ครั้งแล้ว พักสมองก่อนนะ',
  daily_quiz_limit: 'วันนี้ทำแบบทดสอบครบ 300 รอบแล้ว',
  rate_limited: 'ทำรายการนี้บ่อยเกินไป รอสักครู่แล้วลองใหม่',
}

export function describeSaveError(error: unknown, fallback: string) {
  const message = typeof error === 'object' && error && 'message' in error ? String(error.message) : ''
  const key = Object.keys(limitMessages).find((code) => message.includes(code))
  return key ? (limitMessages[key] ?? fallback) : fallback
}
