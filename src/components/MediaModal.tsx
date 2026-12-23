import { AlertTriangle, Download, Eye, Flag, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { apiRequest, formatBytes, formatCompactNumber, formatShortDate, getInitials } from '../lib/api';
import { MediaImage } from '../lib/mediaFallback';
import { AuthUser, MediaItem } from '../types';

interface MediaModalProps {
  item: MediaItem;
  user: AuthUser | null;
  onClose: () => void;
  onSelectCreator: (creatorId: string) => void;
  onDownloaded: () => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

export function MediaModal({
  item,
  user,
  onClose,
  onSelectCreator,
  onDownloaded,
  onToast,
}: MediaModalProps) {
  const [phase, setPhase] = useState<'preview' | 'report'>('preview');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Complaint state
  const [reporterName, setReporterName] = useState(user?.displayName || '');
  const [reporterEmail, setReporterEmail] = useState(user?.email || '');
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleDirectDownload = () => {
    setErrorMsg(null);
    const anchor = document.createElement('a');
    anchor.href = `/api/media/${encodeURIComponent(item.id)}/download`;
    anchor.download = '';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    onDownloaded();
    onToast('Download started.', 'success');
  };

  const submitComplaint = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingReport(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({
          mediaId: item.id,
          reporterName,
          reporterEmail,
          reason,
          evidence,
        }),
      });
      onToast('Copyright report submitted for admin review.', 'success');
      setPhase('preview');
      setReason('');
      setEvidence('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-5xl rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12 my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="absolute top-3.5 right-3.5 z-10 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left preview canvas */}
        <div className={`lg:col-span-7 flex items-center justify-center min-h-[280px] max-h-[75vh] overflow-hidden bg-neutral-100 dark:bg-neutral-950 ${item.type === 'png' ? 'checker-bg' : ''}`}>
          <MediaImage
            src={item.previewUrl}
            alt={item.title}
            mimeType={item.mimeType}
            controls={item.mimeType.startsWith('video/')}
            autoPlay={false}
            className="w-full h-full max-h-[75vh] object-contain"
          />
        </div>

        {/* Right details / complaint panel */}
        <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-6 border-t lg:border-t-0 lg:border-l border-neutral-200 dark:border-neutral-800">
          {phase === 'preview' ? (
            <>
              <div className="space-y-4">
                <div className="space-y-1.5 pr-8">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {item.type.toUpperCase()} · {item.category} · {item.format} · {item.resolution}
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white leading-snug">
                    {item.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectCreator(item.creatorId);
                  }}
                  className="flex items-center gap-3 w-full text-left py-2 border-y border-neutral-100 dark:border-neutral-800 cursor-pointer group"
                >
                  <span
                    className="w-9 h-9 rounded-lg text-white text-xs font-semibold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: item.creatorAvatarColor }}
                  >
                    {getInitials(item.creatorDisplayName)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-950 dark:text-white group-hover:underline truncate">
                      {item.creatorDisplayName}
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      @{item.creatorUsername} · {formatCompactNumber(item.creatorFollowersCount)} followers
                    </p>
                  </div>
                </button>

                <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {item.description}
                </p>

                <div className="grid grid-cols-3 gap-3 py-3 border-y border-neutral-100 dark:border-neutral-800 text-xs">
                  <div>
                    <p className="text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> Views
                    </p>
                    <p className="font-mono text-sm font-medium text-neutral-950 dark:text-white tabular-nums mt-0.5">
                      {formatCompactNumber(item.views)}
                    </p>
                  </div>
                  <div>
                    <p className="text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" /> Downloads
                    </p>
                    <p className="font-mono text-sm font-medium text-neutral-950 dark:text-white tabular-nums mt-0.5">
                      {formatCompactNumber(item.downloads)}
                    </p>
                  </div>
                  <div>
                    <p className="text-neutral-500 dark:text-neutral-400">File size</p>
                    <p className="font-mono text-sm font-medium text-neutral-950 dark:text-white tabular-nums mt-0.5">
                      {formatBytes(item.fileSizeBytes)}
                    </p>
                  </div>
                </div>

                {item.tags.length > 0 && (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                    Tags: {item.tags.join(' · ')}
                  </p>
                )}

                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Uploaded {formatShortDate(item.createdAt)} · Free to download directly.
                </p>

                {errorMsg && (
                  <p className="text-xs text-[#D9381E] dark:text-[#F05237] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {errorMsg}
                  </p>
                )}
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleDirectDownload}
                  className="w-full py-3 px-4 rounded-xl bg-[#D9381E] hover:bg-[#BF2F18] dark:bg-[#F05237] dark:hover:bg-[#E04228] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download {item.format} ({formatBytes(item.fileSizeBytes)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setPhase('report');
                  }}
                  className="w-full py-2 text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report copyright issue
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={submitComplaint} className="flex flex-col justify-between h-full gap-4">
              <div className="space-y-3">
                <div className="pr-8">
                  <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
                    Copyright Report
                  </h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Report unauthorized use or ownership concerns for admin review.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Your name
                  </label>
                  <input
                    required
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Contact email
                  </label>
                  <input
                    type="email"
                    required
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Reason
                  </label>
                  <input
                    required
                    placeholder="e.g., Original copyright holder claim"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Proof / Original source details
                  </label>
                  <textarea
                    rows={3}
                    value={evidence}
                    onChange={(e) => setEvidence(e.target.value)}
                    placeholder="Describe or link to the original publication…"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E] resize-none"
                  />
                </div>
                {errorMsg && (
                  <p className="text-xs text-[#D9381E] dark:text-[#F05237]">{errorMsg}</p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPhase('preview')}
                  className="flex-1 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="flex-1 py-2.5 rounded-lg bg-[#D9381E] text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
                >
                  {submittingReport ? 'Submitting…' : 'Submit report'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
