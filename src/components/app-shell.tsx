import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const nav = [
    { to: "/", label: "Sessions" },
    { to: "/settings", label: "Settings" },
    { to: "/docs", label: "Docs" },
  ] as const;
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border/60 bg-sidebar/80 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 group">
            <span className="font-mono text-primary text-lg">▍</span>
            <span className="font-mono text-sm tracking-wide text-foreground">
              ccx<span className="text-muted-foreground">/analyzer</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            {nav.map((n) => {
              const active = pathname === n.to || (n.to !== "/" && pathname.startsWith(n.to));
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={
                    "px-3 py-1.5 rounded-md font-mono text-xs uppercase tracking-wider transition-colors " +
                    (active
                      ? "text-primary bg-primary/10"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50")
                  }
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto font-mono text-[10px] text-muted-foreground">
            stateless · BYO key · local-only
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border/60 py-4 text-center font-mono text-[11px] text-muted-foreground">
        ccx-analyzer · open source · runs anywhere
      </footer>
    </div>
  );
}

export function ScoreRing({ value, label }: { value: number; label: string }) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const off = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  const color =
    value >= 75 ? "var(--color-primary)" : value >= 50 ? "var(--color-chart-3)" : "var(--color-destructive)";
  return (
    <div className="flex flex-col items-center gap-2">
      <svg width="80" height="80" viewBox="0 0 80 80" className="-rotate-90">
        <circle cx="40" cy="40" r={r} stroke="var(--color-border)" strokeWidth="6" fill="none" />
        <circle
          cx="40"
          cy="40"
          r={r}
          stroke={color}
          strokeWidth="6"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={off}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
      </svg>
      <div className="text-center">
        <div className="font-mono text-2xl text-foreground -mt-12 mb-6">{value}</div>
        <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          {label}
        </div>
      </div>
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/50 p-4">
      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="font-mono text-xl text-foreground mt-1">{value}</div>
      {sub && <div className="font-mono text-[10px] text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
}
