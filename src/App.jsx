import React, { useState, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import {
  Sparkles,
  Search,
  FileText,
  Edit3,
  CheckCircle2,
  RefreshCw,
  Copy,
  Check,
  Download,
  AlertCircle,
  Clock,
  Layers,
  Brain,
  Zap,
  BookOpen,
  ShieldCheck,
  Target,
  History,
  KeyRound,
} from "lucide-react";

import ApiKeyModal from "./components/ApiKeyModal";
import HumanReviewPanel from "./components/HumanReviewPanel";
import MemoryTimelineEntry from "./components/MemoryTimelineEntry";
import { getStoredGroqKey, hasStoredGroqKey, clearStoredGroqKey } from "./lib/apiKey";

const API_BASE_URL = "http://localhost:8000";

const PRESET_TOPICS = [
  "Autonomous AI Agents in Enterprise Systems 2026",
  "Quantum Computing Breakthroughs & Encryption Risks",
  "Solid-State Batteries: Commercialization Milestones",
  "The Evolution of Next-Generation Web Frameworks",
];

// Workflow Stage Definitions
const STAGES = [
  { id: "Initializing", label: "Initializing", icon: Brain },
  { id: "Researching", label: "Research + SEO", icon: Search },
  { id: "Drafting", label: "Drafting", icon: FileText },
  { id: "Editing", label: "Editing", icon: Edit3 },
  { id: "AwaitingHuman", label: "Human Review", icon: ShieldCheck },
  { id: "Ready", label: "Ready", icon: CheckCircle2 },
];

export default function App() {
  // --- API key gating state ---
  const [groqKey, setGroqKey] = useState(null); // null = not yet checked; "" or valid string once checked
  const [showKeyModal, setShowKeyModal] = useState(false);

  useEffect(() => {
    if (hasStoredGroqKey()) {
      setGroqKey(getStoredGroqKey());
      setShowKeyModal(false);
    } else {
      setGroqKey("");
      setShowKeyModal(true);
    }
  }, []);

  const handleKeyAccepted = (key) => {
    setGroqKey(key);
    setShowKeyModal(false);
  };

  const handleResetKey = () => {
    clearStoredGroqKey();
    setGroqKey("");
    setShowKeyModal(true);
  };

  // --- Pipeline state ---
  const [topic, setTopic] = useState("");
  const [jobId, setJobId] = useState(null);
  const [jobStatus, setJobStatus] = useState("Idle");
  const [jobState, setJobState] = useState({
    topic: "",
    research_data: "",
    seo_data: "",
    draft: "",
    editor_feedback: "",
    editor_feedback_full: "",
    revision_count: 0,
    current_agent_status: "Idle",
    awaiting_human: false,
  });
  const [memoryTimeline, setMemoryTimeline] = useState([]);

  const [activeLeftTab, setActiveLeftTab] = useState("research");
  const [isEditingManually, setIsEditingManually] = useState(false);
  const [manualDraft, setManualDraft] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false);

  const authHeaders = useCallback(
    () => ({
      "Content-Type": "application/json",
      "X-Groq-Api-Key": groqKey || "",
    }),
    [groqKey]
  );

  // Sync manual draft with backend state when updated
  useEffect(() => {
    if (jobState.draft && !isEditingManually) {
      setManualDraft(jobState.draft);
    }
  }, [jobState.draft, isEditingManually]);

  // Fetch the memory/timeline log whenever we have a job
  const fetchMemory = useCallback(async (id) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/memory/${id}`);
      if (res.ok) {
        const data = await res.json();
        setMemoryTimeline(data.recall || []);
      }
    } catch (err) {
      console.error("Memory fetch error:", err);
    }
  }, []);

  // Polling logic
  useEffect(() => {
    let intervalId = null;

    const activeStatuses = ["Initializing", "Running"];
    if (jobId && activeStatuses.includes(jobStatus)) {
      intervalId = setInterval(async () => {
        try {
          const res = await fetch(`${API_BASE_URL}/api/status/${jobId}`);
          if (!res.ok) {
            throw new Error(`Failed to fetch job status: ${res.statusText}`);
          }
          const data = await res.json();
          setJobStatus(data.status);
          if (data.state) {
            setJobState(data.state);
          }
          if (data.status === "AwaitingHuman") {
            setIsLoading(false);
            fetchMemory(jobId);
            clearInterval(intervalId);
          }
          if (data.status === "Ready") {
            setIsLoading(false);
            fetchMemory(jobId);
            clearInterval(intervalId);
          }
          if (data.status === "Error") {
            const errDetail =
              data.error || data.state?.current_agent_status || "Pipeline execution failed";
            setErrorMsg(errDetail);
            setIsLoading(false);
            fetchMemory(jobId);
            clearInterval(intervalId);
          }
        } catch (err) {
          console.error("Polling error:", err);
          setErrorMsg(err.message);
          setIsLoading(false);
        }
      }, 2000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [jobId, jobStatus, fetchMemory]);

  const handleGenerate = async (selectedTopic) => {
    const targetTopic = selectedTopic || topic;
    if (!targetTopic || !targetTopic.trim()) return;

    if (!hasStoredGroqKey()) {
      setShowKeyModal(true);
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setIsPublished(false);
    setIsEditingManually(false);
    setMemoryTimeline([]);
    setJobStatus("Initializing");
    setJobState({
      topic: targetTopic,
      research_data: "",
      seo_data: "",
      draft: "",
      editor_feedback: "",
      editor_feedback_full: "",
      revision_count: 0,
      current_agent_status: "Initializing Pipeline...",
      awaiting_human: false,
    });

    try {
      const res = await fetch(`${API_BASE_URL}/api/generate`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ topic: targetTopic }),
      });

      if (!res.ok) {
        const errData = await res.json();
        if (res.status === 401) {
          // Backend rejected the key outright - re-open the gate.
          clearStoredGroqKey();
          setGroqKey("");
          setShowKeyModal(true);
        }
        throw new Error(errData.detail || "Failed to start generation job.");
      }

      const data = await res.json();
      setJobId(data.job_id);
    } catch (err) {
      console.error(err);
      setErrorMsg(
        err.message ||
          "Could not connect to backend server. Make sure FastAPI is running on port 8000."
      );
      setIsLoading(false);
      setJobStatus("Error");
    }
  };

  const handleSubmitDecision = async (decision, notes) => {
    if (!jobId) return;
    setIsSubmittingDecision(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/decision/${jobId}`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ decision, notes: notes || "" }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || "Failed to submit decision.");
      }

      setJobStatus("Running");
      setIsLoading(true);
      if (decision === "approve") {
        setIsPublished(true);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || "Failed to submit your decision to the backend.");
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const handleCopyMarkdown = () => {
    const content = isEditingManually ? manualDraft : jobState.draft;
    navigator.clipboard.writeText(content);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleExportMarkdown = () => {
    const content = isEditingManually ? manualDraft : jobState.draft;
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(jobState.topic || "article").toLowerCase().replace(/[^a-z0-9]/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Determine current active visual stage index
  const getCurrentStageIndex = () => {
    const status = jobState.current_agent_status || jobStatus;
    if (jobStatus === "AwaitingHuman") return 4;
    if (status.includes("Researching")) return 1;
    if (status.includes("Drafting") || status.includes("Revising")) return 2;
    if (status.includes("Editing") || status.includes("Awaiting Human")) return 3;
    if (jobStatus === "Ready" || status.includes("Ready")) return 5;
    if (jobStatus === "Initializing") return 0;
    return 0;
  };

  const currentStageIdx = getCurrentStageIndex();

  // Metrics
  const currentContent = isEditingManually ? manualDraft : jobState.draft;
  const wordCount = currentContent
    ? currentContent.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const charCount = currentContent ? currentContent.length : 0;
  const readTime = Math.ceil(wordCount / 200) || 0;

  const isAwaitingHuman = jobStatus === "AwaitingHuman";

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans">
      {/* UNSKIPPABLE API KEY MODAL */}
      {showKeyModal && <ApiKeyModal onKeyAccepted={handleKeyAccepted} />}

      {/* TOP NAVIGATION BAR */}
      <header className="border-b border-slate-800/80 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 p-[1px] shadow-lg shadow-cyan-500/20">
              <div className="h-full w-full bg-slate-950 rounded-[11px] flex items-center justify-center">
                <Zap className="h-5 w-5 text-cyan-400 fill-cyan-400/20" />
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-sky-300 to-purple-400">
                  OmniMedia Studio
                </span>
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  v2.0 Human-in-the-Loop
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Parallel Research + SEO, then Human-Reviewed Drafting
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={handleResetKey}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-slate-800/60 border border-slate-700/60 text-xs text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40 transition-colors"
              title="Change Groq API key"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">API Key</span>
            </button>

            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-slate-800/60 border border-slate-700/60 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${jobStatus === "Error" ? "bg-rose-500" : isLoading ? "bg-amber-400 animate-ping" : isAwaitingHuman ? "bg-amber-400" : "bg-emerald-400"}`}
              ></span>
              <span className="text-slate-300 font-medium">
                {jobStatus === "Idle" ? "System Ready" : jobStatus}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* INPUT SECTION */}
        <section className="glass-panel rounded-2xl p-6 sm:p-8 relative overflow-hidden">
          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="flex items-center space-x-2 text-cyan-400 font-medium text-sm">
              <Sparkles className="h-4 w-4" />
              <span>Multi-Agent AI Content Production</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              What article would you like to produce today?
            </h1>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
                  placeholder="Enter a topic (e.g. Impact of Quantum Computing on Cybersecurity in 2026)..."
                  className="w-full bg-slate-950/80 border border-slate-700/80 rounded-xl px-4 py-3.5 pl-11 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 transition-all text-sm shadow-inner"
                  disabled={isLoading}
                />
                <Search className="absolute left-3.5 top-4 h-4 w-4 text-slate-500" />
              </div>

              <button
                onClick={() => handleGenerate()}
                disabled={isLoading || !topic.trim()}
                className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 font-semibold text-white text-sm shadow-lg shadow-cyan-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center space-x-2 min-w-[170px]"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Agents Working...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Generate Article</span>
                  </>
                )}
              </button>
            </div>

            {/* PRESET SUGGESTIONS */}
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400 flex items-center mr-1">
                <BookOpen className="h-3.5 w-3.5 mr-1 text-slate-500" /> Topic
                Ideas:
              </span>
              {PRESET_TOPICS.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setTopic(preset);
                    handleGenerate(preset);
                  }}
                  disabled={isLoading}
                  className="text-xs bg-slate-800/60 hover:bg-slate-700/80 border border-slate-700/50 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 rounded-lg px-3 py-1.5 transition-all text-left truncate max-w-xs"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* ERROR DISCLOSURE */}
          {errorMsg && (
            <div className="mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-start space-x-3">
              <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Pipeline Error</p>
                <p className="text-xs text-rose-300/80 mt-1">{errorMsg}</p>
              </div>
            </div>
          )}
        </section>

        {/* PROGRESS VISUALIZER (LIVE STEPPER) */}
        <section className="glass-panel rounded-2xl p-6 relative">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  Agent Workflow Pipeline
                </h3>
                <p className="text-xs text-slate-400">
                  Research + SEO run in parallel, then Human-Reviewed revisions
                </p>
              </div>
            </div>

            {/* Revision Counter Badge */}
            {jobState.revision_count > 0 && (
              <div className="px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-semibold flex items-center space-x-1.5">
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Revision #{jobState.revision_count}</span>
              </div>
            )}
          </div>

          {/* STEPPER GRID */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {STAGES.map((stage, idx) => {
              const IconComp = stage.icon;
              const isActive = idx === currentStageIdx && (isLoading || isAwaitingHuman);
              const isPassed = idx < currentStageIdx || jobStatus === "Ready";

              return (
                <div
                  key={stage.id}
                  className={`p-4 rounded-xl border transition-all duration-300 flex flex-col items-center text-center relative ${
                    isActive
                      ? "bg-cyan-950/40 border-cyan-500/80 shadow-lg shadow-cyan-500/10 ring-1 ring-cyan-500/50 scale-[1.02]"
                      : isPassed
                        ? "bg-slate-900/80 border-slate-700/80 text-emerald-400"
                        : "bg-slate-950/40 border-slate-800/60 text-slate-500"
                  }`}
                >
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center mb-2.5 transition-colors ${
                      isActive
                        ? "bg-cyan-500/20 text-cyan-400 ring-2 ring-cyan-500/40"
                        : isPassed
                          ? "bg-emerald-500/20 text-emerald-400"
                          : "bg-slate-800/60 text-slate-600"
                    }`}
                  >
                    {isActive ? (
                      <IconComp className="h-5 w-5 animate-pulse" />
                    ) : isPassed ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <IconComp className="h-5 w-5" />
                    )}
                  </div>

                  <span
                    className={`text-xs font-bold ${isActive ? "text-cyan-300" : isPassed ? "text-slate-200" : "text-slate-500"}`}
                  >
                    {stage.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* SPLIT-SCREEN OUTPUT PANEL */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[580px]">
          {/* LEFT PANEL: RESEARCH / SEO / CRITIQUE LOG */}
          <div className="lg:col-span-5 glass-panel rounded-2xl flex flex-col overflow-hidden border border-slate-800">
            <div className="flex border-b border-slate-800/80 bg-slate-950/60 p-2 overflow-x-auto">
              <button
                onClick={() => setActiveLeftTab("research")}
                className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center space-x-2 transition-all whitespace-nowrap ${
                  activeLeftTab === "research"
                    ? "bg-slate-800 text-cyan-300 shadow-sm border border-slate-700/80"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                <span>Research</span>
              </button>

              <button
                onClick={() => setActiveLeftTab("seo")}
                className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center space-x-2 transition-all whitespace-nowrap ${
                  activeLeftTab === "seo"
                    ? "bg-slate-800 text-purple-300 shadow-sm border border-slate-700/80"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                <span>SEO Brief</span>
              </button>

              <button
                onClick={() => setActiveLeftTab("feedback")}
                className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center space-x-2 transition-all whitespace-nowrap ${
                  activeLeftTab === "feedback"
                    ? "bg-slate-800 text-amber-300 shadow-sm border border-slate-700/80"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Critique ({jobState.revision_count})</span>
              </button>

              <button
                onClick={() => setActiveLeftTab("timeline")}
                className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center space-x-2 transition-all whitespace-nowrap ${
                  activeLeftTab === "timeline"
                    ? "bg-slate-800 text-emerald-300 shadow-sm border border-slate-700/80"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span>Memory Log</span>
              </button>
            </div>

            <div className="flex-1 p-6 overflow-y-auto max-h-[520px] text-xs leading-relaxed space-y-4">
              {activeLeftTab === "research" && (
                <div>
                  {jobState.research_data ? (
                    <div className="prose prose-invert prose-xs max-w-none text-slate-300 space-y-3">
                      <div className="p-3 rounded-lg bg-cyan-950/30 border border-cyan-800/30 text-cyan-300 font-medium mb-3 flex items-center space-x-2">
                        <Brain className="h-4 w-4 shrink-0" />
                        <span>Synthesized Real-Time Data & Statistics</span>
                      </div>
                      <ReactMarkdown>{jobState.research_data}</ReactMarkdown>
                    </div>
                  ) : (
                    <div className="h-64 flex flex-col items-center justify-center text-slate-500 space-y-2">
                      <Search className="h-8 w-8 text-slate-600 animate-pulse" />
                      <p>Research data will appear here once gathered...</p>
                    </div>
                  )}
                </div>
              )}

              {activeLeftTab === "seo" && (
                <div>
                  {jobState.seo_data ? (
                    <div className="prose prose-invert prose-xs max-w-none text-slate-300 space-y-3">
                      <div className="p-3 rounded-lg bg-purple-950/30 border border-purple-800/30 text-purple-300 font-medium mb-3 flex items-center space-x-2">
                        <Target className="h-4 w-4 shrink-0" />
                        <span>Keyword & Structure Recommendations</span>
                      </div>
                      <ReactMarkdown>{jobState.seo_data}</ReactMarkdown>
                    </div>
                  ) : (
                    <div className="h-64 flex flex-col items-center justify-center text-slate-500 space-y-2">
                      <Target className="h-8 w-8 text-slate-600 animate-pulse" />
                      <p>SEO brief runs in parallel with research and will appear here...</p>
                    </div>
                  )}
                </div>
              )}

              {activeLeftTab === "feedback" && (
                <div>
                  {jobState.editor_feedback ? (
                    <div className="space-y-4">
                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-700/80 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-200">
                            Latest Editor Critique
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                              jobStatus === "Ready"
                                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                                : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                            }`}
                          >
                            {jobStatus === "Ready" ? "APPROVED" : "AWAITING YOUR DECISION"}
                          </span>
                        </div>
                        <p className="text-slate-300 text-xs mt-2 whitespace-pre-wrap">
                          {jobState.editor_feedback}
                        </p>
                        {jobState.editor_feedback_full &&
                          jobState.editor_feedback_full !== jobState.editor_feedback && (
                            <details className="pt-1">
                              <summary className="text-cyan-400 cursor-pointer text-[11px] font-medium hover:text-cyan-300">
                                View full critique
                              </summary>
                              <p className="text-slate-400 text-xs mt-2 whitespace-pre-wrap border-t border-slate-800 pt-2">
                                {jobState.editor_feedback_full}
                              </p>
                            </details>
                          )}
                      </div>
                    </div>
                  ) : (
                    <div className="h-64 flex flex-col items-center justify-center text-slate-500 space-y-2">
                      <Edit3 className="h-8 w-8 text-slate-600 animate-pulse" />
                      <p>Editor critique will appear after drafting...</p>
                    </div>
                  )}
                </div>
              )}

              {activeLeftTab === "timeline" && (
                <div className="space-y-3">
                  {memoryTimeline.length > 0 ? (
                    memoryTimeline
                      .slice()
                      .reverse()
                      .map((event) => <MemoryTimelineEntry key={event.id} event={event} />)
                  ) : (
                    <div className="h-64 flex flex-col items-center justify-center text-slate-500 space-y-2">
                      <History className="h-8 w-8 text-slate-600 animate-pulse" />
                      <p className="text-center px-4">
                        Full agent memory log (research, SEO, drafts, critiques, and your
                        decisions) will appear here as the pipeline runs.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: LIVE MARKDOWN RENDER */}
          <div className="lg:col-span-7 glass-panel rounded-2xl flex flex-col overflow-hidden border border-slate-800">
            <div className="px-5 py-3.5 border-b border-slate-800/80 bg-slate-950/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-3">
                <FileText className="h-4 w-4 text-cyan-400" />
                <span className="font-semibold text-xs text-white">
                  Article Output Draft
                </span>
                <span className="text-[11px] text-slate-400 flex items-center space-x-2">
                  <span>{wordCount} words</span>
                  <span>•</span>
                  <span>{charCount} chars</span>
                  <span>•</span>
                  <span className="flex items-center">
                    <Clock className="h-3 w-3 mr-1 inline" />
                    {readTime} min read
                  </span>
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setIsEditingManually(!isEditingManually)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all ${
                    isEditingManually
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>
                    {isEditingManually ? "Viewing Rendered" : "Edit Manually"}
                  </span>
                </button>

                <button
                  onClick={handleCopyMarkdown}
                  disabled={!currentContent}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors disabled:opacity-50"
                  title="Copy Markdown"
                >
                  {isCopied ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>

                <button
                  onClick={handleExportMarkdown}
                  disabled={!currentContent}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors disabled:opacity-50"
                  title="Export .md"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 p-6 sm:p-8 overflow-y-auto max-h-[520px]">
              {isEditingManually ? (
                <textarea
                  value={manualDraft}
                  onChange={(e) => setManualDraft(e.target.value)}
                  placeholder="Edit article Markdown here..."
                  className="w-full h-full min-h-[400px] bg-slate-950/90 text-slate-200 font-mono text-xs p-4 rounded-xl border border-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 leading-relaxed resize-none"
                />
              ) : jobState.draft ? (
                <div className="prose prose-invert prose-slate max-w-none text-slate-200 text-sm leading-relaxed space-y-4">
                  <ReactMarkdown>{jobState.draft}</ReactMarkdown>
                </div>
              ) : (
                <div className="h-72 flex flex-col items-center justify-center text-slate-500 space-y-3">
                  <div className="h-12 w-12 rounded-2xl bg-slate-800/50 flex items-center justify-center text-slate-600">
                    <FileText className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium text-slate-400">
                    No article generated yet.
                  </p>
                  <p className="text-xs text-slate-500 max-w-xs text-center">
                    Enter a topic above and click "Generate Article" to trigger
                    the multi-agent pipeline.
                  </p>
                </div>
              )}
            </div>

            {/* HUMAN-IN-THE-LOOP ACTION AREA */}
            {jobState.draft && (
              <div className="p-4 border-t border-slate-800/80 bg-slate-950/80 space-y-3">
                {isAwaitingHuman ? (
                  <HumanReviewPanel
                    editorFeedback={jobState.editor_feedback}
                    revisionCount={jobState.revision_count}
                    onSubmitDecision={handleSubmitDecision}
                    isSubmitting={isSubmittingDecision}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center space-x-2 text-xs text-slate-400">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <span>
                        {isPublished
                          ? "Approved by you — ready to publish"
                          : "Human-in-the-Loop Review Stage"}
                      </span>
                    </div>

                    <div className="flex items-center space-x-3">
                      <button
                        onClick={() => setIsEditingManually(!isEditingManually)}
                        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-all"
                      >
                        Edit Manually
                      </button>

                      {isPublished && (
                        <span className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white shadow-lg shadow-emerald-500/20 flex items-center space-x-2">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Article Published!</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-800/60 py-4 text-center text-xs text-slate-500">
        OmniMedia Studio • LangGraph Multi-Agent Content Architecture (Parallel
        Research/SEO + Human-in-the-Loop) • ChatGroq Llama-3.3 Powered
      </footer>
    </div>
  );
}
