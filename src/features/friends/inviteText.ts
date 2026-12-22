import type { AcceptResult, FriendRequestResult, InviteProblem, ShareRole } from './friendsApi'

export const INVITE_TOKEN_PATTERN = /^[0-9a-f]{64}$/

export function inviteUrl(token: string, origin = window.location.origin) {
  return `${origin}/i/${token}`
}

export function isInviteToken(value: string | undefined): value is string {
  return typeof value === 'string' && INVITE_TOKEN_PATTERN.test(value)
}

export const roleText: Record<ShareRole, { label: string; detail: string }> = {
  viewer: { label: 'ดูอย่างเดียว', detail: 'ทบทวนและทำแบบทดสอบได้ แต่แก้หรือคัดลอกไม่ได้' },
  copier: { label: 'คัดลอกได้', detail: 'ทบทวนได้ และคัดลอกไปเป็นชุดของตัวเองเพื่อแก้ไขต่อ' },
  editor: { label: 'แก้ไขร่วมกัน', detail: 'เพิ่ม แก้ และลบการ์ดในชุดนี้ได้ แต่ลบทั้งชุดไม่ได้' },
}

export const friendRequestText: Record<FriendRequestResult, string> = {
  requested: 'ส่งคำขอเป็นเพื่อนแล้ว รอเพื่อนตอบรับนะ',
  pending: 'ส่งคำขอไปแล้ว กำลังรอเพื่อนตอบรับ',
  accepted: 'เป็นเพื่อนกันแล้ว! เพื่อนคนนี้เคยส่งคำขอมาหาคุณก่อน',
  already_friends: 'เป็นเพื่อนกันอยู่แล้ว',
  self: 'นี่คือรหัสของคุณเอง ลองใส่รหัสของเพื่อนนะ',
  not_found: 'ไม่พบรหัสเพื่อนนี้ ตรวจตัวอักษรอีกครั้ง',
  rate_limited: 'วันนี้ส่งคำขอครบจำนวนแล้ว ลองใหม่พรุ่งนี้',
}

export const inviteProblemText: Record<InviteProblem, string> = {
  not_found: 'ไม่พบลิงก์นี้ ลิงก์อาจพิมพ์ผิด หรือถูกลบไปแล้ว',
  revoked: 'เจ้าของยกเลิกลิงก์นี้แล้ว ขอลิงก์ใหม่จากคนที่ส่งมานะ',
  expired: 'ลิงก์นี้หมดอายุแล้ว ขอลิงก์ใหม่จากคนที่ส่งมานะ',
  used_up: 'ลิงก์นี้ถูกใช้ครบจำนวนแล้ว',
  friends_only: 'ลิงก์นี้เปิดได้เฉพาะเพื่อนของเจ้าของชุด ขอให้เขาสร้างลิงก์ใหม่แบบทุกคนเปิดได้ หรือเพิ่มเพื่อนกันก่อน',
}

export function acceptResultText(result: AcceptResult['result']) {
  if (result === 'joined') return 'เรียบร้อย!'
  if (result === 'already_member') return 'คุณมีสิทธิ์ในชุดนี้อยู่แล้ว'
  if (result === 'own_invite') return 'นี่คือลิงก์ของคุณเอง ส่งให้คนอื่นเปิดได้เลย'
  if (result === 'rate_limited') return 'เปิดลิงก์บ่อยเกินไป รอสักครู่แล้วลองใหม่'
  return inviteProblemText[result]
}

export function formatExpiry(iso: string, now = new Date()) {
  const ms = new Date(iso).getTime() - now.getTime()
  if (ms <= 0) return 'หมดอายุแล้ว'
  const hours = Math.round(ms / 3_600_000)
  if (hours < 1) return 'หมดอายุในไม่ถึงชั่วโมง'
  if (hours < 48) return `หมดอายุใน ${hours} ชั่วโมง`
  return `หมดอายุใน ${Math.round(hours / 24)} วัน`
}
