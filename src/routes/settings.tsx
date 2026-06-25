import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { DEFAULT_SETTINGS, getSettings, saveSettings, type Settings } from "@/lib/storage";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — ccx analyzer" },
      { name: "description", content: "Configure your AI provider key for optional AI analysis. Keys are stored locally in your browser." },
      { property: "og:title", content: "Settings — ccx analyzer" },
      { property: "og:description", content: "Bring your own OpenAI-compatible API key, model, and base URL for opt-in AI scoring. Stored locally, never sent to ccx." },
      { property: "og:url", content: "https://ccx-analyzer.lovable.app/settings" },
    ],
    links: [{ rel: "canonical", href: "https://ccx-analyzer.lovable.app/settings" }],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const [s, setS] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  useEffect(() => setS(getSettings()), []);

  function update<K extends keyof Settings>(k: K, v: Settings[K]) {
    setS((prev) => ({ ...prev, [k]: v }));
    setSaved(false);
  }

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto px-6 py-10">
        <h1 className="font-mono text-xl text-foreground">settings</h1>
        <p className="font-mono text-xs text-muted-foreground mt-2">
          AI analysis is optional. When enabled, your key is sent only with that analysis request
          and is never stored on a server. It lives in your browser's localStorage only.
        </p>

        <div className="mt-8 space-y-5">
          <Field label="API key">
            <input
              type="password"
              value={s.apiKey ?? ""}
              onChange={(e) => update("apiKey", e.target.value)}
              placeholder="sk-…"
              className="w-full bg-background border border-border rounded-md px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
            />
          </Field>
          <Field label="Model">
            <input
              type="text"
              value={s.model}
              onChange={(e) => update("model", e.target.value)}
              className="w-full bg-background border border-border rounded-md px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
            />
            <div className="font-mono text-[10px] text-muted-foreground mt-1">
              Examples: gpt-4o-mini, gpt-4o, claude-3-5-sonnet (via OpenRouter), gemini-2.5-flash
              (via OpenAI-compatible Gemini endpoint).
            </div>
          </Field>
          <Field label="Base URL">
            <input
              type="text"
              value={s.baseUrl}
              onChange={(e) => update("baseUrl", e.target.value)}
              className="w-full bg-background border border-border rounded-md px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
            />
            <div className="font-mono text-[10px] text-muted-foreground mt-1">
              Any OpenAI-compatible /v1 endpoint (OpenAI, OpenRouter, Together, Groq, local
              llama.cpp, etc.).
            </div>
          </Field>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={() => {
                saveSettings(s);
                setSaved(true);
              }}
              className="font-mono text-xs px-4 py-2 rounded-md bg-primary text-primary-foreground hover:opacity-90"
            >
              save
            </button>
            <button
              onClick={() => {
                setS({ ...DEFAULT_SETTINGS, apiKey: "" });
                saveSettings({ ...DEFAULT_SETTINGS, apiKey: "" });
                setSaved(true);
              }}
              className="font-mono text-xs px-4 py-2 rounded-md border border-border hover:border-destructive hover:text-destructive"
            >
              clear key
            </button>
            {saved && <span className="font-mono text-[10px] text-primary">saved.</span>}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">
        {label}
      </div>
      {children}
    </label>
  );
}
