# SnapCard

เว็บแอปเปลี่ยนรูปโน้ตเป็นแฟลชการ์ด ทบทวนตามรอบ และแชร์ชุดการ์ดกับเพื่อน

ใช้งานจริงที่ https://snap-roan-eight.vercel.app (Vercel deploy ให้ทุกครั้งที่ push ขึ้น `main`)

| ส่วน           | ทำอะไรได้                                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| แดชบอร์ด       | การ์ดที่ถึงรอบ, เป้าหมายรายวันที่ปรับได้, วันติดกัน, ตารางกิจกรรม 12 สัปดาห์, รอบทบทวน 7 วันข้างหน้า, การ์ดที่พลาดบ่อย                                    |
| หน้าเปิด + วิธีใช้ | หน้าเปิดแบบแจกไพ่เล่นครั้งแรกครั้งเดียว, วิธีใช้ 5 ขั้นสำหรับบัญชีใหม่, เปิดดูซ้ำได้ที่หน้าบัญชี                                                              |
| เข้าสู่ระบบ      | อีเมล + รหัสผ่าน, Google, ลิงก์ทางอีเมล, ลืมรหัสผ่าน                                                                                        |
| สแกน          | อ่านรูป (ไทย + อังกฤษ) บนเครื่องด้วย Tesseract.js แยกหน้า–หลังอัตโนมัติ ใบที่ไม่แน่ใจจะถูกทำเครื่องหมาย แก้และสลับได้ก่อนบันทึก                            |
| ทบทวน         | นัดรอบด้วย FSRS, ปุ่มลัด Space / 1–4 / S, อ่านออกเสียง, สถิติวันนี้และวันติดกัน                                                                   |
| แบบทดสอบ      | เลือกตอบ, จับคู่, จริง/เท็จ, พิมพ์ตอบ (ยอมให้สะกดผิดเล็กน้อย)                                                                                  |
| เพื่อน          | รหัสเพื่อน, ลิงก์ + QR ชวนเพื่อน, ตอบรับ / ปฏิเสธ / เลิกเป็นเพื่อน / บล็อก                                                                       |
| แชร์ชุดการ์ด     | ลิงก์ 3 ระดับ (ดูอย่างเดียว / คัดลอกได้ / แก้ไขร่วมกัน), ไม่ต้องเป็นเพื่อนกันก็เปิดได้ (เลือกจำกัดเฉพาะเพื่อนได้), วันหมดอายุ, จำนวนครั้ง, ยกเลิกลิงก์, จัดการสมาชิก |
| ข้อมูลส่วนตัว     | ดาวน์โหลดข้อมูลทั้งหมดเป็น JSON, ลบบัญชีถาวร (ต้องเข้าสู่ระบบใหม่ภายใน 15 นาที)                                                                  |

## เริ่มใช้งานบนเครื่อง

ต้องมี Node.js 22 ขึ้นไป

```powershell
cd snapcard
git init
npm install
copy .env.example .env.local
npm run dev
```

เปิด http://localhost:5173 ถ้ายังไม่ได้ใส่ค่า Supabase หน้าเว็บจะขึ้นแถบเตือนสีเหลือง แต่หน้าอื่นใช้ได้ตามปกติ

## ตั้งค่า Supabase

1. สร้างโปรเจกต์ที่ [supabase.com](https://supabase.com)
2. ไปที่ Project Settings > API Keys คัดลอก Project URL และ publishable key
3. ใส่ใน `.env.local`

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

ห้ามใส่ `service_role` / secret key ในไฟล์นี้หรือในโค้ดหน้าเว็บเด็ดขาด key นั้นใช้ได้เฉพาะใน Edge Function

## ระบบแยกหน้า–หลังทำงานอย่างไร

1. `layoutText.ts` ดูตำแหน่งคำในรูป ถ้าเป็นตาราง 2 คอลัมน์จะจับคู่แต่ละแถวให้
2. `detectSides.ts` หาวิธีแยกตามลำดับ: ถาม/ตอบ → เครื่องหมายคั่น → คือ/หมายถึง/เรียกว่า → สองภาษา → ย่อหน้า → บรรทัดสลับกัน
3. ให้คะแนนทั้งชุดว่าฝั่งไหนเป็นด้านหน้า (คำถาม, คำศัพท์, ภาษาอังกฤษ, ข้อความที่สั้นกว่า) แล้วสลับให้ตรงกัน ใบที่ขัดกับทั้งชุดจะขึ้น “ลองเช็ก”

## ฐานข้อมูล

ไฟล์ SQL อยู่ใน `supabase/migrations/` และถูกนำไปใช้กับโปรเจกต์ Supabase แล้ว

| ตาราง                    | เก็บอะไร                                  | ใครเข้าถึงได้                      |
| ------------------------ | ---------------------------------------- | ------------------------------- |
| `profiles`               | ชื่อ, รหัสเพื่อน, เป้าหมายรายวัน, ดูวิธีใช้แล้วหรือยัง | เจ้าของเท่านั้น (เพื่อนเห็นชื่อผ่าน RPC)  |
| `decks`, `cards`         | ชุดการ์ดและการ์ด                            | เจ้าของ + สมาชิกตามสิทธิ์            |
| `deck_members`           | ใครได้สิทธิ์อะไรในชุดไหน                      | เพิ่มได้ผ่านลิงก์เชิญเท่านั้น             |
| `reviews`, `review_logs` | รอบทบทวน FSRS                            | ของตัวเองเท่านั้น ย้อนเวลาไม่ได้       |
| `quiz_results`           | คะแนนแบบทดสอบ                            | ของตัวเองเท่านั้น                   |
| `friendships`            | เพื่อน / คำขอ / บล็อก                       | สองคนที่เกี่ยวข้อง แก้ได้ผ่าน RPC เท่านั้น |
| `invites`                | ลิงก์เชิญ (เก็บแค่ SHA-256 ของ token)         | ผู้สร้าง อ่าน hash ไม่ได้             |
| `rate_events`            | นับจำนวนครั้งเพื่อจำกัดการใช้                   | ไม่มีใครอ่านได้ตรงๆ                 |

ขีดจำกัด: 300 ชุดต่อคน, 2,000 การ์ดต่อชุด, การ์ดใหม่ 3,000 ใบ/วัน, ทบทวน 5,000 ครั้ง/วัน, แบบทดสอบ 300 รอบ/วัน, ส่งคำขอเพื่อน 30 ครั้ง/วัน, สร้างลิงก์ 20 ลิงก์/วัน, เปิดลิงก์ 60 ครั้ง/ชั่วโมง

ทดสอบ RLS: เปิด SQL Editor ใน Supabase แล้วรันไฟล์ใน `supabase/tests/` ทีละไฟล์ ผลจะขึ้นเป็น error ชื่อ `REPORT (rolled back)` ซึ่งเป็นเรื่องปกติ ข้อมูลทดสอบถูกยกเลิกทุกครั้ง ถ้ามีคำว่า `BAD` แปลว่ามีช่องโหว่

## กันบอทด้วย Turnstile (ทำก่อนเปิดให้เพื่อนใช้)

1. สร้าง widget ที่ Cloudflare dashboard > Turnstile ใส่โดเมน `localhost` และโดเมนจริง
2. ใส่ site key ใน `.env.local` ที่ `VITE_TURNSTILE_SITE_KEY=`
3. ใน Supabase เปิด CAPTCHA protection เลือก Turnstile แล้วใส่ secret key

ต้องทำข้อ 2 ก่อนข้อ 3 เสมอ ถ้าเปิดใน Supabase แต่หน้าเว็บยังไม่มี site key จะ login ไม่ได้

## คำสั่ง

| คำสั่ง                     | ทำอะไร                                        |
| ------------------------ | --------------------------------------------- |
| `npm run dev`            | เปิดเว็บสำหรับพัฒนา                               |
| `npm run build`          | ตรวจ type แล้ว build ไปที่ `dist/`               |
| `npm run check`          | ตรวจทุกอย่าง: type, lint, format, comment, test |
| `npm run test`           | รัน test ด้วย Vitest                            |
| `npm run format`         | จัดรูปแบบโค้ดด้วย Prettier                        |
| `npm run check:comments` | หา comment ในโค้ด (โปรเจกต์นี้ไม่ใช้ comment)       |

ทุกครั้งที่ `git commit` husky จะรัน lint-staged (oxlint, Prettier, ตรวจ comment) และตรวจ type ให้อัตโนมัติ

## โครงสร้าง

```
src/
  app/          router, layout, เมนู
  components/   Logo, Icon
  features/     dashboard, onboarding, auth, scan, decks, study, quiz, friends, share, account
  lib/          supabase, env, image, preferences, queryClient, dbErrors
  styles/       tokens.css (clamp / calc), base.css
supabase/
  migrations/   ตาราง, RLS, RPC
  tests/        สคริปต์ทดสอบ RLS
scripts/        check-no-comments.mjs, copy-tesseract-assets.mjs
vercel.json     security headers + rewrite สำหรับ SPA
```

## กติกาโค้ด

- ไม่มี comment ในโค้ด ใช้ชื่อตัวแปรและฟังก์ชันที่บอกหน้าที่แทน
- TypeScript แบบ `strict` และ `noUncheckedIndexedAccess`
- ค่าตัวเลขสำคัญตั้งชื่อเป็นค่าคงที่ เช่น `MAX_IMAGE_BYTES`
- สี ระยะ และขนาดตัวอักษรใช้ตัวแปรใน `src/styles/tokens.css` เท่านั้น

## Deploy บน Vercel

นำเข้า repo บน Vercel แล้วใส่ environment variables สองตัวเดียวกับ `.env.local`
CSP ใน `vercel.json` ล็อกไว้ที่โดเมน Supabase ของโปรเจกต์นี้แล้ว ถ้าย้ายโปรเจกต์ต้องแก้ตรงนั้นด้วย

## ก่อนเปิดให้คนอื่นใช้จริง

1. Supabase > Authentication > Emails: ตั้ง Custom SMTP (ตัวส่งอีเมลฟรีของ Supabase ส่งได้แค่ไม่กี่ฉบับต่อชั่วโมง)
2. เปิด Turnstile ตามหัวข้อด้านบน
3. Supabase > Authentication > Providers > Email: เปิด Leaked password protection (ถ้าแพ็กเกจรองรับ)
4. เพิ่มโดเมนจริงใน Site URL / Redirect URLs ของ Supabase และใน Authorized redirect URIs ของ Google
5. ตั้งค่า Vercel ตามหัวข้อ Deploy
