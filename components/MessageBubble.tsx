
// components/MessageBubble.tsx - v7.11 - 2026-11-26 - 案C: 相談わんこ「レオ」5表情高画質フルフレーム再切り出し・円枠いっぱい配置最適化
import React, { useMemo } from 'react';
import { marked } from 'marked';
import { ChatMessage, MessageAuthor } from '../types';
import UserIcon from './icons/UserIcon';
import RobotIcon from './icons/RobotIcon';
import EditIcon from './icons/EditIcon';
import LinkIcon from './icons/LinkIcon';

interface MessageBubbleProps {
  message: ChatMessage;
  isEditable?: boolean;
  onEdit?: () => void;
  isThinking?: boolean;
}

const createMarkup = (markdownText: string) => {
    if (!markdownText) return { __html: '' };
    // HAPPY / CURIOUS / THINKING / REASSURE / EMPATHETIC 等の英字ムードタグを除去（犬のアクションタグ等と誤認させない）
    const cleanText = markdownText.replace(/\[[A-Z][A-Z0-9_-]{1,24}\][ \t]*/g, '');
    
    // Process action tags like [くんくん] as styled spans
    const textWithActions = cleanText.replace(/\[([^\]]+)\]/g, (match, p1) => {
        if (/^[A-Z][A-Z0-9_-]{1,24}$/.test(p1)) return '';
        if (p1.startsWith('Info:')) {
            // 案A: Info表示を目立たない超ミニマルな控えめテキスト（極小フォント、薄いグレー、犬の絵文字なし、ブロック表示）
            return `<span class="block text-[9px] font-normal text-slate-400/70 my-1 font-sans tracking-tight select-none pointer-events-none">${p1}</span>`;
        }
        return `<span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800 mx-1 border border-amber-200">🐕 ${p1}</span>`;
    });

    // 日本語の括弧隣接（例: 実は**「本当は〜」**が）でCommonMark太字が解釈されない問題を事前変換で解消
    const normalizedBoldText = textWithActions.replace(/\*\*([^\r\n*]+?)\*\*/g, '<strong>$1</strong>');

    const rawMarkup = marked.parse(normalizedBoldText, { breaks: true, gfm: true }) as string;
    return { __html: rawMarkup };
};

const SourceChip: React.FC<{ url: string; title?: string }> = ({ url, title }) => {
    const displayTitle = title || new URL(url).hostname;
    return (
        <a 
            href={url} 
            target="_blank" 
            rel="noopener noreferrer" 
            className="inline-flex items-center gap-1.5 max-w-full px-3 py-1 bg-white border border-slate-200 rounded-full text-xs text-slate-600 hover:bg-slate-50 hover:text-sky-600 hover:border-sky-300 transition-colors shadow-sm"
        >
            <LinkIcon className="w-3 h-3 flex-shrink-0" />
            <span className="truncate max-w-[150px]">{displayTitle}</span>
        </a>
    );
};

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, isEditable, onEdit, isThinking }) => {
  const isUser = message.author === MessageAuthor.USER;

  const bubbleClasses = isUser
    ? 'bg-sky-600 text-white'
    : 'bg-slate-200 text-slate-800';

  const containerClasses = isUser
    ? 'justify-end'
    : 'justify-start';

  const groundingChunks = message.groundingMetadata?.groundingChunks || [];
  const uniqueSources = useMemo(() => {
    return groundingChunks
      .filter(chunk => chunk.web?.uri)
      .map(chunk => ({ uri: chunk.web!.uri!, title: chunk.web!.title }))
      .filter((source, index, self) => 
          index === self.findIndex((s) => s.uri === source.uri)
      );
  }, [groundingChunks]);

  // マークダウン解析処理をキャッシュ化（テキストが同一なら再解析を100%スキップ）
  const parsedHtml = useMemo(() => {
    return createMarkup(message.text);
  }, [message.text]);

  return (
    <div className={`group flex items-end gap-2 ${containerClasses} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
      {!isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-300 flex items-center justify-center">
          <RobotIcon isThinking={isThinking} />
        </div>
      )}
       {isEditable && isUser && (
        <button 
          onClick={onEdit}
          className="p-1.5 rounded-full text-slate-400 hover:bg-slate-200 hover:text-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all"
          aria-label="メッセージを編集"
        >
          <EditIcon />
        </button>
      )}
      
      <div className={`flex flex-col gap-2 max-w-lg lg:max-w-2xl`}>
          <div className={`px-5 py-3 rounded-2xl ${bubbleClasses} ${isUser ? 'rounded-br-lg' : 'rounded-bl-lg'} break-words shadow-sm`}>
            {message.text ? (
              <div
                className="[&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2 [&_ol]:space-y-1.5 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2 [&_ul]:space-y-1.5 [&_li]:leading-relaxed [&_p]:my-1.5 first:[&_p]:mt-0 last:[&_p]:mb-0 [&_strong]:font-bold"
                dangerouslySetInnerHTML={parsedHtml}
              />
            ) : (
              <div className="flex items-center justify-center space-x-1 py-1">
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
              </div>
            )}
          </div>
          
          {uniqueSources.length > 0 && !isUser && (
              <div className="flex flex-wrap gap-2 ml-2">
                  {uniqueSources.map((source, idx) => (
                      <SourceChip key={idx} url={source.uri} title={source.title} />
                  ))}
              </div>
          )}
      </div>

      {isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-sky-600 flex items-center justify-center">
          <UserIcon />
        </div>
      )}
    </div>
  );
};

// メッセージテキストや編集状態が変わらない限り、過去メッセージの再レンダリングを完全スキップ
const areEqual = (prevProps: MessageBubbleProps, nextProps: MessageBubbleProps) => {
  return (
    prevProps.message.text === nextProps.message.text &&
    prevProps.message.author === nextProps.message.author &&
    prevProps.isEditable === nextProps.isEditable &&
    prevProps.isThinking === nextProps.isThinking &&
    prevProps.message.groundingMetadata === nextProps.message.groundingMetadata
  );
};

export default React.memo(MessageBubble, areEqual);
