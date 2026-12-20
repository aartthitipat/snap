import QRCode from 'qrcode'
import { useEffect, useRef } from 'react'

export function QrCode({ value, label, size = 176 }: { value: string; label: string; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!canvasRef.current) return
    void QRCode.toCanvas(canvasRef.current, value, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#141a33', light: '#ffffff' },
    })
  }, [value, size])

  return <canvas ref={canvasRef} role="img" aria-label={label} width={size} height={size} />
}
