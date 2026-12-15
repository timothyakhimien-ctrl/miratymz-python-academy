'use client';

import { useState, useRef, useEffect } from 'react';
import { GripVertical } from 'lucide-react';

export default function DraggableWhatsApp({ whatsappUrl }: { whatsappUrl: string }) {
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const anchorRef = useRef<HTMLAnchorElement | null>(null);

  const clampPosition = (x: number, y: number) => {
    if (typeof window === 'undefined') return { x: 0, y: 0 };
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const elW = anchorRef.current?.offsetWidth || 64;
    const elH = anchorRef.current?.offsetHeight || 52;
    const minX = -(vw - elW - 24);
    const minY = -(vh - elH - 28);
    return {
      x: Math.max(Math.min(minX, 0), Math.min(0, x)),
      y: Math.max(Math.min(minY, 0), Math.min(0, y)),
    };
  };

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampPosition(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isDraggingRef = useRef(false);
  const movedRef = useRef(false);
  const startRef = useRef<{
    pointerX: number;
    pointerY: number;
    origX: number;
    origY: number;
  }>({ pointerX: 0, pointerY: 0, origX: 0, origY: 0 });

  const stopDrag = () => {
    isDraggingRef.current = false;
    setDragging(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    // Only initiate drag on primary mouse button or touch
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Prevent native HTML5 link drag & text selection on desktop mouse
    if (e.pointerType === 'mouse') {
      e.preventDefault();
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    isDraggingRef.current = true;
    movedRef.current = false;
    setDragging(true);
    startRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (!isDraggingRef.current) return;
    // On mouse, ensure button is still held down so hovering NEVER moves the widget
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
      stopDrag();
      return;
    }

    const dx = e.clientX - startRef.current.pointerX;
    const dy = e.clientY - startRef.current.pointerY;

    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      movedRef.current = true;
    }

    setPos(clampPosition(startRef.current.origX + dx, startRef.current.origY + dy));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLAnchorElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    stopDrag();
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (movedRef.current) {
      e.preventDefault();
      movedRef.current = false;
    }
  };

  return (
    <a
      ref={anchorRef}
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
      aria-label="Drag or click to chat on WhatsApp with MiraTymz Admissions"
      title="Hold & drag to move • Click to chat on WhatsApp"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={stopDrag}
      onLostPointerCapture={stopDrag}
      onClick={handleClick}
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
      className={`fixed bottom-4 right-3 sm:bottom-5 sm:right-6 z-40 flex items-center gap-2 bg-[#25D366] hover:bg-[#20ba59] text-white p-2.5 sm:px-3.5 sm:py-2.5 rounded-full shadow-lg hover:shadow-xl border border-white/50 select-none ${
        dragging ? 'cursor-grabbing scale-105 opacity-95' : 'cursor-grab transition-shadow duration-200'
      }`}
    >
      <GripVertical className="w-3.5 h-3.5 text-emerald-100/80 shrink-0 hidden sm:block" />
      <span className="relative flex h-2 w-2 sm:h-2.5 sm:w-2.5 shrink-0">
        <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 sm:h-2.5 sm:w-2.5 bg-white" />
      </span>
      <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-sm">
        <img
          src="/images/whatsapp-official.svg"
          alt="WhatsApp"
          draggable={false}
          className="w-4 h-4 pointer-events-none"
        />
      </span>
      <div className="hidden sm:flex flex-col text-left leading-tight">
        <span className="text-[10px] font-semibold text-emerald-100">Need Help? (Hold &amp; Drag)</span>
        <span className="text-xs font-black tracking-wide whitespace-nowrap">WhatsApp MiraTymz</span>
      </div>
    </a>
  );
}
