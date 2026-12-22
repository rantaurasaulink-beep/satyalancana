import React, { useState, useEffect } from 'react';
import { 
  FileText, Upload, CheckCircle2, AlertTriangle, Clock, ShieldAlert, FileMinus,
  Download, Eye, Trash2, Key, User, Briefcase, RefreshCw, LogOut, LayoutDashboard,
  Lock, Activity, Mail, Sparkles, Building2, Check, Award, Loader2, Phone, Calendar,
  MessageSquare
} from 'lucide-react';
import { UserAccount, Submission, DocumentStatus, SystemSettings } from '../types';
import { DOCUMENT_MAPPING, DRH_TEMPLATE_RAW } from '../data';
import { uploadDocumentFile } from '../supabaseClient';
import DocumentPreviewModal from './DocumentPreviewModal';

interface PegawaiDashboardProps {
  user: UserAccount;
  submission: Submission | null;
  onUpdateSubmission: (nip: string, updatedDocs: Submission['documents'], hasSlks: boolean) => void;
  onLogout: () => void;
  onUpdateProfile: (nip: string, updatedUser: Partial<UserAccount>) => void;
  systemSettings: SystemSettings;
}

export default function PegawaiDashboard({
  user,
  submission,
  onUpdateSubmission,
  onLogout,
  onUpdateProfile,
  systemSettings,
}: PegawaiDashboardProps) {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'berkas' | 'profil'>('berkas');

  // Change Password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  // Editing profile details
  const [editNama, setEditNama] = useState(user.nama);
  const [editEmail, setEditEmail] = useState(user.email);
  const [editWhatsapp, setEditWhatsapp] = useState(user.whatsapp || '');
  const [editFotoUrl, setEditFotoUrl] = useState(user.fotoUrl);
  const [editFotoFile, setEditFotoFile] = useState<File | null>(null);
  const [isUploadingEditFoto, setIsUploadingEditFoto] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');

  // DRH template viewer modal
  const [showDrhModal, setShowDrhModal] = useState(false);

  // File Period explanation modal
  const [showPeriodModal, setShowPeriodModal] = useState(false);

  // File Preview Modal
  const [previewFile, setPreviewFile] = useState<{ id: string; label: string; name: string; url: string } | null>(null);

  // Toggle state whether the user already has previous SLKS Tanda Kehormatan
  const [hasSlks, setHasSlks] = useState<boolean>(submission?.hasSlks ?? false);

  // Local state for SLKS Number and Date inputs to avoid API lag on key press
  const [s10Number, setS10Number] = useState('');
  const [s10Date, setS10Date] = useState('');
  const [s20Number, setS20Number] = useState('');
  const [s20Date, setS20Date] = useState('');
  const [s10Lost, setS10Lost] = useState<boolean>(false);
  const [s20Lost, setS20Lost] = useState<boolean>(false);
  const [s10LostButS20Exists, setS10LostButS20Exists] = useState<boolean>(false);
  const [showBelumNoticeModal, setShowBelumNoticeModal] = useState<boolean>(false);

  // Sync state when submission prop loads asynchronously
  useEffect(() => {
    if (submission) {
      setHasSlks(submission.hasSlks ?? false);
      if (submission.documents) {
        setS10Number(submission.documents['_prevSlks10Number']?.fileUrl || '');
        setS10Date(submission.documents['_prevSlks10Date']?.fileUrl || '');
        setS20Number(submission.documents['_prevSlks20Number']?.fileUrl || '');
        setS20Date(submission.documents['_prevSlks20Date']?.fileUrl || '');
        setS10Lost(submission.documents['_prevSlks10Lost']?.fileUrl === 'true');
        setS20Lost(submission.documents['_prevSlks20Lost']?.fileUrl === 'true');
        setS10LostButS20Exists(submission.documents['_prevSlks10LostButS20Exists']?.fileUrl === 'true');
      }
    } else {
      setHasSlks(false);
      setS10Number('');
      setS10Date('');
      setS20Number('');
      setS20Date('');
      setS10Lost(false);
      setS20Lost(false);
      setS10LostButS20Exists(false);
    }
  }, [submission]);

  // Loading state for file uploads (Supabase storage or Base64 process)
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);

  const submissionStatus: DocumentStatus = submission?.status ?? 'Menunggu Verifikasi';
  const hasSubmission = !!submission;

  // Check if current status locks modifications:
  // "user/pegawai bisa melihat dan mengedit ulang berkas Ketika posisi masih menunggu dan belum di proses oleh admin"
  // "Ketika sudah di proses oleh admin, user tidak bisa lagi diubah, hanya bisa di ubah Ketika ada revisi dari admin setelah berkas di verifikasi"
  const isEditableStatusOnly = (submissionStatus === 'Menunggu Verifikasi' || submissionStatus === 'Perlu Revisi') && !systemSettings?.isClosed;

  // Calculate Masa Kerja based on NIP CPNS year (character indices 8-11) and month (character indices 12-13)
  const cpnsYearStr = user.nip && user.nip.length === 18 ? user.nip.substring(8, 12) : '';
  const cpnsMonthStr = user.nip && user.nip.length === 18 ? user.nip.substring(12, 14) : '';
  
  const cpnsYear = parseInt(cpnsYearStr, 10);
  let cpnsMonth = parseInt(cpnsMonthStr, 10);
  if (isNaN(cpnsMonth) || cpnsMonth < 1 || cpnsMonth > 12) {
    cpnsMonth = 1; // Falling back to 1 if month is non-standard
  }

  // Calculate exact duration of service (years and months) up to today
  const todayDate = new Date();
  const currentYearNum = todayDate.getFullYear();
  const currentMonthNum = todayDate.getMonth() + 1; // 1-indexed

  let totalMonthsOfService = 0;
  if (!isNaN(cpnsYear)) {
    totalMonthsOfService = (currentYearNum - cpnsYear) * 12 + (currentMonthNum - cpnsMonth);
    if (totalMonthsOfService < 0) totalMonthsOfService = 0;
  }

  const calculatedYears = Math.floor(totalMonthsOfService / 12);
  const calculatedMonths = totalMonthsOfService % 12;

  // Formatting description string of work duration for Indonesian locale
  let calculatedMasaKerjaStr = `${calculatedYears} tahun`;
  if (calculatedMonths > 0) {
    calculatedMasaKerjaStr += ` ${calculatedMonths} bulan`;
  }
  if (calculatedYears === 0 && calculatedMonths === 0) {
    calculatedMasaKerjaStr = '0 bulan';
  }

  // Eligibility Rule: 
  // If haven't got past SLKS (Belum), must have served at least 10 years.
  // If already got past SLKS (Ya), must have served at least 20 years to target higher brackets.
  const requiredMasaKerjaYears = hasSlks ? 20 : 10;
  const isMeetMasaKerja = calculatedYears >= requiredMasaKerjaYears;

  // Check if the submission has already been approved / finished / accepted at a certain level,
  // and lock re-proposing for the same level if period II is open or just generally.
  const getIsTierLocked = () => {
    if (!submission) return false;

    const isApprovedOrDiterima = submission.status === 'Disetujui' || submission.kemendagriStatus === 'Diterima';
    if (!isApprovedOrDiterima) return false;

    // Determine the tier of this approved submission based on NIP CPNS and hasSlks
    const cpnsYearStr = user.nip && user.nip.length === 18 ? user.nip.substring(8, 12) : '';
    const cpnsYear = parseInt(cpnsYearStr, 10);
    const yearsAtSubmission = !isNaN(cpnsYear) ? (parseInt(submission.tahun || '2026', 10) - cpnsYear) : 0;
    
    let approvedTier = 10;
    if (submission.hasSlks) {
      if (yearsAtSubmission >= 30) {
        approvedTier = 30;
      } else if (yearsAtSubmission >= 20) {
        approvedTier = 20;
      } else {
        approvedTier = 10;
      }
    }

    // Now check if current calculated years meet the criteria for the NEXT tier
    if (approvedTier === 10) {
      if (calculatedYears >= 20) {
        return false; // Eligible for 20-year award, unlock
      }
      return true; // Still locked under 10-year award
    }

    if (approvedTier === 20) {
      if (calculatedYears >= 30) {
        return false; // Eligible for 30-year award, unlock
      }
      return true; // Still locked under 20-year award
    }

    if (approvedTier === 30) {
      return true; // Ultimate award tier, always locked
    }

    return false;
  };

  const isTierLockedDueToPriorApproval = getIsTierLocked();

  const isEditable = isEditableStatusOnly && isMeetMasaKerja && !isTierLockedDueToPriorApproval;

  const isSlks10Required = hasSlks && calculatedYears >= 20;
  const isSlks20Required = hasSlks && calculatedYears >= 30;

  const isSlks10Complete = !isSlks10Required || s10LostButS20Exists || (!!s10Number.trim() && !!s10Date.trim());
  const isSlks20Complete = !isSlks20Required || (!!s20Number.trim() && !!s20Date.trim());
  const isSlksInfoComplete = isSlks10Complete && isSlks20Complete;

  const isUploadUnlocked = isEditable && isSlksInfoComplete;

  // Save the text SLKS details to MySQL and LocalStorage globally
  const handleSaveSlksInfo = (fields: { s10No?: string; s10Dt?: string; s20No?: string; s20Dt?: string; s10Lst?: boolean; s20Lst?: boolean; s10LstS20Ex?: boolean }) => {
    const currentDocs = submission ? { ...submission.documents } : {};

    const target10No = fields.hasOwnProperty('s10No') ? fields.s10No : s10Number;
    const target10Dt = fields.hasOwnProperty('s10Dt') ? fields.s10Dt : s10Date;
    const target20No = fields.hasOwnProperty('s20No') ? fields.s20No : s20Number;
    const target20Dt = fields.hasOwnProperty('s20Dt') ? fields.s20Dt : s20Date;
    const target10Lost = fields.hasOwnProperty('s10Lst') ? fields.s10Lst : s10Lost;
    const target20Lost = fields.hasOwnProperty('s20Lst') ? fields.s20Lst : s20Lost;
    const target10LostButS20Exists = fields.hasOwnProperty('s10LstS20Ex') ? fields.s10LstS20Ex : s10LostButS20Exists;

    currentDocs['_prevSlks10Number'] = {
      fileName: 'Nomor SK SLKS 10 Tahun',
      fileUrl: target10No || '',
      uploadedAt: new Date().toISOString()
    };
    currentDocs['_prevSlks10Date'] = {
      fileName: 'Tanggal SK SLKS 10 Tahun',
      fileUrl: target10Dt || '',
      uploadedAt: new Date().toISOString()
    };
    currentDocs['_prevSlks20Number'] = {
      fileName: 'Nomor SK SLKS 20 Tahun',
      fileUrl: target20No || '',
      uploadedAt: new Date().toISOString()
    };
    currentDocs['_prevSlks20Date'] = {
      fileName: 'Tanggal SK SLKS 20 Tahun',
      fileUrl: target20Dt || '',
      uploadedAt: new Date().toISOString()
    };
    currentDocs['_prevSlks10Lost'] = {
      fileName: 'Status Hilang SLKS 10 Tahun',
      fileUrl: target10Lost ? 'true' : 'false',
      uploadedAt: new Date().toISOString()
    };
    currentDocs['_prevSlks20Lost'] = {
      fileName: 'Status Hilang SLKS 20 Tahun',
      fileUrl: target20Lost ? 'true' : 'false',
      uploadedAt: new Date().toISOString()
    };
    currentDocs['_prevSlks10LostButS20Exists'] = {
      fileName: 'Status SLKS 10 Tahun Hilang Tapi SLKS 20 Ada',
      fileUrl: target10LostButS20Exists ? 'true' : 'false',
      uploadedAt: new Date().toISOString()
    };

    onUpdateSubmission(user.nip, currentDocs, hasSlks);
  };

  // Handling file upload using Supabase Storage or Base64 Fallback
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, docId: string) => {
    if (!isUploadUnlocked) return;
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingDocId(docId);
      const url = await uploadDocumentFile(user.nip, docId, file);

      const currentDocs = submission ? { ...submission.documents } : {};
      currentDocs[docId] = {
        fileName: file.name,
        fileUrl: url,
        uploadedAt: new Date().toISOString()
      };

      onUpdateSubmission(user.nip, currentDocs, hasSlks);
    } catch (err) {
      console.error('Terjadi kesalahan pengunggahan berkas:', err);
    } finally {
      setUploadingDocId(null);
    }
  };

  const handleDeleteFile = (docId: string) => {
    if (!isUploadUnlocked) return;
    if (!submission) return;

    const currentDocs = { ...submission.documents };
    delete currentDocs[docId];

    onUpdateSubmission(user.nip, currentDocs, hasSlks);
  };

  const handleToggleSlks = (checked: boolean) => {
    setHasSlks(checked);
    const currentDocs = submission ? { ...submission.documents } : {};
    // If unchecked, delete previous SLKS uploads and details to avoid confusion
    if (!checked) {
      if (calculatedYears >= 20) {
        setShowBelumNoticeModal(true);
      }
      if (currentDocs['slks']) {
        delete currentDocs['slks'];
      }
      delete currentDocs['_prevSlks10Number'];
      delete currentDocs['_prevSlks10Date'];
      delete currentDocs['_prevSlks20Number'];
      delete currentDocs['_prevSlks20Date'];
      delete currentDocs['_prevSlks10Lost'];
      delete currentDocs['_prevSlks20Lost'];
      delete currentDocs['_prevSlks10LostButS20Exists'];
      setS10Number('');
      setS10Date('');
      setS20Number('');
      setS20Date('');
      setS10Lost(false);
      setS20Lost(false);
      setS10LostButS20Exists(false);
    }
    onUpdateSubmission(user.nip, currentDocs, checked);
  };

  const handleDownloadDrhTemplate = () => {
    const element = document.createElement("a");
    const file = new Blob([DRH_TEMPLATE_RAW], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = "FORMAT_DRH_E_SATYALANCANA_KOTA_JAMBI.txt";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (oldPassword !== user.passwordHash) {
      setPasswordError('Sandi lama yang dimasukkan salah.');
      return;
    }

    if (newPassword.length < 3) {
      setPasswordError('Sandi baru minimal terdiri atas 3 karakter atau lebih.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError('Konfirmasi Sandi baru tidak cocok.');
      return;
    }

    onUpdateProfile(user.nip, { passwordHash: newPassword });
    setPasswordSuccess('Sandi berhasil diperbarui secara aman!');
    setOldPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
  };

  const handleUpdateProfileDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccess('');

    let finalFoto = editFotoUrl;
    if (editFotoFile) {
      setIsUploadingEditFoto(true);
      try {
        finalFoto = await uploadDocumentFile(user.nip, 'profile', editFotoFile);
        setEditFotoUrl(finalFoto);
      } catch (err) {
        console.warn('Gagal mengunggah foto ke Supabase Storage, menggunakan base64:', err);
      } finally {
        setIsUploadingEditFoto(false);
      }
    }

    onUpdateProfile(user.nip, {
      nama: editNama,
      email: editEmail,
      fotoUrl: finalFoto,
      whatsapp: editWhatsapp
    });

    setProfileSuccess('Informasi profil berhasil disimpan!');
    setEditFotoFile(null);
    setTimeout(() => setProfileSuccess(''), 3000);
  };

  // Metrics calculation
  const uploadedDocsList = submission ? Object.keys(submission.documents) : [];
  
  // Total target counts for validation
  const requiredDocIds = DOCUMENT_MAPPING.filter(d => d.required).map(d => d.id);
  const totalRequiredDocCount = requiredDocIds.length;
  const uploadedRequiredDocCount = requiredDocIds.filter(id => uploadedDocsList.includes(id)).length;

  const totalPossibleDocs = DOCUMENT_MAPPING.filter(d => d.required || (d.id === 'slks' && hasSlks)).length;
  const totalUploadedDocs = uploadedDocsList.filter(id => {
    const meta = DOCUMENT_MAPPING.find(m => m.id === id);
    if (!meta) return false;
    return meta.required || (id === 'slks' && hasSlks);
  }).length;

  // Percentage complete (required plus optional if checked)
  const completionPercent = totalPossibleDocs > 0 ? Math.round((totalUploadedDocs / totalPossibleDocs) * 100) : 0;

  // Status mapping to color/text for stepper/timeline
  const getStatusBadge = (status: DocumentStatus) => {
    switch (status) {
      case 'Menunggu Verifikasi':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-55 text-amber-800 border border-amber-200">
            <Clock className="h-3 w-3 mr-1.5 animate-pulse text-amber-500" />
            Menunggu Antrian Verifikasi
          </span>
        );
      case 'Diproses':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-750 border border-blue-200">
            <RefreshCw className="h-3 w-3 mr-1.5 animate-spin text-blue-500" />
            Sedang Diverifikasi BKPSDMD
          </span>
        );
      case 'Perlu Revisi':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-50 text-red-800 border border-red-200">
            <AlertTriangle className="h-3 w-3 mr-1.5 text-red-500" />
            Revisi Berkas Diperlukan
          </span>
        );
      case 'Disetujui':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-sm">
            <CheckCircle2 className="h-3 w-3 mr-1.5 text-emerald-600" />
            Disetujui BKPSDMD
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col font-sans">
      
      {/* Top Banner Branding */}
      <header className="glass-surface-dense border-b border-white/50 text-zinc-900 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-lg bg-white p-1 flex items-center justify-center border border-white/40 shadow-sm">
              <img 
                src="/logo-bkd.png" 
                alt="Logo Pemerintah Kota Jambi" 
                className="h-full w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight bg-gradient-to-r from-blue-700 to-orange-500 bg-clip-text text-transparent">Satyalancana</h1>
              <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">BKPSDMD Kota Jambi</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="text-right">
              <p className="text-xs font-bold text-zinc-900 leading-tight">{user.nama}</p>
              <p className="text-[10px] text-zinc-500 font-semibold">NIP: {user.nip}</p>
            </div>
            <img 
              src={user.fotoUrl} 
              alt={user.nama} 
              className="h-8 w-8 rounded-full object-cover border border-white shadow-sm"
            />
            <button
              onClick={onLogout}
              className="p-1.5 text-zinc-400 hover:text-zinc-950 hover:bg-white/40 rounded-lg transition-colors cursor-pointer"
              title="Logout Sistem"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row gap-6">
        
        {/* SIDE BAR PROFILE SUMMARY */}
        <div className="w-full lg:w-85 shrink-0 space-y-6">
          
          {/* Employee Avatar Mini ID Card - Styled as Dark Yin Glass */}
          <div className="glass-yin rounded-2xl p-6 shadow-xl text-center relative overflow-hidden text-zinc-100">
            {/* Absolute accent highlight mimicking the light eye of Yin-Yang */}
            <div className="absolute top-0 right-0 w-16 h-16 bg-white/10 rounded-full blur-xl pointer-events-none" />
            
            <img 
              src={user.fotoUrl} 
              alt={user.nama} 
              className="h-20 w-20 rounded-full mx-auto object-cover border-2 border-zinc-700/50 shadow-md mb-4"
            />
            <h3 className="font-bold text-white leading-snug tracking-tight">{user.nama}</h3>
            <p className="text-xs text-zinc-400 font-semibold mt-1">NIP. {user.nip}</p>
            <div className="mt-3.5 inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/10 text-zinc-200 border border-white/10">
              <Building2 className="h-3 w-3 mr-1 text-zinc-400" />
              Pegawai / Pengusul SLKS
            </div>

            <div className="mt-5 pt-4 border-t border-zinc-800 text-left space-y-3">
              <div className="text-[11px] text-zinc-400 leading-relaxed">
                <span className="font-bold text-zinc-200 block">Unit Kerja:</span>
                {user.perangkatDaerah}
              </div>
              <div className="text-[11px] text-zinc-400 leading-relaxed">
                <span className="font-bold text-zinc-200 block">Alamat Email:</span>
                {user.email}
              </div>
            </div>
          </div>

          {/* Quick Menu Selection */}
          <div className="flex bg-blue-50/75 p-1 rounded-xl border border-blue-100">
            <button
              onClick={() => setActiveTab('berkas')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                activeTab === 'berkas'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-blue-900 bg-transparent'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Input Berkas</span>
            </button>
            <button
              onClick={() => setActiveTab('profil')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                activeTab === 'profil'
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-orange-950 bg-transparent'
              }`}
            >
              <User className="h-4 w-4" />
              <span>Profil / Sandi</span>
            </button>
          </div>

          {/* Visual SVG Progress Gauge & Statistics Tracker */}
          <div className="glass-surface rounded-2xl p-5 border border-white/60 shadow-lg">
            <h4 className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider mb-4 flex items-center justify-between">
              <span>Progres Pengisian</span>
              <Activity className="h-3.5 w-3.5 text-zinc-400" />
            </h4>
            
            <div className="flex items-center space-x-4">
              {/* Circular SVG Gauge */}
              <div className="relative h-16 w-16 shrink-0">
                <svg className="h-16 w-16 transform -rotate-90">
                  <circle
                    cx="32"
                    cy="32"
                    r="27"
                    fill="transparent"
                    stroke="#f4f4f5"
                    strokeWidth="5"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="27"
                    fill="transparent"
                    stroke="#2563eb"
                    strokeWidth="5"
                    strokeDasharray={2 * Math.PI * 27}
                    strokeDashoffset={2 * Math.PI * 27 * (1 - completionPercent / 100)}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xs font-bold text-zinc-900">{completionPercent}%</span>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-zinc-900">Validitas Berkas</p>
                <p className="text-[11px] text-zinc-500">
                  Terisi <span className="font-semibold text-zinc-900">{totalUploadedDocs}</span> dari <span className="font-semibold text-zinc-900">{totalPossibleDocs}</span> dokumen terpilih.
                </p>
                <p className="text-[9px] uppercase font-bold text-zinc-500 tracking-wider">
                  {uploadedRequiredDocCount === totalRequiredDocCount ? '✓ Wajib Terpenuhi' : '⚠️ Wajib Belum Lengkap'}
                </p>
              </div>
            </div>

            {/* Doc summary list in a clean, modern table */}
            <div className="mt-4 pt-4 border-t border-zinc-100">
              <div className="text-[9px] uppercase font-bold text-zinc-400 tracking-wider mb-2.5">
                Daftar Kelengkapan
              </div>
              <div className="w-full overflow-hidden rounded-xl border border-zinc-200 shadow-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200">
                      <th className="px-2.5 py-1.5 text-[8.5px] font-black uppercase text-zinc-400 tracking-wider">Nama Dokumen</th>
                      <th className="px-2 py-1.5 text-[8.5px] font-black uppercase text-zinc-400 tracking-wider text-center w-[55px]">Sifat</th>
                      <th className="px-2.5 py-1.5 text-[8.5px] font-black uppercase text-zinc-400 tracking-wider text-right w-[65px]">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-150 bg-white">
                    {DOCUMENT_MAPPING.map((doc) => {
                      const isUploaded = uploadedDocsList.includes(doc.id);
                      if (doc.id === 'slks' && !hasSlks) return null;

                      return (
                        <tr key={doc.id} className="hover:bg-zinc-50/40 transition-colors">
                          <td className="px-2.5 py-2 text-[10px] font-bold text-zinc-750 leading-tight">
                            {doc.label}
                          </td>
                          <td className="px-2 py-2 text-center">
                            {doc.required ? (
                              <span className="text-[8px] font-black text-red-600 bg-red-50/70 px-1 py-0.5 rounded border border-red-100">
                                Wajib
                              </span>
                            ) : (
                              <span className="text-[8px] font-bold text-zinc-450 bg-zinc-100 px-1 py-0.5 rounded border border-zinc-200">
                                Ops
                              </span>
                            )}
                          </td>
                          <td className="px-2.5 py-2 text-right">
                            {isUploaded ? (
                              <span className="text-[8.5px] font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-150">
                                Ada
                              </span>
                            ) : (
                              <span className="text-[8.5px] font-black text-zinc-400 bg-zinc-50 px-1.5 py-0.5 rounded border border-zinc-150">
                                Kosong
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* CONTROLLED ANNOUNCEMENT BOARD & OFFICIAL RELEASES FEED */}
          <div className="glass-surface rounded-2xl p-5 border border-zinc-200/60 shadow-lg space-y-4 text-left">
            <h4 className="text-[10px] font-black uppercase text-zinc-500 tracking-wider flex items-center justify-between border-b border-zinc-150 pb-2.5">
              <span className="flex items-center gap-1.5">
                <MessageSquare className="h-4 w-4 text-blue-650" />
                Papan Pengumuman Resmi
              </span>
              <span className="px-2 py-0.5 rounded-full text-[9px] bg-blue-50 text-blue-700 font-bold">
                {Math.max((systemSettings?.announcements || []).length + (systemSettings?.releasedFiles || []).length, 0)} Informasi
              </span>
            </h4>

            {/* Official Files Upload List (Controlled by Superadmin) */}
            {systemSettings?.releasedFiles && systemSettings.releasedFiles.length > 0 && (
              <div className="space-y-2">
                <p className="text-[9.5px] font-bold text-zinc-405 uppercase tracking-widest">📎 Lampiran Dokumen Hasil</p>
                <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                  {systemSettings.releasedFiles.map((file) => (
                    <div key={file.id} className="p-2.5 bg-blue-50/50 border border-blue-150 rounded-xl flex items-center justify-between text-xs hover:bg-blue-105/40 transition-all">
                      <div className="min-w-0 pr-2">
                        <p className="font-extrabold text-zinc-900 truncate text-[11px] leading-tight" title={file.title}>{file.title}</p>
                        <p className="text-[9px] text-zinc-450 truncate mt-0.5">
                          Format: {file.fileName.split('.').pop()?.toUpperCase()} • {new Date(file.uploadedAt).toLocaleDateString('id-ID')}
                        </p>
                      </div>
                      <a
                        href={file.fileUrl}
                        download={file.fileName}
                        className="p-1 px-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-bold shrink-0 shadow-3xs flex items-center gap-1 transition-colors cursor-pointer"
                        title="Unduh Berkas Nama Penerima"
                      >
                        <Download className="h-3 w-3 shrink-0" />
                        <span>Unduh</span>
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Announcements board List */}
            <div className="space-y-2.5 pt-1.5">
              {(!systemSettings?.announcements || systemSettings.announcements.length === 0) ? (
                <p className="text-[11px] text-zinc-400 italic text-center p-3.5 bg-zinc-50 rounded-xl">
                  Belum ada pengumuman resmi keikutsertaan atau pengambilan berkas saat ini.
                </p>
              ) : (
                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1 leading-normal">
                  {systemSettings.announcements.map((ann) => (
                    <div key={ann.id} className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-1.5 text-xs relative text-left">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold ${
                          ann.category === 'URGENT' 
                            ? 'bg-red-100 text-red-750 border border-red-200' 
                            : ann.category === 'PENGUMUMAN' 
                              ? 'bg-blue-100 text-blue-750 border border-blue-200' 
                              : 'bg-emerald-100 text-emerald-755 border border-emerald-200'
                        }`}>
                          {ann.category}
                        </span>
                        <span className="text-[9px] text-zinc-400 font-mono">{new Date(ann.createdAt).toLocaleDateString('id-ID')}</span>
                      </div>
                      <h5 className="font-extrabold text-zinc-900 leading-tight">{ann.title}</h5>
                      <p className="text-[11px] text-zinc-650 leading-relaxed whitespace-pre-line font-medium">{ann.content}</p>
                      {ann.attachmentName && ann.attachmentUrl && (
                        <div className="pt-1.5 flex justify-start">
                          <a
                            href={ann.attachmentUrl}
                            download={ann.attachmentName}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-[10px] font-bold border border-blue-200 transition-colors shadow-3xs cursor-pointer"
                            title="Unduh Lampiran Resmi"
                          >
                            <Download className="h-3 w-3 text-blue-650" />
                            <span>Unduh: {ann.attachmentName}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>

        {/* MAIN BODY AREA */}
        <div className="flex-1 space-y-6">

          {/* ACTIVE TAB: BERKAS (FILE UPLOADER & TRACKING) */}
          {activeTab === 'berkas' && (
            <>
              {/* PERIODE LAYANAN AKTIF MENU WIDGET */}
              <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-800 p-4.5 rounded-2xl text-white shadow-lg space-y-3 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-24 h-24 bg-blue-500/10 rounded-full blur-xl pointer-events-none" />
                
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
                  <div className="flex items-center space-x-3">
                    <div className="p-2.5 rounded-xl bg-white/10 border border-white/20 text-blue-200 shrink-0">
                      <Calendar className="h-5.5 w-5.5 text-white animate-pulse" />
                    </div>
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-blue-200">Periode Usulan Berjalan</p>
                      <h4 className="text-sm font-bold text-white flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {systemSettings?.activePeriode || 'Periode I'} — Tahun {systemSettings?.activeYear || '2026'}
                        {systemSettings?.isClosed ? (
                          <span className="px-2 py-0.5 bg-red-650 text-white text-[8px] font-black rounded-full border border-red-500 uppercase tracking-widest flex items-center gap-1">
                            ● Sistem Ditutup
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-emerald-550 text-white text-[8px] font-black rounded-full border border-emerald-400 uppercase tracking-widest animate-pulse flex items-center gap-1">
                            ● Sistem Terbuka
                          </span>
                        )}
                      </h4>
                    </div>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowPeriodModal(true)}
                      className="w-full sm:w-auto px-4 py-2 bg-white hover:bg-zinc-100 text-blue-900 border border-transparent rounded-xl text-xs font-bold transition-all shadow hover:shadow-md cursor-pointer flex items-center justify-center space-x-1.5 active:scale-95 duration-100"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-blue-700 shrink-0" />
                      <span>Cek Detail Periode & Panduan</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* SYSTEM CLOSED WARNING BANNER */}
              {systemSettings?.isClosed && (
                <div className="bg-red-50 border border-red-200/80 p-5 rounded-2xl text-red-950 relative shadow-sm overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="absolute top-0 right-0 p-4 -mr-8 -mt-8 opacity-10 text-red-900/30">
                    <Lock className="h-28 w-28 rotate-12" />
                  </div>
                  <div className="flex items-start space-x-3.5 z-10">
                    <div className="p-2.5 rounded-xl bg-red-100 text-red-700 shrink-0">
                      <ShieldAlert className="h-6 w-6 stroke-[2]" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs text-red-950 uppercase tracking-widest flex items-center">
                        {systemSettings.announcementTitle || 'PADA SAAT INI PENDAFTARAN SEDANG DITUTUP'}
                      </h4>
                      <p className="text-xs text-red-800 leading-relaxed mt-1.5 whitespace-pre-line font-bold">
                        {systemSettings.announcement || 'Batas pengiriman usulan berkas administrasi Satyalancana Karya Satya telah berakhir untuk periode ini. Silakan hubungi admin BKPSDMD jika ada pertanyaan.'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* KEMENDAGRI COMPLETED OUTCOME & CERTIFICATE PICKUP NOTIFICATION */}
              {submission?.kemendagriStatus === 'Diterima' && (
                <div className={`p-6 rounded-2xl border-2 shadow-sm relative overflow-hidden text-left flex flex-col md:flex-row md:items-center justify-between gap-5 transition-all ${
                  submission.certificateCollected
                    ? 'bg-white border-emerald-500 text-emerald-950 shadow-emerald-50/50'
                    : 'bg-white border-blue-500 ring-4 ring-blue-500/5 text-zinc-900 shadow-blue-50/50'
                }`}>
                  <div className="absolute top-0 right-0 p-4 -mr-8 -mt-8 opacity-5">
                    <Award className="h-28 w-28 rotate-12 text-blue-600" />
                  </div>
                  <div className="flex items-start space-x-4 relative z-10 w-full">
                    <div className={`p-3 rounded-2xl shrink-0 ${
                      submission.certificateCollected
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}>
                      <Award className="h-6 w-6" />
                    </div>
                    <div className="space-y-1.5 flex-1">
                      <h4 className="font-extrabold text-[13px] uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                        🎉 USULAN KEMENDAGRI DINYATAKAN DITERIMA & SELESAI
                      </h4>
                      <p className="text-xs text-zinc-700 leading-relaxed font-semibold">
                        Selamat! Usulan penghargaan Satyalancana Karya Satya Anda telah resmi disetujui, diterbitkan, dan diterima oleh <span className="text-blue-700 font-extrabold">Kementerian Dalam Negeri Republik Indonesia (Kemendagri)</span>.
                      </p>
                      
                      {submission.certificateCollected ? (
                        <div className="mt-2.5 p-3 bg-emerald-50 rounded-xl border border-emerald-250 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>
                            Sertifikat & Piagam fisik Anda <strong>SUDAH DIAMBIL</strong>/diserahterimakan dari BKPSDMD Kota Jambi. Terima kasih atas pengusulan Anda!
                          </span>
                        </div>
                      ) : (
                        <div className="mt-2.5 p-3.5 bg-zinc-50/70 rounded-xl border-2 border-dashed border-blue-200 text-blue-950 text-xs font-semibold space-y-1.5 shadow-6xs">
                          <p className="font-extrabold text-[11px] flex items-center gap-1.5 text-blue-900 uppercase tracking-wide">
                            📢 INFORMASI PENGAMBILAN FISIK:
                          </p>
                          <p className="leading-relaxed text-zinc-650">
                            Silakan datang ke kantor <strong className="text-blue-800 underline">BKPSDMD Kota Jambi</strong> untuk melakukan pengambilan fisik Sertifikat & Piagam Kehormatan asli Anda dengan membawa tanda pengenal sah (KTP / Kartu Pegawai).
                          </p>
                          <p className="text-orange-700 font-black text-[11px]">
                            • Status Serah Terima saat ini: BELUM DIAMBIL (Petugas siap menyambut kehadiran Anda).
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Submission Information Alarm */}
              {submissionStatus === 'Perlu Revisi' && submission?.notes && (
                <div className="bg-red-50 border-2 border-red-500 p-5 rounded-2xl text-red-900 relative ring-4 ring-red-500/20 shadow-md">
                  <div className="flex items-start">
                    <div className="h-8 w-8 rounded-full bg-red-600 border-2 border-white text-white flex items-center justify-center font-black animate-bounce shrink-0 mr-3.5 shadow-md">
                      !
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-red-950">Catatan Revisi dari BKPSDMD Kota Jambi:</h4>
                      <p className="text-xs text-red-800 leading-relaxed mt-1 whitespace-pre-wrap font-semibold bg-red-100/40 p-3 rounded-lg border border-red-200">{submission.notes}</p>
                      <p className="text-xs text-red-600 font-extrabold mt-3 animate-pulse">
                        ★ Silakan perbaiki dokumen di bawah ini dan unggah ulang untuk verifikasi kembali.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Prior Submission Approved Locked Status warning/banner */}
              {isTierLockedDueToPriorApproval && (
                <div className="bg-amber-50 border-2 border-amber-500 p-5 rounded-2xl text-amber-950 relative ring-4 ring-amber-500/15 shadow-md text-left">
                  <div className="flex items-start">
                    <div className="h-8 w-8 rounded-full bg-amber-600 border-2 border-white text-white flex items-center justify-center font-black shrink-0 mr-3.5 shadow-md">
                      🔒
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-extrabold text-xs uppercase tracking-wide text-amber-950">
                        PENGISIAN BERKAS DIKUNCI (Telah Menerima Penghargaan)
                      </h4>
                      <p className="text-xs text-zinc-700 leading-relaxed">
                        Anda telah memiliki usulan berstatus <strong className="text-emerald-700">Disetujui / Diterima oleh Kemendagri</strong> untuk jenjang penghargaan ini. Berkas pengusulan Anda secara otomatis dikunci (tidak dapat diubah atau diunggah ulang).
                      </p>
                      <p className="text-xs text-zinc-650 leading-relaxed font-semibold">
                        Sistem akan membuka kunci pengunggahan berkas secara otomatis saat masa kerja aktif Anda (saat ini: <span className="text-blue-700 underline font-extrabold">{calculatedMasaKerjaStr}</span>) memenuhi syarat kriteria jenjang penganugerahan berikutnya yaitu <strong className="text-zinc-900">20 Tahun (Perak)</strong> atau <strong className="text-yellow-600">30 Tahun (Emas)</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Application Tracking Timeline Progress Banner */}
              <div className="glass-surface p-6 rounded-2xl border border-white/60 shadow-lg">
                <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-zinc-100 gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900">Alur &amp; Status Pengusulan</h3>
                    <p className="text-xs text-white mt-1 font-semibold">Lacak tahapan proses berkas usulan Satyalancana Karya Satya Anda.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 md:justify-end">
                    {/* Target Kategori Badge */}
                    {isMeetMasaKerja && (
                      <span className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider border shrink-0 ${
                        !hasSlks 
                          ? 'bg-amber-50 text-amber-800 border-amber-205' 
                          : calculatedYears >= 30 
                            ? 'bg-yellow-50 text-yellow-800 border-yellow-200' 
                            : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                      }`}>
                        🎯 Target: SLKS {!hasSlks ? '10 Tahun (Perunggu)' : calculatedYears >= 30 ? '30 Tahun (Emas)' : '20 Tahun (Perak)'}
                      </span>
                    )}
                    {getStatusBadge(submissionStatus)}
                  </div>
                </div>

                {/* Tracking Stepper Layout */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6 relative">
                  {/* Step 1: Input */}
                  <div className="flex items-start md:flex-col gap-3 md:gap-2">
                    <div className="flex items-center justify-center h-7 w-7 rounded-lg bg-blue-600 text-white font-bold text-xs shrink-0 shadow-sm">
                      1
                    </div>
                    <div>
                      <p className="text-xs font-bold text-zinc-900 leading-tight">Input Dokumen</p>
                      <p className="text-[10px] text-white mt-0.5 font-bold">Pegawai mengupload berkas.</p>
                      <span className="inline-flex mt-1 text-[9px] font-semibold text-zinc-900 bg-zinc-100 px-1.5 py-0.5 rounded border border-zinc-200">
                        {uploadedDocsList.length} Berkas
                      </span>
                    </div>
                  </div>

                  {/* Step 2: Menunggu */}
                  <div className="flex items-start md:flex-col gap-3 md:gap-2">
                    <div className={`flex items-center justify-center h-7 w-7 rounded-lg font-bold text-xs shrink-0 shadow-sm ${
                      submissionStatus === 'Menunggu Verifikasi' || submissionStatus === 'Diproses' || submissionStatus === 'Disetujui'
                        ? 'bg-orange-500 text-white'
                        : 'bg-zinc-100 text-zinc-400 border border-zinc-200'
                    }`}>
                      2
                    </div>
                    <div>
                      <p className="text-xs font-bold text-zinc-900 leading-tight">Antrian Berkas</p>
                      <p className="text-[10px] text-white mt-0.5 font-bold">Menunggu respon verifikator.</p>
                      {submissionStatus === 'Menunggu Verifikasi' && (
                        <span className="inline-flex mt-1 text-[9px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          Antrian Aktif
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Step 3: Verifikasi */}
                  <div className="flex items-start md:flex-col gap-3 md:gap-2">
                    <div className={`flex items-center justify-center h-7 w-7 rounded-lg font-bold text-xs shrink-0 shadow-sm ${
                      submissionStatus === 'Diproses' || submissionStatus === 'Disetujui'
                        ? 'bg-blue-600 text-white'
                        : submissionStatus === 'Perlu Revisi'
                          ? 'bg-red-500 text-white'
                          : 'bg-zinc-100 text-zinc-400 border border-zinc-200'
                    }`}>
                      3
                    </div>
                    <div>
                      <p className="text-xs font-bold text-zinc-900 leading-tight">Verifikasi Berkas</p>
                      <p className="text-[10px] text-white mt-0.5 font-bold">Pemeriksaan dokumen.</p>
                      {submissionStatus === 'Diproses' && (
                        <span className="inline-flex mt-1 text-[9px] font-semibold text-zinc-900 bg-zinc-100 px-1.5 py-0.5 rounded border border-zinc-200">
                          Sedang Diverifikasi
                        </span>
                      )}
                      {submissionStatus === 'Perlu Revisi' && (
                        <span className="inline-flex mt-1 text-[9px] font-semibold text-red-700 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                          Perbaiki Berkas
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Step 4: Selesai */}
                  <div className="flex items-start md:flex-col gap-3 md:gap-2">
                    <div className={`flex items-center justify-center h-7 w-7 rounded-lg font-bold text-xs shrink-0 shadow-sm ${
                      submissionStatus === 'Disetujui'
                        ? 'bg-orange-550 bg-gradient-to-r from-orange-500 to-amber-500 text-white animate-pulse'
                        : 'bg-zinc-100 text-zinc-400 border border-zinc-200'
                    }`}>
                      4
                    </div>
                    <div>
                      <p className="text-xs font-bold text-zinc-900 leading-tight">Persetujuan</p>
                      <p className="text-[10px] text-white mt-0.5 font-bold">Berkas diproses.</p>
                      {submissionStatus === 'Disetujui' && (
                        <span className="inline-flex mt-1 text-[9px] font-semibold text-zinc-900 bg-zinc-100 px-1.5 py-0.5 rounded border border-zinc-200">
                          Selesai
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Edit constraints alert message */}
                <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-500 bg-zinc-50 p-3 rounded-lg border border-zinc-200/50">
                  <div className="flex items-center space-x-2">
                    {systemSettings?.isClosed ? (
                      <Lock className="h-4 w-4 text-red-600 shrink-0 animate-pulse" />
                    ) : isEditable ? (
                      <CheckCircle2 className="h-4 w-4 text-zinc-800 shrink-0" />
                    ) : (
                      <Lock className="h-4 w-4 text-zinc-500 shrink-0" />
                    )}
                    <p className="leading-tight text-[11px] text-zinc-650 font-medium">
                      {systemSettings?.isClosed 
                        ? 'Sistem pendaftaran Baru & Unggah Berkas saat ini sedang nonaktif / ditutup oleh Admin BKPSDMD.'
                        : isEditable 
                          ? 'Identitas Berkas Terbuka. Anda bebas mengupload, mengubah, atau mendownload dokumen Anda.' 
                          : 'Berkas Terkunci. Dokumen sedang diproses/telah disetujui, perubahan tidak diizinkan kecuali ada perintah revisi.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Upload Panel and Downloads */}
              <div className="glass-surface p-6 rounded-2xl border border-white/60 shadow-lg font-sans">


                {/* Has SLKS Previous toggle checkbox with Ya & Belum */}
                <div className="my-5 p-5 bg-white/70 backdrop-blur-md rounded-2xl border border-zinc-200 shadow-xs space-y-4 text-left">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="max-w-md">
                      <p className="text-xs font-extrabold text-zinc-900 uppercase tracking-widest">Apakah Anda sudah pernah memiliki Penghargaan SLKS sebelumnya?</p>
                      <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                        Pilih <strong className="text-blue-600 font-extrabold">Ya</strong> jika Anda sudah memiliki piagam SLKS 10 / 20 tahun sebelumnya. Pilih <strong className="text-zinc-900 font-extrabold">Belum</strong> jika ini pertama kali Anda mengusulkan penghargaan Satyalancana Karya Satya.
                      </p>
                    </div>
                    
                    {/* Explicit Ya and Belum buttons */}
                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        type="button"
                        id="toggle-slks-ya"
                        disabled={!isEditableStatusOnly}
                        onClick={() => handleToggleSlks(true)}
                        className={`px-4 py-2.5 text-xs font-extrabold rounded-xl border transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                          hasSlks 
                            ? 'bg-blue-600 text-white border-blue-700 shadow-xs ring-2 ring-blue-500/10' 
                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950'
                        } ${!isEditableStatusOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        {hasSlks && <Check className="h-3.5 w-3.5 text-white" />}
                        <span>Ya (Sudah)</span>
                      </button>
                      <button
                        type="button"
                        id="toggle-slks-belum"
                        disabled={!isEditableStatusOnly}
                        onClick={() => handleToggleSlks(false)}
                        className={`px-4 py-2.5 text-xs font-extrabold rounded-xl border transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                          !hasSlks 
                            ? 'bg-zinc-900 text-white border-zinc-950 shadow-xs ring-2 ring-zinc-500/10' 
                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950'
                        } ${!isEditableStatusOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        {!hasSlks && <Check className="h-3.5 w-3.5 text-white" />}
                        <span>Belum</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Notice for Auto 10-Year proposal if service time is >= 20 / 30 years and selected "Belum" */}
                {!hasSlks && calculatedYears >= 20 && (
                  <div className="my-5 p-5 bg-blue-50 border-2 border-blue-200 rounded-2xl flex flex-col md:flex-row md:items-start gap-4 shadow-3xs animate-fade-in text-left">
                    <div className="p-2.5 bg-blue-100 text-blue-700 rounded-xl shrink-0 self-start md:self-center">
                      <Sparkles className="h-5.5 w-5.5 text-blue-650 animate-pulse stroke-[2.5]" />
                    </div>
                    <div className="space-y-1.5 flex-1">
                      <h4 className="text-xs font-black text-blue-950 uppercase tracking-widest">Informasi Pengusulan Kembali Mulai 10 Tahun</h4>
                      <p className="text-zinc-700 text-[11px] leading-relaxed font-bold">
                        Masa kerja Anda saat ini adalah <strong className="text-blue-700 underline">{calculatedMasaKerjaStr}</strong> (Memenuhi durasi lencana 20/30 Tahun).
                      </p>
                      <p className="text-zinc-650 text-[11px] leading-relaxed font-semibold">
                        Namun, karena Anda memilih <strong className="text-zinc-900">Belum</strong> pernah memiliki penghargaan SLKS sebelumnya (Pengusulan pertama kali), maka sistem secara otomatis menetapkan jenjang pengusulan Anda kembali dari awal, yaitu <span className="text-blue-750 font-black">Satyalancana Karya Satya 10 Tahun (Perunggu)</span>.
                      </p>
                      <div className="mt-2.5 p-2.5 bg-blue-100/60 border border-blue-200 rounded-lg text-blue-900 font-extrabold text-[10.5px] leading-snug">
                        💡 ATURAN TEKNIS: Pengusulan tanda kehormatan Satyalancana Karya Satya wajib berjenjang dari 10 Tahun dahulu, serta tidak diperbolehkan melompati jenjang penganugerahan.
                      </div>
                    </div>
                  </div>
                )}

                {/* Riwayat Detail Penghargaan SLKS Sebelumnya */}
                {hasSlks && calculatedYears >= 20 && (
                  <div className="my-5 p-5 bg-gradient-to-br from-blue-50/50 to-orange-50/20 border-2 border-blue-200/80 rounded-2xl shadow-6xs space-y-4 text-left animate-fade-in">
                    <div className="flex items-center space-x-2">
                      <Award className="h-5 w-5 text-blue-600 shrink-0" />
                      <h4 className="text-xs font-black text-blue-950 uppercase tracking-widest">Detail Penghargaan SLKS Sebelumnya</h4>
                    </div>
                    <p className="text-[11px] text-zinc-655 leading-relaxed font-semibold">
                      Berdasarkan masa kerja Anda (<strong className="text-blue-700 underline">{calculatedMasaKerjaStr}</strong>), silakan isi kolom Nomor SK dan Tanggal SK Satyalancana Karya Satya sebelumnya di bawah ini. <span className="text-red-650 font-black">Wajib diisi lengkap</span> untuk dapat mengunggah berkas penunjang lainnya.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                      {/* SLKS 10 TAHUN */}
                      {calculatedYears >= 20 && (
                        <div className="space-y-3 p-4 bg-white/85 rounded-xl border border-zinc-200/80 shadow-7xs">
                          <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                            <span className="text-[10px] font-extrabold uppercase text-zinc-500 tracking-wider">SLKS 10 TAHUN</span>
                            <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                              s10LostButS20Exists 
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-200' 
                                : (s10Number.trim() && s10Date.trim() ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700')
                            }`}>
                              {s10LostButS20Exists 
                                ? '✓ Bebas (SK 20 Ada)' 
                                : (s10Number.trim() && s10Date.trim() ? '✓ Lengkap' : '⚠️ Wajib diisi')}
                            </span>
                          </div>

                          {/* BKD LOST DOCUMENT OPTION TOGGLE */}
                          <div className="pt-0.5 flex flex-col gap-2">
                            <div className="flex items-center space-x-2">
                              <input
                                type="checkbox"
                                id="s10Lost-checkbox"
                                disabled={!isEditableStatusOnly || s10LostButS20Exists}
                                checked={s10Lost && !s10LostButS20Exists}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setS10Lost(checked);
                                  handleSaveSlksInfo({ s10Lst: checked });
                                }}
                                className="h-3.5 w-3.5 rounded text-blue-600 focus:ring-blue-500 border-zinc-300 accent-blue-600 cursor-pointer disabled:opacity-50"
                              />
                              <label htmlFor="s10Lost-checkbox" className={`text-[10.5px] font-black select-none cursor-pointer hover:text-rose-900 flex items-center gap-1 ${s10LostButS20Exists ? 'text-zinc-400 cursor-not-allowed' : 'text-rose-750'}`}>
                                <span>⚠️ SK Hilang (Gunakan Surat Kehilangan Polisi)</span>
                              </label>
                            </div>

                            {calculatedYears >= 30 && (
                              <div className="flex items-start space-x-2 p-2 bg-amber-50/70 rounded-lg border border-amber-200">
                                <input
                                  type="checkbox"
                                  id="s10LostButS20Exists-checkbox"
                                  disabled={!isEditableStatusOnly}
                                  checked={s10LostButS20Exists}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setS10LostButS20Exists(checked);
                                    if (checked) {
                                      setS10Lost(false);
                                      setS10Number('');
                                      setS10Date('');
                                      handleSaveSlksInfo({ s10Lst: false, s10LstS20Ex: true, s10No: '', s10Dt: '' });
                                    } else {
                                      handleSaveSlksInfo({ s10LstS20Ex: false });
                                    }
                                  }}
                                  className="h-3.5 w-3.5 rounded text-amber-600 focus:ring-amber-500 border-zinc-300 accent-amber-600 cursor-pointer mt-0.5"
                                />
                                <label htmlFor="s10LostButS20Exists-checkbox" className="text-[10px] font-bold text-amber-900 select-none cursor-pointer flex-1 leading-normal">
                                  <span>ℹ️ SLKS 10 Thn Hilang, Tetapi SK SLKS 20 Thn Ada (Bebas Isian & Berkas SK 10)</span>
                                </label>
                              </div>
                            )}
                          </div>
                          
                          {!s10LostButS20Exists ? (
                            <>
                              <div className="space-y-2">
                                <label className="block text-[10px] font-extrabold text-zinc-700 uppercase">
                                  {s10Lost ? 'No. Surat Kehilangan Kepolisian' : 'Nomor SK'}
                                </label>
                                <input
                                  type="text"
                                  disabled={!isEditableStatusOnly}
                                  placeholder={s10Lost ? "Contoh: Lapor/B/104/VI/2026/Polresta" : "Contoh: Nomor SK 078/TK/Tahun 2007"}
                                  value={s10Number}
                                  onChange={(e) => setS10Number(e.target.value)}
                                  onBlur={() => handleSaveSlksInfo({})}
                                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-250 bg-white shadow-8xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all placeholder:text-zinc-400 disabled:opacity-60 font-semibold"
                                />
                              </div>

                              <div className="space-y-2">
                                <label className="block text-[10px] font-extrabold text-zinc-700 uppercase">
                                  {s10Lost ? 'Tgl Surat Kehilangan Kepolisian' : 'Tanggal SK'}
                                </label>
                                <input
                                  type="text"
                                  disabled={!isEditableStatusOnly}
                                  placeholder={s10Lost ? "Contoh: Tanggal Laporan 15 Juni 2026" : "Contoh: Tanggal SK 28 November 2007"}
                                  value={s10Date}
                                  onChange={(e) => setS10Date(e.target.value)}
                                  onBlur={() => handleSaveSlksInfo({})}
                                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-250 bg-white shadow-8xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all placeholder:text-zinc-400 disabled:opacity-60 font-semibold"
                                />
                              </div>
                              {s10Lost && (
                                <p className="text-[9.5px] bg-amber-50 text-amber-900/90 font-bold p-2 rounded border border-amber-200 leading-snug">
                                  💡 REGULASI BKD: Unggah Surat Laporan Kehilangan asli dari kepolisian pada slot "Tanda Kehormatan (SLKS)" di bawah sebagai pengganti petikan fisik yang hilang.
                                </p>
                              )}
                            </>
                          ) : (
                            <div className="p-3 bg-emerald-50/80 rounded-lg border border-emerald-150 text-[10.5px] text-zinc-700 leading-relaxed font-semibold">
                              <p className="font-extrabold text-emerald-800 flex items-center gap-1 text-[11px] mb-1">
                                🔔 PEMBEBASAN SLKS 10 TAHUN AKTIF
                              </p>
                              Berdasarkan ketentuan BKD Kota Jambi: dikarenakan SK fisik SLKS 20 tahun Anda terbit dan ada, Anda dibebaskan dari kewajiban mengisi formulir/mengunggah dokumen SLKS 10 tahun.
                            </div>
                          )}
                        </div>
                      )}

                      {/* SLKS 20 TAHUN */}
                      {calculatedYears >= 30 && (
                        <div className="space-y-3 p-4 bg-white/85 rounded-xl border border-zinc-200/80 shadow-7xs">
                          <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                            <span className="text-[10px] font-extrabold uppercase text-zinc-500 tracking-wider">SLKS 20 TAHUN</span>
                            <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${s20Number.trim() && s20Date.trim() ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                              {s20Number.trim() && s20Date.trim() ? '✓ Lengkap' : '⚠️ Wajib diisi'}
                            </span>
                          </div>

                          {/* BKD LOST DOCUMENT OPTION TOGGLE */}
                          <div className="pt-0.5 flex items-center space-x-2">
                            <input
                              type="checkbox"
                              id="s20Lost-checkbox"
                              disabled={!isEditableStatusOnly}
                              checked={s20Lost}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setS20Lost(checked);
                                handleSaveSlksInfo({ s20Lst: checked });
                              }}
                              className="h-3.5 w-3.5 rounded text-blue-600 focus:ring-blue-500 border-zinc-300 accent-blue-600 cursor-pointer"
                            />
                            <label htmlFor="s20Lost-checkbox" className="text-[10.5px] font-black text-rose-750 select-none cursor-pointer hover:text-rose-900 flex items-center gap-1">
                              <span>⚠️ SK Hilang (Gunakan Surat Kehilangan Polisi)</span>
                            </label>
                          </div>
                          
                          <div className="space-y-2">
                            <label className="block text-[10px] font-extrabold text-zinc-700 uppercase">
                              {s20Lost ? 'No. Surat Kehilangan Kepolisian' : 'Nomor SK'}
                            </label>
                            <input
                              type="text"
                              disabled={!isEditableStatusOnly}
                              placeholder={s20Lost ? "Contoh: Lapor/B/311/V/2026/Polresta" : "Contoh: Nomor SK 112/TK/Tahun 2014"}
                              value={s20Number}
                              onChange={(e) => setS20Number(e.target.value)}
                              onBlur={() => handleSaveSlksInfo({})}
                              className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-250 bg-white shadow-8xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all placeholder:text-zinc-400 disabled:opacity-60 font-semibold"
                            />
                          </div>

                          <div className="space-y-2">
                            <label className="block text-[10px] font-extrabold text-zinc-700 uppercase">
                              {s20Lost ? 'Tgl Surat Kehilangan Kepolisian' : 'Tanggal SK'}
                            </label>
                            <input
                              type="text"
                              disabled={!isEditableStatusOnly}
                              placeholder={s20Lost ? "Contoh: Tanggal Laporan 20 Mei 2026" : "Contoh: Tanggal SK 19 Oktober 2014"}
                              value={s20Date}
                              onChange={(e) => setS20Date(e.target.value)}
                              onBlur={() => handleSaveSlksInfo({})}
                              className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-250 bg-white shadow-8xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all placeholder:text-zinc-400 disabled:opacity-60 font-semibold"
                            />
                          </div>
                          {s20Lost && (
                            <p className="text-[9.5px] bg-amber-50 text-amber-900/90 font-bold p-2 rounded border border-amber-200 leading-snug">
                              💡 REGULASI BKD: Unggah Surat Laporan Kehilangan asli dari kepolisian pada slot "Tanda Kehormatan (SLKS)" di bawah sebagai pengganti petikan fisik yang hilang.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {isEditableStatusOnly && (
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1.5 border-t border-zinc-200/50 text-[10px] text-zinc-550">
                        <p className="flex items-center space-x-1.5 font-bold">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>Perubahan otomatis tersimpan ketika memindahkan kursor (onBlur)</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => handleSaveSlksInfo({})}
                          className="px-3.5 py-1.5 text-[10px] font-black uppercase tracking-wider bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg shadow-xs transition-colors cursor-pointer w-full sm:w-auto text-center"
                        >
                          Simpan Riwayat SK
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Lock Alert due to missing SLKS information references */}
                {isEditable && !isSlksInfoComplete && (
                  <div className="my-5 p-5 bg-red-50 border-2 border-red-200 rounded-2xl flex flex-col md:flex-row md:items-start gap-4 shadow-3xs animate-fade-in text-left">
                    <div className="p-2.5 bg-red-100 text-red-700 rounded-xl shrink-0 self-start md:self-center">
                      <ShieldAlert className="h-6 w-6 stroke-[2.5] text-red-650" />
                    </div>
                    <div className="space-y-1.5 flex-1">
                      <h4 className="text-sm font-black text-red-950 uppercase tracking-widest">Pengisian Berkas Dikunci</h4>
                      <p className="text-zinc-750 text-[11px] leading-relaxed font-bold">
                        Sistem mendeteksi kolom Nomor & Tanggal SK penghargaan SLKS sebelumnya tidak diisi atau belum lengkap. Sesuai instruksi, Anda tidak dapat melanjutkan proses pengisian berkas pendaftaran.
                      </p>
                      <div className="mt-3 p-3 bg-red-100/60 rounded-xl border border-red-200 text-red-900 font-extrabold text-[11px] leading-relaxed">
                        ⚠️ PETUNJUK: Silakan isi lengkap data Nomor SK & Tanggal SK SLKS {calculatedYears >= 30 ? '10 Tahun & 20 Tahun (atau centang opsi SLKS 10 Hilang Tetapi SLKS 20 Ada jika berlaku)' : '10 Tahun'} pada panel di atas agar sistem membuka kembali akses upload dokumen pendaftaran Anda.
                      </div>
                    </div>
                  </div>
                )}

                {/* Masa Kerja Insufficient Warning Alert */}
                {!isMeetMasaKerja && isEditableStatusOnly && (
                  <div className="my-5 p-5 bg-amber-50 border-2 border-amber-200 rounded-2xl flex flex-col md:flex-row md:items-start gap-4 shadow-3xs animate-fade-in text-left">
                    <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl shrink-0 self-start md:self-center">
                      <Lock className="h-5.5 w-5.5 stroke-[2.5]" />
                    </div>
                    <div className="space-y-1.5 flex-1">
                      <h4 className="text-sm font-black text-amber-950 uppercase tracking-widest">Masa Kerja Belum Memenuhi Persyaratan</h4>
                      <div className="text-zinc-700 text-[11px] leading-relaxed font-semibold">
                        <p className="mb-1.5">
                          Sistem mendeteksi masa kerja Anda saat ini baru berjalan selama <strong className="text-amber-800 underline text-xs">{calculatedMasaKerjaStr}</strong> (Terhitung dari pengangkatan CPNS berdasarkan NIP Anda pada: <strong className="text-zinc-900">{cpnsMonthStr}/{cpnsYearStr}</strong>).
                        </p>
                        <ul className="list-disc pl-4 space-y-1 mt-1 text-[11px] text-zinc-650 font-bold">
                          <li>Pengusulan pertama kali (<strong className="text-zinc-900">Belum</strong> memiliki SLKS) mewajibkan masa kerja minimal <span className="text-amber-800 font-extrabold text-xs">10 tahun</span>.</li>
                          <li>Pengusulan tingkat lanjut (<strong className="text-zinc-900">Ya</strong>, sudah memiliki SLKS) mewajibkan masa kerja minimal <span className="text-amber-800 font-extrabold text-xs">20 tahun</span>.</li>
                        </ul>
                        <div className="mt-3 p-2.5 bg-amber-100/80 rounded-lg border border-amber-300 text-amber-900 font-extrabold text-[11px] leading-snug">
                          ⚠️ INPUT BERKAS DIKUNCI: Masa kerja Anda tidak mencukupi untuk mengajukan berkas usulan Satyalancana Karya Satya.
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Submission grid - documents array */}
                <div className="space-y-4">
                  
                  {DOCUMENT_MAPPING.map((doc) => {
                    // Skip SLKS input field if user has designated they don't have previous SLKS
                    if (doc.id === 'slks' && !hasSlks) return null;

                    let label = doc.label;
                    let description = doc.description;

                    if (doc.id === 'slks') {
                      if (s10Lost || s20Lost) {
                        label = 'Surat Kehilangan Kepolisian Asli / SK SLKS';
                        description = 'Menurut regulasi BKD: Karena piagam/petikan SLKS fisik Anda hilang dan Anda tidak memiliki salinan digital (softcopy), unggah Surat Tanda Penerimaan Laporan Kehilangan asli dari kepolisian di sini sebagai penggantinya.';
                      }
                    }

                    const fileEntry = submission?.documents?.[doc.id];
                    const hasFile = !!fileEntry;
                    const isRejected = hasFile && !!fileEntry.isRejected;

                    return (
                      <div 
                        id={`document-item-${doc.id}`}
                        key={doc.id} 
                        className={`p-4 rounded-xl border-2 transition-all ${
                          isRejected
                            ? 'bg-red-50/80 border-red-500 ring-4 ring-red-500/30 shadow-md animate-pulse'
                            : hasFile 
                              ? 'bg-zinc-50/50 border-zinc-200 hover:border-zinc-300' 
                              : 'bg-white border-zinc-200 hover:border-zinc-300'
                        }`}
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          
                          {/* Left: Metadata descriptor */}
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                              {isRejected && (
                                <div className="h-6 w-6 rounded-full bg-red-600 border-2 border-white flex items-center justify-center text-white text-xs font-black shrink-0 shadow animate-bounce mr-1">
                                  !
                                </div>
                              )}
                              <span className={`text-xs font-bold ${isRejected ? 'text-red-950 font-extrabold' : 'text-zinc-900'}`}>{label}</span>
                              {doc.required ? (
                                <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider ${isRejected ? 'bg-red-600 text-white animate-pulse' : 'bg-zinc-900 text-white'}`}>
                                  Wajib
                                </span>
                              ) : (
                                <span className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold bg-zinc-100 text-zinc-500 uppercase tracking-wider">
                                  Opsional
                                </span>
                              )}
                              {isRejected && (
                                <span className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold bg-red-100 text-red-700 border border-red-200 uppercase tracking-wide animate-pulse">
                                  ⚠️ Perlu Perbaikan Berkas
                                </span>
                              )}
                              {doc.id === 'drh' && (
                                <button
                                  type="button"
                                  onClick={() => setShowDrhModal(true)}
                                  className="text-[10px] text-zinc-500 hover:text-zinc-950 underline font-semibold cursor-pointer"
                                >
                                  (Format Terlampir)
                                </button>
                              )}
                            </div>
                            <p className={`text-[11px] leading-relaxed ${isRejected ? 'text-red-900/80 font-semibold' : 'text-zinc-500'}`}>{description}</p>
                            {isRejected && (
                              <div className="mt-2 text-[10px] font-bold text-red-700 bg-red-100 border border-red-200 px-2.5 py-1 rounded inline-flex items-center gap-1.5 shadow-8xs">
                                <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                                <span>BERKAS INI PERLU DIREVISI (Silakan segera upload kembali file pengganti yang benar)</span>
                              </div>
                            )}
                          </div>

                          {/* Right: State actions */}
                          <div className="shrink-0 flex items-center space-x-2.5">
                            {uploadingDocId === doc.id ? (
                                <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-zinc-100 text-zinc-900 rounded-lg text-xs font-semibold animate-pulse border border-zinc-200">
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-900" />
                                  <span>Mengunggah...</span>
                                </div>
                            ) : hasFile ? (
                              <>
                                <div className="text-right mr-1.5 hidden sm:block">
                                  <p className="text-[11px] font-semibold text-zinc-800 max-w-[180px] truncate">{fileEntry.fileName}</p>
                                  <p className="text-[9px] text-zinc-400">
                                    Unggah: {new Date(fileEntry.uploadedAt).toLocaleDateString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                  </p>
                                </div>
                                <div className="flex items-center space-x-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewFile({
                                      id: doc.id,
                                      label: doc.label,
                                      name: fileEntry.fileName,
                                      url: fileEntry.fileUrl
                                    })}
                                    className="px-2.5 py-1.5 text-zinc-700 hover:text-zinc-950 bg-white hover:bg-zinc-50 rounded-lg border border-zinc-200 text-xs font-semibold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>Lihat</span>
                                  </button>

                                  {isUploadUnlocked ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteFile(doc.id)}
                                        className="p-1.5 text-zinc-400 hover:text-red-650 bg-white hover:bg-red-50 rounded-lg border border-zinc-205 transition-all cursor-pointer"
                                        title="Hapus Dokumen"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                      {/* Overwrite trigger invisible on file input */}
                                      <label className={`cursor-pointer block transition-transform hover:scale-110 active:scale-95 duration-150 inline-flex items-center justify-center ${
                                        isRejected
                                          ? 'p-2 bg-red-600 text-white rounded-full ring-4 ring-red-500/50 shadow-md animate-pulse'
                                          : 'p-1.5 text-zinc-500 hover:text-zinc-950 bg-white hover:bg-zinc-50 rounded-lg border border-zinc-205'
                                      }`} title="Perbaiki Dokumen / Unggah Ulang Berkas Baru">
                                        <Upload className={isRejected ? "h-4 w-4 text-white" : "h-3.5 w-3.5"} />
                                        <input
                                          type="file"
                                          accept=".pdf,image/*"
                                          onChange={(e) => handleFileUpload(e, doc.id)}
                                          className="hidden"
                                        />
                                      </label>
                                    </>
                                  ) : (
                                    <div className="p-1.5 text-zinc-300 bg-zinc-50 rounded-lg border border-zinc-100" title={!isMeetMasaKerja ? "Masa kerja tidak mencukupi" : "Lengkapi Nomor & Tanggal SK SLKS di atas"}>
                                      <Lock className="h-3.5 w-3.5 text-zinc-400" />
                                    </div>
                                  )}
                                </div>
                              </>
                            ) : (
                              <>
                                {isUploadUnlocked ? (
                                  <label className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-sm">
                                    <Upload className="h-3.5 w-3.5" />
                                    <span>Unggah Berkas</span>
                                    <input
                                      type="file"
                                      accept=".pdf,image/*"
                                      onChange={(e) => handleFileUpload(e, doc.id)}
                                      className="hidden"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-[10px] uppercase tracking-wider font-extrabold text-zinc-400 bg-zinc-50 px-2.5 py-1.5 rounded border border-zinc-100 flex items-center gap-1.5" title={!isMeetMasaKerja ? "Masa kerja tidak mencukupi" : "Lengkapi Nomor & Tanggal SK SLKS di atas"}>
                                    <Lock className="h-3 w-3" />
                                    <span>{!isSlksInfoComplete && isMeetMasaKerja ? 'Lengkapi SK SLKS' : 'Terkunci'}</span>
                                  </span>
                                )}
                              </>
                            )}
                          </div>

                        </div>
                      </div>
                    );
                  })}

                </div>
              </div>
            </>
          )}

          {/* ACTIVE TAB: PROFIL (BIO DATA EDITOR & CHANGE PASSWORD) */}
          {activeTab === 'profil' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Change profile stats */}
              <div className="glass-surface p-6 rounded-2xl border border-white/60 shadow-lg space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">Ubah Identitas Profil</h3>
                  <p className="text-xs text-zinc-500 mt-1">Ubah atau konfigurasi data personal dan penugasan utama Anda.</p>
                </div>

                <form onSubmit={handleUpdateProfileDetails} className="space-y-4">
                  {profileSuccess && (
                     <div className="p-3 bg-zinc-50 text-zinc-900 border border-zinc-200/80 text-xs rounded-lg font-medium flex items-center space-x-1.5">
                      <Check className="h-4 w-4 shrink-0 text-zinc-900" />
                      <span>{profileSuccess}</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      Nama Lengkap &amp; Gelar
                    </label>
                    <input
                      type="text"
                      required
                      value={editNama}
                      onChange={(e) => setEditNama(e.target.value)}
                      className="px-3 py-2 w-full border border-zinc-200 bg-zinc-50/50 rounded-lg text-xs text-zinc-950 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      Nomor Induk Pegawai (NIP)
                    </label>
                    <input
                      type="text"
                      disabled
                      value={user.nip}
                      className="px-3 py-2 w-full border border-zinc-200 bg-zinc-50/50 text-zinc-400 rounded-lg text-xs cursor-not-allowed"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      Perangkat Daerah / OPD
                    </label>
                    <input
                      type="text"
                      disabled
                      value={user.perangkatDaerah}
                      className="px-3 py-2 w-full border border-zinc-200 bg-zinc-50/50 text-zinc-400 rounded-lg text-xs cursor-not-allowed"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      Alamat Email
                    </label>
                    <input
                      type="email"
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="px-3 py-2 w-full border border-zinc-200 bg-zinc-50/50 rounded-lg text-xs text-zinc-950 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      Nomor WhatsApp Aktif
                    </label>
                    <input
                      type="text"
                      required
                      value={editWhatsapp}
                      onChange={(e) => setEditWhatsapp(e.target.value)}
                      placeholder="Contoh: 08123456789 atau 628123456789"
                      className="px-3 py-2 w-full border border-zinc-200 bg-zinc-50/50 rounded-lg text-xs text-zinc-950 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                    />
                  </div>

                   <div className="space-y-2 pb-1">
                    <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      Foto Profil <span className="text-zinc-400 text-[9px]">(Langsung Upload File)</span>
                    </label>
                    <div className="flex items-center space-x-3.5 bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/60">
                      <div className="relative shrink-0">
                        {editFotoUrl ? (
                          <img
                            src={editFotoUrl}
                            alt="Pre-visualisasi Profil"
                            className="h-11 w-11 rounded-full object-cover border border-zinc-200"
                          />
                        ) : (
                          <div className="h-11 w-11 rounded-full bg-zinc-200 border border-zinc-300 flex items-center justify-center text-zinc-500">
                            <User className="h-5 w-5" />
                          </div>
                        )}
                        {isUploadingEditFoto && (
                          <div className="absolute inset-0 bg-white/75 rounded-full flex items-center justify-center">
                            <div className="h-4.5 w-4.5 border-2 border-zinc-950 border-t-transparent animate-spin rounded-full" />
                          </div>
                        )}
                      </div>
                      
                      <div className="grow">
                        <label className="inline-flex items-center px-2.5 py-1.5 border border-zinc-200 rounded-lg text-[11px] font-semibold text-zinc-800 bg-white hover:bg-zinc-50 cursor-pointer shadow-sm transition-all focus-within:ring-1 focus-within:ring-zinc-950">
                          <Upload className="h-3 w-3 mr-1.5 text-zinc-500" />
                          <span>Pilih Foto Baru</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              
                              setIsUploadingEditFoto(true);
                              try {
                                const reader = new FileReader();
                                reader.onload = () => {
                                  setEditFotoUrl(reader.result as string);
                                };
                                reader.readAsDataURL(file);
                                setEditFotoFile(file);
                              } catch (err) {
                                console.error('Gagal memproses file foto:', err);
                              } finally {
                                setIsUploadingEditFoto(false);
                              }
                            }}
                          />
                        </label>
                        <p className="text-[9px] text-zinc-400 mt-1">Gunakan berkas gambar berformat PNG, JPG, atau JPEG.</p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center px-4 py-2.5 bg-gradient-to-r from-blue-700 to-blue-600 hover:from-blue-800 hover:to-blue-700 text-white font-bold rounded-lg text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer"
                  >
                    Simpan Perubahan
                  </button>
                </form>
              </div>

              {/* Reset Password */}
              <div className="glass-surface p-6 rounded-2xl border border-white/60 shadow-lg space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">Ubah Password Pegawai</h3>
                  <p className="text-xs text-zinc-500 mt-1">Ubah dan konfigurasi ulang sandi keamanan masuk portal Anda.</p>
                </div>

                <form onSubmit={handleUpdatePassword} className="space-y-4">
                  {passwordError && (
                    <div className="p-3 bg-red-50 text-red-700 border border-red-200 text-xs rounded-lg font-medium">
                      {passwordError}
                    </div>
                  )}

                  {passwordSuccess && (
                    <div className="p-3 bg-zinc-50 text-zinc-900 border border-zinc-200/80 text-xs rounded-lg font-medium flex items-center space-x-1.5">
                      <Check className="h-4 w-4 shrink-0 text-zinc-950" />
                      <span>{passwordSuccess}</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      Password Lama Anda
                    </label>
                    <input
                      type="password"
                      required
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      placeholder="Sandi saat ini"
                      className="px-3 py-2 w-full border border-zinc-200 bg-zinc-50/50 rounded-lg text-xs text-zinc-950 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      Password Baru
                    </label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 3 sandi"
                      className="px-3 py-2 w-full border border-zinc-200 bg-zinc-50/50 rounded-lg text-xs text-zinc-950 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      Konfirmasi Password Baru
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Ulangi sandi baru"
                      className="px-3 py-2 w-full border border-zinc-200 bg-zinc-50/50 rounded-lg text-xs text-zinc-950 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center px-4 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold rounded-lg text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer"
                  >
                    Simpan Sandi Baru
                  </button>
                </form>
              </div>

            </div>
          )}

        </div>

      </main>

      {/* --- MODAL 1: FORMAT DRH ATTACHMENT DETAILS --- */}
      {showDrhModal && (
        <div className="fixed inset-0 bg-blue-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[85vh] border border-blue-200">
            <div className="bg-gradient-to-r from-blue-700 to-orange-500 text-white p-5 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm">Lampiran: Format Daftar Riwayat Hidup (DRH)</h4>
                <p className="text-[10px] text-zinc-100 font-medium">Sesuai Format Baku Resmi BKPSDMD Kota Jambi</p>
              </div>
              <button 
                type="button"
                onClick={() => setShowDrhModal(false)}
                className="text-white/80 hover:text-white font-bold text-xs cursor-pointer"
              >
                TUTUP
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 font-mono text-[10px] text-blue-950 whitespace-pre bg-blue-50/40 border-b border-blue-100">
              {DRH_TEMPLATE_RAW}
            </div>

            <div className="p-4 bg-white flex justify-between gap-3 shrink-0 border-t border-blue-100">
              <button
                type="button"
                onClick={handleDownloadDrhTemplate}
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-md text-nowrap"
              >
                <Download className="h-4 w-4" />
                <span>Download Template (.TXT)</span>
              </button>
              <button
                type="button"
                onClick={() => setShowDrhModal(false)}
                className="px-3.5 py-1.5 bg-white hover:bg-orange-50 hover:text-orange-950 text-zinc-600 rounded-lg text-xs font-bold border border-zinc-250 hover:border-orange-200 transition-all cursor-pointer"
              >
                Tutup Panduan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 4: AUTOMATIC 10-YEAR RESET NOTICE FOR SENIOR WORKERS --- */}
      {showBelumNoticeModal && (
        <div className="fixed inset-0 bg-zinc-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col border border-zinc-200 animate-in fade-in zoom-in duration-150 text-left font-sans">
            <div className="bg-gradient-to-r from-zinc-900 to-zinc-850 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <AlertTriangle className="h-5 w-5 text-amber-500 animate-pulse" />
                <div>
                  <h4 className="font-extrabold text-xs uppercase tracking-wider">Pemberitahuan Regulasi BKD</h4>
                  <p className="text-[10px] text-zinc-300 font-medium font-semibold">Penyesuaian Jenjang Pengusulan Pertama Kali</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowBelumNoticeModal(false)}
                className="text-white/80 hover:text-white font-bold text-xs p-1.5 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-4 bg-amber-50/80 border-2 border-amber-200 text-amber-950 rounded-xl leading-relaxed text-xs space-y-1.5">
                <span className="font-extrabold text-[13px] block text-amber-900">⚠️ PERUBAHAN JENJANG OTOMATIS: 10 TAHUN</span>
                <p className="font-bold text-zinc-750 leading-relaxed text-[11.5px]">
                  Masa kerja Anda saat ini adalah <strong className="text-zinc-900 underline">{calculatedMasaKerjaStr}</strong>.
                </p>
                <p className="font-semibold text-zinc-650 leading-relaxed text-[11px]">
                  Berdasarkan regulasi resmi dari Badan Kepegawaian Daerah (BKD) Kota Jambi, pengusulan tanda kehormatan Satyalancana Karya Satya <strong>WAJIB berjenjang dan tidak dapat melompati tingkatan sebelumnya</strong>.
                </p>
              </div>

              <div className="space-y-3 font-semibold text-zinc-650 text-xs leading-relaxed">
                <p>
                  Sebab itu, karena Anda memilih <strong className="text-zinc-900">Belum</strong> memiliki penghargaan SLKS (Pengusulan pertama kali), maka sistem menetapkan usulan Anda secara otomatis untuk kategori:
                </p>
                <div className="flex items-center space-x-2 px-3 py-2.5 bg-blue-50 border border-blue-200 text-blue-900 rounded-lg font-extrabold text-xs">
                  <span>🎖️ TARGET USULAN:</span>
                  <span className="font-black text-blue-950 text-[12px]">Satyalancana Karya Satya 10 Tahun (Perunggu)</span>
                </div>
                <p className="text-[11px] text-zinc-500 font-medium">
                  Apabila Anda sebenarnya sudah mempunyai piagam SLKS 10 Tahun / 20 Tahun, silakan ubah pilihan Anda kembali menjadi <strong className="text-blue-600 font-semibold underline">Ya (Sudah)</strong> dan isikan nomor beserta tanggal SK piagam tersebut agar dapat mengajukan jenjang berikutnya.
                </p>
              </div>
            </div>

            <div className="p-4 bg-zinc-50 flex justify-end gap-3 border-t border-zinc-150">
              <button
                type="button"
                onClick={() => setShowBelumNoticeModal(false)}
                className="px-5 py-2 bg-zinc-950 hover:bg-zinc-800 text-white rounded-xl text-xs font-black tracking-wider uppercase transition-all shadow-md cursor-pointer"
              >
                Saya Mengerti & Setuju
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 2: INTERACTIVE MOUNT FILE PREVIEWER --- */}
      <DocumentPreviewModal 
        previewFile={previewFile ? { ...previewFile, nip: user.nip, userName: user.nama, userPerangkatDaerah: user.perangkatDaerah } : null}
        onClose={() => setPreviewFile(null)}
      />

      {/* --- MODAL 3: PERIODE LAYANAN DETAIL EXPLANATION --- */}
      {showPeriodModal && (
        <div className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh] border border-zinc-200 animate-in fade-in zoom-in duration-150">
            <div className="bg-gradient-to-r from-blue-700 to-indigo-800 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <Calendar className="h-5 w-5 text-blue-250 animate-pulse" />
                <div>
                  <h4 className="font-bold text-sm">Informasi & Panduan Periode Usulan</h4>
                  <p className="text-[10px] text-blue-100 font-medium">Sistem Integrasi Penilaian Satyalancana Karya Satya Kota Jambi</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowPeriodModal(false)}
                className="text-white/80 hover:text-white font-bold text-xs p-1.5 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                title="Tutup Modal"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-4 text-left">
              <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100 space-y-2">
                <div className="text-[10px] font-bold text-blue-800 uppercase tracking-wider">Periode Aktif Saat Ini</div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-zinc-900">
                    {systemSettings?.activePeriode || 'Periode I'} ({systemSettings?.activeYear || '2026'})
                  </span>
                  {systemSettings?.isClosed ? (
                    <span className="px-2 py-0.5 bg-red-100 text-red-700 text-[9px] font-bold rounded-md border border-red-200">
                      Pendaftaran Ditutup
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[9px] font-bold rounded-md border border-emerald-255 animate-pulse">
                      Pendaftaran Dibuka
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-650 leading-relaxed">
                  Semua berkas kelengkapan yang Anda unggah dan perbaiki di portal pada saat ini akan secara otomatis terdaftar dan dikirim untuk pengusulan administrasi pada **{systemSettings?.activePeriode || 'Periode I'} Tahun {systemSettings?.activeYear || '2026'}**.
                </p>
              </div>

              <div className="space-y-3">
                <h5 className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Siklus 2 Periode Usul Tahun Berjalan</h5>
                
                <div className="grid grid-cols-1 gap-3">
                  {/* Period 1 detail */}
                  <div className={`p-4 rounded-xl border flex gap-3.5 transition-all ${
                    (systemSettings?.activePeriode || 'Periode I') === 'Periode I'
                      ? 'bg-blue-50/40 border-blue-350 shadow-8xs'
                      : 'bg-zinc-50/50 border-zinc-200'
                  }`}>
                    <div className="h-6 w-6 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 shadow-sm">
                      I
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-xs text-zinc-900 leading-tight">Periode I</span>
                        {(systemSettings?.activePeriode || 'Periode I') === 'Periode I' && (
                          <span className="text-[8px] bg-blue-600 text-white font-bold px-1.5 py-0.5 rounded uppercase">Berjalan</span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-550 leading-relaxed whitespace-pre-wrap font-medium">
                        {systemSettings?.periodGuidelinesI || 'Dibuka rutin pada Maret s.d Mei setiap tahunnya. Diperuntukkan bagi penganugerahan penghargaan bertepatan dengan upacara Peringatan Hari Proklamasi Kemerdekaan Republik Indonesia (17 Agustus) mendatang.'}
                      </p>
                    </div>
                  </div>

                  {/* Period 2 detail */}
                  <div className={`p-4 rounded-xl border flex gap-3.5 transition-all ${
                    (systemSettings?.activePeriode || 'Periode I') === 'Periode II'
                      ? 'bg-blue-50/40 border-blue-350 shadow-8xs'
                      : 'bg-zinc-50/50 border-zinc-200'
                  }`}>
                    <div className="h-6 w-6 rounded-full bg-orange-500 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 shadow-sm">
                      II
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-xs text-zinc-900 leading-tight">Periode II</span>
                        {(systemSettings?.activePeriode || 'Periode I') === 'Periode II' && (
                          <span className="text-[8px] bg-orange-500 text-white font-bold px-1.5 py-0.5 rounded uppercase font-sans">Berjalan</span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-550 leading-relaxed whitespace-pre-wrap font-medium">
                        {systemSettings?.periodGuidelinesII || 'Dibuka rutin pada Agustus s.d Oktober setiap tahunnya. Diperuntukkan bagi penganugerahan penghargaan bertepatan dengan upacara Hari Bela Negara / Hari KORPRI / Hari Amal Bakti Departemen/Instansi di awal/akhir tahun berikutnya.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-zinc-550 bg-zinc-50 p-3.5 rounded-lg border border-zinc-150 leading-relaxed whitespace-pre-wrap">
                <span className="font-bold text-zinc-700 block mb-0.5">💡 Catatan Penting untuk PNS Pengusul:</span>
                {systemSettings?.periodNotes || 'Masa kerja dihitung secara tepat bersumber pada tanggal SK CPNS atau SK Pangkat Terakhir ditarik maju hingga hari penganugerahan. Harap lengkapi semua dokumen sebelum batas waktu penutupan sistem berlalu.'}
              </div>
            </div>

            <div className="p-4 bg-zinc-50 border-t border-zinc-150 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPeriodModal(false)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-850 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
              >
                Paham & Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
