const messagesByCode: Record<string, string> = {
  invalid_credentials: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  email_not_confirmed: 'ยังไม่ได้ยืนยันอีเมล เปิดลิงก์ในอีเมลที่ส่งไปก่อน',
  user_already_exists: 'อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบแทน',
  email_exists: 'อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบแทน',
  weak_password: 'รหัสผ่านเดาง่ายเกินไป ลองตั้งให้ยาวและซับซ้อนขึ้น',
  same_password: 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม',
  over_email_send_rate_limit: 'ส่งอีเมลถี่เกินไป รอสักครู่แล้วลองใหม่',
  over_request_rate_limit: 'ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่',
  captcha_failed: 'ตรวจสอบว่าไม่ใช่บอทไม่ผ่าน ลองใหม่อีกครั้ง',
  otp_expired: 'ลิงก์หมดอายุแล้ว ขอลิงก์ใหม่อีกครั้ง',
  session_not_found: 'หมดเวลาเข้าสู่ระบบ เข้าสู่ระบบใหม่อีกครั้ง',
  signup_disabled: 'ตอนนี้ปิดรับสมัครชั่วคราว',
  email_address_invalid: 'อีเมลนี้ใช้สมัครไม่ได้',
  user_banned: 'บัญชีนี้ถูกระงับการใช้งาน ติดต่อผู้ดูแล SnapCard',
  access_denied: 'ยกเลิกการเข้าสู่ระบบแล้ว ลองใหม่ได้เลย',
}

const fallbackMessage = 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง'

export function translateAuthError(error: unknown): string {
  if (error && typeof error === 'object') {
    const code = 'code' in error && typeof error.code === 'string' ? error.code : null
    if (code && messagesByCode[code]) return messagesByCode[code]
    const status = 'status' in error && typeof error.status === 'number' ? error.status : null
    if (status === 429) return messagesByCode.over_request_rate_limit ?? fallbackMessage
  }
  return fallbackMessage
}
