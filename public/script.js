const urlInput = document.getElementById('urlInput')
const convertBtn = document.getElementById('convertBtn')
const copyBtn = document.getElementById('copyBtn')
const loading = document.getElementById('loading')
const result = document.getElementById('result')
const errorDiv = document.getElementById('error')
const articleTitle = document.getElementById('articleTitle')
const markdown = document.getElementById('markdown')
const copyMsg = document.getElementById('copyMsg')

async function convert() {
  const url = urlInput.value.trim()

  if (!url) {
    showError('請輸入網址')
    return
  }

  convertBtn.disabled = true
  loading.classList.remove('hidden')
  result.classList.add('hidden')
  errorDiv.classList.add('hidden')

  try {
    const response = await fetch('/api/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || '轉換失敗')
    }

    articleTitle.textContent = data.title || '結果'
    markdown.value = data.markdown
    result.classList.remove('hidden')
  } catch (err) {
    showError(err.message)
  } finally {
    convertBtn.disabled = false
    loading.classList.add('hidden')
  }
}

function showError(message) {
  errorDiv.textContent = message
  errorDiv.classList.remove('hidden')
}

function copyResult() {
  navigator.clipboard.writeText(markdown.value).then(() => {
    copyMsg.classList.remove('hidden')
    setTimeout(() => {
      copyMsg.classList.add('hidden')
    }, 2000)
  })
}

// Event listeners
convertBtn.addEventListener('click', convert)
copyBtn.addEventListener('click', copyResult)

urlInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') convert()
})
