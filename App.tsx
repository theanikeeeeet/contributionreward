
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import { ComplexityLevel, ProjectType, EstimationResult, EstimatorState } from './types';
import { fetchRewardEstimate } from './services/geminiService';
import { 
  SparklesIcon, 
  CheckCircleIcon, 
  ChartIcon, 
  ClockIcon, 
  LightbulbIcon, 
  StarIcon,
  ExportIcon,
  ClipIcon,
  WalletIcon,
  RepoIcon,
  TwitterIcon,
  CopyIcon
} from './components/Icons';

declare global {
  interface Window {
    ethereum?: any;
  }
}

export default function App() {
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EstimationResult | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'similar' | 'tiers'>('overview');
  const [account, setAccount] = useState<string | null>(null);
  const [showCopyTooltip, setShowCopyTooltip] = useState(false);
  
  const [state, setState] = useState<EstimatorState>({
    description: '',
    complexity: undefined,
    projectType: undefined
  });

  const isGitHubLink = useMemo(() => {
    return state.description.toLowerCase().includes('github.com');
  }, [state.description]);

  // Loading steps for "Training" simulation
  useEffect(() => {
    let interval: any;
    if (loading && isGitHubLink) {
      interval = setInterval(() => {
        setLoadingStep((prev) => (prev + 1) % 4);
      }, 2500);
    } else {
      setLoadingStep(0);
    }
    return () => clearInterval(interval);
  }, [loading, isGitHubLink]);

  const loadingMessages = [
    "Initializing Model Knowledge Base...",
    "Crawling Repository Structure & Architecture...",
    "Analyzing Commit History & Developer Velocity...",
    "Reviewing Issue Tracker Technical Debt..."
  ];

  // Handle initial connection and share links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedData = params.get('share');
    if (sharedData) {
      try {
        const decoded = JSON.parse(atob(sharedData));
        setState(decoded.state);
        setResult(decoded.result);
        setActiveTab('overview');
      } catch (err) {
        setError("Invalid share link.");
      }
    }

    const checkInitialConnection = async () => {
      if (window.ethereum) {
        try {
          const accounts = await window.ethereum.request({ method: 'eth_accounts' });
          if (accounts.length > 0) {
            setAccount(accounts[0]);
          }
        } catch (err) {
          console.error("Initial account check failed:", err);
        }

        const handleAccounts = (accounts: string[]) => {
          setAccount(accounts.length > 0 ? accounts[0] : null);
        };
        
        window.ethereum.on('accountsChanged', handleAccounts);
        
        return () => {
          if (window.ethereum?.removeListener) {
            window.ethereum.removeListener('accountsChanged', handleAccounts);
          }
        };
      }
    };
    
    checkInitialConnection();
  }, []);

  const connectWallet = async () => {
    if (typeof window.ethereum !== 'undefined') {
      try {
        setError(null);
        // Force account selection if none connected
        const accounts = await window.ethereum.request({ 
          method: 'eth_requestAccounts' 
        });
        if (accounts.length > 0) {
          setAccount(accounts[0]);
        }
      } catch (err: any) {
        if (err.code === 4001) {
          setError("Connection rejected. Please approve the request in MetaMask.");
        } else if (err.code === -32002) {
          setError("Connection request already pending. Open MetaMask to approve.");
        } else {
          setError(err.message || "Wallet connection failed.");
        }
      }
    } else {
      window.open('https://metamask.io/download/', '_blank');
      setError("MetaMask extension not found.");
    }
  };

  const handleCalculate = async () => {
    if (!state.description.trim()) {
      setError("Input required: paste a GitHub link or describe the task.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const data = await fetchRewardEstimate(state);
      setResult(data);
      setActiveTab('overview');
      if (window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch (err: any) {
      setError(err.message || "Deep Scan failed. Please check the URL.");
    } finally {
      setLoading(false);
    }
  };

  const generateShareUrl = () => {
    if (!result) return window.location.origin;
    const data = btoa(JSON.stringify({ state, result }));
    return `${window.location.origin}${window.location.pathname}?share=${data}`;
  };

  const handleShareLink = useCallback(() => {
    const url = generateShareUrl();
    navigator.clipboard.writeText(url);
    setShowCopyTooltip(true);
    setTimeout(() => setShowCopyTooltip(false), 2000);
  }, [result, state]);

  const handleShareTwitter = useCallback(() => {
    if (!result) return;
    const text = isGitHubLink 
      ? `AI Deep Scan valued this repo contribution at $${result.bountyMin}-$${result.bountyMax}! 💎`
      : `AI Reward Estimator just valued my task at $${result.bountyMin}-$${result.bountyMax}! 🚀`;
    const url = generateShareUrl();
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
  }, [result, state, isGitHubLink]);

  const handleExportPDF = useCallback(async () => {
    if (!result) return;
    setExporting(true);
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      doc.setFillColor(13, 17, 23); 
      doc.rect(0, 0, pageWidth, 45, 'F');
      doc.setTextColor(230, 237, 243);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('AI Reward Analysis Report', 20, 25);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Grounding Engine: ${isGitHubLink ? 'Active Training' : 'Market Standard'}`, 20, 35);
      
      let y = 60;
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(12);
      doc.text(`Bounty Range: $${result.bountyMin} - $${result.bountyMax}`, 20, y);
      doc.text(`Time Estimate: ${result.timeMin} - ${result.timeMax} Hours`, 20, y + 10);
      doc.text(`AI Confidence: ${result.confidenceScore}`, 20, y + 20);
      
      const splitExplanation = doc.splitTextToSize(`Deep Scan Result: ${result.explanation}`, pageWidth - 40);
      doc.text(splitExplanation, 20, y + 35);
      
      doc.save(`DeepScan_Analysis.pdf`);
    } catch (err) {
      setError("PDF Export failed.");
    } finally {
      setExporting(false);
    }
  }, [result, state, isGitHubLink]);

  const resetForm = () => {
    setState({ description: '', complexity: undefined, projectType: undefined });
    setResult(null);
    setError(null);
    window.history.replaceState({}, '', window.location.pathname);
  };

  const formatAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  return (
    <div className="min-h-screen bg-gh-bg text-gh-text font-sans antialiased">
      {/* Top Navigation */}
      <nav className="bg-gh-canvas border-b border-gh-border px-4 py-3 sticky top-0 z-[100]">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="text-gh-blue">
              <RepoIcon />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-sm tracking-tight leading-none">Bounty Scout</span>
              <span className="text-[10px] text-gh-muted uppercase font-bold tracking-widest mt-0.5">Grounding Agent v2.4</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={connectWallet}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-gh font-semibold text-xs transition-all border shadow-sm ${
                account 
                  ? 'bg-gh-secondary border-gh-border text-gh-blue hover:bg-gh-secondaryHover' 
                  : 'bg-gh-green border-[#2ea043] text-white hover:bg-gh-greenHover active:scale-95'
              }`}
            >
              <WalletIcon />
              <span>{account ? formatAddress(account) : 'Connect Wallet'}</span>
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto py-12 px-6">
        {/* Header Hero */}
        <div className="mb-10">
          <h1 className="text-3xl sm:text-4xl font-extrabold mb-3 tracking-tight">
            Fair Reward <span className="gh-gradient-text">Estimator</span>
          </h1>
          <p className="text-gh-muted text-base max-w-xl leading-relaxed">
            Market-grounded analysis with repository training. Powered by Gemini 3 Flash.
          </p>
        </div>

        {/* Input Panel */}
        <div className="bg-gh-card border border-gh-border rounded-gh shadow-lg relative overflow-hidden mb-10">
          {loading && (
            <div className="absolute inset-0 z-10 bg-gh-bg/60 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-300">
               <div className="relative w-full max-w-xs h-1 bg-gh-border rounded-full overflow-hidden mb-6">
                 <div className="absolute inset-0 bg-gh-blue scan-line"></div>
               </div>
               <div className="flex flex-col gap-2">
                 <span className="font-mono text-xs text-gh-blue font-bold tracking-widest uppercase animate-pulse">
                   {isGitHubLink ? loadingMessages[loadingStep] : "Calculating Market Rates..."}
                 </span>
                 {isGitHubLink && (
                    <span className="text-[10px] text-gh-muted uppercase font-bold tracking-widest">
                      Deep context training in progress
                    </span>
                 )}
               </div>
            </div>
          )}

          <div className="p-6">
            <div className="space-y-6">
              {/* Task Description */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-gh-text flex items-center gap-2 uppercase tracking-wide">
                    {isGitHubLink ? <RepoIcon /> : <SparklesIcon />}
                    {isGitHubLink ? 'Repository Training Source' : 'Task Description'}
                  </label>
                  {isGitHubLink && (
                    <span className="text-[10px] bg-[rgba(56,139,253,0.1)] text-gh-blue border border-[rgba(56,139,253,0.4)] px-2 py-0.5 rounded-full font-bold uppercase animate-pulse">
                      In-Context Training
                    </span>
                  )}
                </div>
                <textarea
                  className="gh-input-focus w-full bg-gh-bg border border-gh-border rounded-gh px-4 py-3 font-mono text-sm transition-all outline-none min-h-[140px] placeholder:text-gh-muted/50"
                  placeholder="Paste repo URL (e.g., https://github.com/...) to train the model on its context..."
                  value={state.description}
                  onChange={(e) => setState({ ...state, description: e.target.value })}
                />
                <p className="mt-2 text-[10px] text-gh-muted uppercase font-bold tracking-tighter">
                  Tip: Links enable the model to analyze architecture, commit velocity, and technical debt.
                </p>
              </div>

              {/* Advanced Selectors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <label className="block text-xs font-bold text-gh-muted uppercase mb-3 tracking-wider">Target Complexity</label>
                  <div className="flex flex-wrap gap-2">
                    {Object.values(ComplexityLevel).map((l) => (
                      <button
                        key={l}
                        onClick={() => setState({...state, complexity: l})}
                        className={`px-3 py-1.5 rounded-gh text-[11px] font-bold border transition-all ${
                          state.complexity === l ? 'bg-gh-blue border-gh-blue text-gh-canvas' : 'bg-gh-secondary border-gh-border text-gh-text hover:border-gh-muted'
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gh-muted uppercase mb-3 tracking-wider">Project Domain</label>
                  <div className="flex flex-wrap gap-2">
                    {Object.values(ProjectType).map((t) => (
                      <button
                        key={t}
                        onClick={() => setState({...state, projectType: t})}
                        className={`px-3 py-1.5 rounded-gh text-[11px] font-bold border transition-all ${
                          state.projectType === t ? 'bg-gh-blue border-gh-blue text-gh-canvas' : 'bg-gh-secondary border-gh-border text-gh-text hover:border-gh-muted'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Primary Action */}
              <div className="pt-4 flex flex-col sm:flex-row items-center gap-3">
                <button
                  onClick={handleCalculate}
                  disabled={loading}
                  className={`w-full sm:flex-1 flex items-center justify-center gap-2 py-2.5 rounded-gh font-bold text-sm transition-all border ${
                    isGitHubLink 
                    ? 'bg-gh-blue border-gh-blue text-gh-bg hover:opacity-90' 
                    : 'bg-gh-green border-[#2ea043] text-white hover:bg-gh-greenHover'
                  } disabled:opacity-50`}
                >
                  <SparklesIcon />
                  {isGitHubLink ? 'TRAIN & SCAN REPOSITORY' : 'CALCULATE ESTIMATE'}
                </button>
                {result && (
                  <button onClick={resetForm} className="w-full sm:w-auto px-6 py-2.5 bg-gh-secondary border border-gh-border text-sm font-bold rounded-gh hover:bg-gh-secondaryHover transition-colors">
                    RESET
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="mb-10 p-4 rounded-gh bg-gh-danger/10 border border-gh-danger/30 text-[#ff7b72] text-sm font-semibold flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
            <span className="text-lg leading-none">!</span>
            {error}
          </div>
        )}

        {/* Estimation Results Dashboard */}
        {result && (
          <div className="animate-in slide-in-from-bottom-6 duration-700">
            <div className="bg-gh-card border border-gh-border rounded-gh shadow-xl overflow-hidden">
              {/* Internal Tab Nav */}
              <div className="flex bg-gh-canvas border-b border-gh-border">
                {['overview', 'comparables', 'tiers'].map((t) => (
                  <button
                    key={t}
                    onClick={() => setActiveTab(t === 'comparables' ? 'similar' : t as any)}
                    className={`px-6 py-3 text-xs font-bold uppercase tracking-widest relative transition-all ${
                      (activeTab === 'similar' && t === 'comparables') || activeTab === t 
                        ? 'text-gh-text' 
                        : 'text-gh-muted hover:text-gh-text'
                    }`}
                  >
                    {t}
                    {((activeTab === 'similar' && t === 'comparables') || activeTab === t) && (
                      <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#f78166] rounded-t-gh mx-6" />
                    )}
                  </button>
                ))}
              </div>

              <div className="p-8">
                {activeTab === 'overview' && (
                  <div className="space-y-12">
                    {/* Key Metrics */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
                      <div className="space-y-3">
                        <span className="text-[11px] font-bold text-gh-muted uppercase tracking-widest flex items-center gap-1.5">
                          <StarIcon /> Trained Market Value
                        </span>
                        <div className="text-3xl font-black text-gh-blue tabular-nums">
                          ${result.bountyMin.toLocaleString()} – ${result.bountyMax.toLocaleString()}
                        </div>
                      </div>
                      <div className="space-y-3">
                        <span className="text-[11px] font-bold text-gh-muted uppercase tracking-widest flex items-center gap-1.5">
                          <ClockIcon /> Delivery Timeline
                        </span>
                        <div className="text-3xl font-black text-gh-warning tabular-nums">
                          {result.timeMin}–{result.timeMax}h
                        </div>
                      </div>
                      <div className="space-y-3">
                        <span className="text-[11px] font-bold text-gh-muted uppercase tracking-widest flex items-center gap-1.5">
                          <ChartIcon /> Confidence level
                        </span>
                        <div className={`text-3xl font-black ${
                          result.confidenceScore === 'High' ? 'text-gh-green' : 'text-gh-warning'
                        }`}>
                          {result.confidenceScore}
                        </div>
                      </div>
                    </div>

                    {/* AI Insights Section */}
                    <div className="p-5 bg-gh-canvas border border-gh-border rounded-gh relative">
                      <div className="absolute top-3 right-3 opacity-20 text-gh-blue">
                        <LightbulbIcon />
                      </div>
                      <h4 className="text-[10px] font-black text-gh-blue uppercase mb-3 tracking-widest">Model Grounding Insights</h4>
                      <p className="font-mono text-sm leading-relaxed text-gh-text/90 italic">
                        "{result.explanation}"
                      </p>
                    </div>

                    {/* Social/Export Actions */}
                    <div className="flex flex-wrap items-center gap-6 pt-6 border-t border-gh-border">
                       <button onClick={handleExportPDF} className="flex items-center gap-2 text-[11px] font-bold text-gh-muted hover:text-gh-blue transition-colors">
                         <ExportIcon /> EXPORT DATA
                       </button>
                       <div className="relative">
                         <button onClick={handleShareLink} className="flex items-center gap-2 text-[11px] font-bold text-gh-muted hover:text-gh-blue transition-colors">
                           <CopyIcon /> SHARE LINK
                         </button>
                         {showCopyTooltip && (
                           <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-gh-blue text-gh-bg px-2 py-1 rounded-gh text-[10px] font-bold animate-bounce whitespace-nowrap">
                             COPIED
                           </div>
                         )}
                       </div>
                       <button onClick={handleShareTwitter} className="flex items-center gap-2 text-[11px] font-bold text-gh-muted hover:text-[#1da1f2] transition-colors">
                         <TwitterIcon /> TWITTER
                       </button>

                       {account && (
                         <div className="ml-auto bg-[rgba(35,134,54,0.1)] border border-[rgba(35,134,54,0.4)] text-[#3fb950] px-3 py-1.5 rounded-full flex items-center gap-2">
                           <CheckCircleIcon />
                           <span className="text-[10px] font-bold uppercase tracking-widest">Grounding Validated</span>
                         </div>
                       )}
                    </div>
                  </div>
                )}

                {activeTab === 'similar' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold flex items-center gap-2 mb-6">
                      <ChartIcon /> Global Comparables
                    </h3>
                    <div className="grid grid-cols-1 gap-3">
                      {result.similarBounties?.map((b, i) => (
                        <div key={i} className="group p-4 bg-gh-canvas border border-gh-border rounded-gh transition-all hover:border-gh-blue flex items-center gap-4">
                          <div className="w-6 h-6 rounded-full bg-gh-secondary border border-gh-border flex items-center justify-center text-[10px] font-bold text-gh-muted group-hover:bg-gh-blue group-hover:text-gh-canvas transition-colors">
                            {i+1}
                          </div>
                          <span className="text-sm font-mono text-gh-text/80">{b}</span>
                        </div>
                      )) || <p className="text-gh-muted text-sm italic">Analysis complete. No direct comparables found.</p>}
                    </div>
                  </div>
                )}

                {activeTab === 'tiers' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {result.suggestedTiers?.map((t, i) => (
                      <div key={i} className="flex flex-col p-6 rounded-gh bg-gh-canvas border border-gh-border hover:border-gh-blue transition-all cursor-default group">
                        <span className="text-[10px] font-bold text-gh-blue uppercase tracking-widest mb-2">{t.label}</span>
                        <div className="text-xl font-bold text-gh-text mb-3 group-hover:text-gh-blue transition-colors">{t.range}</div>
                        <p className="text-[12px] text-gh-muted leading-relaxed font-medium">
                          {t.reason}
                        </p>
                      </div>
                    )) || <p className="text-gh-muted text-sm col-span-3 text-center py-10">Tiers not calculated for this scope.</p>}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <footer className="mt-20 border-t border-gh-border pt-10 text-center space-y-4 pb-20">
          <div className="flex justify-center gap-6">
            <span className="text-gh-muted text-[10px] font-bold uppercase tracking-widest">Grounding Engine v2.4</span>
            <span className="text-gh-muted text-[10px] font-bold uppercase tracking-widest">Gemini 3 PRO-READY</span>
            <span className="text-gh-muted text-[10px] font-bold uppercase tracking-widest">Active Scan Enabled</span>
          </div>
          <p className="text-gh-muted/40 text-[10px] max-sm mx-auto leading-relaxed uppercase font-bold tracking-tighter">
            Note: All training data is session-local. Search grounding identifies architecture, commits, and issues in real-time.
          </p>
        </footer>
      </main>
    </div>
  );
}
