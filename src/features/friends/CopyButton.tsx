import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'

export function CopyButton({ text, label = 'คัดลอก' }: { text: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = window.setTimeout(() => setState('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [state])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <button type="button" className="button" onClick={() => void copy()} aria-live="polite">
      <Icon name="link" size={18} />
      {state === 'copied' ? 'คัดลอกแล้ว' : state === 'failed' ? 'คัดลอกไม่ได้ ลองกดค้างที่ลิงก์' : label}
    </button>
  )
}
