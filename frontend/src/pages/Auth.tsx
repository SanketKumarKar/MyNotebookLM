import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Lock,
  Mail,
  User,
  ArrowRight,
  Zap,
  Brain,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

export function Auth() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [localLoading, setLocalLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<Record<string, string>>({
    user_id: "",
    email: "",
    password: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLocalLoading(true);
    try {
      if (isRegister) {
        await register({
          user_id: form.user_id,
          email: form.email || undefined,
          tier: "basic",
          password: form.password,
        });
        navigate("/dashboard");
      } else {
        await login(form.user_id, form.password);
        navigate("/dashboard");
      }
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
        err.message ||
        "Authentication failed"
      );
    } finally {
      setLocalLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0F19] px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-violet-500/40">
            <Brain className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">MyNotebookLM</h1>
          <p className="text-slate-400 text-sm mt-2">
            AI-powered knowledge workspace
          </p>
        </div>

        <div className="glass-panel rounded-3xl p-8 shadow-2xl">
          <div className="flex justify-between mb-6">
            <button
              onClick={() => setIsRegister(false)}
              className={cn(
                "flex-1 py-2 text-sm font-medium transition-colors",
                !isRegister
                  ? "text-violet-400 border-b-2 border-violet-400"
                  : "text-slate-500 hover:text-slate-300"
              )}
            >
              Sign in
            </button>
            <button
              onClick={() => setIsRegister(true)}
              className={cn(
                "flex-1 py-2 text-sm font-medium transition-colors",
                isRegister
                  ? "text-violet-400 border-b-2 border-violet-400"
                  : "text-slate-500 hover:text-slate-300"
              )}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isRegister && (
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-slate-400">User ID</label>
              </div>
            )}
            <div className="space-y-1">
              {!isRegister && (
                <div className="flex items-center gap-2 pl-3 pr-3">
                  <User className="w-4 h-4 text-slate-500" />
                  <input
                    name="user_id"
                    value={form.user_id}
                    onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                    placeholder="e.g. alice"
                    className="glass-input w-full py-2.5 pl-8"
                    disabled={localLoading}
                    required
                  />
                </div>
              )}
              {isRegister && (
                <>
                  <div className="flex items-center gap-2 pl-3 pr-3">
                    <User className="w-4 h-4 text-slate-500" />
                    <input
                      name="user_id"
                      value={form.user_id}
                    onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                      placeholder="Choose a user ID"
                      className="glass-input w-full py-2.5 pl-8"
                      disabled={localLoading}
                      required
                    />
                  </div>
                  <div className="flex items-center gap-2 pl-3 pr-3">
                    <Mail className="w-4 h-4 text-slate-500" />
                    <input
                      name="email"
                      type="email"
                      value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="you@example.com"
                      className="glass-input w-full py-2.5 pl-8"
                      disabled={localLoading}
                    />
                  </div>
                </>
              )}
              <div className="flex items-center gap-2 pl-3 pr-3">
                <Lock className="w-4 h-4 text-slate-500" />
                <input
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Password"
                  className="glass-input w-full py-2.5 pl-8"
                  disabled={localLoading}
                  required
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg p-3 bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={localLoading}
              className={cn(
                "w-full btn-primary py-3 text-base flex items-center justify-center gap-2",
                localLoading && "opacity-80"
              )}
            >
              {localLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-r-transparent rounded-full animate-spin" />
                  <span>Processing</span>
                </>
              ) : (
                <>
                  <ArrowRight className="w-4 h-4" />
                  <span>{isRegister ? "Create account" : "Sign in"}</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-800 text-center">
            <p className="text-xs text-slate-500 mb-3">
              New to MyNotebookLM?{" "}
              <button
                onClick={() => setIsRegister(!isRegister)}
                className="text-violet-400 font-medium hover:text-violet-300"
              >
                {isRegister ? "Sign in instead" : "Create an account"}
              </button>
            </p>
            <div className="flex items-center gap-3 justify-center mb-6">
              <span className="h-[1px] w-8 bg-slate-700"></span>
              <span className="text-xs text-slate-600 uppercase tracking-wider">Or continue with</span>
              <span className="h-[1px] w-8 bg-slate-700"></span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button className="btn-ghost text-sm">
                <Zap className="w-4 h-4 mr-2" />
                Demo mode
              </button>
              <button className="btn-ghost text-sm">
                <User className="w-4 h-4 mr-2" />
                Guest
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-slate-400">System operational</span>
          </div>
          <div className="h-4 w-px bg-slate-800" />
          <span className="text-slate-500">Basic tier: up to 10 docs</span>
          <div className="h-4 w-px bg-slate-800" />
          <span className="text-violet-400 font-medium">Pro: Neo4j graph memory</span>
        </div>
      </div>
    </div>
  );
}
