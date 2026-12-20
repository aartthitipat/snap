import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import type { Ref } from 'react'
import { turnstileSiteKey } from '../../lib/env'

type CaptchaFieldProps = {
  captchaRef: Ref<TurnstileInstance | undefined>
  onToken: (token: string | undefined) => void
}

export function CaptchaField({ captchaRef, onToken }: CaptchaFieldProps) {
  if (!turnstileSiteKey) return null
  return (
    <Turnstile
      ref={captchaRef}
      siteKey={turnstileSiteKey}
      options={{ language: 'th', size: 'flexible' }}
      onSuccess={onToken}
      onExpire={() => onToken(undefined)}
      onError={() => onToken(undefined)}
    />
  )
}
