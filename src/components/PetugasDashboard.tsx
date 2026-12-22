import React, { useState } from 'react';
import { 
  FileText, CheckCircle2, AlertTriangle, Clock, ShieldAlert,
  Eye, LogOut, Search, Filter, Check, Award, 
  CircleUser, ShieldCheck, HelpCircle, ChevronRight, X
} from 'lucide-react';
import { UserAccount, Submission, DocumentStatus, SystemSettings } from '../types';
import { DOCUMENT_MAPPING } from '../data';
import DocumentPreviewModal from './DocumentPreviewModal';
import { motion } from 'motion/react';

interface PetugasDashboardProps {
  user: UserAccount;
  submissions: Submission[];
  accounts: UserAccount[];
  onUpdateStatus: (nip: string, status: DocumentStatus, notes?: string, updatedDocs?: Submission['documents']) => void;
  onLogout: () => void;
  systemSettings: SystemSettings;
}

export default function PetugasDashboard({
  user,
  submissions,
  accounts,
  onUpdateStatus,
  onLogout,
  systemSettings,
}: PetugasDashboardProps) {
  // Queries & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOpd, setSelectedOpd] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');

  // Verification state
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<DocumentStatus>('Diproses');
  const [verificationNotes, setVerificationNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Document Preview Modal State
  const [previewFile, setPreviewFile] = useState<{ id: string; label: string; name: string; url: string; nip?: string; userName?: string; userPerangkatDaerah?: string } | null>(null);

  // Trigger temporary toasts
  const triggerToast = (msg: string, type: 'success' | 'error') => {
    setToast({ message: msg, type });
    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  // Extract all unique OPDs for filtering
  const uniqueOpds = Array.from(new Set(accounts.map((acc) => acc.perangkatDaerah).filter(Boolean)));

  // Filter submissions
  const filteredSubmissions = submissions.filter((sub) => {
    const acc = accounts.find((a) => a.nip === sub.nip);
    const matchesSearch = 
      sub.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.nip.includes(searchQuery);
    
    const matchesOpd = !selectedOpd || sub.perangkatDaerah === selectedOpd;
    
    const matchesStatus = selectedStatus === 'All' || sub.status === selectedStatus;

    return matchesSearch && matchesOpd && matchesStatus;
  });

  // Count stats
  const totalWaiting = submissions.filter((s) => s.status === 'Menunggu Verifikasi').length;
  const totalProcessing = submissions.filter((s) => s.status === 'Diproses').length;
  const totalRevision = submissions.filter((s) => s.status === 'Perlu Revisi').length;
  const totalApproved = submissions.filter((s) => s.status === 'Disetujui').length;

  // Helper to determine penghargaan class targets (Emas, Perak, Perunggu)
  const getSubmissionCategory = (sub: Submission) => {
    const activeYear = parseInt(systemSettings?.activeYear || '2026', 10);
    const docSkCpns = sub.documents['skCpns'];
    let years = 0;
    
    if (docSkCpns && docSkCpns.fileUrl) {
      // Extract year from SK CPNS or mock date if present
      const dateStr = docSkCpns.fileUrl.includes('base64') ? '2016-03-01' : docSkCpns.fileUrl;
      const cpnsYear = new Date(dateStr).getFullYear() || 2016;
      years = Math.max(0, activeYear - cpnsYear);
    } else {
      years = 10; // Default fallback for simulation
    }

    let finalTarget = 'Perunggu';
    if (years >= 30) {
      finalTarget = 'Emas';
    } else if (years >= 20) {
      finalTarget = 'Perak';
    }

    return {
      years,
      classTarget: finalTarget,
      label: finalTarget === 'Emas' ? 'Emas (30 Th)' : finalTarget === 'Perak' ? 'Perak (20 Th)' : 'Perunggu (10 Th)'
    };
  };

  // Open verification panel
  const handleOpenVerify = (sub: Submission) => {
    setSelectedSubmission(sub);
    setVerificationStatus(sub.status);
    setVerificationNotes(sub.notes || '');
  };

  // Save verification results
  const handleSaveVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubmission) return;

    setIsSaving(true);
    try {
      await onUpdateStatus(
        selectedSubmission.nip,
        verificationStatus,
        verificationNotes,
        selectedSubmission.documents
      );
      triggerToast(`Hasil verifikasi kelengkapan berkas ${selectedSubmission.nama} sukses disimpan!`, 'success');
      setSelectedSubmission(null);
    } catch (err) {
      triggerToast('Gagal menyimpan hasil verifikasi berkas.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div id="petugas-dashboard-container" className="grow flex flex-col p-4 sm:p-6 lg:p-8 font-sans">
      
      {/* Toast Alert Banner */}
      {toast && (
        <div 
          id="petugas-toast"
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-xl flex items-center space-x-3 text-xs font-bold transition-all border animate-fade-in ${
            toast.type === 'success' 
              ? 'bg-emerald-50 text-emerald-950 border-emerald-200' 
              : 'bg-red-50 text-red-950 border-red-200'
          }`}
        >
          <ShieldCheck className={`h-5 w-5 ${toast.type === 'success' ? 'text-emerald-600' : 'text-red-600'}`} />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Main Container motion wrapper */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-7xl w-full mx-auto space-y-6"
      >
        
        {/* Header Panel */}
        <div className="glass-surface p-6 rounded-2xl shadow-md border border-white/60 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-4 text-left">
            <div className="relative shrink-0">
              <img 
                src={user.fotoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=256'}
                alt={user.nama}
                className="h-14 w-14 rounded-xl object-cover border-2 border-indigo-200 shadow-sm"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=256';
                }}
              />
              <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[9px] text-white font-bold ring-2 ring-white">
                ✓
              </span>
            </div>
            <div>
              <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[9.5px] font-extrabold uppercase tracking-wider bg-indigo-100 text-indigo-950 border border-indigo-200/80 mb-1">
                Petugas Verifikasi Kelengkapan
              </span>
              <h3 className="text-base font-extrabold text-zinc-900 leading-snug">{user.nama}</h3>
              <p className="text-[11px] text-zinc-500 font-medium mt-0.5">
                NIP. {user.nip} • {user.perangkatDaerah}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="text-right hidden sm:block">
              <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Tahun Pengusulan</p>
              <p className="text-xs font-black text-indigo-950">{systemSettings?.activeYear || '2026'} — {systemSettings?.activePeriode || 'Periode I'}</p>
            </div>
            <button
              onClick={onLogout}
              className="px-4 py-2 bg-white hover:bg-red-50 text-zinc-800 hover:text-red-900 rounded-xl border border-zinc-200 hover:border-red-200 text-xs font-bold inline-flex items-center space-x-2 transition-all cursor-pointer shadow-2xs"
            >
              <LogOut className="h-4 w-4 text-zinc-500 hover:text-red-500 transition-colors" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/80 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-zinc-200/60 shadow-2xs flex items-center space-x-3.5 text-left">
            <div className="p-3 rounded-xl bg-amber-50 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Antrian Usulan</p>
              <p className="text-xl font-black text-zinc-900 mt-0.5">{totalWaiting} <span className="text-xs text-zinc-400 font-normal">berkas</span></p>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-zinc-200/60 shadow-2xs flex items-center space-x-3.5 text-left">
            <div className="p-3 rounded-xl bg-blue-50 text-blue-750">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Sedang Diproses</p>
              <p className="text-xl font-black text-zinc-900 mt-0.5">{totalProcessing} <span className="text-xs text-zinc-400 font-normal">berkas</span></p>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-zinc-200/60 shadow-2xs flex items-center space-x-3.5 text-left">
            <div className="p-3 rounded-xl bg-red-50 text-red-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Perlu Revisi</p>
              <p className="text-xl font-black text-zinc-900 mt-0.5">{totalRevision} <span className="text-xs text-zinc-400 font-normal">berkas</span></p>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-zinc-200/60 shadow-2xs flex items-center space-x-3.5 text-left">
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Data Disetujui</p>
              <p className="text-xl font-black text-zinc-900 mt-0.5">{totalApproved} <span className="text-xs text-zinc-400 font-normal">berkas</span></p>
            </div>
          </div>
        </div>

        {/* Filters & Table */}
        <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-md overflow-hidden flex flex-col">
          
          {/* Table Toolbar */}
          <div className="p-5 border-b border-zinc-150 bg-zinc-50/50 flex flex-col md:flex-row gap-3.5 items-stretch md:items-center justify-between">
            <div className="flex flex-col sm:flex-row gap-2.5 grow">
              {/* Search bar */}
              <div className="relative flex-1 max-w-sm">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                  <Search className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  placeholder="Cari nama pegawai atau NIP..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-3 py-2 w-full border border-zinc-300 bg-white text-zinc-900 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-650 focus:border-indigo-650 transition-colors shadow-2xs"
                />
              </div>

              {/* OPD Selector filter */}
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                  <Filter className="h-3.5 w-3.5" />
                </span>
                <select
                  value={selectedOpd}
                  onChange={(e) => setSelectedOpd(e.target.value)}
                  className="pl-8 pr-3 py-2 border border-zinc-300 bg-white text-zinc-800 rounded-xl text-xs font-bold focus:outline-none focus:ring-1 focus:ring-indigo-650 focus:border-indigo-650 transition-all cursor-pointer max-w-xs truncate shadow-2xs"
                >
                  <option value="">Semua OPD / Unit Kerja</option>
                  {uniqueOpds.map((opd) => (
                    <option key={opd} value={opd}>{opd}</option>
                  ))}
                </select>
              </div>

              {/* Status Selector Filter */}
              <div className="relative">
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="px-3 py-2 border border-zinc-300 bg-white text-zinc-800 rounded-xl text-xs font-bold focus:outline-none focus:ring-1 focus:ring-indigo-650 focus:border-indigo-650 transition-all cursor-pointer shadow-2xs"
                >
                  <option value="All">Semua Status</option>
                  <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                  <option value="Diproses">Sedang Diproses</option>
                  <option value="Perlu Revisi">Perlu Revisi</option>
                  <option value="Disetujui">Disetujui</option>
                </select>
              </div>
            </div>

            <div className="text-[11px] text-zinc-400 font-semibold self-center">
              Menampilkan {filteredSubmissions.length} dari {submissions.length} usulan pegawai
            </div>
          </div>

          {/* Submissions List Table */}
          <div className="overflow-x-auto">
            {filteredSubmissions.length === 0 ? (
              <div className="p-12 text-center text-zinc-400 space-y-2">
                <HelpCircle className="h-8 w-8 mx-auto text-zinc-300" />
                <p className="text-xs font-bold">Tidak ada berkas usulan pegawai yang sesuai dengan kriteria penyaringan.</p>
                <p className="text-[10px] text-zinc-500">Coba ubah filter pencarian atau pastikan pegawai telah mengirimkan berkas.</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 text-[10px] font-black text-zinc-500 uppercase tracking-wider border-b border-zinc-150">
                    <th className="p-4 pl-6">Pegawai (Pengusul)</th>
                    <th className="p-4">NIP & OPD</th>
                    <th className="p-4">Kategori Satyalancana</th>
                    <th className="p-4">Tanggal Pengusulan</th>
                    <th className="p-4">Status Kelengkapan</th>
                    <th className="p-4 pr-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs text-zinc-700">
                  {filteredSubmissions.map((sub) => {
                    const catResult = getSubmissionCategory(sub);
                    const acc = accounts.find((a) => a.nip === sub.nip);
                    
                    return (
                      <tr key={sub.nip} className="hover:bg-zinc-50/40 transition-colors">
                        <td className="p-4 pl-6">
                          <div className="flex items-center space-x-3">
                            <img 
                              src={acc?.fotoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=256'}
                              alt={sub.nama}
                              className="h-9 w-9 rounded-xl object-cover border border-zinc-200"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=256';
                              }}
                            />
                            <div>
                              <p className="font-bold text-zinc-900 leading-tight">{sub.nama}</p>
                              <span className="text-[9px] text-zinc-400 font-mono mt-0.5 block">Email: {acc?.email || '-'}</span>
                            </div>
                          </div>
                        </td>

                        <td className="p-4">
                          <p className="font-mono text-zinc-900">NIP: {sub.nip}</p>
                          <p className="text-[10px] text-zinc-500 leading-normal mt-0.5 truncate max-w-[200px]" title={sub.perangkatDaerah}>
                            {sub.perangkatDaerah}
                          </p>
                        </td>

                        <td className="p-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${
                            catResult.classTarget === 'Emas' 
                              ? 'bg-yellow-105 text-yellow-950 border-yellow-250' 
                              : catResult.classTarget === 'Perak' 
                                ? 'bg-zinc-100 text-zinc-950 border-zinc-250' 
                                : 'bg-amber-100 text-amber-950 border-amber-250'
                          }`}>
                            <Award className="h-3.5 w-3.5 mr-1" />
                            <span>{catResult.label}</span>
                          </span>
                        </td>

                        <td className="p-4 text-zinc-500">
                          {sub.submittedAt 
                            ? new Date(sub.submittedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                            : '-'
                          }
                        </td>

                        <td className="p-4">
                          {sub.status === 'Menunggu Verifikasi' && (
                            <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              Menunggu Verifikasi
                            </span>
                          ) ||
                          sub.status === 'Diproses' && (
                            <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-blue-50 text-blue-750 border border-blue-200">
                              Sedang Diproses
                            </span>
                          ) ||
                          sub.status === 'Perlu Revisi' && (
                            <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-red-50 text-red-800 border border-red-200">
                              Perlu Revisi
                            </span>
                          ) ||
                          sub.status === 'Disetujui' && (
                            <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              Berkas Valid - Disetujui
                            </span>
                          )}
                        </td>

                        <td className="p-4 pr-6 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenVerify(sub)}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-750 text-white rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer hover:-translate-y-0.5 flex items-center space-x-1.5 ml-auto"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Periksa Berkas</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

      </motion.div>

      {/* --- SIDE VERIFICATION DRAWER / PANEL (MODAL COMPOSITE) --- */}
      {selectedSubmission && (
        <div className="fixed inset-0 bg-blue-950/40 backdrop-blur-xs z-40 flex items-center justify-end p-0 sm:p-4 animate-fade-in">
          <motion.div 
            initial={{ opacity: 0, x: 250 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 250 }}
            transition={{ type: 'spring', damping: 22, stiffness: 150 }}
            className="bg-white h-full sm:h-[95vh] w-full sm:max-w-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-indigo-200/50"
          >
            {/* Drawer Header */}
            <div className="bg-gradient-to-r from-indigo-700 to-indigo-850 text-white p-5 flex items-center justify-between shrink-0 shadow-sm">
              <div className="text-left">
                <p className="text-[10px] font-bold text-indigo-200 uppercase tracking-wider">Review Kelengkapan Berkas</p>
                <h4 className="font-extrabold text-sm text-white mt-0.5">{selectedSubmission.nama}</h4>
                <p className="text-[10.5px] text-zinc-100 font-mono mt-0.5">NIP: {selectedSubmission.nip}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="p-1.5 hover:bg-white/10 rounded-lg text-white transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Body (Scrollable Document Review & Status Decision) */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-left">
              
              {/* Employee Quick Info */}
              <div className="p-4 bg-zinc-50 rounded-xl border border-zinc-200/80 space-y-1.5">
                <h5 className="text-xs font-bold text-zinc-900 uppercase tracking-wide">Profil Pegawai & Satyalancana OPD</h5>
                <div className="text-xs space-y-1 text-zinc-650 font-medium">
                  <p><strong className="text-zinc-800">Unit Kerja:</strong> {selectedSubmission.perangkatDaerah}</p>
                  <p><strong className="text-zinc-800">Periode Daftar:</strong> {selectedSubmission.periode || 'Periode I'} — Tahun {selectedSubmission.tahun || '2026'}</p>
                  <p><strong className="text-zinc-800">Masa Kerja CPNS:</strong> {getSubmissionCategory(selectedSubmission).years} Tahun ({getSubmissionCategory(selectedSubmission).classTarget})</p>
                </div>
              </div>

              {/* Required Documents List for Verifier */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-extrabold text-zinc-900 uppercase tracking-wide">Daftar Dokumen Unggahan Pegawai</h5>
                  <span className="text-[10px] font-bold text-zinc-400">Total: {DOCUMENT_MAPPING.length} Persyaratan</span>
                </div>

                <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden bg-white">
                  {DOCUMENT_MAPPING.map((docMapping) => {
                    const uploadedDoc = selectedSubmission.documents[docMapping.id];
                    const isUploaded = !!(uploadedDoc && uploadedDoc.fileUrl);
                    
                    return (
                      <div key={docMapping.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/40 transition-colors">
                        <div className="text-left min-w-0 flex-1">
                          <div className="flex items-center space-x-2">
                            <span className="p-1 bg-zinc-100 rounded text-zinc-500">
                              <FileText className="h-3.5 w-3.5" />
                            </span>
                            <span className="font-bold text-xs text-zinc-800 truncate">{docMapping.label}</span>
                            {docMapping.required ? (
                              <span className="text-[9px] bg-red-50 text-red-600 px-1 rounded font-bold border border-red-100">Wajib</span>
                            ) : (
                              <span className="text-[9px] bg-zinc-100 text-zinc-500 px-1 rounded font-bold border border-zinc-200">Opsional</span>
                            )}
                          </div>
                          <p className="text-[10px] text-zinc-500 mt-1 pl-7 leading-snug">{docMapping.description}</p>
                        </div>

                        <div className="shrink-0 flex items-center space-x-1.5">
                          {isUploaded ? (
                            <>
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Terunggah
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewFile({
                                    id: docMapping.id,
                                    label: docMapping.label,
                                    name: uploadedDoc.fileName || `${docMapping.id}.pdf`,
                                    url: uploadedDoc.fileUrl,
                                    nip: selectedSubmission.nip,
                                    userName: selectedSubmission.nama,
                                    userPerangkatDaerah: selectedSubmission.perangkatDaerah
                                  });
                                }}
                                className="p-1.5 hover:bg-indigo-50 text-indigo-650 hover:text-indigo-900 rounded-lg border border-zinc-200 bg-white shadow-3xs cursor-pointer flex items-center space-x-1 text-[10px] font-bold"
                                title="Klik untuk pratinjau dokumen"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Preview</span>
                              </button>
                            </>
                          ) : (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-zinc-50 text-zinc-400 border border-zinc-200 italic">
                              Kosong / Belum Diunggah
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Status Update Form */}
              <form onSubmit={handleSaveVerification} className="pt-4 border-t border-zinc-150 space-y-4">
                <h5 className="text-xs font-black text-zinc-900 uppercase tracking-wide">Ambil Keputusan Kelengkapan Berkas</h5>
                
                <div className="space-y-2">
                  <label className="text-[10.5px] font-bold text-zinc-500 uppercase">Status Kelengkapan</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setVerificationStatus('Diproses')}
                      className={`py-2 text-center rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        verificationStatus === 'Diproses'
                          ? 'bg-blue-650 text-white border-blue-650 shadow-sm'
                          : 'bg-white text-blue-750 border-blue-200 hover:bg-blue-50/40'
                      }`}
                    >
                      Sedang Diproses
                    </button>
                    <button
                      type="button"
                      onClick={() => setVerificationStatus('Perlu Revisi')}
                      className={`py-2 text-center rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        verificationStatus === 'Perlu Revisi'
                          ? 'bg-red-650 text-white border-red-650 shadow-sm'
                          : 'bg-white text-red-750 border-red-200 hover:bg-red-50/40'
                      }`}
                    >
                      Perlu Revisi
                    </button>
                    <button
                      type="button"
                      onClick={() => setVerificationStatus('Disetujui')}
                      className={`py-2 text-center rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        verificationStatus === 'Disetujui'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50/40'
                      }`}
                    >
                      Disetujui (Valid)
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10.5px] font-bold text-zinc-500 uppercase">Catatan Verifikator {verificationStatus === 'Perlu Revisi' && <span className="text-red-500">*</span>}</label>
                  <textarea
                    required={verificationStatus === 'Perlu Revisi'}
                    rows={4}
                    placeholder={
                      verificationStatus === 'Perlu Revisi'
                        ? "Tulis secara detail bagian dokumen mana yang tidak lengkap/kurang dan instruksikan apa yang wajib diunggah ulang pegawai..."
                        : "Tulis catatan tambahan untuk pegawai jika ada..."
                    }
                    value={verificationNotes}
                    onChange={(e) => setVerificationNotes(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-1 focus:ring-indigo-650 focus:border-indigo-650 transition-all font-semibold leading-relaxed"
                  />
                  {verificationStatus === 'Perlu Revisi' && (
                    <p className="text-[9.5px] text-red-600 font-bold block mt-0.5">• Catatan revisi wajib diisi agar pegawai mengetahui berkas apa saja yang harus mereka perbaiki.</p>
                  )}
                </div>

                {/* Submit Controls */}
                <div className="pt-2 flex items-center justify-end space-x-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedSubmission(null)}
                    className="px-4 py-2 text-zinc-650 hover:bg-zinc-55 hover:text-zinc-900 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-750 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition-all shadow-md cursor-pointer hover:-translate-y-0.5"
                  >
                    {isSaving ? 'Menyimpan...' : 'Simpan Keputusan'}
                  </button>
                </div>
              </form>

            </div>
          </motion.div>
        </div>
      )}

      {/* --- Safe Digital Document Preview Modal --- */}
      {previewFile && (
        <DocumentPreviewModal
          previewFile={previewFile}
          onClose={() => setPreviewFile(null)}
        />
      )}

    </div>
  );
}
