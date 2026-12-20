import { z } from 'zod'

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 72
export const DISPLAY_NAME_MAX_LENGTH = 40

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('อีเมลไม่ถูกต้อง'))

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `รหัสผ่านต้องยาวอย่างน้อย ${PASSWORD_MIN_LENGTH} ตัว`)
  .max(PASSWORD_MAX_LENGTH, `รหัสผ่านยาวได้ไม่เกิน ${PASSWORD_MAX_LENGTH} ตัว`)
  .regex(/[A-Za-z]/, 'รหัสผ่านต้องมีตัวอักษรภาษาอังกฤษอย่างน้อย 1 ตัว')
  .regex(/[0-9]/, 'รหัสผ่านต้องมีตัวเลขอย่างน้อย 1 ตัว')

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'ใส่ชื่อที่เพื่อนจะเห็น')
  .max(DISPLAY_NAME_MAX_LENGTH, `ชื่อยาวได้ไม่เกิน ${DISPLAY_NAME_MAX_LENGTH} ตัว`)

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'ใส่รหัสผ่าน'),
})

export const signupSchema = z.object({
  displayName: displayNameSchema,
  email: emailSchema,
  password: passwordSchema,
})

export const emailOnlySchema = z.object({
  email: emailSchema,
})

export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((value) => value.password === value.confirm, {
    message: 'รหัสผ่านสองช่องไม่ตรงกัน',
    path: ['confirm'],
  })

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง'
}
