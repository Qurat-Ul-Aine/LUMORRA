import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface FashionImageProps {
  src?: string;
  alt: string;
  className?: string;
  focalPoint?: string;
  width?: number;
  height?: number;
  priority?: boolean;
}

export function FashionImage({
  src,
  alt,
  className,
  focalPoint,
  width = 800,
  height = 1000,
  priority = false,
}: FashionImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const img = imgRef.current;
    setLoaded(Boolean(img?.complete && img.naturalWidth > 0));
  }, [src]);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'w-full h-full flex flex-col items-center justify-center bg-surface-subtle text-forest p-4 text-center',
          className
        )}
      >
        <ImageOff className="h-5 w-5 mb-2 text-sage" aria-hidden="true" />
        <span className="font-display text-sm font-medium tracking-wide text-ink line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-surface-subtle animate-pulse"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        width={width}
        height={height}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        style={focalPoint ? { objectPosition: focalPoint } : undefined}
        className={cn(
          'w-full h-full object-cover transition-opacity duration-300 ease-lumora',
          loaded ? 'opacity-100' : 'opacity-0',
          className
        )}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
      />
    </div>
  );
}
