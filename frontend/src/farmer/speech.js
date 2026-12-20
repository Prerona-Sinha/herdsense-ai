// Speech provider adapter. Browser speechSynthesis is the first provider; others can replace it later.
// Voice availability depends on the device. If no voice exists for a language, the text is still shown.
const LOCALES = { bn: 'bn-IN', hi: 'hi-IN', en: 'en-IN' }

export const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

export function speak(text, lang, queue = false) {
  if (!speechSupported || !text) return
  if (!queue) window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = LOCALES[lang] || 'en-IN'
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === u.lang)
  if (voice) u.voice = voice
  u.rate = 0.9
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (speechSupported) window.speechSynthesis.cancel()
}
