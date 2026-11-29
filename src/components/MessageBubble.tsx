import { Check, CheckCheck } from 'lucide-react';
import { Message, User } from '../types';
import { formatShortTime } from '../utils/formatters';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  sender: User;
}

export function MessageBubble({ message, isOwn, sender }: MessageBubbleProps) {
  return (
    <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
      <div className="flex items-center gap-1.5 mb-1 text-[11px] text-slate-500">
        <span className="font-medium text-slate-700">{isOwn ? 'You' : sender.name}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={message.createdAt} className="font-mono tabular-nums">
          {formatShortTime(message.createdAt)}
        </time>
      </div>
      <div
        className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
          isOwn
            ? 'bg-blue-700 text-white'
            : 'bg-slate-100 text-slate-900 border border-slate-200'
        }`}
      >
        <p className="whitespace-pre-wrap break-words">{message.message}</p>
      </div>
      {isOwn && (
        <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
          {message.isRead ? (
            <>
              <CheckCheck className="w-3 h-3 text-blue-700" aria-hidden="true" />
              <span>Read</span>
            </>
          ) : (
            <>
              <Check className="w-3 h-3 text-slate-400" aria-hidden="true" />
              <span>Sent</span>
            </>
          )}
        </span>
      )}
    </div>
  );
}
