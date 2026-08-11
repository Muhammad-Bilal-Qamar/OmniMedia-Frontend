import React, { useState } from "react";
import { CheckCircle2, RefreshCw, ShieldAlert, Loader2 } from "lucide-react";

/**
 * Human-in-the-loop decision panel shown whenever the pipeline is paused
 * awaiting a human decision (status === "AwaitingHuman"). This is what
 * prevents the writer/editor agents from looping forever - the graph
 * cannot proceed to another revision (or to publish) without an explicit
 * decision submitted here.
 */
export default function HumanReviewPanel({ editorFeedback, revisionCount, onSubmitDecision, isSubmitting }) {
  const [notes, setNotes] = useState("");
  const [pendingAction, setPendingAction] = useState(null);

  const handleApprove = () => {
    setPendingAction("approve");
    onSubmitDecision("approve", notes);
  };

  const handleRequestRevision = () => {
    setPendingAction("revise");
    onSubmitDecision("revise", notes);
  };

  return (
    <div className="p-4 sm:p-5 rounded-xl bg-amber-950/20 border border-amber-700/40 space-y-4">
      <div className="flex items-center space-x-2 text-amber-300">
        <ShieldAlert className="h-4 w-4" />
        <span className="text-xs font-bold uppercase tracking-wide">
          Human Review Required — Revision {revisionCount}
        </span>
      </div>

      <p className="text-xs text-slate-300 leading-relaxed">
        The editor agent has reviewed this draft (see the critique on the left, expand for full
        detail). The pipeline will <strong className="text-amber-300">not continue</strong> until
        you approve it or request another revision — this keeps the writer/editor agents from
        looping indefinitely on their own.
      </p>

      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
          Notes for the writer (optional, used only if you request a revision)
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Make the intro punchier, add a real-world example in section 2..."
          rows={2}
          className="w-full bg-slate-950/70 border border-slate-700/70 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 resize-none"
          disabled={isSubmitting}
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          onClick={handleRequestRevision}
          disabled={isSubmitting}
          className="flex-1 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
        >
          {isSubmitting && pendingAction === "revise" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          <span>Request Revision</span>
        </button>

        <button
          onClick={handleApprove}
          disabled={isSubmitting}
          className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-xs font-bold text-white shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
        >
          {isSubmitting && pendingAction === "approve" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          <span>Approve Draft</span>
        </button>
      </div>
    </div>
  );
}
