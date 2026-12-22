import React, { useState, useEffect } from 'react';
import { HelpCircle, MessageSquare, X } from 'lucide-react';

export default function FloatingWA() {
  const [showTooltip, setShowTooltip] = useState(true);

  useEffect(() => {
    // Hide tooltip after some seconds automatically if not closed
    const timer = setTimeout(() => {
      setShowTooltip(false);
    }, 10000);
    return () => clearTimeout(timer);
  }, []);

  const handleWAOpen = () => {
    // Admin WhatsApp Link (Mock or real)
    // Dynamic text with custom Jambi satyalancana prefix
    const phoneNumber = '6285219530401'; // Admin WhatsApp number
    const text = encodeURIComponent('Halo Admin BKPSDMD Kota Jambi, saya butuh bantuan terkait pengusulan e-Satyalancana Kota Jambi.');
    window.open(`https://wa.me/${phoneNumber}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end pointer-events-none">
      {showTooltip && (
        <div className="pointer-events-auto bg-slate-900 text-white rounded-xl shadow-2xl p-3 mb-3 max-w-xs border border-slate-700 animate-bounce text-xs flex items-start space-x-2">
          <div className="flex-1">
            <p className="font-bold text-emerald-400">Hubungi Layanan BKPSDMD</p>
            <p className="text-[11px] text-slate-300 mt-0.5">Ada kendala dalam berkas atau regulasi? Klik untuk chat WA Admin.</p>
          </div>
          <button 
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowTooltip(false);
            }} 
            className="text-slate-400 hover:text-white p-0.5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <button
        id="wa-help-button"
        type="button"
        onClick={handleWAOpen}
        className="pointer-events-auto flex items-center justify-center h-14 w-14 rounded-full bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white shadow-2xl transition-all cursor-pointer ring-4 ring-white"
        title="Layanan Bantuan WhatsApp"
      >
        {/* Custom WhatsApp Icon using MessageSquare + custom SVG colors */}
        <div className="relative">
          <MessageSquare className="h-7 w-7 stroke-[2.5]" />
          <span className="absolute -top-1 -right-1 bg-amber-400 text-slate-950 text-[10px] px-1.5 py-0.2 rounded-full font-extrabold border border-white">WA</span>
        </div>
      </button>
    </div>
  );
}
