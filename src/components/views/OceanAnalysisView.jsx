import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../services/api';
import { 
  Flame, 
  Waves, 
  Target, 
  ShieldCheck, 
  AlertTriangle, 
  ArrowRight, 
  Calendar, 
  ChevronDown,
  Info,
  Sparkles,
  Send,
  Bot,
  User
} from 'lucide-react';
import Ocean3DBlock from '../widgets/Ocean3DBlock';
import { oceanData } from '../../data/oceanData';

export default function OceanAnalysisView({ onOpenReport, onSearchOcean, currentLocation, evidence }) {
  const [activeTab, setActiveTab] = useState('thermal');
  const initialRegion = evidence?.location?.ocean_basin || currentLocation?.region || 'Bay of Bengal';
  const [selectedRegion, setSelectedRegion] = useState(initialRegion);
  const [regionDropdownOpen, setRegionDropdownOpen] = useState(false);

  useEffect(() => {
    if (evidence?.location?.ocean_basin) {
      setSelectedRegion(evidence.location.ocean_basin);
    } else if (currentLocation?.region) {
      setSelectedRegion(currentLocation.region);
    }
  }, [evidence?.location?.ocean_basin, currentLocation?.region]);
  
  // Hugging Face AI Analyst State
  const [selectedModel, setSelectedModel] = useState('meta-llama/Llama-3.2-3B-Instruct');
  const [hfBriefing, setHfBriefing] = useState(null);
  const [hfLoading, setHfLoading] = useState(false);
  const [chatQuery, setChatQuery] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);

  const tabs = [
    { id: 'thermal', label: 'Thermal Structure' },
    { id: 'cyclone', label: 'Cyclone Support' },
    { id: 'ecosystems', label: 'Marine Ecosystems' },
    { id: 'heat', label: 'Ocean Heat Content' },
    { id: 'hf-analyst', label: '🤗 Hugging Face AI Analyst' },
    { id: 'custom', label: 'Custom Analysis' },
  ];

  const getInsightIcon = (iconName) => {
    switch (iconName) {
      case 'flame':
        return <Flame className="w-5 h-5 text-red-500" />;
      case 'waves':
        return <Waves className="w-5 h-5 text-sky-500" />;
      case 'target':
        return <Target className="w-5 h-5 text-blue-500" />;
      case 'shield':
        return <ShieldCheck className="w-5 h-5 text-emerald-500" />;
      default:
        return <Info className="w-5 h-5 text-slate-500" />;
    }
  };

  const handleFetchHfBriefing = async (modelToUse = selectedModel) => {
    setHfLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/llm/briefing?model=${encodeURIComponent(modelToUse)}`);
      if (res.ok) {
        const data = await res.json();
        setHfBriefing(data.briefing);
      } else {
        setHfBriefing("Evidence Object is currently updating. Please trigger pipeline test or verify backend.");
      }
    } catch (err) {
      setHfBriefing("Backend connection error: " + err.message);
    } finally {
      setHfLoading(false);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatQuery.trim()) return;

    const userText = chatQuery;
    setChatQuery('');
    setChatMessages((prev) => [...prev, { role: 'user', content: userText }]);
    setChatLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/llm/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: userText, model: selectedModel }),
      });
      if (res.ok) {
        const data = await res.json();
        setChatMessages((prev) => [...prev, { role: 'assistant', content: data.response }]);
      } else {
        setChatMessages((prev) => [...prev, { role: 'assistant', content: "Error communicating with Hugging Face Inference API." }]);
      }
    } catch (err) {
      setChatMessages((prev) => [...prev, { role: 'assistant', content: "Backend offline: " + err.message }]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* Top Header Row matching screenshot */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Ocean Analysis & Forecast
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
              <span>🤗</span> Hugging Face Llama-3.2
            </span>
          </div>
          <p className="text-sm text-slate-500 font-normal">
            AI-driven insights for a safer and more sustainable ocean.
          </p>
        </div>

        {/* Region Dropdown & Date Badge matching screenshot */}
        <div className="flex items-center gap-3">
          {/* Region Selector */}
          <div className="relative">
            <button
              onClick={() => setRegionDropdownOpen(!regionDropdownOpen)}
              className="bg-white px-4 py-2 rounded-xl border border-slate-200/90 shadow-2xs flex items-center gap-3 hover:bg-slate-50 transition-colors text-left"
            >
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Region</span>
                <span className="text-xs sm:text-sm font-semibold text-slate-800">{selectedRegion}</span>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-400 mt-1" />
            </button>

            {regionDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-30 animate-in fade-in">
                {oceanData.regions.map((region) => (
                  <button
                    key={region}
                    onClick={() => {
                      setSelectedRegion(region);
                      setRegionDropdownOpen(false);
                      onSearchOcean?.(region);
                    }}
                    className={`w-full text-left px-3.5 py-1.5 text-xs font-semibold hover:bg-sky-50 transition-colors ${
                      selectedRegion === region ? 'text-sky-600 font-bold bg-sky-50/50' : 'text-slate-700'
                    }`}
                  >
                    {region}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date Badge */}
          <div className="bg-white px-4 py-2 rounded-xl border border-slate-200/90 shadow-2xs flex items-center gap-2.5">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Observation Date</span>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 font-mono">
                {evidence?.observation_date 
                  ? evidence.observation_date.substring(0, 10) 
                  : new Date().toISOString().substring(0, 10)}
              </span>
            </div>
            <Calendar className="w-4 h-4 text-slate-400 ml-1" />
          </div>
        </div>
      </div>

      {/* Tabs Row matching screenshot */}
      <div className="flex flex-wrap items-center gap-2 select-none">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === 'hf-analyst' && !hfBriefing) {
                  handleFetchHfBriefing();
                }
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-150 flex items-center gap-1.5 ${
                isActive
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25'
                  : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80 shadow-2xs'
              }`}
            >
              {tab.id === 'hf-analyst' && <Sparkles className="w-3.5 h-3.5 text-amber-300" />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Grid: 3D Visualization (Left) + Insights Stack (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: 3D Temperature Visualization (Col 7) */}
        <div className="lg:col-span-7 space-y-4">
          <Ocean3DBlock />

          {/* Hugging Face AI Reasoning Card */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xl">🤗</span>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                    <span>Hugging Face AI Ocean Analyst</span>
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                      LIVE
                    </span>
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[10px] text-slate-400 font-semibold">Model:</span>
                    <select
                      value={selectedModel}
                      onChange={(e) => {
                        const newModel = e.target.value;
                        setSelectedModel(newModel);
                        handleFetchHfBriefing(newModel);
                      }}
                      className="text-[11px] font-semibold text-slate-700 bg-slate-100 rounded-md px-2 py-0.5 border border-slate-200 focus:outline-none focus:ring-1 focus:ring-sky-500 cursor-pointer"
                    >
                      <option value="meta-llama/Llama-3.2-3B-Instruct">Meta Llama 3.2 3B (Recommended)</option>
                      <option value="meta-llama/Llama-3.2-1B-Instruct">Meta Llama 3.2 1B (Fast Edge)</option>
                      <option value="Qwen/Qwen2.5-7B-Instruct">Qwen 2.5 7B (High Capacity)</option>
                      <option value="google/gemma-2-2b-it">Google Gemma 2 2B</option>
                    </select>
                  </div>
                </div>
              </div>

              <button
                onClick={() => handleFetchHfBriefing(selectedModel)}
                disabled={hfLoading}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white border border-amber-600 text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{hfLoading ? 'Generating...' : 'Refresh Briefing'}</span>
              </button>
            </div>

            {/* Briefing text preview */}
            {hfBriefing ? (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap font-sans">
                {hfBriefing}
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 italic text-center">
                Click "Refresh Briefing" to generate real-time scientific briefing from Hugging Face Llama-3.2.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Insights & Cyclone Warning (Col 5) */}
        <div className="lg:col-span-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">
            Insights
          </h3>

          {/* 4 Insight Cards matching screenshot */}
          <div className="space-y-3">
            {oceanData.insights.map((insight) => (
              <div 
                key={insight.id}
                className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex items-start gap-3.5 hover:border-sky-200 transition-colors"
              >
                <div className={`w-10 h-10 rounded-xl ${insight.bgColor} flex items-center justify-center shrink-0`}>
                  {getInsightIcon(insight.icon)}
                </div>
                <div className="space-y-0.5">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                    {insight.title}
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed font-normal">
                    {insight.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Cyclone Advisory Banner (Grounded on Real SST) */}
          <div className="bg-sky-50/90 border border-sky-200/80 rounded-2xl p-4 shadow-xs">
            <p className="text-xs sm:text-sm font-medium text-sky-900 leading-relaxed">
              {evidence?.surface_observations?.sst_c >= 28.0
                ? `Active surface temperature (${evidence.surface_observations.sst_c} °C) exceeds 28°C threshold — thermodynamically favorable for tropical cyclone intensification.`
                : `Active surface temperature (${evidence?.surface_observations?.sst_c || '—'} °C) is below typical 28°C threshold for tropical cyclone intensification.`}
            </p>
          </div>

          {/* Interactive Chat with Hugging Face Analyst */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
            <h4 className="text-xs font-bold text-slate-800 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-sky-600" />
                Ask Hugging Face Analyst
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                {selectedModel.split('/')[1] || selectedModel}
              </span>
            </h4>

            {chatMessages.length > 0 && (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1 text-xs">
                {chatMessages.map((msg, i) => (
                  <div 
                    key={i} 
                    className={`p-2.5 rounded-xl ${
                      msg.role === 'user' 
                        ? 'bg-sky-50 text-sky-900 ml-4 border border-sky-200' 
                        : 'bg-slate-50 text-slate-800 mr-4 border border-slate-200'
                    }`}
                  >
                    <span className="font-bold block text-[10px] uppercase text-slate-400 mb-0.5">
                      {msg.role === 'user' ? 'You' : `🤗 Hugging Face (${selectedModel.split('/')[1] || 'AI'})`}
                    </span>
                    {msg.content}
                  </div>
                ))}
                {chatLoading && (
                  <div className="text-slate-400 text-[11px] italic p-1 animate-pulse">
                    Analyzing evidence object with Hugging Face...
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSendChat} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="e.g. What is the temp at 1000m depth?"
                value={chatQuery}
                onChange={(e) => setChatQuery(e.target.value)}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatQuery.trim()}
                className="p-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Detailed Report Link matching screenshot */}
          <div className="pt-1 flex justify-end">
            <button
              onClick={() => onOpenReport?.()}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-sky-600 hover:text-sky-700 transition-colors group"
            >
              <span>View Detailed Report</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
