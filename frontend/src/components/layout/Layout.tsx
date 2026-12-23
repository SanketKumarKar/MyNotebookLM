import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  MessageCircle,
  Settings,
  LogOut,
  Brain,
  Menu,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chat", label: "Chat", icon: MessageCircle },
  { href: "/upload", label: "Upload", icon: Upload },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const tierColor = user?.is_pro ? "green-500" : "yellow-500";
  const tierBadge = `bg-${tierColor}`;

  return (
    <div className="flex h-screen overflow-hidden bg-[#0B0F19] text-slate-100 selection:bg-violet-500">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r border-slate-800 bg-slate-900/90 backdrop-blur z-20">
        <div className="flex items-center gap-3 px-6 py-6">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shadow-lg shadow-violet-500/30">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-xl tracking-tight gradient-text">MyNotebookLM</span>
        </div>

        <nav className="flex-1 px-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors",
                  isActive
                    ? "bg-violet-500/10 text-violet-300 border border-violet-500/20 shadow-sm shadow-violet-500/5"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                )}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="px-6 py-6 border-t border-slate-800">
          <div className={`flex items-center gap-3 px-3 py-2 rounded-xl bg-slate-800/50 mb-4`}>
            <div className={`w-2 h-2 rounded-full ${tierBadge}`}></div>
            <span className="text-xs font-medium text-slate-300">
              {user?.is_pro ? "Pro Plan" : "Basic Plan"}
            </span>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-900/80">
        <span className="font-bold text-lg gradient-text">MyNotebookLM</span>
        <button className="text-slate-400 hover:text-white">
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-slate-950 p-6 md:p-8">
        <header className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-slate-400 text-sm mt-1">Your AI knowledge workspace</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-700 text-xs font-medium">
              <div className={`w-1.5 h-1.5 rounded-full ${tierBadge} animate-pulse`}></div>
              {user?.tier?.toUpperCase()}
            </div>
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center text-white font-semibold shadow-lg shadow-violet-500/40">
              {user?.user_id.charAt(0).toUpperCase() || "U"}
            </div>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
