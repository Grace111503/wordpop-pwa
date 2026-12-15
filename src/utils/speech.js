// 发音：浏览器内置 TTS（针对 iOS 的两个坑做了处理）
// 坑1：cancel 后立即 speak 会被系统吞掉 → 延迟一拍再播
// 坑2：语音列表异步加载，不预热时找不到英文语音 → 启动时预热
export function primeSpeech() {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.getVoices() // 触发异步加载
}

export function speak(text, lang = 'en-US') {
  const synth = window.speechSynthesis
  if (!synth || !text) return

  synth.cancel() // 清掉可能卡住的旧队列

  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang
  u.rate = 0.9

  const pick = () => {
    const voices = synth.getVoices()
    const en =
      voices.find((v) => /^en[-_]/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang))
    if (en) u.voice = en
    synth.speak(u)
  }

  // iOS：cancel 后立即 speak 会被吞掉，隔一拍更稳
  setTimeout(pick, 80)
}
