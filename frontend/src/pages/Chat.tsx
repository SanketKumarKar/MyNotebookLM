import {
  MessageCircle,
  Send,
  FileText,
  Brain,
  CheckCircle2,
  Zap,
} from "lucide-react";
import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { chat } from "@/services/api";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Array<{ file: string; page: string; preview: string }>;
  graphUsed?: boolean;
  intent?: string;
};

export function Chat() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [tierInfo, setTierInfo] = useState<{ tier: string; graphUsed: boolean } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: input,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const res = await chat({
        query: input,
        user_id: user?.user_id || "default_user",
        chat_history: history,
      });

      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: res.answer,
        sources: res.sources,
        graphUsed: res.graph_used,
        intent: res.intent,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setTierInfo({ tier: res.sources.length > 0 ? "retrieved" : "none", graphUsed: res.graph_used });
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `Error: ${err.response?.data?.detail || err.message || "Something went wrong"}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, user]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="glass-panel p-5 mb-6 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center shadow-lg shadow-cyan-500/30">
            <MessageCircle className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-lg tracking-tight">AI Tutor</h2>
            <p className="text-xs text-slate-400 flex items-center gap-2">
              {tierInfo?.graphUsed ? (
                <>
                  <Brain className="w-3 h-3 text-green-400 fill-green-400" />
                  <span className="text-green-400 font-medium">Neo4j graph memory active</span>
                </>
              ) : (
                <>
                  <Zap className="w-3 h-3 text-blue-400" />
                  <span className="text-blue-400 font-medium">Vector + BM25 retrieval</span>
                </>
              )}
            </p>
          </div>
        </div>
        <div className="text-right hidden md:block">
          <div className="text-xs text-slate-500">{user?.tier?.toUpperCase()}</div>
          <div className="text-xs font-mono text-slate-400">{user?.user_id}</div>
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-6 space-y-6 pt-2 pb-24">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-slate-500">
            <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4">
              <MessageCircle className="w-8 h-8 text-slate-600" />
            </div>
            <p className="text-lg font-medium">Start a conversation</p>
            <p className="text-sm mt-2">Ask anything about your uploaded study materials.</p>
          </div>
        )}
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              "flex flex-col gap-2 max-w-2xl",
              msg.role === "user" ? "ml-auto" : "mr-auto"
            )}
          >
            <div
              className={cn(
                "rounded-2xl px-5 py-3 text-sm leading-relaxed shadow-lg border",
                msg.role === "user"
                  ? "bg-gradient-to-br from-violet-600 to-blue-600 text-white border-violet-400/30"
                  : "bg-slate-900/60 border-slate-700/50 text-slate-200"
              )}
            >
              {msg.role === "assistant" ? (
                <div className="chat-markdown">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ children }) => <h1 className="mb-3 mt-5 text-xl font-bold text-white first:mt-0">{children}</h1>,
                      h2: ({ children }) => <h2 className="mb-2 mt-4 text-lg font-semibold text-white first:mt-0">{children}</h2>,
                      h3: ({ children }) => <h3 className="mb-2 mt-3 text-base font-semibold text-white">{children}</h3>,
                      p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
                      ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-6">{children}</ul>,
                      ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-6">{children}</ol>,
                      li: ({ children }) => <li className="pl-1">{children}</li>,
                      blockquote: ({ children }) => <blockquote className="my-3 border-l-2 border-cyan-500 pl-4 text-slate-400">{children}</blockquote>,
                      a: ({ href, children }) => <a className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200" href={href} target="_blank" rel="noreferrer">{children}</a>,
                      pre: ({ children }) => <pre className="my-3 overflow-x-auto rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs leading-relaxed">{children}</pre>,
                      code: ({ children }) => <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[0.9em]">{children}</code>,
                      table: ({ children }) => <div className="my-3 overflow-x-auto"><table className="w-full border-collapse text-left text-xs">{children}</table></div>,
                      th: ({ children }) => <th className="border border-slate-700 bg-slate-800 px-3 py-2 font-semibold text-white">{children}</th>,
                      td: ({ children }) => <td className="border border-slate-700 px-3 py-2 align-top">{children}</td>,
                      hr: () => <hr className="my-4 border-slate-700" />,
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                </div>
              ) : msg.content}
            </div>
            {msg.role === "assistant" && msg.graphUsed && (
              <div className="flex items-center gap-1 text-[10px] text-slate-500 uppercase tracking-wider mt-1">
                <CheckCircle2 className="w-3 h-3 text-green-500" />
                <span>Graph-enhanced response</span>
              </div>
            )}
            {msg.role === "assistant" && msg.sources && msg.sources.length > 0 && (
              <div className="mt-3 rounded-xl border border-slate-700/40 bg-slate-900/40 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="w-4 h-4 text-slate-500" />
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Sources</span>
                </div>
                <div className="space-y-2">
                  {msg.sources.map((s, i) => (
                    <div key={i} className="flex items-start gap-2 px-2 py-1 rounded-lg hover:bg-slate-800 cursor-pointer transition-colors group">
                      <span className="text-[10px] font-mono text-slate-500 w-5">{i + 1}</span>
                      <div className="flex-1">
                        <div className="text-xs font-medium text-violet-300 truncate">
                          {s.file}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          Page {s.page} · {s.preview}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="glass-panel p-4 border-t border-slate-800 sticky bottom-0">
        <form onSubmit={handleSubmit} className="flex gap-3 max-w-4xl mx-auto">
          <div className="flex-1 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your study materials..."
              className="glass-input w-full pl-10 pr-10 py-3.5 text-base"
              disabled={loading}
            />
            <div className="absolute left-3 top-3.5 text-slate-500">
              <MessageCircle className="w-4 h-4" />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className={cn(
              "btn-primary px-6 py-3.5 text-base flex items-center gap-2 disabled:opacity-50",
              loading && "animate-pulse"
            )}
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-r-transparent rounded-full animate-spin" />
                <span className="text-xs">Thinking</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Send</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
