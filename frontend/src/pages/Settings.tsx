import {
  Key,
  Lock,
  Database,
  Shield,
  Info,
  Zap,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  User,
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { saveSettings } from "@/services/api";
import { cn } from "@/lib/utils";

export function Settings() {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fields = [
    { id: "openai_api_key", label: "OpenAI API Key", icon: Key, placeholder: "sk-..." },
    { id: "anthropic_api_key", label: "Anthropic API Key", icon: Key, placeholder: "sk-ant-..." },
    { id: "mistral_api_key", label: "Mistral API Key", icon: Key, placeholder: "..." },
    { id: "neo4j_uri", label: "Neo4j URI", icon: Database, placeholder: "bolt://..." },
    { id: "neo4j_username", label: "Neo4j Username", icon: User, placeholder: "neo4j" },
    { id: "neo4j_password", label: "Neo4j Password", icon: Lock, placeholder: "••••••••" },
  ] as const;

  const formData: Record<string, string> = {};

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await saveSettings({
        user_id: user?.user_id,
        openai_api_key: formData.openai_api_key || undefined,
        anthropic_api_key: formData.anthropic_api_key || undefined,
        mistral_api_key: formData.mistral_api_key || undefined,
        neo4j_uri: formData.neo4j_uri || undefined,
        neo4j_username: formData.neo4j_username || undefined,
        neo4j_password: formData.neo4j_password || undefined,
      });
      setMessage({ type: "success", text: "Settings saved (API key storage will be wired in the next phase)." });
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err.response?.data?.detail || err.message || "Failed to save settings",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-6 rounded-3xl">
        <div className="flex items-center gap-3 mb-4">
          <Shield className="w-6 h-6 text-violet-400" />
          <h2 className="font-bold text-lg tracking-tight">Settings</h2>
        </div>
        <p className="text-sm text-slate-500 mb-4">
          Manage your connected API keys and credentials. These are used when you want to
          bring your own LLM or graph provider.
        </p>
        <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700/40">
          <div className="flex items-center gap-3 mb-2">
            <Info className="w-4 h-4 text-blue-400" />
            <span className="text-xs font-medium text-blue-300">Coming next</span>
          </div>
          <p className="text-xs text-slate-500">
            Persistent API key storage (encrypted at rest) is being implemented in the
            settings phase. For now, keys are read from the backend .env.
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-6">
          API Keys & Credentials
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fields.map((field) => (
            <div key={field.id} className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-300">
                <field.icon className="w-4 h-4" />
                {field.label}
              </label>
              <input
                type={field.id.includes("password") ? "password" : "text"}
                value={formData[field.id] || ""}
                onChange={(e) => (formData[field.id] = e.target.value)}
                placeholder={field.placeholder}
                className="glass-input w-full"
                disabled={submitting}
              />
            </div>
          ))}
        </div>
        <div className="pt-6 flex gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary flex-1 text-center"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-r-transparent rounded-full animate-spin" />
                <span className="ml-2">Saving</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                <span className="ml-2">Save Settings</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="btn-ghost flex-1 text-center"
          >
            <ArrowRight className="w-4 h-4" />
            Clear
          </button>
        </div>
      </form>

      {message && (
        <div
          className={cn(
            "rounded-xl p-4 border flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-300",
            message.type === "success"
              ? "border-green-500/30 bg-green-500/5"
              : "border-red-500/30 bg-red-500/5"
          )}
        >
          <div className="mt-0.5">
            {message.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
            )}
          </div>
          <p className={cn("text-sm", message.type === "success" ? "text-green-300" : "text-red-300")}>
            {message.text}
          </p>
        </div>
      )}
    </div>
  );
}
