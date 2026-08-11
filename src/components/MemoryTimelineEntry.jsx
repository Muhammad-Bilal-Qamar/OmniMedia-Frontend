import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Search,
  Target,
  FileText,
  ShieldCheck,
  UserCheck,
  Info,
} from "lucide-react";

const KIND_META = {
  research: { icon: Search, color: "text-cyan-400", bg: "bg-cyan-950/30", border: "border-cyan-800/30" },
  seo: { icon: Target, color: "text-purple-400", bg: "bg-purple-950/30", border: "border-purple-800/30" },
  draft: { icon: FileText, color: "text-indigo-400", bg: "bg-indigo-950/30", border: "border-indigo-800/30" },
  critique: { icon: ShieldCheck, color: "text-amber-400", bg: "bg-amber-950/30", border: "border-amber-800/30" },
  human_decision: { icon: UserCheck, color: "text-emerald-400", bg: "bg-emerald-950/30", border: "border-emerald-800/30" },
  system: { icon: Info, color: "text-slate-400", bg: "bg-slate-900/40", border: "border-slate-800/40" },
};

/**
 * Renders a single memory/timeline event with a collapsed summary view and
 * an expandable "view full detail" section - satisfies requirement (2)'s
 * "some detail shown, user can click to see the whole critique".
 */
export default function MemoryTimelineEntry({ event }) {
  const [expanded, setExpanded] = useState(false);
  const meta = KIND_META[event.kind] || KIND_META.system;
  const IconComp = meta.icon;

  const timeLabel = event.timestamp
    ? new Date(event.timestamp * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : "";

  return (
    <div className={`rounded-xl border ${meta.border} ${meta.bg} overflow-hidden`}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-start justify-between gap-3 p-3.5 text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-start space-x-3 min-w-0">
          <div className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${meta.bg} ${meta.color}`}>
            <IconComp className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <span className={`text-xs font-semibold ${meta.color}`}>{event.title}</span>
              {timeLabel && <span className="text-[10px] text-slate-500">{timeLabel}</span>}
            </div>
            <p className="text-xs text-slate-400 mt-1 line-clamp-2">{event.summary}</p>
          </div>
        </div>
        <div className="shrink-0 text-slate-500 mt-1">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {expanded && (
        <div className="px-3.5 pb-3.5">
          <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/60 text-xs text-slate-300 whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto">
            {event.detail}
          </div>
        </div>
      )}
    </div>
  );
}
