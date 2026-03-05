import * as cheerio from 'cheerio'
import { parseHTML } from 'linkedom'
import TurndownService from 'turndown'

interface Env {}

interface ConvertRequest {
  url: string
}

export async function onRequestPost(context: { request: Request }) {
  try {
    const { url } = await context.request.json() as ConvertRequest

    if (!url) {
      return Response.json({ error: '請提供網址' }, { status: 400 })
    }

    // 驗證 URL 格式
    try {
      new URL(url)
    } catch {
      return Response.json({ error: '無效的網址格式' }, { status: 400 })
    }

    // 抓取網頁內容
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    })

    if (!response.ok) {
      return Response.json({ error: `無法取得網頁內容 (${response.status})` }, { status: 400 })
    }

    const html = await response.text()
    const $ = cheerio.load(html)

    // 移除不需要的元素
    $('script, style, nav, header, footer, aside, .sidebar, .comments, .advertisement, .ad, noscript').remove()

    // 取得標題
    let title = $('h1').first().text().trim() || $('title').text().trim()

    // 嘗試不同的文章選擇器（依優先順序）
    const selectors = [
      '.article-content',
      'article',
      '.post-content',
      '.entry-content',
      '.content',
      'main',
      '[role="main"]',
      '.prose'
    ]

    let articleContent = ''
    for (const selector of selectors) {
      const element = $(selector)
      if (element.length > 0 && element.text().trim().length > 100) {
        articleContent = element.html() || ''
        break
      }
    }

    // 如果找不到，用 body
    if (!articleContent) {
      articleContent = $('body').html() || ''
    }

    // 使用 linkedom 建立 DOM 環境
    const { document, Node } = parseHTML(`<!DOCTYPE html><html><body>${articleContent}</body></html>`)

    // 設定全域 Node 讓 turndown 可以使用
    ;(globalThis as any).Node = Node

    // 轉換成 Markdown - 直接傳入 DOM 節點
    const turndownService = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
      bulletListMarker: '-'
    })

    // 處理程式碼區塊
    turndownService.addRule('codeBlock', {
      filter: (node: any) => {
        return node.nodeName === 'PRE' && node.querySelector('code') !== null
      },
      replacement: (content: string, node: any) => {
        const codeElement = node.querySelector('code')
        const className = codeElement?.className || ''
        const langMatch = className.match(/language-(\w+)/)
        const lang = langMatch ? langMatch[1] : ''
        const code = codeElement?.textContent || content
        return `\n\`\`\`${lang}\n${code.trim()}\n\`\`\`\n`
      }
    })

    // 直接傳入 DOM 節點而非 HTML 字串
    let markdown = turndownService.turndown(document.body as unknown as HTMLElement)

    // 清理多餘的空行
    markdown = markdown.replace(/\n{3,}/g, '\n\n').trim()

    // 加上標題
    if (title && !markdown.startsWith('# ')) {
      markdown = `# ${title}\n\n${markdown}`
    }

    return Response.json({
      markdown,
      title,
      url
    })
  } catch (error) {
    console.error('轉換錯誤:', error)
    return Response.json({
      error: error instanceof Error ? error.message : '轉換過程發生錯誤'
    }, { status: 500 })
  }
}
