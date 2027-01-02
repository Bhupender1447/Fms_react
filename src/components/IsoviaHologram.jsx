import React, { useEffect, useRef, useState } from 'react';
import './IsoviaHologram.css';

export default function IsoviaHologram({ className = '', src = '/media/isovia-hologram.webm' }) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const [visible, setVisible] = useState(() => !document.hidden);
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');
  const [failed, setFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    if (typeof IntersectionObserver === 'undefined') return () => document.removeEventListener('visibilitychange', update);
    const observer = new IntersectionObserver(entries => setInView(entries.some(entry => entry.isIntersecting)));
    observer.observe(containerRef.current);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || reducedMotion || failed) return undefined;
    if (!visible || !inView) { try { video.pause(); } catch { setFailed(true); } return undefined; }
    let active = true;
    let playback;
    try { playback = video.play(); } catch { setFailed(true); return undefined; }
    playback?.catch(error => { if (active && error?.name !== 'AbortError') setFailed(true); });
    return () => { active = false; try { video.pause(); } catch { /* The static logo fallback remains visible. */ } };
  }, [reducedMotion, failed, visible, inView]);
  return <span ref={containerRef} className={`iso-brand-hologram ${className}`} aria-hidden="true">
    {reducedMotion || failed
      ? <img src="/images/logo.png" alt="" />
      : <video ref={videoRef} src={src} muted loop playsInline preload="metadata" poster="/images/logo.png" disablePictureInPicture onError={() => setFailed(true)} tabIndex={-1} /> }
  </span>;
}
