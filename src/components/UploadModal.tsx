import { UploadCloud, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { apiRequest, formatBytes } from '../lib/api';
import { AppConfig, MediaItem, MediaType } from '../types';

interface UploadModalProps {
  config: AppConfig | null;
  onClose: () => void;
  onUploaded: (item: MediaItem, moderationPending: boolean) => void;
}

export function UploadModal({ config, onClose, onUploaded }: UploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(config?.categories[0] || 'Nature');
  const [type, setType] = useState<MediaType>('photo');
  const [resolution, setResolution] = useState('4K (3840p)');
  const [aspectRatio, setAspectRatio] = useState('4:3');
  const [tags, setTags] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (selected.size > 50 * 1024 * 1024) {
      setErrorMsg('File exceeds the 50 MB upload limit.');
      return;
    }
    setErrorMsg(null);
    if (localPreview) URL.revokeObjectURL(localPreview);
    setFile(selected);
    setLocalPreview(URL.createObjectURL(selected));

    if (selected.type.startsWith('video/')) {
      setType('video');
      setAspectRatio('16:9');
    } else if (selected.type === 'image/png') {
      setType('png');
      setResolution('Transparent PNG');
      setAspectRatio('1:1');
    }
    if (!title) {
      setTitle(selected.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setErrorMsg('Please select a JPG, PNG, WEBP, MP4, or WEBM file.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title);
      formData.append('description', description);
      formData.append('category', category);
      formData.append('type', type);
      formData.append('resolution', resolution);
      formData.append('aspectRatio', aspectRatio);
      formData.append('tags', tags);

      const res = await apiRequest<{ item: MediaItem; moderationPending: boolean }>('/api/media', {
        method: 'POST',
        body: formData,
      });
      onUploaded(res.item, res.moderationPending);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const isVideo = file?.type.startsWith('video/');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Upload media"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-neutral-950 dark:text-white">
              Upload Media
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Share your photos, 4K wallpapers, PNG assets, and short videos for free download.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload dialog"
            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* File Dropzone / Preview */}
          <label className={`block rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 hover:border-[#D9381E] transition-colors cursor-pointer overflow-hidden ${localPreview && type === 'png' ? 'checker-bg' : 'bg-neutral-50 dark:bg-[#17171C]'}`}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              onChange={handleFile}
              className="hidden"
            />
            {localPreview ? (
              <div className="relative h-48 flex items-center justify-center p-2">
                {isVideo ? (
                  <video src={localPreview} controls className="max-h-44 rounded-lg" />
                ) : (
                  <img src={localPreview} alt="Upload preview" className="max-h-44 object-contain rounded-lg" />
                )}
                <span className="absolute bottom-2 right-3 text-xs px-2 py-1 rounded bg-black/70 text-white">
                  {file?.name} · {file ? formatBytes(file.size) : ''}
                </span>
              </div>
            ) : (
              <div className="py-10 px-4 text-center space-y-2">
                <UploadCloud className="w-8 h-8 mx-auto text-neutral-400" />
                <p className="text-sm font-medium text-neutral-900 dark:text-white">
                  Click to choose a photo, wallpaper, PNG, or short video
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  JPG, PNG, WEBP, MP4, WEBM · Up to 50 MB
                </p>
              </div>
            )}
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Title
              </label>
              <input
                required
                minLength={3}
                maxLength={90}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Monsoon Mist Over Western Ghats"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Media type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as MediaType)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#17171C] text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E]"
              >
                <option value="photo">Photo</option>
                <option value="wallpaper">Wallpaper (HD/4K)</option>
                <option value="png">Transparent PNG</option>
                <option value="video">Short Video</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#17171C] text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E]"
              >
                {(config?.categories || ['Nature', 'Architecture', 'Design Assets', 'Urban & Night', 'Lifestyle']).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Resolution
              </label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#17171C] text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E]"
              >
                {(config?.resolutions || ['HD (1080p)', '2K (1440p)', '4K (3840p)', '5K+', 'Transparent PNG']).map((res) => (
                  <option key={res} value={res}>
                    {res}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Aspect ratio
              </label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#17171C] text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E]"
              >
                <option value="16:9">16:9 Landscape</option>
                <option value="4:3">4:3 Editorial</option>
                <option value="1:1">1:1 Square</option>
                <option value="3:4">3:4 Portrait</option>
                <option value="9:16">9:16 Mobile Wallpaper</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Searchable tags (comma separated)
              </label>
              <input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="monsoon, mountains, fog, 4k, wallpaper, nature"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                maxLength={600}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share camera details, subject, or suggested creative uses…"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#D9381E] resize-none"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-[#D9381E] dark:text-[#F05237]">{errorMsg}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-[#D9381E] hover:bg-[#BF2F18] dark:bg-[#F05237] text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Uploading…' : 'Publish media'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
