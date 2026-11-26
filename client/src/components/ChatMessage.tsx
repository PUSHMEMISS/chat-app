import type { UIMessage } from 'ai'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import type { MessagePartView, ToolPartView } from '../types'
import { isTextPart, isToolPart } from '../types'
import ToolCallCard from './ToolCallCard'

type Props = {
  message: UIMessage
  onApprove: (part: ToolPartView, approved: boolean, reason?: string) => void
}

export default function ChatMessage({ message, onApprove }: Props) {
  const isUser = message.role === 'user'
  const parts = (message.parts ?? []) as unknown as MessagePartView[]

  return (
    <article className={`message ${isUser ? 'message--user' : 'message--assistant'}`}>
      <div className="message__avatar" aria-hidden="true">
        {isUser ? '你' : 'A'}
      </div>
      <div className="message__body">
        <div className="message__name">{isUser ? '你' : 'Agent'}</div>
        {parts.map((part, index) => {
          if (isTextPart(part)) {
            if (isUser) {
              return (
                <p className="message__text message__text--user" key={`${message.id}-${index}`}>
                  {part.text}
                </p>
              )
            }
            return (
              <div className="markdown" key={`${message.id}-${index}`}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
                  {part.text}
                </ReactMarkdown>
              </div>
            )
          }
          if (isToolPart(part)) {
            return (
              <ToolCallCard
                key={`${message.id}-${part.toolCallId ?? index}`}
                part={part}
                onApprove={(approved, reason) => onApprove(part, approved, reason)}
              />
            )
          }
          return null
        })}
      </div>
    </article>
  )
}
