// GitHub Gist 同步通道：私有 Gist 存全量数据快照
const API = 'https://api.github.com'
const FILE_NAME = 'wordpop-data.json'

async function gh(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`GitHub ${res.status} ${text.slice(0, 100)}`)
  }
  return res.status === 204 ? null : res.json()
}

/** 创建私有 Gist，返回 gistId */
export async function createGist(token, payload) {
  const data = await gh('/gists', {
    method: 'POST',
    token,
    body: {
      description: 'wordpop 词汇数据同步（自动生成，请勿删除）',
      public: false,
      files: { [FILE_NAME]: { content: JSON.stringify(payload) } }
    }
  })
  return data.id
}

/** 读取 Gist 数据，返回 payload（无数据返回 null） */
export async function fetchGist(token, gistId) {
  const data = await gh(`/gists/${gistId}`, { token })
  const file = data.files?.[FILE_NAME] || Object.values(data.files || {})[0]
  if (!file) return null
  let text = file.content
  if (file.truncated || text == null) {
    const res = await fetch(file.raw_url, {
      headers: { Authorization: `Bearer ${token}` }
    })
    text = await res.text()
  }
  return JSON.parse(text)
}

/** 覆盖写入 Gist 数据 */
export async function updateGist(token, gistId, payload) {
  await gh(`/gists/${gistId}`, {
    method: 'PATCH',
    token,
    body: { files: { [FILE_NAME]: { content: JSON.stringify(payload) } } }
  })
}
