// components/ChatWindow.tsx - v6.90 - 2026-11-05 - 案A: requestAnimationFrameによるスクロールリフロー最適化
import React, { useEffect, useRef } from 'react';
import { ChatMessage, MessageAuthor } from '../types';
import MessageBubble from './MessageBubble';

interface ChatWindowProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onEditMessage: (index: number) => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ messages, isLoading, onEditMessage }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      const el = scrollRef.current;
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }
  }, [messages]);

  let lastUserMessageIndex = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].author === MessageAuthor.USER) {
          lastUserMessageIndex = i;
          break;
      }
  }

  return (
    <div ref={scrollRef} className="flex-1 p-6 space-y-6 overflow-y-auto pb-6">
      {messages.map((msg, index) => {
        const isLastMessage = index === messages.length - 1;
        const isAiThinking = isLastMessage && msg.author === MessageAuthor.AI && isLoading;
        const isEditable = index === lastUserMessageIndex && !isLoading;

        return (
          <MessageBubble
            key={`msg-${index}`}
            message={msg}
            isEditable={isEditable}
            onEdit={() => onEditMessage(index)}
            isThinking={isAiThinking}
          />
        );
      })}
    </div>
  );
};

export default ChatWindow;