import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="container card" aria-labelledby="not-found-title">
      <h1 id="not-found-title">ไม่พบหน้านี้</h1>
      <p>
        ลิงก์อาจผิดหรือถูกยกเลิกไปแล้ว <Link to="/">กลับหน้าแรก</Link>
      </p>
    </section>
  )
}
