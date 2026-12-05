'use client';

import { useState, useRef } from 'react';
import { MessageCircle, GripVertical } from 'lucide-react';

export default function DraggableWhatsApp({ whatsappUrl }: { whatsappUrl: string }) {
  // Offset from initial bottom-right anchor (0, 0)
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;

    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      dragStartRef.current.moved = true;
    }

    // Clamp inside viewport bounds roughly
    const maxLeft = -(typeof window !== 'undefined' ? window.innerWidth - 110 : 300);
    const maxUp = -(typeof window !== 'undefined' ? window.innerHeight - 90 : 500);
    const nextX = Math.max(maxLeft, Math.min(12, dragStartRef.current.origX + dx));
    const nextY = Math.max(maxUp, Math.min(12, dragStartRef.current.origY + dy));

    setPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    // Keep moved flag briefly for onClick check
    setTimeout(() => {
      dragStartRef.current = null;
    }, 50);
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (dragStartRef.current?.moved) {
      e.preventDefault();
    }
  };

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Drag or click to chat on WhatsApp with MiraTymz Admissions"
      title="Drag to move anywhere • Click to chat on WhatsApp"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClick={handleClick}
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        touchAction: 'none',
      }}
      className={`fixed bottom-4 right-3 sm:bottom-5 sm:right-6 z-40 flex items-center gap-2 bg-[#25D366] hover:bg-[#20ba59] text-white px-3 py-2.5 sm:px-4 sm:py-3 rounded-full shadow-2xl hover:shadow-green-500/40 border-2 border-white/40 select-none ${
        dragging ? 'cursor-grabbing scale-105 opacity-95' : 'cursor-grab transition-shadow duration-300'
      }`}
    >
      <GripVertical className="w-3.5 h-3.5 text-emerald-100/80 shrink-0 hidden sm:block" />
      <span className="relative flex h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-80" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 sm:h-3 sm:w-3 bg-white" />
      </span>
      <MessageCircle className="w-5 h-5 text-white shrink-0" />
      <div className="hidden sm:flex flex-col text-left leading-tight">
        <span className="text-[10px] font-semibold text-emerald-100">Need Help? (Drag me)</span>
        <span className="text-xs font-black tracking-wide whitespace-nowrap">WhatsApp MiraTymz</span>
      </div>
    </a>
  );
}
