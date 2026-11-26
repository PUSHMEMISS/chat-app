import 'dotenv/config'
import express from 'express'
import { createUIMessageStream, pipeUIMessageStreamToResponse, type UIMessage } from 'ai'
import { findApprovalResume, lastUserText, resumeAfterApproval, runMockAgent } from './mock-agent'

const app = express()
app.use(express.json({ limit: '2mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: 'mock-stream', port: 8787 })
})

app.post('/api/chat', async (req, res) => {
  const messages = (req.body?.messages ?? []) as UIMessage[]

  const stream = createUIMessageStream<UIMessage>({
    originalMessages: messages,
    onError: () => '模拟 Agent 出错了，请重试',
    execute: async ({ writer }) => {
      writer.write({ type: 'start' })
      const resume = findApprovalResume(messages)
      if (resume) {
        await resumeAfterApproval(writer, resume)
      } else {
        await runMockAgent(writer, lastUserText(messages))
      }
      writer.write({ type: 'finish', finishReason: 'stop' })
    },
  })

  await pipeUIMessageStreamToResponse({ response: res, stream })
})

const port = Number(process.env.PORT ?? 8787)
app.listen(port, '127.0.0.1', () => {
  console.log(`[agent-api] http://127.0.0.1:${port}  (mock streaming, no API key needed)`)
})
