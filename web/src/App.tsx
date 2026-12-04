import { useState, useEffect, useCallback } from 'react';
import {
  RefreshCw,
  Play,
  Pause,
  Mic,
  List,
  Clock,
  Terminal,
  Settings,
  ArrowRight,
} from 'lucide-react';
import { api, type StatusPayload, type QueueEntry, type LogEntry } from './services/api';

const POLL_MS = 3000;

function statusColor(status: string) {
  switch (status) {
    case 'connected': return 'text-green-400';
    case 'connecting': case 'reconnecting': return 'text-yellow-400';
    case 'error': case 'stopped': return 'text-red-400';
    default: return 'text-gray-400';
  }
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/40 border border-white/10 text-xs font-medium ${statusColor(status)}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
      {status}
    </span>
  );
}

function StatusCard({ status }: { status: StatusPayload }) {
  const l = status.listener;
  return (
    <div className="bg-zen-panel border border-white/10 rounded-xl p-4 mb-4">
      <div className="flex items-center gap-3 mb-2">
        <Mic size={20} className="text-zen-accent" />
        <h2 className="text-sm font-semibold text-gray-200">Status YouTube Live Chat</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
        <div>
          <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Status</div>
          <StatusBadge status={l.status} />
        </div>
        <div>
          <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Mode</div>
          <span className="text-gray-200">{l.mode}</span>
        </div>
        <div>
          <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Pesan diterima</div>
          <span className="text-gray-200 font-mono">{l.messagesSeen}</span>
        </div>
        <div>
          <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Video ID</div>
          <span className="text-gray-200 font-mono text-xs truncate">{l.videoId ?? '—'}</span>
        </div>
        <div>
          <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Live Chat ID</div>
          <span className="text-gray-200 font-mono text-xs truncate">{l.liveChatId ?? '—'}</span>
        </div>
        <div>
          <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Bridge</div>
          <span className={`text-xs font-mono ${status.bridge.ok ? 'text-green-400' : 'text-red-400'}`}>
            {status.transport} ({status.bridge.ok ? 'ok' : 'error'})
          </span>
        </div>
      </div>
      {l.lastError && (
        <div className="mt-3 p-2 rounded bg-red-900/30 border border-red-900/50 text-red-300 text-xs">
          {l.lastError}
        </div>
      )}
    </div>
  );
}

function QueueCard({ entries }: { entries: QueueEntry[] }) {
  const active = entries.filter((e) => e.status === 'queued' || e.status === 'playing');
  return (
    <div className="bg-zen-panel border border-white/10 rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
          <List size={18} /> Antrean ({active.length} aktif)
        </h2>
        <span className="text-xs text-gray-400">Prefix: !play "judul lagu"</span>
      </div>
      {active.length === 0 ? (
        <p className="text-gray-400 text-sm">Belum ada antrean aktif.</p>
      ) : (
        <div className="space-y-2">
          {active.map((e) => (
            <div key={e.id} className="flex items-center gap-3 p-2 rounded bg-white/5">
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                e.status === 'playing' ? 'bg-green-600 text-white' : 'bg-yellow-600 text-white'
              }`}>{e.position + 1}</span>
              <img src={e.track.artwork} alt="" className="w-10 h-10 rounded bg-gray-700" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-gray-200 truncate">{e.track.title}</div>
                <div className="text-xs text-gray-400 truncate">{e.track.artist}</div>
              </div>
              <span className="text-xs text-gray-500">{e.requestedBy.displayName}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function HistoryCard({ entries }: { entries: QueueEntry[] }) {
  return (
    <div className="bg-zen-panel border border-white/10 rounded-xl p-4 mb-4">
      <h2 className="text-sm font-semibold text-gray-200 mb-3 flex items-center gap-2">
        <Clock size={18} className="text-gray-400" /> Riwayat ({entries.length})
      </h2>
      {entries.length === 0 ? (
        <p className="text-gray-400 text-sm">Belum ada riwayat.</p>
      ) : (
        <div className="space-y-2">
          {entries.slice().reverse().map((e) => (
            <div key={e.id} className="flex items-center gap-3 p-2 rounded bg-white/5 text-sm">
              <span className={e.status === 'completed' ? 'text-green-400' : 'text-red-400'}>
                {e.status === 'completed' ? '✓' : '✗'}
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-gray-200 truncate">{e.track.title}</div>
                <div className="text-xs text-gray-400 truncate">{e.track.artist} — {e.requestedBy.displayName}</div>
              </div>
              <span className="text-xs text-gray-500 font-mono">{new Date(e.requestedAt).toLocaleTimeString('id-ID')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LogsCard({ logs }: { logs: LogEntry[] }) {
  return (
    <div className="bg-zen-panel border border-white/10 rounded-xl p-4 mb-4">
      <h2 className="text-sm font-semibold text-gray-200 mb-3 flex items-center gap-2">
        <Terminal size={18} className="text-gray-400" /> Log Aktivitas & Error ({logs.length})
      </h2>
      <div className="max-h-64 overflow-y-auto space-y-1.5 text-xs font-mono">
        {logs.slice().reverse().map((entry, i) => {
          const color = entry.level === 'error' ? 'text-red-400' : entry.level === 'warn' ? 'text-yellow-400' : 'text-gray-300';
          return (
            <div key={i} className="flex gap-2">
              <span className="text-gray-600">{entry.time.slice(11, 19)}</span>
              <span className={color}>{entry.msg}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CommandBox({ onRun }: { onRun: (msg: string) => Promise<{ ok: boolean; reply?: string } | null> }) {
  const [value, setValue] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    setSending(true);
    setResult(null);
    try {
      const data = await onRun(value.trim());
      setResult(data?.reply ?? 'Perintah dikirim.');
    } catch (err: unknown) {
      setResult('Gagal: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSending(false);
    }
  }, [onRun, value]);

  return (
    <div className="bg-zen-panel border border-white/10 rounded-xl p-4">
      <h2 className="text-sm font-semibold text-gray-200 mb-3 flex items-center gap-2">
        <Settings size={18} className="text-gray-400" /> Jalankan Perintah (Dashboard)
      </h2>
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-md">
        <input
          className="flex-1 px-3 py-2 rounded bg-black border border-white/10 text-white focus:outline-none focus:border-zen-accent"
          placeholder="Contoh: !play Bodas danra"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          disabled={sending}
          className="px-4 py-2 rounded bg-zen-accent text-white font-semibold disabled:opacity-50 flex items-center gap-2"
        >
          {sending ? '' : <ArrowRight size={16} />} Kirim
        </button>
      </form>
      {result && (
        <div className="mt-3 p-2 rounded bg-white/5 text-sm text-gray-200">{result}</div>
      )}
    </div>
  );
}

export default function App() {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [queueEntries, setQueueEntries] = useState<QueueEntry[]>([]);
  const [history, setHistory] = useState<QueueEntry[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    try {
      const [s, q, h, lg] = await Promise.all([
        api.getStatus(),
        api.getQueue(),
        api.getHistory(),
        api.getLogs(50),
      ]);
      setStatus(s);
      setQueueEntries(q.entries);
      setHistory(h.entries);
      setLogs(lg.entries);
    } catch (err) {
      console.error('Gagal memuat dashboard', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const t = setInterval(fetchAll, POLL_MS);
    return () => clearInterval(t);
  }, [fetchAll]);

  const handlePause = async () => {
    try {
      await api.pauseListener();
      fetchAll();
    } catch (e) {
      alert('Gagal mematikan listener');
    }
  };
  const handleResume = async () => {
    try {
      await api.resumeListener();
      fetchAll();
    } catch (e) {
      alert('Gagal menjalankan listener');
    }
  };

  const handleRun = async (message: string) => {
    const data = await api.runCommand(message);
    fetchAll();
    return data;
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center p-4">Memuat…</div>;

  return (
    <div className="min-h-screen py-6 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-8 h-8 rounded bg-zen-accent flex items-center center text-zen-dark font-bold text-xs">
          Z
        </div>
        <div>
          <h1 className="text-lg font-bold text-white">Zen-Live-Music</h1>
          <p className="text-xs text-gray-400">YouTube Live Music Request Companion Dashboard</p>
        </div>
      </div>

      {status && <StatusCard status={status} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <QueueCard entries={queueEntries} />
          <HistoryCard entries={history} />
        </div>
        <div className="lg:col-span-1">
          <LogsCard logs={logs} />
        </div>
      </div>

      <CommandBox onRun={handleRun} />

      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={handlePause}
          disabled={status?.listener.status !== 'connected'}
          className="px-4 py-2 rounded bg-red-600/50 border border-red-600/30 text-red-300 disabled:opacity-40 flex items-center gap-2 text-sm"
        >
          <Pause size={16} /> Pause Listener
        </button>
        <button
          onClick={handleResume}
          disabled={status?.listener.status === 'connected'}
          className="px-4 py-2 rounded bg-green-600/50 border border-green-600/30 text-green-300 disabled:opacity-40 flex items-center gap-2 text-sm"
        >
          <Play size={16} /> Resume Listener
        </button>
        <button
          onClick={fetchAll}
          className="px-4 py-2 rounded bg-white/10 border border-white/10 text-gray-300 hover:bg-white/20 flex items-center gap-2 text-sm transition"
        >
          <RefreshCw size={16} /> Segarkan
        </button>
      </div>

      <p className="mt-8 text-xs text-gray-500 text-center">
        Catatan: Balasan perintah tidak dikirim otomatis ke live chat (anti-spam). Lihat log aktivitas untuk hasil perintah.
      </p>
    </div>
  );
}
