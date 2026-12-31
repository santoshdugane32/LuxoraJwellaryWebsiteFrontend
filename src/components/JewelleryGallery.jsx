import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import "./jewellery-gallery.css";

export function productImages(product) {
  return [...new Set([product?.imageUrl, ...(Array.isArray(product?.galleryImages) ? product.galleryImages : [])]
    .filter((url) => typeof url === "string" && url.trim()))];
}

export function GalleryCardImage({ product }) {
  const [open, setOpen] = useState(false);
  const images = productImages(product);
  return <>
    <button type="button" className="jewel-card-image" onClick={() => setOpen(true)} aria-label={`View ${product.name} gallery`}>
      {images[0] && <img src={images[0]} alt={product.name} loading="lazy" />}
      {images[1] && <img className="jewel-hover-image" src={images[1]} alt="" loading="lazy" />}
      {images.length > 1 && <span className="jewel-image-count">{images.length} photos</span>}
    </button>
    {open && <JewelleryGallery product={product} onClose={() => setOpen(false)} />}
  </>;
}

function JewelleryGallery({ product, onClose }) {
  const images = productImages(product);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef(null);
  const touchStart = useRef(null);
  const move = (step) => { setIndex((i) => (i + step + images.length) % images.length); setZoom(false); };
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);
  return <dialog ref={dialog} className="jewel-gallery" onClose={onClose}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    onKeyDown={(event) => { if (event.key === "ArrowLeft") move(-1); if (event.key === "ArrowRight") move(1); }}>
    <section className="jewel-gallery-content">
      <header><div><small>LUXORA COLLECTION</small><h2>{product.name}</h2></div>
        <button type="button" onClick={onClose} aria-label="Close gallery"><X size={22} /></button></header>
      <div className="jewel-gallery-stage"
        onTouchStart={(e) => { touchStart.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { if (touchStart.current !== null) {
          const distance = touchStart.current - e.changedTouches[0].clientX;
          if (Math.abs(distance) > 45 && images.length > 1) move(distance > 0 ? 1 : -1);
          touchStart.current = null;
        } }}>
        {images[index] && <img src={images[index]} alt={`${product.name}, view ${index + 1}`} className={zoom ? "is-zoomed" : ""} />}
        {images.length > 1 && <><button type="button" className="jewel-prev" onClick={() => move(-1)} aria-label="Previous image"><ChevronLeft /></button>
          <button type="button" className="jewel-next" onClick={() => move(1)} aria-label="Next image"><ChevronRight /></button></>}
        <button type="button" className="jewel-zoom" onClick={() => setZoom(!zoom)} aria-label={zoom ? "Zoom out" : "Zoom in"}><Maximize2 size={18} /></button>
      </div>
      <div className="jewel-thumbnails">{images.map((url, i) => <button key={url} type="button" aria-label={`Show image ${i + 1}`}
        aria-pressed={index === i} onClick={() => { setIndex(i); setZoom(false); }}><img src={url} alt="" /></button>)}</div>
    </section>
  </dialog>;
}
