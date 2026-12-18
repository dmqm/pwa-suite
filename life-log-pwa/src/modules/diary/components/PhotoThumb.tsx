import { useEffect, useState } from 'react';

interface PhotoThumbProps {
  blob: Blob;
  alt?: string;
  className?: string;
  onClick?: () => void;
}

/** 缩略图：挂载时创建 object URL，卸载或 blob 变化时释放。 */
export function PhotoThumb({ blob, alt = '日记图片', className, onClick }: PhotoThumbProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    // 在 effect 里创建、在清理函数里释放：StrictMode 的挂载/卸载/再挂载也不会指向已释放的 URL
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URL 只能异步/副作用创建，此处 setState 是为了拿到可渲染的地址
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  const media = url ? (
    <img className={className ?? 'photo-image'} src={url} alt={alt} loading="lazy" />
  ) : (
    <div className="photo-placeholder" aria-hidden="true" />
  );

  if (onClick) {
    return (
      <button type="button" className="photo-thumb" onClick={onClick} aria-label="查看大图">
        {media}
      </button>
    );
  }
  return <div className="photo-thumb">{media}</div>;
}
