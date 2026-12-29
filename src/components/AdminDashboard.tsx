import React, { useState, useEffect } from "react";
import { 
  Lock, 
  Unlock, 
  Database, 
  Users, 
  Clock, 
  Search, 
  RefreshCw, 
  ChevronRight, 
  FileText, 
  Eye, 
  LogOut, 
  TrendingUp, 
  Sparkles, 
  Activity, 
  Info,
  CheckCircle,
  Hash
} from "lucide-react";
import { 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from "recharts";
import { apiFetch } from "../lib/api";

interface Submission {
  id: string;
  timestamp: string;
  ip: string;
  originalPrompt: string;
  enrichedPrompt: string;
  explanation: string;
  options: {
    persona: string;
    tone: string;
    format: string;
    cognitive: boolean;
    dosAndDonts: boolean;
    fewShot: boolean;
    verbosity: string;
    customPersonaText?: string;
    customDos?: string;
    customDonts?: string;
  };
  wasCached: boolean;
  cachedPattern: boolean;
}

interface Stats {
  totalSubmissions: number;
  cacheHits: number;
  cacheHitRate: number;
  frequentPatternsCount: number;
  uniqueIPs: number;
  personaCounts: Record<string, number>;
  toneCounts: Record<string, number>;
  formatCounts: Record<string, number>;
  dailyActivity: { date: string; count: number; cached: number }[];
  isUpstashConfigured: boolean;
  isSupabaseConfigured?: boolean;
  rateLimitConfigured: number;
}

interface AdminDashboardProps {
  onClose: () => void;
}

const COLORS = ["#93ca3c", "#38bdf8", "#a855f7", "#fb923c", "#f43f5e", "#10b981", "#64748b"];

export default function AdminDashboard({ onClose }: AdminDashboardProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  // A sessão fica num cookie httpOnly: o JavaScript da página nunca vê o token.
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [adminEnabled, setAdminEnabled] = useState(true);
  
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [error, setError] = useState("");
  const [loginError, setLoginError] = useState("");
  
  // Search and view state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [activeTab, setActiveTab] = useState<"stats" | "records">("stats");

  // Load stats and submissions when logged in
  useEffect(() => {
    // Remove token antigo, de versões anteriores que o guardavam no localStorage
    try { localStorage.removeItem("prompt_enricher_admin_token"); } catch { /* ignore */ }
    apiFetch<{ enabled: boolean; authenticated: boolean }>("/admin/me", { withKey: false })
      .then((me) => {
        setAdminEnabled(me.enabled);
        setIsLoggedIn(me.authenticated);
      })
      .catch(() => setIsLoggedIn(false));
  }, []);

  useEffect(() => {
    if (isLoggedIn) {
      fetchAdminData();
    }
  }, [isLoggedIn]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setLoginError("Preencha todos os campos.");
      return;
    }

    setLoginLoading(true);
    setLoginError("");

    try {
      await apiFetch("/admin/login", { method: "POST", json: { username, password }, withKey: false });
      setPassword("");
      setIsLoggedIn(true);
    } catch (err: any) {
      setLoginError(err.message || "Erro de rede ao efetuar login.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    apiFetch("/admin/logout", { method: "POST", json: {}, withKey: false }).catch(() => {});
    setIsLoggedIn(false);
    setStats(null);
    setSubmissions([]);
    setSelectedSubmission(null);
  };

  const fetchAdminData = async () => {
    setLoading(true);
    setError("");
    try {
      // Busca métricas e submissões em paralelo
      const [statsData, subData] = await Promise.all([
        apiFetch<Stats>("/admin/stats", { withKey: false }),
        apiFetch<Submission[]>("/admin/submissions", { withKey: false }),
      ]);
      setStats(statsData);
      setSubmissions(subData);
    } catch (err: any) {
      if (err?.status === 401) {
        setIsLoggedIn(false);
      }
      setError(err.message || "Erro ao conectar com o servidor.");
    } finally {
      setLoading(false);
    }
  };

  // Filter submissions by query
  const filteredSubmissions = submissions.filter(s => {
    const query = searchQuery.toLowerCase();
    return (
      (s.originalPrompt || "").toLowerCase().includes(query) ||
      (s.enrichedPrompt || "").toLowerCase().includes(query) ||
      (s.ip || "").includes(query) ||
      (s.options?.persona || "").toLowerCase().includes(query)
    );
  });

  const getPersonaLabel = (val: string) => {
    const match = [
      { value: "expert", label: "Especialista Geral" },
      { value: "writer", label: "Redator Profissional" },
      { value: "developer", label: "Arquiteto de Software" },
      { value: "critic", label: "Crítico Rigoroso" },
      { value: "teacher", label: "Educador Didático" },
      { value: "analyst", label: "Analista de Dados" },
      { value: "custom", label: "Persona Customizada" }
    ].find(o => o.value === val);
    return match ? match.label : val;
  };

  if (!isLoggedIn) {
    return (
      <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 p-8 rounded-2xl space-y-6 shadow-xl" id="admin-login-card">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-accent-light border border-accent-border rounded-xl flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6 text-sec" />
          </div>
          <h2 className="text-xl font-extrabold text-sec">Painel Analítico de Controle</h2>
          <p className="text-xs text-slate-500">Entre com as credenciais administrativas configuradas no servidor</p>
          {!adminEnabled && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2 mt-2">
              Painel desativado: defina SESSION_SECRET e ADMIN_USER/ADMIN_PASS (ou ADMIN_EMAILS com Supabase) no servidor.
            </p>
          )}
        </div>

        {loginError && (
          <div className="bg-rose-50 border border-rose-200 p-3.5 rounded-xl text-rose-700 text-xs flex gap-2 items-start">
            <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{loginError}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-sec">Usuário</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Usuário ou e-mail"
              autoComplete="username"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-sec placeholder-slate-400 focus:outline-none focus:border-accent"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-sec">Senha</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Digite a senha de administrador"
              autoComplete="current-password"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-sec placeholder-slate-400 focus:outline-none focus:border-accent"
            />
          </div>

          <button
            type="submit"
            disabled={loginLoading}
            className="w-full py-3 bg-accent hover:bg-accent-hover disabled:bg-slate-100 disabled:text-slate-400 font-extrabold text-xs text-sec rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-accent/10 border border-accent-border"
          >
            {loginLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-sec" /> : <Unlock className="w-3.5 h-3.5" />}
            Entrar no Painel de Análise
          </button>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-500 hover:text-sec underline cursor-pointer font-semibold"
          >
            Voltar ao Estúdio
          </button>
        </div>
      </div>
    );
  }

  // Prep Persona graph data
  const personaChartData = stats?.personaCounts ? Object.entries(stats.personaCounts).map(([key, value]) => ({
    name: getPersonaLabel(key),
    value
  })) : [];

  // Prep Tone data
  const toneChartData = stats?.toneCounts ? Object.entries(stats.toneCounts).map(([name, value]) => ({
    name: name.toUpperCase(),
    value
  })) : [];

  return (
    <div className="space-y-6" id="admin-dashboard-root">
      {/* Admin Subheader / Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50 border border-slate-200 p-5 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-light flex items-center justify-center">
            <TrendingUp className="w-5 h-5 text-sec animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-sec">Painel Analítico de Controle</h2>
              <span className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded font-mono font-bold">
                CONEXÃO SEGURA
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Coleta de telemetria de uso, identificação de padrões frequentes e monitoramento de limites de requisições.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchAdminData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 rounded-xl transition-all cursor-pointer shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar Dados
          </button>
          
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-xs font-bold text-rose-600 rounded-xl transition-all cursor-pointer shadow-sm"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair do Painel
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl text-rose-700 text-xs flex gap-2 items-start shadow-sm">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Grid: Indicators/Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" id="stats-indicators">
        {/* Card 1: Total Submissions */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-28 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-bold">Total de Consultas</span>
            <Database className="w-4 h-4 text-sec" />
          </div>
          <div>
            <div className="text-2xl font-black text-sec">{loading ? "---" : stats?.totalSubmissions || 0}</div>
            <p className="text-[10px] text-slate-400 mt-1">Registradas localmente / Redis</p>
          </div>
        </div>

        {/* Card 2: Cache Hit Rate */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-28 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-bold">Cache Hit Rate</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <div className="text-2xl font-black text-emerald-600">
              {loading ? "---" : `${stats?.cacheHitRate || 0}%`}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              {stats?.cacheHits || 0} de {stats?.totalSubmissions || 0} do cache
            </p>
          </div>
        </div>

        {/* Card 3: Unique IPs */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-28 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-bold">IPs Ativos Diferentes</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div>
            <div className="text-2xl font-black text-sky-600">{loading ? "---" : stats?.uniqueIPs || 0}</div>
            <p className="text-[10px] text-slate-400 mt-1">Visitantes únicos identificados</p>
          </div>
        </div>

        {/* Card 4: Supabase & Redis Status */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-28 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-bold">Bancos de Dados</span>
            <CheckCircle className={`w-4 h-4 ${stats?.isSupabaseConfigured ? "text-emerald-600" : "text-amber-500 animate-pulse"}`} />
          </div>
          <div className="space-y-1">
            <div className="text-xs font-bold flex items-center justify-between">
              <span className="text-slate-500 text-[11px]">Supabase DB/Auth:</span>
              {stats?.isSupabaseConfigured ? (
                <span className="text-emerald-600">Ativo</span>
              ) : (
                <span className="text-amber-600 font-bold">Backup Local</span>
              )}
            </div>
            <div className="text-[10px] font-bold flex items-center justify-between">
              <span className="text-slate-400">Upstash Cache:</span>
              {stats?.isUpstashConfigured ? (
                <span className="text-emerald-600">Conectado</span>
              ) : (
                <span className="text-slate-400 font-bold">Offline</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Menu */}
      <div className="flex border-b border-slate-200 pb-px">
        <button
          onClick={() => setActiveTab("stats")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === "stats"
              ? "border-accent text-sec"
              : "border-transparent text-slate-500 hover:text-sec"
          }`}
        >
          Análise de Métricas & Gráficos
        </button>
        <button
          onClick={() => setActiveTab("records")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === "records"
              ? "border-accent text-sec"
              : "border-transparent text-slate-500 hover:text-sec"
          }`}
        >
          Lista Detalhada de Consultas ({filteredSubmissions.length})
        </button>
      </div>

      {activeTab === "stats" ? (
        <div className="space-y-6" id="stats-graphs-view">
          {/* Daily Activity Chart */}
          <div className="bg-slate-50/50 border border-slate-200 p-5 rounded-2xl space-y-4 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-sec flex items-center gap-2">
              <Clock className="w-4 h-4 text-sec" />
              Cronograma de Atividade Diária (Volume x Cache)
            </h3>
            <div className="h-64 w-full text-xs">
              {stats?.dailyActivity && stats.dailyActivity.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.dailyActivity}>
                    <defs>
                      <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#93ca3c" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#93ca3c" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorCached" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" stroke="#64748b" style={{ fontSize: '10px' }} />
                    <YAxis stroke="#64748b" style={{ fontSize: '10px' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#1e293b', borderRadius: '8px', fontSize: '11px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }} />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                    <Area type="monotone" name="Total Consultas" dataKey="count" stroke="#93ca3c" fillOpacity={1} fill="url(#colorTotal)" strokeWidth={2} />
                    <Area type="monotone" name="Respostas do Cache" dataKey="cached" stroke="#38bdf8" fillOpacity={1} fill="url(#colorCached)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-xs border border-dashed border-slate-200 rounded-xl italic">
                  Aguardando os primeiros dados para gerar o gráfico histórico.
                </div>
              )}
            </div>
          </div>

          {/* Persona and Tone split */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="stats-charts-row">
            {/* Persona usage */}
            <div className="bg-slate-50/50 border border-slate-200 p-5 rounded-2xl space-y-4 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sec flex items-center gap-2">
                <Users className="w-4 h-4 text-sec" />
                Popularidade de Personas Solicitadas
              </h3>
              <div className="h-60 w-full flex items-center justify-center text-xs">
                {personaChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={personaChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" stroke="#64748b" style={{ fontSize: '9px' }} />
                      <YAxis stroke="#64748b" style={{ fontSize: '10px' }} />
                      <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#1e293b', borderRadius: '8px', fontSize: '11px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }} />
                      <Bar name="Quantidade" dataKey="value" fill="#93ca3c" radius={[4, 4, 0, 0]}>
                        {personaChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <span className="text-xs text-slate-500 italic">Sem dados de personas registradas.</span>
                )}
              </div>
            </div>

            {/* Formatting & options distribution */}
            <div className="bg-slate-50/50 border border-slate-200 p-5 rounded-2xl space-y-4 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sec flex items-center gap-2">
                <FileText className="w-4 h-4 text-sec" />
                Tons Preferidos pelos Usuários
              </h3>
              <div className="h-60 w-full flex items-center justify-center text-xs">
                {toneChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={toneChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {toneChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#1e293b', borderRadius: '8px', fontSize: '11px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }} />
                      <Legend wrapperStyle={{ fontSize: '10px' }} layout="vertical" verticalAlign="middle" align="right" />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <span className="text-xs text-slate-500 italic">Sem dados de tons registrados.</span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="stats-records-view">
          {/* Left panel: List */}
          <div className="lg:col-span-7 space-y-4">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar por prompt, IP, persona..."
                className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs text-sec placeholder-slate-400 focus:outline-none focus:border-accent shadow-sm"
              />
            </div>

            {/* List */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden max-h-[500px] overflow-y-auto shadow-sm">
              {filteredSubmissions.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 italic">
                  Nenhuma submissão registrada corresponde ao seu filtro.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredSubmissions.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubmission(sub)}
                      className={`w-full p-4 text-left flex items-start gap-3 transition-colors hover:bg-slate-50 cursor-pointer ${
                        selectedSubmission?.id === sub.id ? "bg-accent-light" : ""
                      }`}
                    >
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            {sub.ip}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {new Date(sub.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        
                        <p className="text-xs text-sec font-bold truncate">
                          "{sub.originalPrompt}"
                        </p>
                        
                        <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                          <span className="text-[9px] bg-accent-light text-sec px-1.5 py-0.5 rounded border border-accent-border font-bold uppercase">
                            {getPersonaLabel(sub.options?.persona || "expert")}
                          </span>
                          
                          {sub.wasCached && (
                            <span className="text-[9px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200 font-bold">
                              CACHE HIT
                            </span>
                          )}
                          
                          {sub.cachedPattern && !sub.wasCached && (
                            <span className="text-[9px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200 font-bold">
                              PADRÃO FREQUENTE
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 self-center flex-shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right panel: Details Analyzer */}
          <div className="lg:col-span-5">
            {selectedSubmission ? (
              <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-4 lg:sticky lg:top-6 h-fit max-h-[550px] overflow-y-auto shadow-sm">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div>
                    <h3 className="font-bold text-sec text-xs uppercase tracking-wider">Análise de Submissão</h3>
                    <p className="text-[10px] text-slate-500">
                      ID: {selectedSubmission.id.substring(0, 8)}... | {new Date(selectedSubmission.timestamp).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSubmission(null)}
                    className="text-xs text-slate-500 hover:text-sec font-semibold"
                  >
                    Fechar
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  {/* Origin */}
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-500">IP de Origem:</span>
                    <span className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 text-sec font-bold">
                      {selectedSubmission.ip}
                    </span>
                  </div>

                  {/* Options Table */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-1.5 shadow-sm">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Configuração Utilizada:</span>
                    <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-[10px]">
                      <div>
                        <span className="text-slate-400">Persona:</span>{" "}
                        <span className="text-sec font-bold">{getPersonaLabel(selectedSubmission.options?.persona)}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Tom:</span>{" "}
                        <span className="text-sec font-bold">{selectedSubmission.options?.tone || "Neutro"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Formato:</span>{" "}
                        <span className="text-sec font-bold">{selectedSubmission.options?.format || "Padrão"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Tamanho:</span>{" "}
                        <span className="text-sec font-bold">{selectedSubmission.options?.verbosity || "Equilibrado"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Original Prompt */}
                  <div className="space-y-1">
                    <span className="font-bold text-slate-500 flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5 text-sec" /> Prompt Original Enviado:
                    </span>
                    <div className="bg-white border border-slate-200 p-2.5 rounded-lg text-slate-600 italic whitespace-pre-wrap leading-relaxed max-h-32 overflow-y-auto shadow-sm">
                      "{selectedSubmission.originalPrompt}"
                    </div>
                  </div>

                  {/* Enriched Output */}
                  <div className="space-y-1">
                    <span className="font-bold text-sec flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Prompt Enriquecido Gerado:
                    </span>
                    <div className="bg-white border border-slate-200 p-2.5 rounded-lg text-sec font-mono text-[10px] whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto shadow-sm">
                      {selectedSubmission.enrichedPrompt}
                    </div>
                  </div>

                  {/* Explanation */}
                  {selectedSubmission.explanation && (
                    <div className="space-y-1">
                      <span className="font-bold text-slate-500">Breve Análise da IA:</span>
                      <p className="text-[11px] text-slate-600 leading-relaxed bg-accent-light p-2.5 rounded-lg border border-accent-border shadow-sm">
                        {selectedSubmission.explanation}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-200 rounded-2xl text-slate-500 space-y-2 italic text-xs shadow-inner">
                <Eye className="w-8 h-8 text-slate-400" />
                <span>Selecione uma consulta na lista para abrir o analisador de dados completo.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
