import React, { useState, useEffect, useRef } from 'react';
import { 
  X, FileText, Image, ExternalLink, Download, Printer, 
  Award, Briefcase, User, Calendar, MapPin, ShieldCheck, FileCheck,
  Loader2, AlertCircle, ChevronLeft, ChevronRight, RefreshCw
} from 'lucide-react';

/* --- SAFE NATIVE PDF CANVAS VIEWER COMPONENT (Bypasses Sandbox PDF Reader Restriction) --- */
export interface PdfCanvasViewerProps {
  url: string;
  zoom: number;
}

export function PdfCanvasViewer({ url, zoom }: PdfCanvasViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<any>(null);
  const pdfDocRef = useRef<any>(null);

  const renderPage = async (pdfDoc: any, pageNum: number, currentZoom: number) => {
    try {
      setLoading(true);
      const page = await pdfDoc.getPage(pageNum);
      if (!canvasRef.current) return;

      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      // Base scale of 1.25, multiplied by zoom factor
      const scale = (currentZoom / 100) * 1.5;
      const viewport = page.getViewport({ scale });
      
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      // Cancel any ongoing rendering tasks
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      };

      const renderTask = page.render(renderContext);
      renderTaskRef.current = renderTask;

      await renderTask.promise;
      setLoading(false);
    } catch (err: any) {
      if (err.name !== 'RenderingCancelledException') {
        console.error('Error rendering page:', err);
        setError('Gagal merender halaman dokumen PDF.');
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    let isMounted = true;
    
    if (!url) {
      // Skip loading if the URL is empty or not yet resolved
      return;
    }

    const loadPdfDoc = async () => {
      try {
        setLoading(true);
        setError(null);
        
        // Dynamically load PDF.js libraries from cdn with global fallback
        if (!(window as any).pdfjsLib) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Gagal memuat sistem pembaca PDF otomatis.'));
            document.head.appendChild(script);
          });
        }

        const pdfjsLib = (window as any).pdfjsLib;
        if (!pdfjsLib) {
          throw new Error('Sistem pembaca PDF gagal diinisialisasi.');
        }

        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

        // Set up target source (Support base64 data strings natively)
        let docSource: any;
        if (url.startsWith('data:') && url.includes(';base64,')) {
          const base64Data = url.substring(url.indexOf(';base64,') + 8);
          const binaryString = atob(base64Data);
          const len = binaryString.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          docSource = { data: bytes };
        } else {
          docSource = { url: url };
        }

        const loadingTask = pdfjsLib.getDocument(docSource);
        const pdf = await loadingTask.promise;
        
        if (!isMounted) return;
        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        setCurrentPage(1);
        
        await renderPage(pdf, 1, zoom);
      } catch (err: any) {
        console.error('Loader error:', err);
        if (isMounted) {
          setError(err.message || 'Berkas tidak dapat dimuat atau bukan format PDF standar.');
          setLoading(false);
        }
      }
    };

    loadPdfDoc();

    return () => {
      isMounted = false;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
    };
  }, [url]);

  // Handle Zoom level changes on current sheet
  useEffect(() => {
    if (pdfDocRef.current) {
      renderPage(pdfDocRef.current, currentPage, zoom);
    }
  }, [zoom]);

  const handlePageChange = async (newPage: number) => {
    if (newPage < 1 || newPage > numPages || !pdfDocRef.current) return;
    setCurrentPage(newPage);
    await renderPage(pdfDocRef.current, newPage, zoom);
  };

  return (
    <div className="w-full flex flex-col items-center select-none bg-zinc-100 rounded-xl border border-zinc-200 overflow-hidden relative">
      {/* Dynamic Navigation Bar (only if more than 1 page) */}
      {numPages > 1 && (
        <div className="w-full bg-white border-b border-zinc-200 px-4 py-2.5 flex items-center justify-between text-xs font-sans text-zinc-700 shrink-0 select-none">
          <div className="flex items-center space-x-2">
            <span className="font-semibold text-zinc-500">Halaman:</span>
            <span className="font-bold text-zinc-800 bg-zinc-100 px-2 py-0.5 rounded border border-zinc-200">{currentPage} / {numPages}</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <button
              disabled={currentPage <= 1 || loading}
              onClick={() => handlePageChange(currentPage - 1)}
              className="p-1 px-3 rounded bg-white hover:bg-zinc-50 border border-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-700 hover:text-zinc-950 font-bold cursor-pointer select-none transition-colors shadow-xs"
            >
              Sebelumnya
            </button>
            <button
              disabled={currentPage >= numPages || loading}
              onClick={() => handlePageChange(currentPage + 1)}
              className="p-1 px-3 rounded bg-white hover:bg-zinc-50 border border-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-700 hover:text-zinc-950 font-bold cursor-pointer select-none transition-colors shadow-xs"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}

      {/* Rendering View area */}
      <div className="w-full flex-1 min-h-[460px] max-h-[65vh] overflow-auto flex items-center justify-center p-4 relative bg-zinc-100">
        
        {/* Loading Spinner Overlaid gracefully */}
        {loading && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-3xs flex flex-col items-center justify-center z-10 p-4 font-sans">
            <Loader2 className="h-9 w-9 text-blue-600 animate-spin" />
            <p className="text-xs font-bold text-blue-950 mt-3 animate-pulse">Menghubungkan & Membaca Berkas Dokumen...</p>
            <p className="text-[10px] text-zinc-500 mt-1 font-mono">Bypass Pembatasan Chrome Sandbox</p>
          </div>
        )}

        {/* Error notification display */}
        {error ? (
          <div className="p-6 max-w-md bg-white border border-red-200 rounded-xl shadow-md text-center flex flex-col items-center font-sans">
            <AlertCircle className="h-10 w-10 text-red-500 mb-2" />
            <h6 className="font-bold text-xs tracking-wider uppercase text-red-700">Gagal Memuat Berkas</h6>
            <p className="text-xs text-zinc-600 mt-2 leading-relaxed">{error}</p>
            <p className="text-[10px] text-zinc-400 mt-3 leading-snug">
              Silakan klik tombol <b>Buka File di Tab Baru</b> di panel atas untuk melihat file asli secara langsung.
            </p>
          </div>
        ) : (
          <canvas 
            ref={canvasRef} 
            className="shadow-xl border border-zinc-200 rounded bg-white max-w-full my-auto transition-transform duration-200"
          />
        )}
      </div>

      {/* Informative Footer */}
      <div className="w-full bg-zinc-50 border-t border-zinc-200 px-3 py-1.5 text-center text-[9px] text-zinc-500 font-sans tracking-wide">
        Pratinjau Sandbox Aktif • Prosesor Client-Side Enkripsi Aman
      </div>
    </div>
  );
}

interface DocumentPreviewModalProps {
  previewFile: {
    id?: string;
    label: string;
    name: string;
    url: string;
    nip?: string;
    userName?: string;
    userPerangkatDaerah?: string;
  } | null;
  onClose: () => void;
}

export default function DocumentPreviewModal({ previewFile, onClose }: DocumentPreviewModalProps) {
  const [zoom, setZoom] = useState(100);
  const [safeViewUrl, setSafeViewUrl] = useState<string>('');

  const url = previewFile?.url || '';
  const id = previewFile?.id || 'document';
  const label = previewFile?.label || 'Dokumen';
  const name = previewFile?.name || 'document.pdf';
  const nip = previewFile?.nip || '199208152019031004';
  const userName = previewFile?.userName || 'Pegawai Negeri Sipil';
  const userPerangkatDaerah = previewFile?.userPerangkatDaerah || 'Pemerintah Kota Jambi';

  const isImage = !!(url.startsWith('data:image/') || url.match(/\.(jpeg|jpg|gif|png|webp|svg)/i));
  const isMockPdf = url === 'mock_pdf_content';
  const isRealPdf = !isImage && !isMockPdf && url.length > 0;

  useEffect(() => {
    let createdBlobUrl: string | null = null;

    if (!url) {
      setSafeViewUrl('');
      return;
    }

    if (url.startsWith('data:')) {
      try {
        const match = url.match(/^data:([^;]+);base64,/);
        const mime = match ? match[1] : 'application/pdf';
        const base64Data = url.substring(url.indexOf(',') + 1);
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: mime });
        createdBlobUrl = URL.createObjectURL(blob);
        setSafeViewUrl(createdBlobUrl);
      } catch (e) {
        console.error('Failed to convert base64 to blob URL:', e);
        setSafeViewUrl(url);
      }
    } else if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
      setSafeViewUrl(url);
    } else {
      // Relative upload path - handle sandbox iframe where origin is "null" or "undefined"
      const pathWithSlash = url.startsWith('/') ? url : `/${url}`;
      const origin = window.location.origin;
      if (origin && origin !== 'null' && origin !== 'undefined') {
        const cleanOrigin = origin.endsWith('/') ? origin.slice(0, -1) : origin;
        setSafeViewUrl(`${cleanOrigin}${pathWithSlash}`);
      } else {
        setSafeViewUrl(pathWithSlash);
      }
    }

    return () => {
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [url]);

  const handlePrint = () => {
    window.print();
  };

  if (!previewFile) return null;

  return (
    <div className="fixed inset-0 bg-blue-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4 animate-fadeIn">
      <div className={`bg-white rounded-xl shadow-2xl w-full ${isImage ? 'max-w-xl' : 'max-w-4xl'} overflow-hidden flex flex-col h-[90vh] border border-blue-200`}>
        
        {/* Header Bar */}
        <div className="bg-gradient-to-r from-blue-700 to-orange-500 text-white p-3 sm:p-4 flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="p-2 bg-white/10 backdrop-blur-md rounded-lg text-amber-300">
              {isImage ? <Image className="h-4 sm:h-5 w-4 sm:w-5" /> : <FileText className="h-4 sm:h-5 w-4 sm:w-5" />}
            </div>
            <div className="min-w-0">
              <h4 className="font-extrabold text-xs sm:text-sm text-white truncate">{label}</h4>
              <p className="text-[10px] text-blue-50/90 truncate max-w-[250px] sm:max-w-lg font-mono">{name}</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2 shrink-0">
            {/* Action buttons (only if not mock content or if we want external link) */}
            {!isMockPdf && safeViewUrl && (
              <a 
                href={safeViewUrl} 
                target="_blank" 
                rel="noreferrer"
                className="hidden sm:inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer border-transparent shadow-xs"
                title="Buka di Tab Baru"
              >
                <ExternalLink className="h-3 w-3" />
                <span>Buka Tab Baru</span>
              </a>
            )}
            
            {isMockPdf && (
              <button 
                onClick={handlePrint}
                className="hidden sm:inline-flex items-center space-x-1 px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer border-transparent shadow-xs"
                title="Cetak Salinan"
              >
                <Printer className="h-3 w-3" />
                <span>Cetak Dokumen</span>
              </button>
            )}
 
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-white hover:bg-white/15 rounded-lg transition-all cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Outer content container */}
        <div className="flex-1 bg-blue-50/30 overflow-y-auto flex flex-col items-center p-3 sm:p-6 select-none relative">
          
          {/* Zoom Controls for Custom/Mock PDF documents */}
          {!isImage && (
            <div className="absolute top-3 right-3 bg-white/95 backdrop-blur-xs p-1 rounded-lg border border-zinc-200/80 shadow-sm flex items-center space-x-2 z-10 text-[11px]">
              <button 
                onClick={() => setZoom(prev => Math.max(75, prev - 25))}
                className="px-2 py-0.5 hover:bg-zinc-100 rounded text-zinc-600 font-bold cursor-pointer"
              >
                -
              </button>
              <span className="font-semibold text-zinc-700">{zoom}%</span>
              <button 
                onClick={() => setZoom(prev => Math.min(150, prev + 25))}
                className="px-2 py-0.5 hover:bg-zinc-100 rounded text-zinc-600 font-bold cursor-pointer"
              >
                +
              </button>
            </div>
          )}

          <div className="w-full flex-1 flex flex-col items-center justify-start overflow-y-auto py-2">
            {isImage ? (
              /* --- IMAGE PREVIEWER --- */
              <div className="max-w-full p-2 bg-white rounded-xl shadow-md border border-zinc-200/60 max-h-[70vh] flex items-center justify-center overflow-hidden my-auto shrink-0">
                <img 
                  src={safeViewUrl} 
                  referrerPolicy="no-referrer"
                  alt={`${label} Preview`} 
                  className="max-h-[65vh] object-contain rounded-lg shadow-inner"
                />
              </div>
            ) : isRealPdf ? (
              /* --- REAL UPLOADED FILE PREVIEWER (IFRAME + DEDICATED FALLBACK META PANEL) --- */
              <div className="w-full max-w-4xl flex flex-col space-y-4 px-2 pb-6 min-h-[550px]" style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}>
                
                {/* File Information & Action Panel */}
                <div className="w-full bg-gradient-to-br from-blue-900/10 via-orange-500/10 to-transparent border border-blue-200/60 p-4 sm:p-5 rounded-xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 text-left">
                  <div className="flex items-start space-x-3.5">
                    <div className="p-3 bg-gradient-to-br from-blue-700 to-orange-500 text-white rounded-xl shadow-md">
                      <FileCheck className="h-6 w-6 text-amber-300" />
                    </div>
                    <div>
                      <span className="inline-flex px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider bg-emerald-600 text-white shadow-xs">
                        Berkas Sukses Terunggah
                      </span>
                      <h5 className="font-extrabold text-sm text-blue-950 mt-1">{label}</h5>
                      <p className="text-[11px] text-zinc-650 font-mono mt-0.5 break-all max-w-md">{name}</p>
                      <p className="text-[10px] text-zinc-500 mt-1">NIP Pemilik: {nip} — {userName}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 font-sans md:self-center">
                    <a
                      href={safeViewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center space-x-2 px-4 py-2.5 bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 text-white rounded-lg text-xs font-extrabold transition-all shadow-md hover:-translate-y-0.5"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-amber-300 animate-bounce" />
                      <span>Buka File di Tab Baru</span>
                    </a>
                    <a
                      href={safeViewUrl}
                      download={name}
                      className="inline-flex items-center space-x-2 px-4 py-2.5 bg-white hover:bg-orange-50 text-zinc-800 border border-zinc-200 hover:border-orange-200 rounded-lg text-xs font-bold transition-all shadow-sm hover:-translate-y-0.5"
                    >
                      <Download className="h-3.5 w-3.5 text-orange-500" />
                      <span>Unduh Berkas</span>
                    </a>
                  </div>
                </div>

                {/* Safe Native PDF.js Canvas Viewer - Never gets blocked inside Google sandbox frames! */}
                <div className="w-full flex-1">
                  <PdfCanvasViewer url={safeViewUrl} zoom={zoom} />
                </div>

              </div>
            ) : (
              /* --- HIGH FIDELITY SIMULATED PDF PREVIEWER (MOCK DOCK) --- */
              <div className="w-full max-w-2xl flex flex-col items-center space-y-4 px-1 pb-6 shrink-0">

                {/* Digital Document Draft / Template Visualizer (Kop Surat & Seal) */}
                <div className="font-sans text-[10px] font-bold text-zinc-400 uppercase tracking-widest text-center pt-2">
                  Draft Pratinjau Dokumen Keadministrasian
                </div>

                <div 
                  className="bg-white text-zinc-900 shadow-lg border border-zinc-200/90 p-5 sm:p-10 font-serif text-left w-full rounded-xl leading-relaxed relative min-h-[75vh]"
                  style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
                >
                  {/* Background Watermark Garuda or Logo */}
                  <div className="absolute inset-x-0 top-1/3 bottom-10 flex items-center justify-center opacity-[0.03] pointer-events-none">
                    <Award className="h-96 w-96 text-zinc-950 stroke-[1]" />
                  </div>

                  {/* Kop Surat Pemerintah Kota Jambi */}
                  <div className="text-center space-y-1 font-sans border-b-4 border-double border-zinc-900 pb-4 relative">
                    <div className="flex items-center justify-center space-x-3">
                      <div className="h-10 w-10 border-2 border-zinc-800 rounded-full flex items-center justify-center bg-zinc-50 font-bold text-xs shrink-0">
                        JMBI
                      </div>
                      <div>
                        <h4 className="font-bold text-xs sm:text-sm tracking-wider uppercase text-zinc-900">Pemerintah Kota Jambi</h4>
                        <h5 className="font-bold text-[10px] sm:text-xs uppercase tracking-wide text-zinc-800">Badan Kepegawaian Dan Pengembangan Sumber Daya Manusia Daerah Kota Jambi</h5>
                        <p className="text-[8px] sm:text-[9px] text-zinc-500 font-normal italic">Jalan Kapten A. Zaidi Saleh, Kelurahan Paal Lima, Kecamatan Kota Baru, Kota Jambi, Jambi</p>
                      </div>
                    </div>
                  </div>

                  {/* Simulated Content based on docId */}
                  <div className="mt-8 font-serif text-xs md:text-sm space-y-4">
                    {id === 'drh' ? (
                      <>
                        {/* DAFTAR RIWAYAT HIDUP */}
                        <div className="text-center space-y-1">
                          <p className="font-bold text-zinc-950 underline text-sm sm:text-base tracking-wide uppercase font-sans">Daftar Riwayat Hidup</p>
                          <p className="text-[11px] text-zinc-500 italic">Arsip Konfirmasi Elektronik Sistem Satyalancana</p>
                        </div>

                        <div className="mt-6 space-y-4 text-left">
                          <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-200/60 flex items-center space-x-3 font-sans">
                            <User className="h-5 w-5 text-zinc-500" />
                            <div>
                              <span className="block text-[10px] text-zinc-400 font-semibold uppercase font-sans">Nama Lengkap & NIP Pegawai</span>
                              <span className="font-bold text-xs text-zinc-800">{userName} — NIP. {nip}</span>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <h6 className="font-bold font-sans text-xs border-b border-zinc-200 pb-1 text-zinc-800 uppercase tracking-wider font-sans">I. Keterangan Perorangan</h6>
                            <table className="w-full text-xs">
                              <tbody>
                                <tr className="border-b border-zinc-100">
                                  <td className="py-2 font-semibold w-1/3 text-zinc-600">Nama Lengkap</td>
                                  <td className="py-2 text-zinc-900">: {userName}</td>
                                </tr>
                                <tr className="border-b border-zinc-100">
                                  <td className="py-2 font-semibold text-zinc-600">NIP</td>
                                  <td className="py-2 text-zinc-900">: {nip}</td>
                                </tr>
                                <tr className="border-b border-zinc-100">
                                  <td className="py-2 font-semibold text-zinc-600">Perangkat Daerah</td>
                                  <td className="py-2 text-zinc-900">: {userPerangkatDaerah}</td>
                                </tr>
                                <tr className="border-b border-zinc-100">
                                  <td className="py-2 font-semibold text-zinc-600">Tempat, Tanggal Lahir</td>
                                  <td className="py-2 text-zinc-900">: Jambi, 15 Agustus 1990</td>
                                </tr>
                                <tr className="border-b border-zinc-100">
                                  <td className="py-2 font-semibold text-zinc-600">Pangkat / Golongan</td>
                                  <td className="py-2 text-zinc-900">: Penata - III/c</td>
                                </tr>
                                <tr className="border-b border-zinc-100">
                                  <td className="py-2 font-semibold text-zinc-600">Jabatan Sekarang</td>
                                  <td className="py-2 text-zinc-900">: Analis Sumber Daya Manusia Aparatur Ahli Pertama</td>
                                </tr>
                                <tr className="border-b border-zinc-100">
                                  <td className="py-2 font-semibold text-zinc-600">Agama / Status</td>
                                  <td className="py-2 text-zinc-900">: Islam / Kawin</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>

                          <div className="space-y-2.5">
                            <h6 className="font-bold font-sans text-xs border-b border-zinc-200 pb-1 text-zinc-800 uppercase tracking-wider font-sans">II. Pendidikan Terakhir</h6>
                            <p className="text-xs text-zinc-700 leading-relaxed pl-2">
                              Lulusan Sarjana Komputer (S1) Sistem Informasi, Universitas Negeri Jambi tahun kelulusan 2012 dengan kualifikasi akademik Cumlaude.
                            </p>
                          </div>

                          <div className="space-y-2.5">
                            <h6 className="font-bold font-sans text-xs border-b border-zinc-200 pb-1 text-zinc-800 uppercase tracking-wider font-sans">III. Pernyataan & Konfirmasi</h6>
                            <p className="text-[11px] text-zinc-500 pl-2 leading-light italic font-sans animate-pulse">
                              Daftar Riwayat Hidup ini diisi dan ditandatangani secara elektronik demi kebutuhan pengusulan Tanda Kehormatan Satyalancana Karya Satya Tahun 2026. Data diverifikasi sah dan mengacu pada database kepegawaian SAPK BKN.
                            </p>
                          </div>
                        </div>
                      </>
                    ) : id === 'skCpns' || id === 'skPangkat' || id === 'skJabatan' ? (
                      <>
                        {/* SURAT KEPUTUSAN */}
                        <div className="text-center space-y-1">
                          <p className="font-bold text-zinc-950 uppercase text-xs tracking-wider font-sans">Petikan</p>
                          <p className="font-bold text-zinc-950 underline text-sm sm:text-base tracking-wide uppercase font-sans">
                            Keputusan BKPSDMD Kota Jambi
                          </p>
                          <p className="font-mono text-[11px] text-zinc-800 font-bold">Nomor: Kep. 821.23 / BKPSDMD / {id === 'skCpns' ? '2019' : id === 'skJabatan' ? '2023' : '2022'}</p>
                          <p className="text-xs uppercase text-zinc-800 tracking-wide font-sans font-bold pt-1 font-sans">
                            TENTANG <br />
                            {id === 'skCpns' ? 'PENGANGKATAN CALON PEGAWAI NEGERI SIPIL' : id === 'skPangkat' ? 'KENAIKAN PANGKAT PEGAWAI NEGERI SIPIL' : 'PENGANGKATAN DALAM JABATAN FUNGSIONAL'}
                          </p>
                        </div>

                        <div className="mt-6 space-y-4 pl-3 sm:pl-6 text-xs text-zinc-800 leading-relaxed text-justify">
                          <div className="flex">
                            <span className="font-bold min-w-[100px] shrink-0 font-sans text-[11px]">MENIMBANG</span>
                            <span className="grow">: Bahwa Pegawai Negeri Sipil yang namanya tersebut dalam keputusan ini dipandang cakap dan memenuhi syarat administratif untuk {id === 'skCpns' ? 'diangkat menjadi CPNS' : id === 'skPangkat' ? 'diberikan Kenaikan Pangkat' : 'diangkat dalam Jabatan Fungsional'} Pemerintah Kota Jambi.</span>
                          </div>
                          <div className="flex">
                            <span className="font-bold min-w-[100px] shrink-0 font-sans text-[11px]">MENGINGAT</span>
                            <span className="grow">: 1. Undang-Undang Nomor 20 Tahun 2023 tentang Aparatur Sipil Negara;<br />2. Peraturan Pemerintah Nomor 11 Tahun 2017 tentang Manajemen Pegawai Negeri Sipil.</span>
                          </div>
                          
                          <div className="border-t border-zinc-205 pt-3">
                            <p className="text-center font-bold tracking-widest font-sans text-xs uppercase text-zinc-950 mb-3 font-sans">MEMUTUSKAN</p>
                            <div className="flex">
                              <span className="font-bold min-w-[100px] shrink-0 font-sans text-[11px]">MENETAPKAN</span>
                              <span className="grow text-zinc-900 font-medium">:</span>
                            </div>
                            <div className="flex mt-2">
                              <span className="font-bold min-w-[100px] shrink-0 font-sans text-[11px]">PERTAMA</span>
                              <span className="grow">
                                Mulai Terhitung Tanggal {id === 'skCpns' ? '01 Maret 2019' : id === 'skJabatan' ? '15 Juli 2023' : '01 Oktober 2022'} menetapkan Pegawai Negeri Sipil:
                                <div className="mt-2 bg-zinc-50 p-3 rounded border border-zinc-200 font-sans space-y-1 text-zinc-800">
                                  <p className="font-bold text-zinc-900 text-[11.5px]">{userName}</p>
                                  <p className="text-[10px]">NIP. {nip}</p>
                                  <p className="text-[10px]">Unit Kerja: {userPerangkatDaerah}</p>
                                </div>
                              </span>
                            </div>
                            <div className="flex mt-3">
                              <span className="font-bold min-w-[100px] shrink-0 font-sans text-[11px]">KEDUA</span>
                              <span className="grow">Keputusan BKPSDMD ini diberikan kepada yang bersangkutan untuk diketahui dan dipergunakan sebagaimana mestinya.</span>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : id === 'slks' ? (
                      <>
                        {/* PIAGAM TANDA KEHORMATAN SATYALANCANA */}
                        <div className="text-center space-y-2 py-4">
                          <p className="font-serif italic text-zinc-600 text-sm">REPUBLIK INDONESIA</p>
                          <div className="mx-auto h-16 w-16 border-2 border-amber-500 rounded-full flex items-center justify-center bg-amber-50 text-amber-500 animate-pulse my-2">
                            <Award className="h-10 w-10 stroke-[1.5]" />
                          </div>
                          <p className="font-bold font-sans text-zinc-950 text-[11px] tracking-widest uppercase font-sans">Piagam Tanda Kehormatan</p>
                          <p className="font-bold text-amber-600 font-serif text-base sm:text-lg tracking-wider uppercase">Satyalancana Karya Satya</p>
                          <p className="font-mono text-zinc-800 text-[11px] font-semibold">PRESIDEN REPUBLIK INDONESIA</p>
                        </div>

                        <div className="mt-4 font-serif text-xs text-zinc-800 leading-relaxed text-center max-w-lg mx-auto space-y-4">
                          <p className="italic">Menganugerahkan Tanda Kehormatan Satyalancana Karya Satya Kepada Pegawai Negeri Sipil:</p>
                          
                          <div className="font-sans border-y border-amber-200/60 py-3 my-2 space-y-1">
                            <p className="font-bold text-sm text-zinc-950 uppercase">{userName}</p>
                            <p className="text-amber-700 font-semibold text-xs tracking-wider">NIP. {nip}</p>
                            <p className="text-zinc-500 text-[10px]">{userPerangkatDaerah}</p>
                          </div>

                          <p className="leading-relaxed">
                            Sebagai penghargaan atas jasa dan pengabdiannya yang terus menerus sekurang-kurangnya <span className="font-bold text-zinc-950">10 (Sepuluh) / 20 (Dua Puluh) Tahun</span> dengan menunjukkan kecakapan, kedisiplinan, kesetiaan, dan pengabdian penuh demi Bangsa dan Negara.
                          </p>
                          
                          <p className="text-[10px] text-zinc-400 font-sans pt-4 italic">Dinyatakan Sah berdasarkan Keputusan Presiden RI, disalin secara digital.</p>
                        </div>
                      </>
                    ) : id === 'suratDisiplin' ? (
                      <>
                        {/* SURAT PERNYATAAN BEBAS DISIPLIN */}
                        <div className="text-center space-y-2">
                          <p className="font-bold text-zinc-950 underline text-sm sm:text-base tracking-wide uppercase font-sans">
                            Surat Pernyataan Tidak Pernah Dijatuhi Hukuman Disiplin
                          </p>
                          <p className="font-mono text-[11px] text-zinc-800 font-bold">Nomor: 800 / {nip.substring(0,4)} / BKPSDMD / 2026</p>
                        </div>

                        <div className="mt-8 text-xs text-zinc-800 space-y-4 leading-relaxed text-left">
                          <p>Yang bertandatangan di bawah ini:</p>
                          <table className="w-full text-xs font-sans pl-2 space-y-2">
                            <tbody>
                              <tr>
                                <td className="font-semibold py-1 w-1/3">Nama Lengkap</td>
                                <td className="py-1">: H. MUKHLIS, S.Sos., M.AP.</td>
                              </tr>
                              <tr>
                                <td className="font-semibold py-1">Jabatan</td>
                                <td className="py-1">: Kepala Dinas / Perangkat Daerah Kota Jambi</td>
                              </tr>
                              <tr>
                                <td className="font-semibold py-1">Instansi</td>
                                <td className="py-1">: {userPerangkatDaerah}</td>
                              </tr>
                            </tbody>
                          </table>

                          <p className="pt-2 font-sans text-left">Dengan ini menyatakan dengan sesungguhnya bahwa:</p>
                          <table className="w-full text-xs font-sans bg-zinc-50 p-3 rounded-lg border border-zinc-200 pl-2">
                            <tbody>
                              <tr>
                                <td className="font-bold py-1 w-1/3 text-zinc-700">Nama Lengkap</td>
                                <td className="py-1 text-zinc-900 font-semibold">: {userName}</td>
                              </tr>
                              <tr>
                                <td className="font-bold py-1 text-zinc-700">NIP</td>
                                <td className="py-1 text-zinc-900 font-semibold">: {nip}</td>
                              </tr>
                              <tr>
                                <td className="font-bold py-1 text-zinc-700">Pangkat/Golongan</td>
                                <td className="py-1 text-zinc-900">: Penata - III/c</td>
                              </tr>
                              <tr>
                                <td className="font-bold py-1 text-zinc-700">Unit Kerja</td>
                                <td className="py-1 text-zinc-900">: {userPerangkatDaerah}</td>
                              </tr>
                            </tbody>
                          </table>

                          <p className="text-justify pt-2">
                            Bahwa Pegawai Negeri Sipil yang bersangkutan dalam kurun waktu <span className="font-bold text-zinc-900 font-sans">10 (sepuluh) tahun terakhir</span> secara terus menerus tidak pernah dijatuhi hukuman disiplin tingkatan Sedang maupun Berat berdasarkan Peraturan Pemerintah Nomor 94 Tahun 2021 tentang Disiplin Pegawai Negeri Sipil.
                          </p>

                          <p className="text-justify">
                            Demikian surat pernyataan ini dibuat dengan sebenar-benarnya and penuh tanggung jawab untuk digunakan sebagai kelengkapan berkas usul penganugerahan Tanda Kehormatan Satyalancana Karya Satya Kota Jambi Tahun 2026.
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        {/* SURAT PENGANTAR / SURAT RESMI */}
                        <div className="text-center space-y-2">
                          <p className="font-bold text-zinc-950 underline text-sm tracking-wide uppercase font-sans">
                            Surat Pengantar Usul Satyalancana
                          </p>
                          <p className="font-mono text-[11px] text-zinc-800 font-bold font-sans">Nomor: 005 / {nip.substring( nip.length - 4 )} / PEM / 2026</p>
                        </div>

                        <div className="mt-8 text-xs text-zinc-800 space-y-4 leading-relaxed text-left">
                          <p className="text-right font-sans text-[11px] text-zinc-500">Jambi, {new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                          <p className="font-sans">
                            <span className="font-bold">Kepada Yth:</span><br />
                            Kepala BKPSDMD Kota Jambi<br />
                            Up. Kepala Bidang Penilaian Kinerja Aparatur<br />
                            di - <span className="underline italic">Jambi</span>
                          </p>

                          <p className="text-justify pt-3">
                            Dengan hormat, bersama ini kami sampaikan berkas usulan penganugerahan Penghargaan Tanda Kehormatan Satyalancana Karya Satya bagi Pegawai Negeri Sipil di lingkungan kerja <span className="font-bold text-zinc-950">{userPerangkatDaerah}</span> atas nama:
                          </p>

                          <div className="bg-zinc-50 p-3 rounded border border-zinc-200 font-sans text-left">
                            <p className="font-bold text-zinc-900">{userName}</p>
                            <p className="text-[11px] text-zinc-600">NIP. {nip} | Pangkat Penata - III/c</p>
                          </div>

                          <p className="text-justify">
                            Seluruh dokumen kelengkapan berupa DRH, SK CPNS/PNS, SK Kenaikan Pangkat, SK Jabatan, piagam penghargaan sebelumnya serta bukti kedisiplinan murni bebas hukuman dinyatakan telah lengkap diverifikasi berkas fisiknya di Sub Bagian Umum Kepegawaian kami.
                          </p>

                          <p className="text-justify">
                            Atas perhatian dan kerja samanya yang baik, diucapkan terima kasih banyak.
                          </p>
                        </div>
                      </>
                    )}

                    {/* Stamp & Authorized Signature Section at footer */}
                    <div className="mt-12 flex justify-between items-end font-sans">
                      <div className="text-center text-[10px] text-zinc-400">
                        <Barcode />
                        <p className="font-mono mt-1">E-VERIFIED_JMBI_{nip}</p>
                      </div>

                      <div className="w-56 text-left text-xs space-y-1 pl-4 border-l border-zinc-100 relative font-sans">
                        <p className="text-[10px] text-zinc-500">Mengetahui/Mengesahkan,</p>
                        <p className="font-bold text-zinc-900 text-xs">Kepala Perangkat Daerah</p>
                        <p className="text-[10px] text-zinc-500">Pemerintah Kota Jambi</p>
                        
                        {/* Interactive Sign/Seal badge representation */}
                        <div className="py-2.5 flex items-center space-x-1 text-[11px] font-bold text-teal-600 bg-teal-50 border border-teal-200/80 rounded px-2.5 max-w-[200px] my-1">
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span className="truncate">TTE Bersertifikasi BSrE</span>
                        </div>
                        
                        <p className="font-bold text-zinc-900 underline pt-2">H. MUKHLIS, S.Sos., M.AP.</p>
                        <p className="text-[10px] text-zinc-500">NIP. 196811231991031002</p>
                      </div>
                    </div>

                  </div>

                  {/* Secure footer */}
                  <div className="mt-12 pt-4 border-t border-zinc-200 font-sans text-center text-[9px] text-zinc-400 flex items-center justify-between">
                    <span>Halaman 1 dari 1 — Salinan Arsip Digital Satyalancana Jambi</span>
                    <span className="font-bold text-zinc-500 flex items-center">
                      <FileCheck className="h-3 w-3 mr-1 text-teal-600" />
                      Dokumen Autentik Digital
                    </span>
                  </div>
                </div>

              </div>
            )}
          </div>

          {!isImage && !isRealPdf && isMockPdf && (
            <p className="text-[10px] text-zinc-400 italic mt-4">
              ✨ Satyalancana BKPSDMD Kota Jambi Official Secure Digital Viewer (Pratinjau Dokumen Resmi)
            </p>
          )}
        </div>

        {/* Modal Footer Control */}
        <div className="p-3 bg-white text-right shrink-0 border-t border-blue-100 flex items-center justify-between">
          <div className="text-[10px] font-sans font-semibold text-zinc-500 pl-1">
            Tekan <strong className="text-orange-950 bg-orange-50 px-1.5 py-0.5 rounded border border-orange-200 font-mono">ESC</strong> untuk menutup
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 text-white rounded-lg text-xs font-extrabold cursor-pointer transition-all shadow-md hover:-translate-y-0.5"
          >
            Selesai Pratinjau
          </button>
        </div>
      </div>
    </div>
  );
}

// Simple Barcode symbol representation inside PDF
function Barcode() {
  return (
    <div className="inline-flex space-x-[2px] h-8 items-center bg-white border border-zinc-200 p-1 rounded">
      <div className="w-[1.5px] h-full bg-zinc-900" />
      <div className="w-[3px] h-full bg-zinc-900" />
      <div className="w-[1px] h-full bg-zinc-900" />
      <div className="w-[1.5px] h-full bg-zinc-900" />
      <div className="w-[2.5px] h-full bg-zinc-900" />
      <div className="w-[1px] h-full bg-zinc-950" />
      <div className="w-[1.5px] h-full bg-zinc-900" />
      <div className="w-[3.5px] h-full bg-zinc-900" />
      <div className="w-[1px] h-full bg-zinc-900" />
      <div className="w-[2px] h-full bg-zinc-900" />
      <div className="w-[1px] h-full bg-zinc-900" />
      <div className="w-[1.5px] h-full bg-zinc-900" />
    </div>
  );
}
