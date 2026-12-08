import { useEffect, useState } from 'react';

// Rendered 3D picture of a dish. Shows the plain plate until the picture is ready, and keeps it when WebGL is unavailable.
export function DishImage({ slug, size = 'card' }: { slug: string; size?: 'card' | 'thumb' }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    import('../scene/food/snapshot').then(m => m.dishImage(slug)).then(u => { if (alive && u) setSrc(u); }).catch(() => {});
    return () => { alive = false; };
  }, [slug]);
  return (
    <div className={`dish-stage dish-${size}`} aria-hidden="true">
      {src
        ? <div className="dish-float"><img className="dish-img" src={src} alt="" width={640} height={420} /></div>
        : <div className="photo-fallback">No photo yet</div>}
    </div>
  );
}
