import { Search, Play, Film, Globe, Sparkles, ShoppingBag, LayoutDashboard, Command } from "lucide-react";

const commandRows = [
  { icon: Film, label: "Generate demo video", subtitle: "Create a cinematic demo", shortcut: "Enter" },
  { icon: Globe, label: "Marketing site demo", subtitle: "Showcase your landing page", shortcut: "" },
  { icon: Sparkles, label: "AI SaaS demo", subtitle: "Highlight your AI features", shortcut: "" },
  { icon: ShoppingBag, label: "E-commerce demo", subtitle: "Walk through your store", shortcut: "" },
  { icon: LayoutDashboard, label: "Dashboard demo", subtitle: "Show your analytics", shortcut: "" },
];

function AppIcon({ icon: Icon }: { icon: React.ElementType }) {
  return (
    <div className="w-8 h-8 rounded-md bg-surface-card border border-hairline flex items-center justify-center shrink-0">
      <Icon className="w-4 h-4 text-mute" />
    </div>
  );
}

function Keycap({ children }: { children: React.ReactNode }) {
  return <kbd className="keycap shrink-0">{children}</kbd>;
}

export function CommandPaletteMockup() {
  return (
    <div className="w-full max-w-2xl mx-auto rounded-lg bg-surface border border-hairline overflow-hidden">
      {/* Header strip with traffic lights + search */}
      <div className="h-10 bg-surface-card border-b border-hairline flex items-center px-4 gap-3">
        <div className="flex gap-2 shrink-0">
          <div className="w-3 h-3 rounded-full bg-[#FF5F57]" />
          <div className="w-3 h-3 rounded-full bg-[#FEBC2E]" />
          <div className="w-3 h-3 rounded-full bg-[#28C840]" />
        </div>
        <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-md bg-surface-elevated">
          <Search className="w-3.5 h-3.5 text-mute" />
          <span className="text-caption-md text-mute">Type a command or search demos...</span>
        </div>
      </div>

      {/* Command rows */}
      <div className="p-2 space-y-0.5">
        {commandRows.map((row, i) => (
          <div
            key={row.label}
            className={`flex items-center gap-3 px-3 py-2 rounded-sm ${
              i === 0 ? "bg-surface-card" : "bg-transparent"
            }`}
          >
            <AppIcon icon={row.icon} />
            <div className="flex-1 min-w-0">
              <div className="text-body-md text-on-dark truncate">{row.label}</div>
              <div className="text-caption-md text-mute truncate">{row.subtitle}</div>
            </div>
            {row.shortcut && <Keycap>{row.shortcut}</Keycap>}
          </div>
        ))}
      </div>

      {/* Bottom keycap hint cluster */}
      <div className="h-10 border-t border-hairline flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <Command className="w-3.5 h-3.5 text-mute" />
          <span className="text-caption-sm text-mute">Tip: Press</span>
          <Keycap>Esc</Keycap>
          <span className="text-caption-sm text-mute">to close</span>
        </div>
        <div className="flex items-center gap-2">
          <Keycap>&uarr;&darr;</Keycap>
          <span className="text-caption-sm text-mute">Navigate</span>
        </div>
      </div>
    </div>
  );
}
