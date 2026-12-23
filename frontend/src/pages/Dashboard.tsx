import {
  BarChart3,
  ShieldCheck,
  Brain,
  Lock,
  FileText,
  Users,
  ArrowRight,
  Zap as ZapIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { getSubscription } from "@/services/api";
import { useState, useEffect } from "react";

export function Dashboard() {
  const { user } = useAuth();
  const [sub, setSub] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSubscription()
      .then(setSub)
      .catch(() => setSub(null))
      .finally(() => setLoading(false));
  }, []);

  const features = [
    { name: "Semantic chunking", icon: ZapIcon, available: true, desc: "Fast document parsing" },
    { name: "Vector search (Qdrant)", icon: FileText, available: true, desc: "Semantic similarity search" },
    { name: "BM25 keyword search", icon: BarChart3, available: true, desc: "Keyword-based retrieval" },
    { name: "Neo4j knowledge graph", icon: Brain, available: sub?.can_use_graph, desc: "Concept graph traversal (Pro)" },
    { name: "Mem0 personal memory", icon: Users, available: sub?.can_use_mem0, desc: "Persistent learning memory (Pro)" },
    { name: "Unlimited documents", icon: Lock, available: sub?.is_pro, desc: "No document cap (Pro)" },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-32 rounded-full bg-slate-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome hero */}
      <div className="glass-panel p-8 rounded-3xl overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-r from-violet-500/10 via-transparent to-transparent -z-10 pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-end gap-6">
          <div className="flex-1">
            <h2 className="text-3xl font-bold tracking-tight mb-2">
              Welcome back, <span className="gradient-text">{user?.user_id}</span>
            </h2>
            <p className="text-slate-400 text-lg">
              Your AI-powered knowledge workspace.{" "}
              {sub?.is_pro ? "Pro features are unlocked." : "Upgrade to Pro for Neo4j graph memory and unlimited documents."}
            </p>
          </div>
          <div className="flex gap-3">
            <Link to="/chat" className="btn-primary flex-1 md:w-auto text-center">
              Start Chatting <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
            {!sub?.is_pro && (
              <button className="btn-ghost flex-1 md:w-auto text-center" onClick={() => {}}>
                Upgrade to Pro
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Subscription stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          title="Plan"
          value={sub?.tier?.toUpperCase() || "BASIC"}
          sub={sub?.is_pro ? "Pro — all features unlocked" : "Basic — up to 10 documents"}
          icon={ShieldCheck}
          color="text-violet-400"
        />
        <StatCard
          title="Documents"
          value={sub?.document_count ?? 0}
          sub={`${sub?.max_documents ?? 10} max (basic tier)`}
          icon={FileText}
          color="text-blue-400"
        />
        <StatCard
          title="Graph Memory"
          value={sub?.can_use_graph ? "Enabled" : "Locked"}
          sub={sub?.can_use_graph ? "Neo4j concept graph active" : "Upgrade to Pro"}
          icon={Brain}
          color={sub?.can_use_graph ? "text-green-400" : "text-slate-500"}
        />
      </div>

      {/* Features */}
      <div>
        <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Available features</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {features.map((f) => (
            <div key={f.name} className="card">
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  f.available ? "bg-green-500/10 text-green-400 border border-green-500/20" : "bg-slate-800 text-slate-500 border border-slate-700"
                }`}>
                  <f.icon className="w-5 h-5" />
                </div>
                <span className="font-medium text-slate-200">{f.name}</span>
                {!f.available && (
                  <span className="ml-auto text-xs bg-slate-800 px-2 py-0.5 rounded text-slate-400">Pro</span>
                )}
              </div>
              <p className="text-sm text-slate-500">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card">
          <h4 className="font-semibold text-slate-200 mb-3">Ask your materials</h4>
          <p className="text-sm text-slate-500 mb-4">Get answers from your uploaded documents using tier-appropriate retrieval.</p>
          <Link to="/chat" className="btn-primary w-full text-center">Go to Chat</Link>
        </div>
        <div className="card">
          <h4 className="font-semibold text-slate-200 mb-3">Upload documents</h4>
          <p className="text-sm text-slate-500 mb-4">
            {sub?.is_pro ? "Unlimited uploads with Neo4j graph memory." : `Up to ${sub?.max_documents} documents with semantic chunking.`}
          </p>
          <Link to="/upload" className="btn-primary w-full text-center">Upload Files</Link>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, sub, icon: Icon, color }: { title: string; value: React.ReactNode; sub: string; icon: React.ComponentType<{ className?: string }>; color: string }) {
  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{title}</span>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <div className="text-2xl font-bold mb-1">{value}</div>
      <p className="text-xs text-slate-500">{sub}</p>
    </div>
  );
}
