import {
  AbstractChat,
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from 'ai'

const api = process.env.API_URL ?? 'http://127.0.0.1:8787/api/chat'
const messages = []
const state = {
  status: 'ready',
  error: undefined,
  messages,
  pushMessage: (message) => messages.push(message),
  popMessage: () => messages.pop(),
  replaceMessage: (index, message) => {
    messages[index] = message
  },
  snapshot: (thing) => structuredClone(thing),
}

const chat = new AbstractChat({
  id: `smoke-${Date.now()}`,
  state,
  transport: new DefaultChatTransport({ api }),
  sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
})

function waitFor(predicate, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const check = () => {
      if (predicate()) return resolve()
      if (Date.now() - started > timeoutMs) return reject(new Error('等待超时'))
      setTimeout(check, 50)
    }
    check()
  })
}

function toolParts() {
  return (messages.at(-1)?.parts ?? []).filter((part) => part.type.startsWith('tool-') || part.type === 'dynamic-tool')
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
  console.log(`✓ ${message}`)
}

await chat.sendMessage({ text: '查一下 1 号设备温度' })
await waitFor(() => chat.status === 'ready')
assert(chat.status === 'ready', '流式请求完成')
assert(
  toolParts().some((part) => part.state === 'output-available'),
  '安全工具调用渲染为 output-available',
)

await chat.sendMessage({ text: '把 1 号产线停机' })
await waitFor(() => chat.status === 'ready' && toolParts().some((part) => part.approval?.id))
const pending = toolParts().find((part) => part.approval?.id)
assert(pending?.state === 'approval-requested', '高危操作停在 approval-requested')

await chat.addToolApprovalResponse({ id: pending.approval.id, approved: true, reason: 'smoke test' })
await waitFor(() => chat.status === 'ready' && toolParts().some((part) => part.state === 'output-available'))
assert(
  toolParts().some((part) => part.state === 'output-available' && part.approval?.approved === true),
  '审批通过后自动续跑并返回工具结果',
)

await chat.sendMessage({ text: '再把 1 号产线停机' })
await waitFor(() => chat.status === 'ready' && toolParts().some((part) => part.approval?.id))
const toDeny = toolParts().find((part) => part.approval?.id)
await chat.addToolApprovalResponse({ id: toDeny.approval.id, approved: false, reason: '先别停' })
await waitFor(() => chat.status === 'ready' && toolParts().some((part) => part.state === 'output-denied'))
assert(
  toolParts().some((part) => part.state === 'output-denied'),
  '驳回后工具状态为 output-denied，未执行停机',
)

console.log('全部通过')
