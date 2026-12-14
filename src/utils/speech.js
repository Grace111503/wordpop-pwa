// 发音：浏览器内置 TTS，零成本
export function speak(text, lang = 'en-US') {
  if (!('speechSynthesis' in window) || !text) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang
  u.rate = 0.9
  speechSynthesis.speak(u)
}
