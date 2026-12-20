const THAI = /[\u0E00-\u0E7F]/

export function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function speak(text: string) {
  if (!canSpeak()) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = THAI.test(text) ? 'th-TH' : 'en-US'
  utterance.rate = 0.95
  window.speechSynthesis.speak(utterance)
}
