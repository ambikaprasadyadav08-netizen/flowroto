import { Film, ImageIcon } from 'lucide-react';
import { useState } from 'react';
import { safeMediaUrl } from './api';

interface MediaImageProps {
  src: string;
  alt: string;
  mimeType?: string;
  className?: string;
  controls?: boolean;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
}

export function MediaImage({
  src,
  alt,
  mimeType,
  className = 'w-full h-full object-cover',
  controls = false,
  autoPlay = false,
  muted = true,
  loop = true,
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = safeMediaUrl(src);
  const isRealVideo = mimeType?.startsWith('video/') || /\.(mp4|webm)$/i.test(safeSrc);

  if (!safeSrc || failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 bg-neutral-100 dark:bg-neutral-900 text-neutral-500 dark:text-neutral-400 p-6 text-center ${className}`}>
        {isRealVideo ? <Film className="w-6 h-6 opacity-60" /> : <ImageIcon className="w-6 h-6 opacity-60" />}
        <span className="text-xs font-medium line-clamp-2 max-w-[180px]">{alt}</span>
      </div>
    );
  }

  if (isRealVideo) {
    return (
      <video
        src={safeSrc}
        aria-label={alt}
        className={className}
        controls={controls}
        autoPlay={autoPlay}
        muted={muted}
        loop={loop}
        playsInline
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
