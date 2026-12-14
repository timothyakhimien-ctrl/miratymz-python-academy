'use client';

import { useState, useRef, useEffect } from 'react';
import { Camera, Upload, X, Loader2, ZoomIn, Move, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';

interface StudentAvatarModalProps {
  open: boolean;
  currentAvatarUrl?: string | null;
  studentName: string;
  onClose: () => void;
  onSuccess: (newUrl: string) => void;
}

const MAX_BYTES = 2 * 1024 * 1024; // 2MB
const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export default function StudentAvatarModal({
  open,
  currentAvatarUrl,
  studentName,
  onClose,
  onSuccess,
}: StudentAvatarModalProps) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    if (!open) {
      if (previewSrc) URL.revokeObjectURL(previewSrc);
      setSelectedFile(null);
      setPreviewSrc(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setErrorMsg('');
      setDragActive(false);
    }
  }, [open]);

  if (!open) return null;

  const validateAndLoadFile = (file: File) => {
    setErrorMsg('');
    const mime = (file.type || '').toLowerCase();
    if (!ACCEPTED_TYPES.includes(mime)) {
      setErrorMsg('Unsupported image format. Please upload JPG, PNG or WebP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorMsg('Image exceeds the 2MB limit.');
      return;
    }
    if (previewSrc) URL.revokeObjectURL(previewSrc);
    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewSrc(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0];
    if (f) validateAndLoadFile(f);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const maxShift = 95 * zoom;
    setOffset({
      x: Math.max(-maxShift, Math.min(maxShift, dragStartRef.current.origX + dx)),
      y: Math.max(-maxShift, Math.min(maxShift, dragStartRef.current.origY + dy)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    dragStartRef.current = null;
  };

  const buildCroppedBlob = async (): Promise<Blob> => {
    const img = imgRef.current;
    if (!img || !selectedFile) throw new Error('No image selected.');

    const size = 400;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return selectedFile;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    // Base cover scale relative to 240px preview viewport -> scaled to 400px output
    const natW = img.naturalWidth || 400;
    const natH = img.naturalHeight || 400;
    const coverScale = Math.max(size / natW, size / natH);
    const drawW = natW * coverScale * zoom;
    const drawH = natH * coverScale * zoom;
    const ratio = size / 240;
    const drawX = (size - drawW) / 2 + offset.x * ratio;
    const drawY = (size - drawH) / 2 + offset.y * ratio;

    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    const outMime = selectedFile.type === 'image/png' ? 'image/png' : 'image/jpeg';
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not process image.'))),
        outMime,
        0.9
      );
    });
  };

  const handleSave = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const croppedBlob = await buildCroppedBlob();
      if (croppedBlob.size > MAX_BYTES) {
        setErrorMsg('Image exceeds the 2MB limit.');
        setUploading(false);
        return;
      }
      const ext = croppedBlob.type === 'image/png' ? 'png' : 'jpg';
      const formData = new FormData();
      formData.append('file', new File([croppedBlob], `avatar.${ext}`, { type: croppedBlob.type }));

      const res = await fetch('/api/lms/portal/avatar', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Upload failed. Please try again.');
      }
      onSuccess(data.avatar_url);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const initials =
    studentName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase())
      .join('') || 'S';

  return (
    <div
      className="fixed inset-0 z-[9995] bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Update Student Profile Photo"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-800 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900">Student Profile Photo</h2>
              <p className="text-[11px] text-slate-500">JPG, PNG, or WebP &bull; Max 2MB</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!previewSrc ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed p-6 text-center transition space-y-4 ${
                dragActive ? 'border-emerald-500 bg-emerald-50/70' : 'border-slate-300 bg-slate-50/70'
              }`}
            >
              {/* Current Avatar Preview */}
              <div className="w-20 h-20 rounded-full mx-auto overflow-hidden border-2 border-white shadow-md bg-gradient-to-br from-brand-800 to-emerald-600 flex items-center justify-center">
                {currentAvatarUrl ? (
                  <img src={currentAvatarUrl} alt={studentName} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-white font-black text-2xl">{initials}</span>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-800">
                  Drag and drop your photo here
                </p>
                <p className="text-[11px] text-slate-500">
                  Use a clear headshot for your Student Portal &amp; class profile.
                </p>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="bg-brand-800 hover:bg-brand-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm transition inline-flex items-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{currentAvatarUrl ? 'Choose New Photo' : 'Choose Photo'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Square Crop + Circular Avatar Mask Preview */}
              <div className="flex flex-col items-center gap-2">
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ touchAction: 'none' }}
                  className="relative w-60 h-60 rounded-2xl overflow-hidden bg-slate-900 border border-slate-300 cursor-grab active:cursor-grabbing select-none shadow-inner"
                >
                  <img
                    ref={imgRef}
                    src={previewSrc}
                    alt="Crop preview"
                    draggable={false}
                    style={{
                      transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                      transformOrigin: 'center center',
                    }}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  {/* Circular overlay guide */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full ring-[40px] ring-slate-950/55 border-2 border-white/80"
                  />
                </div>
                <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                  <Move className="w-3 h-3" />
                  Drag photo to reposition inside the circle
                </span>
              </div>

              {/* Zoom Slider */}
              <div className="flex items-center gap-3 px-2">
                <ZoomIn className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="range"
                  min={1}
                  max={2.4}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  aria-label="Zoom photo"
                  className="w-full accent-emerald-600"
                />
                <span className="text-xs font-mono text-slate-500 w-10 text-right">{zoom.toFixed(1)}x</span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 px-3 py-2 rounded-xl hover:bg-slate-100 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Replace</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={uploading}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 px-3.5 py-2 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={uploading}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-4 py-2.5 rounded-xl shadow transition inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Save Photo</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) validateAndLoadFile(f);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
