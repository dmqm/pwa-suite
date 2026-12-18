import { useEffect, useState } from 'react';

interface PosterThumbProps {
  blob: Blob | null | undefined;
  title: string;
  className?: string;
}

/**
 * 海报缩略图：挂载或 blob 变化时创建 object URL，卸载时释放。
 * 没有海报时显示标题首字占位。
 */
export function PosterThumb({ blob, title, className }: PosterThumbProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- object URL 只能在副作用里创建；清除时同步置空
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  const initial = Array.from(title.trim())[0] ?? '影';

  return (
    <div className={`poster ${className ?? ''}`}>
      {url ? (
        <img className="poster-image" src={url} alt={`${title} 的海报`} loading="lazy" />
      ) : (
        <span className="poster-initial" aria-hidden="true">
          {initial}
        </span>
      )}
    </div>
  );
}
