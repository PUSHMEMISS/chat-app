import { useEffect, useRef, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithApprovalResponses } from 'ai'
import ChatMessage from './components/ChatMessage'
import type { ToolPartView } from './types'

const suggestions = [
  { label: '看流式 Markdown', prompt: '用 JS 写一个 fetch SSE 的例子' },
  { label: '看工具调用卡片', prompt: '查一下 1 号设备的温度' },
  { label: '看人工审批', prompt: '把 1 号产线停机' },
]

export default function App() {
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const { messages, sendMessage, status, error, stop, addToolApprovalResponse, setMessages } = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  })

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const busy = status === 'streaming' || status === 'submitted'

  const submit = (text: string) => {
    const value = text.trim()
    if (!value || busy) return
    setInput('')
    void sendMessage({ text: value })
  }

  const handleApprove = (part: ToolPartView, approved: boolean, reason?: string) => {
    if (!part.approval?.id) return
    void addToolApprovalResponse({ id: part.approval.id, approved, reason })
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Agent 交互实验室</h1>
          <p>W1 流式渲染 · W2 工具调用可视化 + HITL 审批</p>
        </div>
        <div className="topbar__right">
          <span className={`badge ${busy ? 'badge--busy' : ''}`}>
            <span className="badge__dot" />
            {busy ? '运行中' : '就绪'}
          </span>
          <button type="button" className="btn btn-ghost" onClick={() => setMessages([])} disabled={busy}>
            清空会话
          </button>
        </div>
      </header>

      <main className="chat-area">
        {messages.length === 0 && (
          <div className="welcome">
            <div className="welcome__mark">A</div>
            <h2>本地模拟 Agent，不需要 API Key</h2>
            <p>消息会通过 SSE 一段段流回来。工具调用会渲染成过程卡片，危险操作会停下来等你确认。</p>
            <div className="suggestions">
              {suggestions.map((item) => (
                <button key={item.label} type="button" onClick={() => submit(item.prompt)}>
                  <span>{item.label}</span>
                  <small>{item.prompt}</small>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => (
          <ChatMessage key={message.id} message={message} onApprove={handleApprove} />
        ))}

        {error && <div className="error-banner">出错了：{error.message}</div>}
        <div ref={bottomRef} />
      </main>

      <footer className="composer">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            submit(input)
          }}
        >
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                submit(input)
              }
            }}
            placeholder="说点什么…（Enter 发送，Shift+Enter 换行）"
            rows={2}
          />
          {busy ? (
            <button type="button" className="btn btn-ghost" onClick={() => void stop()}>
              停止
            </button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={!input.trim()}>
              发送
            </button>
          )}
        </form>
        <p className="composer__hint">演示数据全部由本地 Node 服务生成，不会调用外部模型。</p>
      </footer>
    </div>
  )
}
