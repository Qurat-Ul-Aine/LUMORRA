import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MessageCircle, Send, X } from 'lucide-react';
import { sendSupportChatMessage } from '@/src/api/supportApi';
import { STORE_CONFIG } from '@/src/config/store';
import { useUI } from '@/src/context/UIContext';
import { cn } from '@/src/lib/utils';

interface ChatMessage {
  id: string;
  sender: 'agent' | 'user';
  text: string;
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-welcome',
    sender: 'agent',
    text: `Hi there — ${STORE_CONFIG.contact.replySla.toLowerCase()}. Ask about sizing, order status, or 30-day returns.`,
  },
];

const QUICK_PROMPTS = ['Where is my order?', 'Start a return', 'Shipping rates'];

export function SupportChatWidget() {
  const { hasStickyBottomBar } = useUI();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [replying, setReplying] = useState(false);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || replying) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setReplying(true);
    try {
      const answer = await sendSupportChatMessage(trimmed);
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, sender: 'agent', text: answer },
      ]);
    } finally {
      setReplying(false);
    }
  };

  return (
    <div
      className={cn(
        'no-print fixed end-3 sm:end-4 md:end-6 md:bottom-6 z-40 transition-all',
        hasStickyBottomBar ? 'bottom-[136px]' : 'bottom-[72px]'
      )}
    >
      {open ? (
        <section
          aria-label="Customer support chat"
          className="w-[min(92vw,350px)] rounded-[24px] border border-line bg-surface shadow-floating overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="bg-forest text-white px-5 py-4 flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-lg font-medium leading-tight">
                {STORE_CONFIG.brandName} Care
              </p>
              <p className="text-[11px] text-white/80 mt-0.5 flex items-center gap-1">
                <Clock className="h-3 w-3 shrink-0" />
                <span>{STORE_CONFIG.contact.replySla}</span>
              </p>
              <p className="text-[10px] text-blush mt-0.5">{STORE_CONFIG.contact.hours}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close support chat"
              className="w-11 h-11 lg:w-8 lg:h-8 -m-1.5 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="p-4 space-y-2.5 max-h-[260px] overflow-y-auto bg-cream/60">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'max-w-[85%] rounded-[18px] px-3.5 py-2.5 text-xs leading-relaxed',
                  msg.sender === 'user'
                    ? 'ms-auto bg-forest text-white rounded-ee-sm'
                    : 'bg-surface border border-line text-ink rounded-es-sm'
                )}
              >
                {msg.text}
              </div>
            ))}
            {replying && (
              <div className="max-w-[75%] rounded-[18px] px-3.5 py-2 text-xs bg-surface border border-line text-muted-text">
                Checking our care desk...
              </div>
            )}
          </div>

          {/* Quick prompts + self-service links */}
          <div className="px-4 py-2 border-t border-line flex flex-wrap gap-1.5 bg-surface">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="text-[11px] px-3 min-h-[44px] sm:min-h-[36px] inline-flex items-center rounded-full border border-line text-forest hover:bg-cream cursor-pointer transition-colors"
              >
                {q}
              </button>
            ))}
            <Link
              to="/help"
              onClick={() => setOpen(false)}
              className="text-[11px] px-3 min-h-[44px] sm:min-h-[36px] inline-flex items-center rounded-full border border-line text-muted-text hover:text-forest transition-colors"
            >
              Help Center
            </Link>
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 border-t border-line bg-surface flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Write your question..."
              aria-label="Ask customer care"
              className="flex-1 min-w-0 text-sm sm:text-xs px-3.5 py-2.5 sm:py-2 rounded-full border border-line focus:outline-none focus:ring-2 focus:ring-forest/25 focus:border-forest"
            />
            <button
              type="submit"
              disabled={!input.trim() || replying}
              aria-label="Send message"
              className="w-11 h-11 lg:w-9 lg:h-9 rounded-full bg-forest text-white flex items-center justify-center hover:bg-forest-hover disabled:opacity-40 cursor-pointer shrink-0 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open customer support chat"
          className="min-h-[46px] min-w-[46px] px-3.5 sm:px-4 rounded-full bg-forest text-white shadow-floating hover-lift hover:bg-forest-hover transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <MessageCircle className="h-4 w-4" />
          <span className="text-xs font-medium hidden sm:inline">Support</span>
        </button>
      )}
    </div>
  );
}
