import React, { useState } from 'react';
import { 
  Users, FileText, CheckCircle2, Clock, AlertTriangle, Search, Filter, 
  Building2, Eye, RefreshCw, Check, X, MessageSquare, Phone, LogOut, ChartNoAxesColumn,
  Activity, ArrowDownWideNarrow, Trash2, Calendar, CircleUser, FileCheck, ShieldAlert,
  Settings, Lock, Clock3, Pencil, UserPlus, Upload, FolderArchive, Combine, Printer,
  Download, ListChecks, Layers, CheckSquare, Square, Award, ShieldCheck, ShieldCheck as ShieldCheckIcon,
  Menu, ChevronDown, ChevronUp, Minus, Plus
} from 'lucide-react';
import { UserAccount, Submission, DocumentStatus, SystemSettings, AnnouncementItem, ReleasedFile } from '../types';
import { DOCUMENT_MAPPING } from '../data';
import { OPD_LIST } from '../opdData';
import { uploadDocumentFile } from '../supabaseClient';
import DocumentPreviewModal, { PdfCanvasViewer } from './DocumentPreviewModal';
import { compileAndMergePortfolio, compileAlternativeZip } from '../utils/pdfMerger';
import { formatNameWithDegrees } from '../utils/nameFormatter';

export function getSubmissionCategory(sub: Submission, activeYear: string = '2026') {
  const cpnsYearStr = sub.nip.length === 18 ? sub.nip.substring(8, 12) : null;
  const cpnsYear = cpnsYearStr ? parseInt(cpnsYearStr, 10) : null;
  const years = cpnsYear ? (parseInt(sub.tahun || activeYear, 10) - cpnsYear) : 0;

  // Check if admin override exists
  const overrideUrl = sub.documents?.['_adminOverrideCategory']?.fileUrl;

  let finalTarget: 'Emas' | 'Perak' | 'Perunggu' = 'Perunggu';
  if (overrideUrl && overrideUrl !== 'default') {
    if (overrideUrl === '30') finalTarget = 'Emas';
    if (overrideUrl === '20') finalTarget = 'Perak';
    if (overrideUrl === '10') finalTarget = 'Perunggu';
  } else {
    finalTarget = !sub.hasSlks ? 'Perunggu' : years >= 30 ? 'Emas' : years >= 20 ? 'Perak' : 'Perunggu';
  }

  const lClassName = finalTarget === 'Emas' ? 'Emas (30 Th)' : finalTarget === 'Perak' ? 'Perak (20 Th)' : 'Perunggu (10 Th)';

  let kategoriBadge = (
    <span className="px-2 py-0.5 rounded text-[10px] bg-zinc-100 text-zinc-500 font-bold border border-zinc-200/50">
      Disertifikasi ({years} th)
    </span>
  );

  const isOverridden = overrideUrl && overrideUrl !== 'default';

  if (finalTarget === 'Perunggu') {
    kategoriBadge = (
      <span className={`px-2 py-0.5 rounded text-[10px] bg-amber-100 text-amber-950 font-bold border border-amber-250 flex items-center w-fit space-x-1 ${isOverridden ? 'ring-2 ring-blue-500' : ''}`} title={isOverridden ? "Jenjang ditetapkan manual oleh Admin" : "Lencana 10 Tahun (Perunggu)"}>
        <span className="h-1.5 w-1.5 rounded-full bg-amber-600 animate-pulse" />
        <span>X Tahun (Perunggu) {isOverridden ? '⭐' : ''}</span>
      </span>
    );
  } else if (finalTarget === 'Perak') {
    kategoriBadge = (
      <span className={`px-2 py-0.5 rounded text-[10px] bg-zinc-100 text-zinc-950 font-bold border border-zinc-250 flex items-center w-fit space-x-1 ${isOverridden ? 'ring-2 ring-blue-500' : ''}`} title={isOverridden ? "Jenjang ditetapkan manual oleh Admin" : "Lencana 20 Tahun (Perak)"}>
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-500 animate-pulse" />
        <span>XX Tahun (Perak) {isOverridden ? '⭐' : ''}</span>
      </span>
    );
  } else if (finalTarget === 'Emas') {
    kategoriBadge = (
      <span className={`px-2 py-0.5 rounded text-[10px] bg-yellow-105 text-yellow-950 font-bold border border-yellow-250 flex items-center w-fit space-x-1 ${isOverridden ? 'ring-2 ring-blue-500' : ''}`} title={isOverridden ? "Jenjang ditetapkan manual oleh Admin" : "Lencana 30 Tahun (Emas)"}>
        <span className="h-1.5 w-1.5 rounded-full bg-yellow-600 animate-pulse" />
        <span>XXX Tahun (Emas) {isOverridden ? '⭐' : ''}</span>
      </span>
    );
  }

  return { classTarget: finalTarget, lClassName, years, kategoriBadge, isOverridden };
}

interface SuperadminDashboardProps {
  accounts: UserAccount[];
  submissions: Submission[];
  onUpdateStatus: (nip: string, status: DocumentStatus, notes?: string, updatedDocs?: Submission['documents']) => void;
  onLogout: () => void;
  onDeleteSubmission: (nip: string) => void; // allow admin to clean up the simulation if wanted
  systemSettings: SystemSettings;
  onUpdateSettings: (settings: SystemSettings) => void;
  onSaveAccount?: (account: UserAccount) => Promise<void>;
  onDeleteAccount?: (nip: string) => Promise<void>;
  onWipeAllData?: () => Promise<{ success: boolean; message: string }>;
  onChangeNip?: (oldNip: string, newNip: string) => Promise<boolean>;
  onUpdateSubmissionFull?: (nip: string, fields: Partial<Submission>) => Promise<void> | void;
}

export default function SuperadminDashboard({
  accounts,
  submissions,
  onUpdateStatus,
  onLogout,
  onDeleteSubmission,
  systemSettings,
  onUpdateSettings,
  onSaveAccount,
  onDeleteAccount,
  onWipeAllData,
  onChangeNip,
  onUpdateSubmissionFull,
}: SuperadminDashboardProps) {
  // Filters and queries
  const [activeTab, setActiveTab] = useState<'submissions' | 'accounts' | 'rekapitulasi' | 'settings' | 'bundling'>('submissions');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isBundlingPanelMinimized, setIsBundlingPanelMinimized] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOpd, setSelectedOpd] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [selectedYearFilter, setSelectedYearFilter] = useState<string>('All');
  const [selectedPeriodFilter, setSelectedPeriodFilter] = useState<string>('All');

  // System Settings local state
  const [isSystemClosed, setIsSystemClosed] = useState(systemSettings?.isClosed || false);
  const [closedStartDate, setClosedStartDate] = useState(systemSettings?.closedStartDate || '');
  const [closedEndDate, setClosedEndDate] = useState(systemSettings?.closedEndDate || '');
  const [announcementText, setAnnouncementText] = useState(systemSettings?.announcement || '');
  const [announcementTitleText, setAnnouncementTitleText] = useState(systemSettings?.announcementTitle || 'MAKLUMAT PENTING: SISTEM DITUTUP SEMENTARA');
  const [activePeriodeState, setActivePeriodeState] = useState<'Periode I' | 'Periode II'>(systemSettings?.activePeriode || 'Periode I');
  const [activeYearState, setActiveYearState] = useState<string>(systemSettings?.activeYear || '2026');
  const [periodGuidelinesIState, setPeriodGuidelinesIState] = useState<string>(systemSettings?.periodGuidelinesI || '');
  const [periodGuidelinesIIState, setPeriodGuidelinesIIState] = useState<string>(systemSettings?.periodGuidelinesII || '');
  const [periodNotesState, setPeriodNotesState] = useState<string>(systemSettings?.periodNotes || '');
  const [availableYearsState, setAvailableYearsState] = useState<string[]>(systemSettings?.availableYears || ['2024', '2025', '2026', '2027']);
  const [newYearInput, setNewYearInput] = useState('');
  const [resolvingNip, setResolvingNip] = useState<string | null>(null);



  // States for announcements and outcomes uploads (Kemendagri)
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnContent, setNewAnnContent] = useState('');
  const [newAnnCategory, setNewAnnCategory] = useState<'URGENT' | 'PENGUMUMAN' | 'INFORMASI'>('PENGUMUMAN');
  const [newAnnAttachmentName, setNewAnnAttachmentName] = useState('');
  const [newAnnAttachmentUrl, setNewAnnAttachmentUrl] = useState('');
  const [isUploadingAnnAttachment, setIsUploadingAnnAttachment] = useState(false);
  const [newFileTitle, setNewFileTitle] = useState('');
  const [isUploadingOutcomes, setIsUploadingOutcomes] = useState(false);

  const handleResolveRequest = async (nip: string, sendToWa: boolean = false) => {
    try {
      setResolvingNip(nip);
      const account = accounts.find((a) => a.nip === nip);
      if (!account) {
        alert("Akun pegawai dengan NIP " + nip + " tidak ditemukan!");
        return;
      }

      const tempPass = "Satyalancana123";

      if (onSaveAccount) {
        await onSaveAccount({
          ...account,
          passwordHash: tempPass,
        });
      }

      const currentRequests = systemSettings?.forgotRequests || [];
      const updatedRequests = currentRequests.map((req) => {
        if (req.nip === nip && req.status === 'pending') {
          return { ...req, status: 'resolved' as const };
        }
        return req;
      });

      const updatedSettings: SystemSettings = {
        ...systemSettings,
        forgotRequests: updatedRequests,
      };

      onUpdateSettings(updatedSettings);

      if (sendToWa) {
        let phoneClean = (account.whatsapp || '').replace(/\D/g, '');
        if (phoneClean.startsWith('0')) {
          phoneClean = '62' + phoneClean.substring(1);
        } else if (phoneClean.startsWith('8')) {
          phoneClean = '62' + phoneClean;
        }

        const message = `Halo Bapak/Ibu *${account.nama}* (NIP. *${account.nip}*),\n\nPermintaan reset kata sandi Anda untuk portal Satyalancana Karya Satya BKPSDMD Kota Jambi telah disetujui.\n\nSilakan gunakan kata sandi baru Anda: *${tempPass}*\n\nSilakan login kembali dan ubah kata sandi Anda melalui menu Profil demi faktor keamanan akun Anda.\n\nTerima kasih.\n\n- BKPSDMD Kota Jambi`;

        const waUrl = `https://api.whatsapp.com/send?phone=${phoneClean || '0'}&text=${encodeURIComponent(message)}`;
        window.open(waUrl, '_blank');
      }
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan saat memproses permintaan.");
    } finally {
      setResolvingNip(null);
    }
  };

  // Track the last synced systemSettings prop to prevent overwriting active user edits
  const lastSyncedSettings = React.useRef<SystemSettings | null>(null);

  // Bundling / Merging State Variables
  const [selectedSubmissionsForBundling, setSelectedSubmissionsForBundling] = useState<string[]>([]);
  const [includeCover, setIncludeCover] = useState(true);
  const [includeIndex, setIncludeIndex] = useState(true);
  const [selectedDocTypesBundle, setSelectedDocTypesBundle] = useState<{ [key: string]: boolean }>({
    drh: true,
    skCpns: true,
    skPangkat: true,
    skJabatan: true,
    slks: true,
    suratDisiplin: true,
    suratPengantar: true,
  });
  const [isBundlingGenerated, setIsBundlingGenerated] = useState(false);
  const [activeBundlePreviewTab, setActiveBundlePreviewTab] = useState<'cover' | 'index' | 'documents'>('cover');
  const [selectedPreviewDocNip, setSelectedPreviewDocNip] = useState<string | null>(null);
  const [selectedPreviewDocType, setSelectedPreviewDocType] = useState<string>('drh');

  // Compilation State for Bundling All Uploaded Documents
  const [isCompilingPdf, setIsCompilingPdf] = useState(false);
  const [pdfCompileProgress, setPdfCompileProgress] = useState('');

  const handleSaveBundleFile = async (format: 'pdf' | 'pdf_complete' | 'pdf_individual_only' | 'zip' = 'pdf_complete') => {
    const listSub = submissions.filter(s => selectedSubmissionsForBundling.includes(s.nip));
    if (listSub.length === 0) {
      triggerToast('Pilih setidaknya 1 pegawai untuk memulai penggabungan!', 'error');
      return;
    }

    setIsCompilingPdf(true);
    setPdfCompileProgress('Mempersiapkan penggabungan berkas asli...');

    try {
      if (format === 'pdf' || format === 'pdf_complete') {
        const bytes = await compileAndMergePortfolio(listSub, {
          title: `Bundel Portofolio Elektronik Satyalancana Kota Jambi`,
          period: selectedPeriodFilter === 'All' ? activePeriodeState : selectedPeriodFilter,
          year: selectedYearFilter === 'All' ? activeYearState : selectedYearFilter,
          includeCover: true,
          includeIndex: true,
          docTypesIncluded: selectedDocTypesBundle,
          onProgress: (status) => setPdfCompileProgress(status)
        });

        const blob = new Blob([bytes], { type: 'application/pdf' });
        const fn = `PORTFOLIO_BUKU_DIGITAL_KOTA_JAMBI_${listSub.length}_PNS.pdf`;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = fn;
        link.click();
        triggerToast('Buku Portofolio Digital Lengkap berhasil digabungkan ke dalam 1 berkas PDF!', 'success');
      } else if (format === 'pdf_individual_only') {
        for (let i = 0; i < listSub.length; i++) {
          const sub = listSub[i];
          setPdfCompileProgress(`Memproses Dokumen ${sub.nama} (${i + 1}/${listSub.length})...`);
          
          const bytes = await compileAndMergePortfolio([sub], {
            title: `Buku Portofolio Elektronik Satyalancana - ${sub.nama}`,
            period: selectedPeriodFilter === 'All' ? activePeriodeState : selectedPeriodFilter,
            year: selectedYearFilter === 'All' ? activeYearState : selectedYearFilter,
            includeCover: false,
            includeIndex: false,
            docTypesIncluded: selectedDocTypesBundle,
            onProgress: (status) => setPdfCompileProgress(`[${sub.nama}] ${status}`)
          });

          const blob = new Blob([bytes], { type: 'application/pdf' });
          const formattedName = formatNameWithDegrees(sub.nama);
          const fn = formattedName.endsWith('.') ? `${formattedName}pdf` : `${formattedName}.pdf`;
          
          const link = document.createElement('a');
          link.href = URL.createObjectURL(blob);
          link.download = fn;
          link.click();
          
          // Delay to ensure multiple browser downloads can start cleanly without being blocked
          await new Promise(resolve => setTimeout(resolve, 600));
        }
        triggerToast(`Arsip Berkas Dokumen Individu Saja berhasil disimpan!`, 'success');
      } else {
        const blob = await compileAlternativeZip(listSub, selectedDocTypesBundle, (status) => setPdfCompileProgress(status));
        const fn = `PORTFOLIO_ARSIP_ASLI_${listSub.length}_PNS.zip`;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = fn;
        link.click();
        triggerToast('Arsip file asli berhasil dikemas dalam format ZIP!', 'success');
      }
    } catch (err: any) {
      console.error('Pdf compile error:', err);
      triggerToast(`Gagal: ${err.message || 'Sistem gagal menyatukan berkas asli.'}`, 'error');
    } finally {
      setIsCompilingPdf(false);
      setPdfCompileProgress('');
    }
  };

  // CRUD Pegawai State Variable additions & Form Inputs
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [selectedAccount, setSelectedAccount] = useState<UserAccount | null>(null);

  const [formNip, setFormNip] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formPerangkatDaerah, setFormPerangkatDaerah] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formFotoUrl, setFormFotoUrl] = useState('');
  const [formFotoFile, setFormFotoFile] = useState<File | null>(null);
  const [isUploadingFoto, setIsUploadingFoto] = useState(false);
  const [formRole, setFormRole] = useState<'pegawai' | 'petugas'>('pegawai');

  const resetAccountForm = () => {
    setFormNip('');
    setFormNama('');
    setFormEmail('');
    setFormWhatsapp('');
    setFormPerangkatDaerah('');
    setFormPassword('');
    setFormFotoUrl('');
    setFormFotoFile(null);
    setIsUploadingFoto(false);
    setSelectedAccount(null);
    setFormRole('pegawai');
  };

  const handleEditAccountClick = (acc: UserAccount) => {
    setModalMode('edit');
    setSelectedAccount(acc);
    setFormNip(acc.nip);
    setFormNama(acc.nama);
    setFormEmail(acc.email || '');
    setFormWhatsapp(acc.whatsapp || '');
    setFormPerangkatDaerah(acc.perangkatDaerah);
    setFormPassword(acc.passwordHash || '123');
    setFormFotoUrl(acc.fotoUrl || '');
    setFormRole(acc.role || 'pegawai');
    setShowAccountModal(true);
  };

  const handleSaveAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNip || !formNama || !formPerangkatDaerah) {
      triggerToast('Mohon lengkapi NIP, nama lengkap, dan unit perangkat daerah!', 'error');
      return;
    }

    if (modalMode === 'add' && accounts.some(a => a.nip === formNip)) {
      triggerToast(`Pegawai dengan NIP '${formNip}' sudah ada di database!`, 'error');
      return;
    }

    let finalFoto = formFotoUrl;
    if (formFotoFile) {
      setIsUploadingFoto(true);
      try {
        finalFoto = await uploadDocumentFile(formNip, 'profile', formFotoFile);
        setFormFotoUrl(finalFoto);
      } catch (err) {
        console.warn('Gagal mengunggah foto profil:', err);
        triggerToast('Gagal mengunggah foto profil!', 'error');
      } finally {
        setIsUploadingFoto(false);
      }
    }

    const updatedAcc: UserAccount = {
      nip: formNip,
      nama: formNama,
      email: formEmail,
      whatsapp: formWhatsapp,
      perangkatDaerah: formPerangkatDaerah,
      passwordHash: formPassword || '123',
      fotoUrl: finalFoto || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=256',
      registeredAt: modalMode === 'edit' && selectedAccount ? selectedAccount.registeredAt : new Date().toISOString(),
      role: formRole
    };

    if (modalMode === 'edit' && selectedAccount && selectedAccount.nip !== formNip) {
      if (onChangeNip) {
        try {
          await onChangeNip(selectedAccount.nip, formNip);
        } catch (err: any) {
          triggerToast(err.message || 'Gagal mengubah NIP pegawai!', 'error');
          return;
        }
      }
    }

    if (onSaveAccount) {
      await onSaveAccount(updatedAcc);
      triggerToast(modalMode === 'add' ? 'Registrasi pegawai baru sukses!' : 'Informasi pegawai berhasil disimpan!', 'success');
      setShowAccountModal(false);
      resetAccountForm();
    }
  };

  // Sync with prop updates safely without overwriting unsaved user keystrokes
  React.useEffect(() => {
    if (systemSettings) {
      const hasChanged = !lastSyncedSettings.current || 
        lastSyncedSettings.current.isClosed !== systemSettings.isClosed ||
        lastSyncedSettings.current.closedStartDate !== systemSettings.closedStartDate ||
        lastSyncedSettings.current.closedEndDate !== systemSettings.closedEndDate ||
        lastSyncedSettings.current.announcement !== systemSettings.announcement ||
        lastSyncedSettings.current.announcementTitle !== systemSettings.announcementTitle ||
        lastSyncedSettings.current.activePeriode !== systemSettings.activePeriode ||
        lastSyncedSettings.current.activeYear !== systemSettings.activeYear ||
        lastSyncedSettings.current.periodGuidelinesI !== systemSettings.periodGuidelinesI ||
        lastSyncedSettings.current.periodGuidelinesII !== systemSettings.periodGuidelinesII ||
        lastSyncedSettings.current.periodNotes !== systemSettings.periodNotes ||
        JSON.stringify(lastSyncedSettings.current.availableYears) !== JSON.stringify(systemSettings.availableYears);

      if (hasChanged) {
        setIsSystemClosed(systemSettings.isClosed);
        setClosedStartDate(systemSettings.closedStartDate || '');
        setClosedEndDate(systemSettings.closedEndDate || '');
        setAnnouncementText(systemSettings.announcement || '');
        setAnnouncementTitleText(systemSettings.announcementTitle || 'MAKLUMAT PENTING: SISTEM DITUTUP SEMENTARA');
        setActivePeriodeState(systemSettings.activePeriode || 'Periode I');
        setActiveYearState(systemSettings.activeYear || '2026');
        setPeriodGuidelinesIState(systemSettings.periodGuidelinesI || '');
        setPeriodGuidelinesIIState(systemSettings.periodGuidelinesII || '');
        setPeriodNotesState(systemSettings.periodNotes || '');
        if (systemSettings.availableYears && systemSettings.availableYears.length > 0) {
          setAvailableYearsState(systemSettings.availableYears);
        }
        lastSyncedSettings.current = { ...systemSettings };
      }
    }
  }, [systemSettings]);

  const handleSaveSettings = () => {
    onUpdateSettings({
      ...systemSettings,
      isClosed: isSystemClosed,
      closedStartDate: '',
      closedEndDate: '',
      announcement: announcementText || 'Sistem Ditutup Sementara. Batas pengiriman usulan berkas administrasi Satyalancana Karya Satya telah berakhir untuk periode ini. Silakan hubungi admin BKPSDMD jika ada pertanyaan.',
      announcementTitle: announcementTitleText || 'MAKLUMAT PENTING: SISTEM DITUTUP SEMENTARA',
      activePeriode: activePeriodeState,
      activeYear: activeYearState,
      periodGuidelinesI: periodGuidelinesIState,
      periodGuidelinesII: periodGuidelinesIIState,
      periodNotes: periodNotesState,
      availableYears: availableYearsState
    });

    triggerToast('Konfigurasi penutupan sistem berhasil disimpan dan diterapkan!', 'success');
  };

  const handleAddAnnouncement = () => {
    if (!newAnnTitle || !newAnnContent) {
      triggerToast('Mohon isi Judul dan Konten pengumuman!', 'error');
      return;
    }
    const newAnn: AnnouncementItem = {
      id: 'ann_' + Date.now(),
      title: newAnnTitle,
      content: newAnnContent,
      category: newAnnCategory,
      createdAt: new Date().toISOString(),
      ...(newAnnAttachmentName ? { attachmentName: newAnnAttachmentName, attachmentUrl: newAnnAttachmentUrl } : {})
    };
    const currentAnnouncements = systemSettings?.announcements || [];
    onUpdateSettings({
      ...systemSettings,
      announcements: [newAnn, ...currentAnnouncements]
    });
    setNewAnnTitle('');
    setNewAnnContent('');
    setNewAnnAttachmentName('');
    setNewAnnAttachmentUrl('');
    triggerToast('Pengumuman resmi berhasil diterbangkan!', 'success');
  };

  const handleUploadAnnAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingAnnAttachment(true);
    const reader = new FileReader();
    reader.onload = () => {
      const base64Url = reader.result as string;
      setNewAnnAttachmentName(file.name);
      setNewAnnAttachmentUrl(base64Url);
      setIsUploadingAnnAttachment(false);
      triggerToast('Berkas lampiran pengumuman berhasil terbaca!', 'success');
    };
    reader.onerror = () => {
      setIsUploadingAnnAttachment(false);
      triggerToast('Gagal membaca berkas lampiran!', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAnnAttachment = () => {
    setNewAnnAttachmentName('');
    setNewAnnAttachmentUrl('');
  };

  const handleDeleteAnnouncement = (id: string) => {
    const currentAnnouncements = systemSettings?.announcements || [];
    onUpdateSettings({
      ...systemSettings,
      announcements: currentAnnouncements.filter(ann => ann.id !== id)
    });
    triggerToast('Pengumuman berhasil dihapus!', 'success');
  };

  const getFilteredHandovers = () => {
    return submissions
      .filter(s => s.status === 'Disetujui')
      .filter(s => {
        const matchesSearch = s.nama.toLowerCase().includes(searchQuery.toLowerCase()) || s.nip.includes(searchQuery);
        const matchesOpd = selectedOpd === '' ? true : s.perangkatDaerah === selectedOpd;
        const matchesYear = selectedYearFilter === 'All' ? true : s.tahun === selectedYearFilter;
        const matchesPeriod = selectedPeriodFilter === 'All' ? true : s.periode === selectedPeriodFilter;
        return matchesSearch && matchesOpd && matchesYear && matchesPeriod;
      });
  };

  const handleExportHandoversToExcel = () => {
    const listToExport = getFilteredHandovers();
    if (listToExport.length === 0) {
      triggerToast('Tidak ada data yang cocok dengan filter aktif untuk diekspor!', 'error');
      return;
    }

    // CSV Header mapping according to Indonseia locale with Excel separators
    const headers = [
      'No', 
      'Nama PNS', 
      'NIP', 
      'Unit Perangkat Daerah', 
      'Tahun Usulan', 
      'Periode Usulan', 
      'Status Kemendagri', 
      'Status Serah Terima Fisik', 
      'Tanggal Serah Terima'
    ];
    
    // Formulate rows
    const csvRows = [headers.join(',')];

    listToExport.forEach((sub, idx) => {
      const row = [
        idx + 1,
        `"${sub.nama.replace(/"/g, '""')}"`,
        `'${sub.nip}`, // Keep NIP as text so Excel won't strip leading zeros
        `"${sub.perangkatDaerah.replace(/"/g, '""')}"`,
        sub.tahun || '2026',
        sub.periode || 'Periode I',
        sub.kemendagriStatus === 'Diterima' ? 'Diterima / Selesai' : 'Belum Keluar',
        sub.certificateCollected ? 'SUDAH DIAMBIL' : 'BELUM DIAMBIL',
        sub.certificateCollectedAt ? new Date(sub.certificateCollectedAt).toLocaleDateString('id-ID') : '-'
      ];
      csvRows.push(row.join(','));
    });

    const csvContent = "\uFEFF" + csvRows.join('\n'); // UTF-8 BOM
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Daftar_Pengambilan_Sertifikat_SLKS_${selectedYearFilter}_${selectedPeriodFilter}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Daftar status pencatatan serah terima berhasil diekspor!', 'success');
  };

  const handleUploadOutcomeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!newFileTitle) {
      triggerToast('Mohon isi Judul Berkas terlebih dahulu!', 'error');
      return;
    }

    setIsUploadingOutcomes(true);
    const reader = new FileReader();
    reader.onload = () => {
      const base64Url = reader.result as string;
      const newFile: ReleasedFile = {
        id: 'file_' + Date.now(),
        title: newFileTitle,
        fileName: file.name,
        fileUrl: base64Url,
        uploadedAt: new Date().toISOString()
      };
      
      const currentFiles = systemSettings?.releasedFiles || [];
      onUpdateSettings({
        ...systemSettings,
        releasedFiles: [newFile, ...currentFiles]
      });

      setIsUploadingOutcomes(false);
      setNewFileTitle('');
      if (e.target) {
        e.target.value = ''; // Reset input file
      }
      triggerToast('Berkas nama penerima berhasil diunggah!', 'success');
    };
    reader.onerror = () => {
      setIsUploadingOutcomes(false);
      triggerToast('Gagal membaca file berkas!', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteOutcomeFile = (id: string) => {
    const currentFiles = systemSettings?.releasedFiles || [];
    onUpdateSettings({
      ...systemSettings,
      releasedFiles: currentFiles.filter(f => f.id !== id)
    });
    triggerToast('Berkas berhasil dihapus!', 'success');
  };

  const handleResetAllSystemData = () => {
    setConfirmDialog({
      isOpen: true,
      title: 'HAPUS BERSIH SELURUH DATA (DATABASE WIPE)',
      message: 'Apakah Anda yakin ingin menghapus SELURUH data pegawai, catatan usulan, serta file/dokumen scan di server? Tindakan ini bersifat absolut dan data tidak akan bisa dikembalikan.',
      onConfirm: async () => {
        setConfirmDialog(null);
        if (onWipeAllData) {
          try {
            const res = await onWipeAllData();
            if (res.success) {
              triggerToast(res.message || 'Seluruh database berhasil dibersihkan!', 'success');
            } else {
              triggerToast(res.message || 'Terjadi kendala saat menghapus data di server.', 'error');
            }
          } catch (err: any) {
            triggerToast('Gagal memproses pembersihan data: ' + err.message, 'error');
          }
        } else {
          triggerToast('Konektor pembersihan data belum terpasang.', 'error');
        }
      }
    });
  };

  // Active reviewing details modal
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [showRevisionInput, setShowRevisionInput] = useState(false);

  // File Preview Modal
  const [previewFile, setPreviewFile] = useState<{ id?: string; label: string; name: string; url: string } | null>(null);

  // Toast Notification state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Custom Confirm Dialog Modal state
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const triggerToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  };

  // Toast auto-dismiss duration
  React.useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Stats Counters
  const totalRegistered = accounts.length;
  const submissionsCount = submissions.length;
  
  const stats = {
    menunggu: submissions.filter(s => s.status === 'Menunggu Verifikasi').length,
    proses: submissions.filter(s => s.status === 'Diproses').length,
    revisi: submissions.filter(s => s.status === 'Perlu Revisi').length,
    disetujui: submissions.filter(s => s.status === 'Disetujui').length,
  };

  const activeReviewUser = selectedSubmission 
    ? accounts.find(acc => acc.nip === selectedSubmission.nip) 
    : null;

  // Filter accounts/submissions
  const filteredSubmissions = submissions.filter((sub) => {
    const matchesSearch = 
      sub.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
      sub.nip.includes(searchQuery);
    
    const matchesOpd = selectedOpd === '' || sub.perangkatDaerah === selectedOpd;
    const matchesStatus = selectedStatus === 'All' || sub.status === selectedStatus;

    const subYear = sub.tahun || '2026';
    const subPeriod = sub.periode || 'Periode I';
    const matchesYear = selectedYearFilter === 'All' || subYear === selectedYearFilter;
    const matchesPeriod = selectedPeriodFilter === 'All' || subPeriod === selectedPeriodFilter;

    return matchesSearch && matchesOpd && matchesStatus && matchesYear && matchesPeriod;
  });

  const filteredAccounts = accounts.filter((acc) => {
    const matchesSearch = 
      acc.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
      acc.nip.includes(searchQuery) ||
      acc.email.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesOpd = selectedOpd === '' || acc.perangkatDaerah === selectedOpd;

    return matchesSearch && matchesOpd;
  });

  const approvedSubmissions = submissions.filter(s => s.status === 'Disetujui');
  const filteredApproved = approvedSubmissions.filter((sub) => {
    const matchesSearch = 
      sub.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
      sub.nip.includes(searchQuery);
    
    const matchesOpd = selectedOpd === '' || sub.perangkatDaerah === selectedOpd;

    const subYear = sub.tahun || '2026';
    const subPeriod = sub.periode || 'Periode I';
    const matchesYear = selectedYearFilter === 'All' || subYear === selectedYearFilter;
    const matchesPeriod = selectedPeriodFilter === 'All' || subPeriod === selectedPeriodFilter;

    return matchesSearch && matchesOpd && matchesYear && matchesPeriod;
  });

  const toggleSelectSubmission = (nip: string) => {
    setSelectedSubmissionsForBundling(prev => 
      prev.includes(nip) ? prev.filter(x => x !== nip) : [...prev, nip]
    );
  };

  const toggleSelectAllVisible = (visibleNips: string[]) => {
    const allSelected = visibleNips.every(nip => selectedSubmissionsForBundling.includes(nip));
    if (allSelected) {
      setSelectedSubmissionsForBundling(prev => prev.filter(nip => !visibleNips.includes(nip)));
    } else {
      setSelectedSubmissionsForBundling(prev => {
        const newSelections = [...prev];
        visibleNips.forEach(nip => {
          if (!newSelections.includes(nip)) {
            newSelections.push(nip);
          }
        });
        return newSelections;
      });
    }
  };

  // Extract unique OPDs for the filter dropdown
  const uniqueOpds = Array.from(new Set(accounts.map((acc) => acc.perangkatDaerah)));

  const handleUpdateStatusAction = (status: DocumentStatus) => {
    if (!selectedSubmission) return;
    
    if (status === 'Perlu Revisi' && !revisionNotes.trim()) {
      triggerToast('Mohon masukkan catatan revisi / instruksi perbaikan dokumen terlebih dahulu!', 'error');
      return;
    }

    let finalDocs = selectedSubmission.documents;
    if (status === 'Disetujui') {
      const clearedDocs = { ...selectedSubmission.documents };
      Object.keys(clearedDocs).forEach(k => {
        if (clearedDocs[k]) {
          clearedDocs[k] = { ...clearedDocs[k], isRejected: false };
        }
      });
      finalDocs = clearedDocs;
    }

    onUpdateStatus(
      selectedSubmission.nip, 
      status, 
      status === 'Perlu Revisi' ? revisionNotes : '',
      finalDocs
    );

    // Refresh selected submission state inside modal
    setSelectedSubmission({
      ...selectedSubmission,
      status,
      notes: status === 'Perlu Revisi' ? revisionNotes : undefined,
      documents: finalDocs
    });

    // Reset notes uploader state
    setRevisionNotes('');
    setShowRevisionInput(false);

    // Concrete user feedback notification actions
    if (status === 'Perlu Revisi') {
      triggerToast(`Catatan revisi untuk ${selectedSubmission.nama} telah berhasil disimpan dan dikirim ke pegawai!`, 'success');
      setSelectedSubmission(null); // Close modal on revision submission
    } else if (status === 'Disetujui') {
      triggerToast(`Usulan milik ${selectedSubmission.nama} telah disetujui untuk diteruskan ke BKPSDMD!`, 'success');
      setSelectedSubmission(null); // Close modal on approval
    } else if (status === 'Diproses') {
      triggerToast(`Status pengajuan milik ${selectedSubmission.nama} kini telah diubah ke "Sedang Diproses/Verifikasi".`, 'info');
    }
  };

  const handleSendRevisionToWhatsApp = () => {
    if (!selectedSubmission) return;
    if (!revisionNotes.trim()) {
      triggerToast('Mohon masukkan catatan revisi / instruksi perbaikan dokumen terlebih dahulu!', 'error');
      return;
    }

    const acc = accounts.find((a) => a.nip === selectedSubmission.nip);
    if (!acc || !acc.whatsapp) {
      triggerToast('Pegawai ini belum mengisi nomor WhatsApp di profil mereka!', 'error');
      return;
    }

    // Build WA Link
    let phoneClean = acc.whatsapp.replace(/\D/g, '');
    if (phoneClean.startsWith('0')) {
      phoneClean = '62' + phoneClean.slice(1);
    }

    const notesToSave = revisionNotes.trim();
    onUpdateStatus(selectedSubmission.nip, 'Perlu Revisi', notesToSave, selectedSubmission.documents);

    // Refresh selected submission state inside modal
    setSelectedSubmission({
      ...selectedSubmission,
      status: 'Perlu Revisi',
      notes: notesToSave
    });

    // Reset notes
    setRevisionNotes('');
    setShowRevisionInput(false);

    triggerToast(`Status diubah menjadi Perlu Revisi dan catatan siap dikirim via WhatsApp!`, 'success');

    const text = `Halo, saya Verifikator Penilai Satyalancana.\n\nAkun Anda: *${acc.nama}*\nNIP: *${acc.nip}*\n\nPengajuan Berkas Satyalancana Karya Satya Anda dapati *Perlu Revisi*.\n\n*Catatan Koreksi / Instruksi Perbaikan:* \n_"${notesToSave}"_\n\nMohon segera melengkapi kekurangan di atas dengan login kembali ke sistem pendaftaran. Terima kasih.`;
    const waUrl = `https://wa.me/${phoneClean}?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  // Find percentage for visual charts
  const totalStates = stats.menunggu + stats.proses + stats.revisi + stats.disetujui;
  const getPercentage = (count: number) => {
    if (totalStates === 0) return 0;
    return Math.round((count / totalStates) * 100);
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col lg:flex-row font-sans text-zinc-900">
      
      {/* Mobile Top Header */}
      <header className="lg:hidden glass-surface-dense border-b border-zinc-200 text-zinc-900 sticky top-0 z-30 shadow-xs px-4 py-3 flex items-center justify-between bg-white/85 backdrop-blur-md">
        <div className="flex items-center space-x-2.5">
          <div className="h-8 w-8 rounded bg-white p-1 flex items-center justify-center border border-zinc-200">
            <img src="/logo-bkd.png" alt="Logo" className="h-full w-auto object-contain" referrerPolicy="no-referrer" />
          </div>
          <div className="text-left">
            <h1 className="text-xs font-extrabold leading-tight">Portal SuperAdmin</h1>
            <p className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">Satyalancana BKPSDMD</p>
          </div>
        </div>
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-1.5 text-zinc-600 hover:text-indigo-600 hover:bg-zinc-100 rounded-lg transition-all cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* LEFT SIDEBAR */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-72 bg-zinc-950 text-zinc-100 flex flex-col border-r border-zinc-800 transition-transform duration-300 transform lg:translate-x-0 lg:static lg:h-screen shrink-0 ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        {/* Sidebar Header */}
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/40">
          <div className="flex items-center space-x-3 text-left">
            <div className="h-9 w-9 rounded-xl bg-white p-1.5 flex items-center justify-center border border-zinc-800 shadow-md">
              <img src="/logo-bkd.png" alt="Logo" className="h-full w-auto object-contain" referrerPolicy="no-referrer" />
            </div>
            <div>
              <h1 className="text-xs font-black tracking-tight text-white leading-tight uppercase">SuperAdmin</h1>
              <p className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">BKPSDMD Kota Jambi</p>
            </div>
          </div>
          <button
            onClick={() => setIsSidebarOpen(false)}
            className="lg:hidden p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sidebar Profile info */}
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/20 flex items-center space-x-3 text-left">
          <div className="relative shrink-0">
            <div className="h-9 w-9 rounded-lg bg-zinc-850 flex items-center justify-center text-white font-extrabold text-xs border border-zinc-700 shadow-inner">
              SA
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-zinc-950" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white truncate leading-tight">Admin Utama</p>
            <p className="text-[9px] text-emerald-400 font-semibold tracking-wider uppercase mt-0.5">● BKPSDMD Aktif</p>
          </div>
        </div>

        {/* Navigation Tab Links */}
        <nav className="flex-1 overflow-y-auto px-3.5 py-5 space-y-1.5 text-left">
          <div className="text-[9px] font-black text-zinc-500 uppercase tracking-widest px-3.5 mb-2.5">
            Menu Utama Aplikasi
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('submissions');
              setIsSidebarOpen(false);
            }}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all duration-150 cursor-pointer ${
              activeTab === 'submissions'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-650/30 font-extrabold'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <FileText className="h-4 w-4 shrink-0" />
              <span>Pengajuan Berkas</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === 'submissions' 
                ? 'bg-white text-zinc-950 font-black' 
                : 'bg-zinc-900 text-zinc-400'
            }`}>
              {submissions.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('accounts');
              setIsSidebarOpen(false);
            }}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all duration-150 cursor-pointer ${
              activeTab === 'accounts'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-650/30 font-extrabold'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <Users className="h-4 w-4 shrink-0" />
              <span>Pegawai & Petugas</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === 'accounts' 
                ? 'bg-white text-zinc-955 font-black' 
                : 'bg-zinc-900 text-zinc-400'
            }`}>
              {accounts.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('rekapitulasi');
              setIsSidebarOpen(false);
            }}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all duration-150 cursor-pointer ${
              activeTab === 'rekapitulasi'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-650/30 font-extrabold'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <ChartNoAxesColumn className="h-4 w-4 shrink-0" />
              <span>Rekap & Histori</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === 'rekapitulasi' 
                ? 'bg-white text-zinc-955 font-black' 
                : 'bg-zinc-900 text-zinc-400'
            }`}>
              {submissions.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('bundling');
              setIsSidebarOpen(false);
            }}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all duration-150 cursor-pointer ${
              activeTab === 'bundling'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-650/30 font-extrabold'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <FolderArchive className="h-4 w-4 shrink-0" />
              <span>Bundling Berkas</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === 'bundling' 
                ? 'bg-white text-zinc-955 font-black' 
                : 'bg-zinc-900 text-zinc-400'
            }`}>
              {submissions.filter(s => s.status === 'Disetujui').length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('kemendagri');
              setIsSidebarOpen(false);
            }}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all duration-155 cursor-pointer ${
              activeTab === 'kemendagri'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-650/30 font-extrabold'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <Award className="h-4 w-4 shrink-0" />
              <span>Hasil Kemendagri</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === 'kemendagri' 
                ? 'bg-white text-zinc-955 font-black' 
                : 'bg-zinc-900 text-zinc-400'
            }`}>
              {submissions.filter(s => s.kemendagriStatus === 'Diterima').length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('settings');
              setIsSidebarOpen(false);
            }}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all duration-155 cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-650/30 font-extrabold'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <Settings className="h-4 w-4 shrink-0" />
              <span>Pengaturan Sistem</span>
            </div>
            {systemSettings?.isClosed && (
              <span className="px-1.5 py-0.5 text-[8.5px] bg-red-650 text-white rounded font-bold uppercase tracking-wider animate-pulse">
                TUTUP
              </span>
            )}
          </button>
        </nav>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-zinc-850 bg-zinc-950/50">
          <div className="px-3 py-2 bg-zinc-900 rounded-xl space-y-0.5 mb-3.5 text-left">
            <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider">Periode Berjalan</p>
            <p className="text-xs font-black text-zinc-200">{systemSettings?.activeYear || '2026'} — {systemSettings?.activePeriode || 'Periode I'}</p>
          </div>
          <button
            onClick={onLogout}
            className="w-full px-4 py-2.5 bg-red-650/10 hover:bg-red-650/20 text-red-400 hover:text-red-300 rounded-xl border border-red-900/20 hover:border-red-900/50 text-xs font-bold inline-flex items-center justify-center space-x-2 transition-all cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0 text-red-550" />
            <span>Keluar Superadmin</span>
          </button>
        </div>
      </aside>

      {/* OVERLAY FOR MOBILE SIDEBAR */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-zinc-950/45 backdrop-blur-xs z-30 lg:hidden"
        />
      )}

      {/* RIGHT SIDE MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0 bg-zinc-50 lg:h-screen lg:overflow-y-auto">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto text-left">

        {/* PANEL KONTROL CEPAT: STATUS SISTEM & PERIODE USULAN */}
        <div id="quick-system-control-panel" className="bg-white border-2 border-zinc-200 rounded-2xl p-5 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-5 relative overflow-hidden transition-all hover:border-zinc-300">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-700" />
          
          <div className="flex-1 space-y-2 text-left sm:pl-1.5">
            <h3 className="text-xs font-bold uppercase text-zinc-500 tracking-wider flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-blue-700" />
              Kontrol Pendaftaran & Periode Usulan Utama
            </h3>
            <p className="text-[11px] text-zinc-500 max-w-2xl leading-relaxed">
              Tentukan status pembukaan sistem pendaftaran Satyalancana serta tentukan ke periode dan tahun berapa pengusulan berkas pegawai akan otomatis dipetakan sekarang.
            </p>
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4 shrink-0 sm:pl-1.5 xl:pl-0">
            {/* Status Sistem Toggle */}
            <div className="space-y-1 block text-left min-w-[210px]">
              <label className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider block">1. Status Akses Pegawai</label>
              <div className="inline-flex rounded-lg p-0.5 bg-zinc-100 border border-zinc-200 w-full">
                <button
                  type="button"
                  onClick={() => setIsSystemClosed(false)}
                  className={`flex-1 text-center py-1.5 px-3 rounded text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    !isSystemClosed 
                      ? 'bg-white text-emerald-700 border border-zinc-200 shadow-sm font-extrabold' 
                      : 'text-zinc-400 hover:text-zinc-650'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Sistem Dibuka
                </button>
                <button
                  type="button"
                  onClick={() => setIsSystemClosed(true)}
                  className={`flex-1 text-center py-1.5 px-3 rounded text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    isSystemClosed 
                      ? 'bg-white text-red-600 border border-zinc-200 shadow-sm font-extrabold' 
                      : 'text-zinc-400 hover:text-zinc-650'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  Sistem Ditutup
                </button>
              </div>
            </div>

            {/* Periode Dropdown */}
            <div className="space-y-1 block text-left min-w-[150px]">
              <label className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider block">2. Periode Usulan</label>
              <select
                value={activePeriodeState}
                onChange={(e) => setActivePeriodeState(e.target.value as 'Periode I' | 'Periode II')}
                className="w-full text-xs p-2 rounded-lg border border-zinc-250 bg-white font-bold text-zinc-850 shadow-inner focus:outline-none focus:ring-1 focus:ring-blue-600 transition-all cursor-pointer"
              >
                <option value="Periode I">Periode I</option>
                <option value="Periode II">Periode II</option>
              </select>
            </div>

            {/* Tahun Dropdown */}
            <div className="space-y-1 block text-left min-w-[100px]">
              <label className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider block">3. Tahun Usulan</label>
              <select
                value={activeYearState}
                onChange={(e) => setActiveYearState(e.target.value)}
                className="w-full text-xs p-2 rounded-lg border border-zinc-200 bg-white font-bold text-zinc-850 shadow-inner focus:outline-none focus:ring-1 focus:ring-blue-650 transition-all cursor-pointer"
              >
                {availableYearsState.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
                {!availableYearsState.includes(activeYearState) && (
                  <option value={activeYearState}>{activeYearState}</option>
                )}
              </select>
            </div>

            {/* Apply & Save button */}
            <div className="self-end pt-1 md:pt-0 w-full md:w-auto">
              <button
                type="button"
                onClick={handleSaveSettings}
                className="w-full md:w-auto px-5 py-2 hover:scale-[1.02] active:scale-95 duration-100 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-black shadow-md transition-all inline-flex items-center justify-center space-x-1.5 cursor-pointer border-t border-white/20"
              >
                <Check className="h-4 w-4" />
                <span>Simpan</span>
              </button>
            </div>
          </div>
        </div>

        {/* PENDING PASSWORD RESET NOTIFICATIONS TABLE */}
        {(() => {
          const pendingResetRequests = systemSettings?.forgotRequests?.filter(r => r.status === 'pending') || [];
          if (pendingResetRequests.length === 0) return null;
          
          return (
            <div className="bg-amber-50 rounded-2xl p-6 border-2 border-amber-300 shadow-lg space-y-4 animate-fade-in">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-amber-200 pb-3">
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-amber-500 text-white rounded-lg animate-bounce">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-amber-950 flex items-center space-x-2">
                      <span>Notifikasi Permintaan Reset Password ({pendingResetRequests.length})</span>
                      <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse" />
                    </h3>
                    <p className="text-xs text-amber-900 font-bold">
                      Terdapat pegawai yang mengajukan pemulihan akun. Silakan konfirmasi dan kirim password baru via WhatsApp.
                    </p>
                  </div>
                </div>
                <div className="text-xs bg-amber-100 text-amber-950 px-3 py-1 rounded-full font-black tracking-wide border border-amber-300 w-fit self-start md:self-auto">
                  BUTUH TINDAKAN ADMIN
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingResetRequests.map((req, idx) => {
                  const matchingAcc = accounts.find(a => a.nip === req.nip);
                  const isResolving = resolvingNip === req.nip;
                  const waNumber = req.whatsapp || matchingAcc?.whatsapp || '';
                  
                  return (
                    <div key={idx} className="bg-white/85 p-4 rounded-xl border border-amber-200 shadow-sm flex flex-col justify-between space-y-3 hover:shadow-md transition-all">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-black text-zinc-950 text-[13px]">{req.nama}</p>
                            <p className="text-[10px] font-bold text-zinc-500 font-mono tracking-wider mt-0.5">NIP: {req.nip}</p>
                          </div>
                          <span className="text-[9px] text-zinc-400 bg-zinc-100 font-black px-2 py-0.5 rounded border border-zinc-200">
                            {req.requestedAt ? new Date(req.requestedAt).toLocaleDateString('id-ID', { hour: '2-digit', minute: '2-digit' }) : 'Baru Saja'}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-700 space-y-1 bg-amber-50/40 p-2.5 rounded-lg border border-amber-200/50">
                          <p><strong className="text-zinc-600">OPD:</strong> {req.perangkatDaerah}</p>
                          <p><strong className="text-zinc-600">Email:</strong> <span className="underline">{req.email}</span></p>
                          <p><strong className="text-zinc-600">No. WhatsApp:</strong> <span className="font-black text-blue-700">{waNumber || 'Tidak dicantumkan'}</span></p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          disabled={isResolving}
                          onClick={() => handleResolveRequest(req.nip, true)}
                          className="flex-1 inline-flex items-center justify-center px-3 py-2 text-white font-extrabold bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 disabled:opacity-50 rounded-lg text-xs shadow transition-all cursor-pointer hover:scale-102 active:scale-98"
                        >
                          <Phone className="h-3.5 w-3.5 mr-1 text-emerald-100 shrink-0" />
                          {isResolving ? 'Memproses...' : 'Reset & Kirim WA'}
                        </button>
                        
                        <button
                          type="button"
                          disabled={isResolving}
                          onClick={() => handleResolveRequest(req.nip, false)}
                          className="px-3 py-2 text-zinc-750 font-bold bg-zinc-100 hover:bg-zinc-250 disabled:opacity-50 rounded-lg text-xs transition-colors cursor-pointer border border-zinc-350"
                          title="Tandai selesai tanpa membuka WhatsApp"
                        >
                          Silent Reset
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* TOP STATUS CARDS & IN-APP SVG BAR / PIE GRAPHICS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Card 1: Numeric Statistics overview */}
          <div className="lg:col-span-2 glass-surface rounded-2xl p-6 border border-white/60 shadow-lg grid grid-cols-2 md:grid-cols-4 gap-4">
            
            {/* Registered users count */}
            <div className="bg-white/40 backdrop-blur-sm p-4 rounded-xl border border-white/65 flex flex-col justify-between">
              <div>
                <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block">
                  Pegawai Terdaftar
                </span>
                <p className="text-2xl font-bold text-zinc-900 mt-1">{totalRegistered}</p>
              </div>
              <p className="text-[10px] text-zinc-500 mt-3 flex items-center">
                <Users className="h-3 w-3 mr-1 text-zinc-400" />
                Registrasi Aktif
              </p>
            </div>

            {/* Waiting item status */}
            <div className="bg-white/40 backdrop-blur-sm p-4 rounded-xl border border-white/65 flex flex-col justify-between">
              <div>
                <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block">
                  Menunggu Antrian
                </span>
                <p className="text-2xl font-bold text-zinc-900 mt-1">{stats.menunggu}</p>
              </div>
              <p className="text-[10px] text-zinc-500 mt-3 flex items-center">
                <Clock className="h-3 w-3 mr-1 text-zinc-400" />
                Antri Ditinjau
              </p>
            </div>

            {/* Processing state status */}
            <div className="bg-white/40 backdrop-blur-sm p-4 rounded-xl border border-white/65 flex flex-col justify-between">
              <div>
                <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block">
                  Sedang Diproses
                </span>
                <p className="text-2xl font-bold text-zinc-900 mt-1">{stats.proses}</p>
              </div>
              <p className="text-[10px] text-zinc-500 mt-3 flex items-center">
                <RefreshCw className="h-3 w-3 mr-1 text-zinc-400" />
                Proses Kerja
              </p>
            </div>

            {/* Approved status */}
            <div className="bg-white/40 backdrop-blur-sm p-4 rounded-xl border border-white/65 flex flex-col justify-between">
              <div>
                <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block">
                  Disetujui BKPSDMD
                </span>
                <p className="text-2xl font-bold text-zinc-900 mt-1">{stats.disetujui}</p>
              </div>
              <p className="text-[10px] text-zinc-500 mt-3 flex items-center">
                <CheckCircle2 className="h-3 w-3 mr-1 text-zinc-400" />
                Selesai Valid
              </p>
            </div>

          </div>          {/* Card 2: Interactive SVG Graphic Visualizing Status Distribution */}
          <div className="glass-surface rounded-2xl p-5 border border-white/60 shadow-lg flex flex-col justify-between">
            <div>
              <h4 className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider flex items-center justify-between">
                <span>Grafik Sebaran Berkas Usulan</span>
                <Activity className="h-4 w-4 text-zinc-400" />
              </h4>
            </div>

            {/* Visual Bar chart made purely with Tailwind CSS */}
            {totalStates === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-400 italic">
                Belum ada data dokumen yang diajukan oleh pegawai.
              </div>
            ) : (
              <div className="space-y-2.5 my-3">
                {/* Menunggu Verifikasi */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-zinc-600">
                    <span>Menunggu Verifikasi</span>
                    <span className="font-bold text-zinc-900">{getPercentage(stats.menunggu)}%</span>
                  </div>
                  <div className="w-full bg-zinc-200/50 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-zinc-400 h-full rounded-full transition-all" 
                      style={{ width: `${getPercentage(stats.menunggu)}%` }} 
                    />
                  </div>
                </div>

                {/* Diproses */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-zinc-600">
                    <span>Sedang Diproses</span>
                    <span className="font-bold text-zinc-900">{getPercentage(stats.proses)}%</span>
                  </div>
                  <div className="w-full bg-zinc-200/50 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-zinc-805 h-full rounded-full transition-all" 
                      style={{ width: `${getPercentage(stats.proses)}%` }} 
                    />
                  </div>
                </div>

                {/* Perlu Revisi */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-zinc-600">
                    <span>Perlu Revisi</span>
                    <span className="font-bold text-zinc-900">{getPercentage(stats.revisi)}%</span>
                  </div>
                  <div className="w-full bg-zinc-200/50 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-zinc-500 h-full rounded-full transition-all" 
                      style={{ width: `${getPercentage(stats.revisi)}%` }} 
                    />
                  </div>
                </div>

                {/* Disetujui */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-zinc-600">
                    <span>Disetujui BKPSDMD</span>
                    <span className="font-bold text-zinc-900">{getPercentage(stats.disetujui)}%</span>
                  </div>
                  <div className="w-full bg-zinc-200/50 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-blue-600 to-orange-500 h-full rounded-full transition-all" 
                      style={{ width: `${getPercentage(stats.disetujui)}%` }} 
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="text-[9px] uppercase tracking-wider font-semibold text-zinc-500 bg-white/40 border border-white/50 p-1.5 rounded-lg text-center">
              Total Pengajuan: {totalStates} Berkas
            </div>
          </div>

        </div>


        {/* DATA SEARCH FILTERS AND USERS DATA LIST */}
        <div className="glass-surface rounded-2xl shadow-xl border border-white/60 overflow-hidden">
          
          {/* Filters Bar */}
          <div className="p-5 bg-white/30 backdrop-blur-sm border-b border-white/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-sm text-zinc-900">
                {activeTab === 'settings' 
                  ? 'Konfigurasi Penutupan Layanan & Sistem'
                  : activeTab === 'rekapitulasi'
                    ? 'Rekapitulasi & Histori Periode Usulan'
                    : activeTab === 'bundling'
                      ? 'Bundling & Penggabungan Berkas Pegawai (Valid)'
                      : activeTab === 'kemendagri'
                        ? 'Pengambilan Sertifikat & Pengumuman Hasil'
                        : activeTab === 'submissions' 
                          ? 'Daftar Pengajuan Pegawai' 
                          : 'Daftar Pegawai Terdaftar'}
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                {activeTab === 'settings'
                  ? 'Pengaturan master untuk membatasi upload/usulan berkas oleh pegawai di kala pendaftaran sedang tutup.'
                  : activeTab === 'rekapitulasi'
                    ? 'Cetak rekapitulasi usulan atau filter arsip sejarah berdasarkan tahun dan periode usulan Satyalancana.'
                    : activeTab === 'bundling'
                      ? 'Pilih pegawai dengan status valid & disetujui untuk menggabungkan seluruh berkas kelengkapannya ke dalam 1 file buku portofolio digital.'
                      : activeTab === 'kemendagri'
                        ? 'Kelola saringan usulan diterima Kemendagri, serah terima sertifikat fisik, terbitkan dokumen hasil, serta kelola papan pengumuman.'
                        : activeTab === 'submissions' 
                          ? 'Saring dan langsung verifikasi keaslian berkas usulan Satyalancana.' 
                          : 'Daftar lengkap seluruh pegawai/PNS yang telah teregistrasi di sistem.'}
              </p>
            </div>
 
            {/* Inputs block */}
            {activeTab !== 'settings' && (
              <div className="flex flex-wrap gap-2 items-center">
                
                {/* Search input */}
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                    <Search className="h-3.5 w-3.5 text-zinc-400" />
                  </div>
                  <input
                    type="text"
                    placeholder="Cari NIP / Nama..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-3 py-1.5 w-40 border border-zinc-200 bg-white rounded-lg text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                  />
                </div>
   
                {/* OPD selection filter */}
                <select
                  value={selectedOpd}
                  onChange={(e) => setSelectedOpd(e.target.value)}
                  className="px-2.5 py-1.5 border border-zinc-200 bg-white rounded-lg text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 max-w-xs focus:border-zinc-950 transition-colors"
                >
                  <option value="">Semua OPD / Instansi</option>
                  {uniqueOpds.map((opd, idx) => (
                    <option key={idx} value={opd}>{opd}</option>
                  ))}
                </select>
   
                {/* Status selection filter */}
                {activeTab === 'submissions' && (
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="px-2.5 py-1.5 border border-zinc-200 bg-white rounded-lg text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                  >
                    <option value="All">Semua Status</option>
                    <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                    <option value="Diproses">Diproses</option>
                    <option value="Perlu Revisi">Perlu Revisi</option>
                    <option value="Disetujui">Disetujui</option>
                  </select>
                )}

                {/* Periode filter */}
                {(activeTab === 'submissions' || activeTab === 'rekapitulasi' || activeTab === 'bundling' || activeTab === 'kemendagri') && (
                  <select
                    value={selectedPeriodFilter}
                    onChange={(e) => setSelectedPeriodFilter(e.target.value)}
                    className="px-2.5 py-1.5 border border-zinc-200 bg-white rounded-lg text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                  >
                    <option value="All">Semua Periode</option>
                    <option value="Periode I">Periode I</option>
                    <option value="Periode II">Periode II</option>
                  </select>
                )}

                {/* Tahun filter */}
                {(activeTab === 'submissions' || activeTab === 'rekapitulasi' || activeTab === 'bundling' || activeTab === 'kemendagri') && (
                  <select
                    value={selectedYearFilter}
                    onChange={(e) => setSelectedYearFilter(e.target.value)}
                    className="px-2.5 py-1.5 border border-zinc-200 bg-white rounded-lg text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                  >
                    <option value="All">Semua Tahun</option>
                    {availableYearsState.map((year) => (
                      <option key={year} value={year}>Tahun {year}</option>
                    ))}
                  </select>
                )}

                {/* Tambah Pegawai Baru & Unduh Pegawai button */}
                {activeTab === 'accounts' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (filteredAccounts.length === 0) {
                          triggerToast('Tidak ada data pegawai untuk diunduh.', 'error');
                          return;
                        }
                        const headers = ["No", "NIP", "Nama Pegawai", "Email", "No. WhatsApp", "Perangkat Daerah", "Tanggal Registrasi"];
                        const csvRows = [headers.join(",")];

                        filteredAccounts.forEach((acc, idx) => {
                          const row = [
                            idx + 1,
                            `"${acc.nip}"`,
                            `"${acc.nama}"`,
                            `"${acc.email}"`,
                            `"${acc.whatsapp || ''}"`,
                            `"${acc.perangkatDaerah}"`,
                            `"${acc.registeredAt ? new Date(acc.registeredAt).toLocaleDateString('id-ID') : ''}"`
                          ];
                          csvRows.push(row.join(","));
                        });

                        const blob = new Blob([csvRows.join("\n")], { type: 'text/csv;charset=utf-8;' });
                        const link = document.createElement("a");
                        const url = URL.createObjectURL(blob);
                        link.setAttribute("href", url);
                        link.setAttribute("download", `DAFTAR_PEGAWAI_TERDAFTAR.csv`);
                        link.style.visibility = 'hidden';
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        triggerToast('Berkas Daftar Pegawai (CSV) berhasil diunduh!', 'success');
                      }}
                      className="px-4 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-750 text-white rounded-lg text-xs font-bold flex items-center space-x-1.5 cursor-pointer shadow-6xs transition-all shrink-0 border border-emerald-600/20"
                    >
                      <Download className="h-3.5 w-3.5 text-emerald-100" />
                      <span>Unduh Pegawai (CSV)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setModalMode('add');
                        resetAccountForm();
                        setShowAccountModal(true);
                      }}
                      className="px-4 py-1.5 bg-gradient-to-r from-blue-700 to-blue-600 hover:from-blue-800 hover:to-blue-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1.5 cursor-pointer shadow-6xs transition-all shrink-0"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Tambah Pegawai / Petugas Baru</span>
                    </button>


                  </>
                )}

                {/* Unduh Rekap Usulan (CSV) toolbar button for proposals */}
                {(activeTab === 'submissions' || activeTab === 'rekapitulasi') && (
                  <button
                    type="button"
                    onClick={() => {
                      if (filteredSubmissions.length === 0) {
                        triggerToast('Tidak ada data rekap usulan untuk diunduh.', 'error');
                        return;
                      }

                      // Generate beautifully formatted CSV
                      const headers = ["No", "NIP", "Nama Pegawai", "Perangkat Daerah", "Tahun Pengusulan", "Periode", "Kategori Penghargaan (Masa Kerja)", "Status Dokumen"];
                      const csvRows = [headers.join(",")];

                      filteredSubmissions.forEach((sub, idx) => {
                        const catResult = getSubmissionCategory(sub, activeYearState);
                        const years = catResult.years || 0;
                        let kategori = `Satyalancana Karya Satya ${catResult.classTarget === 'Emas' ? 'XXX Tahun (Emas)' : catResult.classTarget === 'Perak' ? 'XX Tahun (Perak)' : 'X Tahun (Perunggu)'}`;
                        if (years < 10) {
                          kategori = "Masa Kerja Belum Cukup (<10 Th)";
                        }

                        const row = [
                          idx + 1,
                          `"${sub.nip}"`,
                          `"${sub.nama}"`,
                          `"${sub.perangkatDaerah}"`,
                          sub.tahun || "2026",
                          sub.periode || "Periode I",
                          `"${kategori}"`,
                          `"${sub.status}"`
                        ];
                        csvRows.push(row.join(","));
                      });

                      const blob = new Blob([csvRows.join("\n")], { type: 'text/csv;charset=utf-8;' });
                      const link = document.createElement("a");
                      const url = URL.createObjectURL(blob);
                      link.setAttribute("href", url);
                      link.setAttribute("download", `REKAP_USULAN_SATYALANCANA_${selectedPeriodFilter.toUpperCase()}_TAHUN_${selectedYearFilter.toUpperCase()}.csv`);
                      link.style.visibility = 'hidden';
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                      triggerToast('Berkas Rekap Usulan (CSV) berhasil diunduh!', 'success');
                    }}
                    className="px-4 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-750 text-white rounded-lg text-xs font-bold flex items-center space-x-1.5 cursor-pointer shadow-6xs transition-all shrink-0 border border-emerald-600/20"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-100" />
                    <span>Unduh Rekap Usulan (CSV)</span>
                  </button>
                )}
   
              </div>
            )}
          </div>
          {/* Submissions Table / Cards list representing documents */}
          {activeTab === 'settings' ? (
            <div className="p-6 md:p-8 space-y-8 bg-white/40">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                {/* Left col: Lock settings options */}
                <div className="lg:col-span-1 space-y-6">
                  <div className="bg-white/70 backdrop-blur-sm p-6 rounded-2xl border border-zinc-200/60 shadow-sm space-y-5">
                    <h4 className="text-xs font-bold uppercase text-zinc-500 tracking-wider">Status Akses Unggah Berkas</h4>
                    
                    {/* Toggle Switch */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-zinc-150">
                        <span className="text-xs font-semibold text-zinc-700">Tutup Sistem</span>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={isSystemClosed}
                            onChange={(e) => setIsSystemClosed(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-500"></div>
                        </label>
                      </div>

                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        {isSystemClosed 
                          ? 'Sistem terkunci. Pegawai saat ini dilarang mengunggah, mengubah, atau mengirim berkas usulan baru.' 
                          : 'Sistem terbuka. Pegawai diperbolehkan mengunduh format template dan mengupload berkas kelengkapan.'}
                      </p>
                    </div>

                    {/* Active Period & Year Selection */}
                    <div className="space-y-4 pt-4 border-t border-zinc-150/80">
                      <h4 className="text-xs font-bold uppercase text-zinc-500 tracking-wider flex items-center">
                        <Calendar className="h-3.5 w-3.5 mr-1 text-zinc-400" />
                        Periode Layanan Berjalan
                      </h4>
                      <p className="text-[11px] text-zinc-405 leading-tight">Menentukan periode usulan Satyalancana aktif saat ini. Pengajuan baru pegawai akan otomatis terdaftar pada periode ini.</p>
                      
                      <div className="space-y-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase">Periode Aktif</label>
                          <select
                            value={activePeriodeState}
                            onChange={(e) => setActivePeriodeState(e.target.value as 'Periode I' | 'Periode II')}
                            className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 bg-white shadow-sm focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all"
                          >
                            <option value="Periode I">Periode I</option>
                            <option value="Periode II">Periode II</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase">Tahun Aktif</label>
                          <select
                            value={activeYearState}
                            onChange={(e) => setActiveYearState(e.target.value)}
                            className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 bg-white shadow-sm focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all"
                          >
                            {availableYearsState.map((year) => (
                              <option key={year} value={year}>{year}</option>
                            ))}
                            {!availableYearsState.includes(activeYearState) && (
                              <option value={activeYearState}>{activeYearState}</option>
                            )}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Kelola Daftar Tahun Usulan Card */}
                  <div className="bg-white/70 backdrop-blur-sm p-6 rounded-2xl border border-zinc-200/60 shadow-sm space-y-4 text-left">
                    <h4 className="text-xs font-extrabold uppercase text-zinc-550 tracking-wider flex items-center">
                      <Calendar className="h-3.5 w-3.5 mr-1.5 text-blue-700" />
                      Kelola Daftar Tahun Usulan
                    </h4>
                    <p className="text-[11px] text-zinc-450 leading-relaxed">
                      Tambahkan tahun usulan baru apabila telah memasuki pergantian tahun, atau hapus tahun lama yang tidak digunakan lagi. <strong className="text-zinc-650">Pastikan untuk mengeklik tombol "Simpan" di bawah setelah melakukan perubahan agar tersimpan permanen.</strong>
                    </p>

                    <div className="space-y-3.5">
                      {/* Daftar Tahun Saat Ini */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase block">Daftar Tahun Aktif saat ini:</label>
                        <div className="flex flex-wrap gap-1.5 p-2.5 border border-zinc-200 bg-zinc-50/50 rounded-lg min-h-[40px] items-center">
                          {availableYearsState.length === 0 ? (
                            <span className="text-[10px] text-zinc-400 italic pl-1">Belum ada tahun terdaftar</span>
                          ) : (
                            [...availableYearsState].sort((a,b) => parseInt(b) - parseInt(a)).map((year) => (
                              <span
                                key={year}
                                className="inline-flex items-center text-[10.5px] font-bold bg-white text-zinc-800 px-2 py-0.5 rounded-md border border-zinc-200 shadow-3xs"
                              >
                                {year}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAvailableYearsState(prev => prev.filter(y => y !== year));
                                  }}
                                  className="ml-1 text-red-500 hover:text-red-700 font-extrabold hover:bg-zinc-100 rounded cursor-pointer px-1 transition-colors"
                                  title="Hapus tahun ini"
                                >
                                  ×
                                </button>
                              </span>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Input Tambah Tahun Baru */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase block">Tambah Tahun Baru:</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={4}
                            value={newYearInput}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '');
                              setNewYearInput(val);
                            }}
                            placeholder="Contoh: 2028"
                            className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white shadow-inner focus:outline-none focus:ring-1 focus:ring-blue-600 focus:border-blue-600 transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newYearInput.trim()) return;
                              if (newYearInput.length !== 4) {
                                triggerToast('Tahun harus terdiri dari 4 digit angka!', 'error');
                                return;
                              }
                              if (availableYearsState.includes(newYearInput)) {
                                triggerToast('Tahun tersebut sudah ada dalam daftar!', 'error');
                                return;
                              }
                              const updated = [...availableYearsState, newYearInput];
                              setAvailableYearsState(updated);
                              setNewYearInput('');
                              triggerToast(`Tahun ${newYearInput} ditambahkan ke daftar sementara! Klik 'Simpan' untuk memperbarui database.`, 'success');
                            }}
                            className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-sm active:scale-95"
                          >
                            Tambah
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right col: Announcement text area and current preview */}
                <div className="lg:col-span-2 space-y-6">
                  
                  {/* Textarea & Input fields */}
                  <div className="bg-white/70 backdrop-blur-sm p-6 rounded-2xl border border-zinc-200/60 shadow-sm space-y-4">
                    <h4 className="text-xs font-bold uppercase text-zinc-500 tracking-wider">Kustomisasi Pesan Peringatan & Maklumat</h4>
                    <p className="text-[11px] text-zinc-400">Pesan ini akan dimuat secara mencolok di halaman depan Portal Pegawai ketika sistem dikunci untuk memberi arahan perihal usulan berikutnya.</p>
                    
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase">Judul Maklumat / Peringatan</label>
                        <input
                          type="text"
                          value={announcementTitleText}
                          onChange={(e) => setAnnouncementTitleText(e.target.value)}
                          placeholder="Masukkan Judul Maklumat (contoh: MAKLUMAT PENTING: SISTEM DITUTUP SEMENTARA)"
                          className="w-full text-xs p-3 rounded-lg border border-zinc-200 bg-white shadow-sm focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 font-bold transition-all"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase">Isi Maklumat / Deskripsi Peringatan</label>
                        <textarea
                          rows={4}
                          value={announcementText}
                          onChange={(e) => setAnnouncementText(e.target.value)}
                          placeholder="Contoh: Sistem usulan Satyalancana Karya Satya sedang ditutup sementara..."
                          className="w-full text-xs p-3.5 rounded-xl border border-zinc-200 bg-white shadow-inner focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors leading-relaxed"
                        />
                      </div>
                    </div>

                    <div className="bg-amber-50/50 border border-amber-200/50 p-4 rounded-xl space-y-2">
                       <h5 className="text-[10px] font-bold uppercase text-amber-800 tracking-wider flex items-center">
                        <Lock className="h-3.5 w-3.5 mr-1 text-amber-600" />
                        Preview Tampilan Pegawai (Ketika Berkunci / Ditutup)
                      </h5>
                      <div className="p-3 bg-red-50 border border-red-100 rounded-lg text-xs leading-relaxed text-red-950 shadow-xs">
                        <p className="font-bold flex items-center space-x-1.5 mb-1.5 text-red-900 uppercase">
                          <AlertTriangle className="h-4 w-4 mr-1 shrink-0 text-red-600" />
                          <span>{announcementTitleText || 'MAKLUMAT PENTING: SISTEM DITUTUP SEMENTARA'}</span>
                        </p>
                        <p className="whitespace-pre-line text-zinc-800">{announcementText || '(Maklumat Anda belum dimasukkan)'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Textarea & Input fields for Period Guidelines */}
                  <div className="bg-white/70 backdrop-blur-sm p-6 rounded-2xl border border-zinc-200/60 shadow-sm space-y-4">
                    <h4 className="text-xs font-bold uppercase text-zinc-500 tracking-wider flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-blue-700" />
                      Kustomisasi Informasi & Panduan Periode Usulan
                    </h4>
                    <p className="text-[11px] text-zinc-400">
                      Edit rincian penjelasan siklus periode usulan dan catatan hukum/operasional yang ditampilkan di modal informasi periode akun pegawai.
                    </p>
                    
                    <div className="space-y-4">
                      <div className="space-y-1 text-left">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase block">Panduan Periode I</label>
                        <p className="text-[9px] text-zinc-400 mb-1">Penjelasan mengenai pembukaan, waktu, dan tujuan penganugerahan Periode I.</p>
                        <textarea
                          rows={3}
                          value={periodGuidelinesIState}
                          onChange={(e) => setPeriodGuidelinesIState(e.target.value)}
                          placeholder="Masukkan panduan untuk Periode I..."
                          className="w-full text-xs p-3 rounded-lg border border-zinc-200 bg-white shadow-inner focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors leading-relaxed"
                        />
                      </div>

                      <div className="space-y-1 text-left">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase block">Panduan Periode II</label>
                        <p className="text-[9px] text-zinc-400 mb-1">Penjelasan mengenai pembukaan, waktu, dan tujuan penganugerahan Periode II.</p>
                        <textarea
                          rows={3}
                          value={periodGuidelinesIIState}
                          onChange={(e) => setPeriodGuidelinesIIState(e.target.value)}
                          placeholder="Masukkan panduan untuk Periode II..."
                          className="w-full text-xs p-3 rounded-lg border border-zinc-200 bg-white shadow-inner focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors leading-relaxed"
                        />
                      </div>

                      <div className="space-y-1 text-left">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase block">Catatan Penting untuk PNS Pengusul</label>
                        <p className="text-[9px] text-zinc-400 mb-1">Catatan hukum, landasan, atau peringatan di kotak kuning paling bawah.</p>
                        <textarea
                          rows={3}
                          value={periodNotesState}
                          onChange={(e) => setPeriodNotesState(e.target.value)}
                          placeholder="Masukkan catatan penting penunjang..."
                          className="w-full text-xs p-3 rounded-lg border border-zinc-200 bg-white shadow-inner focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors leading-relaxed"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions buttons */}
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleSaveSettings}
                      className="px-6 py-3 bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 text-white rounded-xl font-extrabold text-xs shadow-md inline-flex items-center space-x-2 transition-all hover:-translate-y-0.5 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      <span>Simpan & Terapkan Konfigurasi</span>
                    </button>
                  </div>

                </div>
              </div>

            </div>
          ) : activeTab === 'submissions' ? (
            filteredSubmissions.length === 0 ? (
              <div className="p-12 text-center text-zinc-500 space-y-2">
                <span className="inline-block p-2.5 rounded-lg bg-zinc-100 text-zinc-400">
                  <FileText className="h-6 w-6" />
                </span>
                <p className="text-xs font-bold text-zinc-900">Tidak ada pengajuan yang cocok</p>
                <p className="text-[11px] text-zinc-400">Coba sesuaikan kata kunci pencarian atau filter status Anda.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 text-zinc-500 text-[10px] uppercase font-bold border-b border-zinc-200">
                      <th className="p-4 pl-6">Pegawai (NIP)</th>
                      <th className="p-4">Perangkat Daerah</th>
                      <th className="p-4">Berkas Terkirim</th>
                      <th className="p-4">Tanggal Pengajuan</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 pr-6 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-xs text-zinc-700">
                    {filteredSubmissions.map((sub) => {
                      const docCount = Object.keys(sub.documents).length;
                      
                      return (
                        <tr key={sub.nip} className="hover:bg-zinc-50/50 transition-colors">
                          <td className="p-4 pl-6">
                            <div className="flex items-center space-x-3">
                              <div className="h-8 w-8 rounded-lg bg-zinc-100 text-zinc-900 font-bold text-[11px] flex items-center justify-center border border-zinc-200">
                                {sub.nama.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <p className="font-bold text-zinc-900 leading-tight">{sub.nama}</p>
                                <p className="text-[10px] text-zinc-400 mt-0.5">NIP: {sub.nip}</p>
                              </div>
                            </div>
                          </td>
   
                          <td className="p-4 text-zinc-600 max-w-xs truncate" title={sub.perangkatDaerah}>
                            {sub.perangkatDaerah}
                          </td>
   
                          <td className="p-4">
                            <div className="flex items-center space-x-1">
                              <span className="font-bold text-zinc-900">{docCount}</span>
                              <span className="text-zinc-300">/</span>
                              <span className="text-zinc-500">{sub.hasSlks ? 7 : 6} berkas</span>
                            </div>
                          </td>
   
                          <td className="p-4 text-zinc-500">
                            {new Date(sub.submittedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </td>
   
                          <td className="p-4">
                            {sub.status === 'Menunggu Verifikasi' && (
                              <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                Antrian
                              </span>
                            )}
                            {sub.status === 'Diproses' && (
                              <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-blue-50 text-blue-755 border border-blue-200">
                                Diproses
                              </span>
                            )}
                            {sub.status === 'Perlu Revisi' && (
                              <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-red-50 text-red-800 border border-red-200">
                                Revisi
                              </span>
                            )}
                            {sub.status === 'Disetujui' && (
                              <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Data Valid - Disetujui
                              </span>
                            )}
                          </td>
   
                          <td className="p-4 pr-6 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSubmission(sub);
                                setShowRevisionInput(false);
                                setRevisionNotes(sub.notes || '');
                              }}
                              className="p-1 px-3 text-zinc-900 hover:text-zinc-950 bg-white hover:bg-zinc-50 rounded-lg border border-zinc-200 text-xs font-semibold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Periksa Berkas</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : activeTab === 'rekapitulasi' ? (
            <div className="p-6 md:p-8 space-y-8 bg-zinc-50/10">
              
              {/* Statistical summary widgets */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Total usulan approved in filtered period */}
                <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider">Disetujui BKPSDMD</span>
                    <h5 className="text-3xl font-extrabold text-zinc-900 mt-1">
                      {filteredSubmissions.filter(s => s.status === 'Disetujui').length}
                    </h5>
                    <p className="text-[10px] text-zinc-400 mt-2">Dari total {filteredSubmissions.length} usulan pada pilihan filter</p>
                  </div>
                  <div className="p-3 bg-zinc-900 text-white rounded-xl">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                </div>

                {/* Bronze/Silver/Gold breakdown estimation */}
                <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider">Lencana Perunggu (10 Th)</span>
                    <h5 className="text-3xl font-extrabold text-zinc-900 mt-1">
                      {filteredSubmissions.filter(s => {
                        const cpnsYearStr = s.nip.length === 18 ? s.nip.substring(8, 12) : null;
                        const cpnsYear = cpnsYearStr ? parseInt(cpnsYearStr, 10) : null;
                        const years = cpnsYear ? (2026 - cpnsYear) : 0;
                        return years >= 10 && (!s.hasSlks || (years < 20));
                      }).length}
                    </h5>
                    <p className="text-[10px] text-zinc-400 mt-2">PNS 10-19 tahun, atau PNS senior tanpa SLKS sebelumnya</p>
                  </div>
                  <div className="p-3 bg-amber-600/10 text-amber-950 rounded-xl font-bold text-xs select-none p-2.5">
                    X Th
                  </div>
                </div>

                {/* Silver / Gold breakdown */}
                <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-zinc-400 tracking-wider">Lencana Perak (20 Th) & Emas (30 Th)</span>
                    <div className="flex items-baseline space-x-1 mt-1">
                      <span className="text-3xl font-extrabold text-zinc-950">
                        {filteredSubmissions.filter(s => {
                          const cpnsYearStr = s.nip.length === 18 ? s.nip.substring(8, 12) : null;
                          const cpnsYear = cpnsYearStr ? parseInt(cpnsYearStr, 10) : null;
                          const years = cpnsYear ? (2026 - cpnsYear) : 0;
                          return years >= 20 && years < 30 && s.hasSlks;
                        }).length}
                      </span>
                      <span className="text-zinc-300">/</span>
                      <span className="text-3xl font-extrabold text-zinc-600">
                        {filteredSubmissions.filter(s => {
                          const cpnsYearStr = s.nip.length === 18 ? s.nip.substring(8, 12) : null;
                          const cpnsYear = cpnsYearStr ? parseInt(cpnsYearStr, 10) : null;
                          const years = cpnsYear ? (2026 - cpnsYear) : 0;
                          return years >= 30 && s.hasSlks;
                        }).length}
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-2">Sebaran lencana perak (XX) & emas (XXX) ber-SLKS</p>
                  </div>
                  <div className="p-3 bg-yellow-500/10 text-yellow-950 rounded-xl font-bold text-xs select-none p-2.5">
                    XX / XXX
                  </div>
                </div>

              </div>

              {/* Action and list */}
              <div className="bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h4 className="font-extrabold text-xs text-zinc-950 uppercase tracking-wider">Data Rekap Usulan Terpasang</h4>
                    <p className="text-[11px] text-zinc-500">Menampilkan {filteredSubmissions.length} pegawai yang terdaftar pada: <strong className="text-zinc-900 font-semibold">{selectedPeriodFilter === 'All' ? 'Semua Periode' : selectedPeriodFilter} - {selectedYearFilter === 'All' ? 'Semua Tahun' : `Tahun ${selectedYearFilter}`}</strong></p>
                  </div>

                  {filteredSubmissions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        // Generate beautifully formatted CSV
                        const headers = ["No", "NIP", "Nama Pegawai", "Perangkat Daerah", "Tahun Pengusulan", "Periode", "Kategori Penghargaan (Masa Kerja)", "Status Dokumen"];
                        const csvRows = [headers.join(",")];

                        filteredSubmissions.forEach((sub, idx) => {
                          const catResult = getSubmissionCategory(sub, activeYearState);
                          const years = catResult.years || 0;
                          let kategori = `Satyalancana Karya Satya ${catResult.classTarget === 'Emas' ? 'XXX Tahun (Emas)' : catResult.classTarget === 'Perak' ? 'XX Tahun (Perak)' : 'X Tahun (Perunggu)'}`;
                          if (years < 10) {
                            kategori = "Masa Kerja Belum Cukup (<10 Th)";
                          }

                          const row = [
                            idx + 1,
                            `"${sub.nip}"`, // wrap in string quotes
                            `"${sub.nama}"`,
                            `"${sub.perangkatDaerah}"`,
                            sub.tahun || "2026",
                            sub.periode || "Periode I",
                            `"${kategori}"`,
                            `"${sub.status}"`
                          ];
                          csvRows.push(row.join(","));
                        });

                        const blob = new Blob([csvRows.join("\n")], { type: 'text/csv;charset=utf-8;' });
                        const link = document.createElement("a");
                        const url = URL.createObjectURL(blob);
                        link.setAttribute("href", url);
                        link.setAttribute("download", `REKAP_SATYALANCANA_${selectedPeriodFilter.toUpperCase()}_TAHUN_${selectedYearFilter.toUpperCase()}.csv`);
                        link.style.visibility = 'hidden';
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        triggerToast('Berkas Rekap Usulan (CSV) berhasil diunduh!', 'success');
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 text-white border-transparent rounded-xl text-xs font-extrabold inline-flex items-center space-x-2 transition-all cursor-pointer shadow-md"
                    >
                      <FileCheck className="h-4 w-4" />
                      <span>Unduh Rekap Usulan (CSV)</span>
                    </button>
                  )}
                </div>

                {filteredSubmissions.length === 0 ? (
                  <div className="py-12 text-center text-zinc-400 italic text-xs">
                    Tidak ada data usulan untuk periode ini. Silakan ubah filter periode atau tahun peninjauan.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-zinc-150">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-150 text-zinc-500 uppercase text-[9px] font-extrabold">
                          <th className="p-3 pl-4">No</th>
                          <th className="p-3">Pegawai NIP</th>
                          <th className="p-3">Instansi / Swasta</th>
                          <th className="p-3">Kategori Lencana</th>
                          <th className="p-3">Periode Usul</th>
                          <th className="p-3 text-center">Status</th>
                          <th className="p-3 pr-4 text-right">Informasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 text-xs text-zinc-700">
                        {filteredSubmissions.map((sub, idx) => {
                          const catResult = getSubmissionCategory(sub, activeYearState);
                          const kategoriBadge = catResult.kategoriBadge;

                          return (
                            <tr key={sub.nip} className="hover:bg-zinc-50/50 transition-colors">
                              <td className="p-3 pl-4 font-bold text-zinc-400">{idx + 1}</td>
                              <td className="p-3">
                                <p className="font-bold text-zinc-900 leading-tight">{sub.nama}</p>
                                <p className="font-mono text-[9px] text-zinc-400 mt-1">NIP. {sub.nip}</p>
                              </td>
                              <td className="p-3 truncate max-w-[180px]" title={sub.perangkatDaerah}>
                                {sub.perangkatDaerah}
                              </td>
                              <td className="p-3">{kategoriBadge}</td>
                              <td className="p-3 text-zinc-500">
                                <div className="font-semibold text-zinc-800">{sub.periode || "Periode I"}</div>
                                <div className="text-[10px] text-zinc-400">Tahun {sub.tahun || "2026"}</div>
                              </td>
                              <td className="p-3 text-center">
                                {sub.status === 'Disetujui' ? (
                                  <span className="inline-flex px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider bg-gradient-to-r from-blue-700 to-orange-500 text-white border-transparent shadow-xs">
                                    DISETUJUI
                                  </span>
                                ) : sub.status === 'Diproses' ? (
                                  <span className="inline-flex px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-zinc-100 text-zinc-900 border border-zinc-200">
                                    DIVERIFIKASI
                                  </span>
                                ) : sub.status === 'Perlu Revisi' ? (
                                  <span className="inline-flex px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-100">
                                    REVISI
                                  </span>
                                ) : (
                                  <span className="inline-flex px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-100 leading-none">
                                    ANTRIAN
                                  </span>
                                )}
                              </td>
                              <td className="p-3 pr-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedSubmission(sub);
                                    setShowRevisionInput(false);
                                    setRevisionNotes(sub.notes || '');
                                  }}
                                  className="text-[11px] text-zinc-950 hover:underline font-bold transition-colors cursor-pointer"
                                >
                                  Detail Berkas →
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

              </div>
            </div>
          ) : activeTab === 'bundling' ? (
            <div className="p-6 md:p-8 space-y-6 bg-zinc-50/10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fadeIn">
                
                {/* Left Column: Preferences */}
                <div className="lg:col-span-4 space-y-6">
                  <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-xs space-y-5">
                    <div className="flex items-center space-x-2 border-b border-zinc-150 pb-3">
                      <Combine className="h-5 w-5 text-zinc-950" />
                      <h4 className="text-xs font-extrabold uppercase tracking-widest text-zinc-800">1. Konfigurasi Bundel</h4>
                    </div>
                    
                    <div className="space-y-3">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide block">Kelengkapan Dokumen yang Disertakan:</label>
                      <div className="space-y-2 text-xs">
                        {[
                          { id: 'drh', label: 'Daftar Riwayat Hidup (DRH)' },
                          { id: 'skCpns', label: 'Petikan SK CPNS / PNS' },
                          { id: 'skPangkat', label: 'SK Kenaikan Pangkat Terakhir' },
                          { id: 'skJabatan', label: 'SK Jabatan Terakhir' },
                          { id: 'slks', label: 'Piagam Satyalancana Sebelumnya (Jika Ada)' },
                          { id: 'suratDisiplin', label: 'SK Bebas Hukuman Disiplin (BKPSDMD)' },
                          { id: 'suratPengantar', label: 'Surat Pengantar OPD Pengusul' }
                        ].map(doc => (
                          <label key={doc.id} className="flex items-center space-x-2.5 cursor-pointer text-zinc-700 hover:text-zinc-950 select-none">
                            <input 
                              type="checkbox"
                              checked={selectedDocTypesBundle[doc.id] || false}
                              onChange={(e) => {
                                setSelectedDocTypesBundle(prev => ({
                                  ...prev,
                                  [doc.id]: e.target.checked
                                }));
                              }}
                              className="rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950 h-3.5 w-3.5"
                            />
                            <span className="font-medium text-zinc-700">{doc.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-zinc-150">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide block">Struktur Lembaran Buku:</label>
                      <div className="space-y-2 text-xs">
                        <label className="flex items-center space-x-2.5 cursor-pointer text-zinc-700 hover:text-zinc-950 select-none">
                          <input 
                            type="checkbox"
                            checked={includeCover}
                            onChange={(e) => setIncludeCover(e.target.checked)}
                            className="rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950 h-3.5 w-3.5"
                          />
                          <span className="font-semibold">Halaman Sampul Utama Depan</span>
                        </label>
                        <label className="flex items-center space-x-2.5 cursor-pointer text-zinc-700 hover:text-zinc-950 select-none">
                          <input 
                            type="checkbox"
                            checked={includeIndex}
                            onChange={(e) => setIncludeIndex(e.target.checked)}
                            className="rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950 h-3.5 w-3.5"
                          />
                          <span className="font-semibold">Lembar Indeks & Daftar Isi Usulan</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-xs space-y-4">
                    <div className="flex items-center space-x-2 border-b border-zinc-150 pb-3">
                      <FolderArchive className="h-5 w-5 text-zinc-950" />
                      <h4 className="text-xs font-extrabold uppercase tracking-widest text-zinc-800">2. Proses Kompilasi</h4>
                    </div>
                    
                    <div className="space-y-2 text-xs text-zinc-500 leading-relaxed">
                      <p>Centang nama pegawai yang ingin Anda gabungkan portofolionya pada daftar sebelah kanan.</p>
                      
                      <div className="py-2 px-3 bg-zinc-50 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-800 flex items-center justify-between">
                        <span>PNS Terpilih:</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-orange-600 text-white font-mono font-bold text-center shadow-xs">
                          {selectedSubmissionsForBundling.length}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        disabled={selectedSubmissionsForBundling.length === 0}
                        onClick={() => {
                          setIsBundlingGenerated(true);
                          if (selectedSubmissionsForBundling.length > 0) {
                            setSelectedPreviewDocNip(selectedSubmissionsForBundling[0]);
                          }
                          triggerToast('Tautan bundel digital berhasil disusun! Pratinjau draf buku telah disiapkan di bawah.', 'success');
                        }}
                        className={`w-full py-2.5 rounded-xl font-bold text-xs inline-flex items-center justify-center space-x-2 border transition-all cursor-pointer ${
                          selectedSubmissionsForBundling.length === 0
                            ? 'bg-zinc-100 text-zinc-400 border-zinc-200 cursor-not-allowed'
                            : 'bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 border-transparent text-white shadow-md transition-all'
                        }`}
                      >
                        <Combine className="h-4 w-4" />
                        <span>Kompilasikan Dokumen Terpilih</span>
                      </button>
                    </div>

                    {isBundlingGenerated && selectedSubmissionsForBundling.length > 0 && (
                      <div className="pt-3 border-t border-zinc-150 space-y-3 animate-fadeIn">
                        <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-150 text-[11px] leading-relaxed text-emerald-800">
                          <p className="font-bold flex items-center mb-1">
                            <CheckCircle2 className="h-4 w-4 mr-1 text-emerald-600 shrink-0" />
                            Dokumen Portofolio Digital Siap
                          </p>
                          <p>Seluruh draf cover depan, lembar indeks daftar isi, serta dokumen fisik <strong>{selectedSubmissionsForBundling.length} pegawai</strong> telah tergabung dengan rapi ke dalam 1 file sistem elektronik.</p>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              // Force update timestamps & open browser printing window
                              setTimeout(() => {
                                window.print();
                              }, 150);
                            }}
                            className="py-2.5 bg-gradient-to-r from-blue-700 to-blue-600 hover:from-blue-800 hover:to-blue-700 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center space-x-1.5 transition-all text-center cursor-pointer shadow-md"
                          >
                            <Printer className="h-3.5 w-3.5 text-amber-300" />
                            <span>Cetak / PDF</span>
                          </button>
                          
                          <button
                            type="button"
                            onClick={() => {
                              const listSub = submissions.filter(s => selectedSubmissionsForBundling.includes(s.nip));
                              const exportPayload = {
                                title: `Bundel Portofolio Elektronik Satyalancana Kota Jambi`,
                                compileDate: new Date().toISOString(),
                                period: selectedPeriodFilter === 'All' ? activePeriodeState : selectedPeriodFilter,
                                year: selectedYearFilter === 'All' ? activeYearState : selectedYearFilter,
                                totalPegawai: selectedSubmissionsForBundling.length,
                                includeCover,
                                includeIndex,
                                docTypesIncluded: selectedDocTypesBundle,
                                submissions: listSub
                              };
                              const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportPayload, null, 2));
                              const fn = `bundel_bkpsdmd_jambi_${activeYearState.toLowerCase()}_${(selectedPeriodFilter === 'All' ? activePeriodeState : selectedPeriodFilter).replace(' ', '_').toLowerCase()}.json`;

                              const link = document.createElement('a');
                              link.setAttribute('href', dataUri);
                              link.setAttribute('download', fn);
                              link.click();
                              triggerToast('Konfigurasi bundel & kompilasi data berhasil diekspor sebagai JSON!', 'success');
                            }}
                            className="py-2.5 hover:bg-zinc-50 border border-zinc-200 text-zinc-700 bg-white rounded-lg text-xs font-bold inline-flex items-center justify-center space-x-1.5 transition-all text-center cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5 text-zinc-550" />
                            <span>Simpan JSON</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Employee Table Grid */}
                <div className="lg:col-span-8 space-y-6">
                  <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs overflow-hidden">
                    <div className="p-5 border-b border-zinc-150 flex items-center justify-between bg-white">
                      <div>
                        <h4 className="font-bold text-xs text-zinc-950 uppercase tracking-widest flex items-center space-x-1.5">
                          <ListChecks className="h-4 w-4 text-zinc-500" />
                          <span>Pilih Pegawai Terdaftar (Status Disetujui)</span>
                        </h4>
                        <p className="text-[11px] text-zinc-400 mt-1">Ditemukan <strong>{filteredApproved.length}</strong> pegawai yang dokumennya telah divalidasi & disetujui.</p>
                      </div>

                      {filteredApproved.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nips = filteredApproved.map(s => s.nip);
                            toggleSelectAllVisible(nips);
                          }}
                          className="text-[10px] font-extrabold text-zinc-800 px-3 py-1.5 hover:bg-zinc-100 border border-zinc-250 bg-white rounded-lg transition-colors cursor-pointer select-none"
                        >
                          {filteredApproved.every(s => selectedSubmissionsForBundling.includes(s.nip)) 
                            ? 'Batalkan Semua' 
                            : 'Pilih Semua'}
                        </button>
                      )}
                    </div>

                    {filteredApproved.length === 0 ? (
                      <div className="p-16 text-center text-zinc-500 space-y-3">
                        <span className="inline-block p-3 rounded-2xl bg-zinc-50 text-zinc-400 border border-zinc-150">
                          <CheckCircle2 className="h-8 w-8 text-zinc-300" />
                        </span>
                        <p className="text-xs font-extrabold text-zinc-900">Belum ada pegawai berstatus "Data Valid - Disetujui"</p>
                        <p className="text-[11px] text-zinc-400 text-center max-w-sm mx-auto">Masuklah ke tab <strong>Pengajuan Berkas</strong>, lakukan pemeriksaan berkas, dan perbarui status pendaftaran ke <strong>Data Valid - Disetujui</strong> agar nama mereka muncul di halaman kompilasi ini.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-zinc-200 bg-zinc-50/50 text-[10px] text-zinc-400 uppercase tracking-wider font-extrabold select-none">
                              <th className="p-4 pl-6 w-16 text-center select-none">
                                <div className="flex flex-col items-center justify-center space-y-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nips = filteredApproved.map(s => s.nip);
                                      toggleSelectAllVisible(nips);
                                    }}
                                    className="p-1 rounded hover:bg-zinc-200 cursor-pointer inline-flex items-center justify-center transition-colors border border-zinc-200 bg-white"
                                    title={filteredApproved.every(s => selectedSubmissionsForBundling.includes(s.nip)) ? "Batalkan Semua" : "Centang Semua"}
                                  >
                                    {filteredApproved.every(s => selectedSubmissionsForBundling.includes(s.nip)) ? (
                                      <CheckSquare className="h-4 w-4 text-zinc-950" />
                                    ) : (
                                      <Square className="h-4 w-4 text-zinc-400" />
                                    )}
                                  </button>
                                  <span className="text-[9px] text-zinc-400 font-extrabold uppercase">PILIH</span>
                                </div>
                              </th>
                              <th className="p-4">Pegawai</th>
                              <th className="p-4">OPD / Instansi</th>
                              <th className="p-4">Kelengkapan Berkas Fisik</th>
                              <th className="p-4 pr-6">Tahun / Periode</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100 text-xs text-zinc-800">
                            {filteredApproved.map((sub, idx) => {
                              const isSelected = selectedSubmissionsForBundling.includes(sub.nip);
                              const empl = accounts.find(a => a.nip === sub.nip);
                              
                              const catDetails = getSubmissionCategory(sub, activeYearState);
                              const classTarget = catDetails.classTarget;
                              const serviceYears = catDetails.years || 0;

                              return (
                                <tr key={sub.nip} className={`hover:bg-zinc-550/20 hover:bg-zinc-50/50 transition-colors ${isSelected ? 'bg-zinc-50/80 font-medium' : ''}`}>
                                  <td className="p-4 pl-6 text-center select-none">
                                    <button
                                      type="button"
                                      onClick={() => toggleSelectSubmission(sub.nip)}
                                      className="p-1 rounded hover:bg-zinc-100 cursor-pointer inline-flex items-center justify-center transition-colors"
                                    >
                                      {isSelected ? (
                                        <CheckSquare className="h-4.5 w-4.5 text-zinc-950" />
                                      ) : (
                                        <Square className="h-4.5 w-4.5 text-zinc-300" />
                                      )}
                                    </button>
                                  </td>
                                  <td className="p-4">
                                    <div className="flex items-center space-x-3">
                                      <div className="h-9 w-9 rounded-lg bg-zinc-100 border border-zinc-200 shadow-6xs shrink-0 overflow-hidden flex items-center justify-center text-zinc-800 font-bold text-xs">
                                        {empl?.fotoUrl ? (
                                          <img src={empl.fotoUrl} alt={sub.nama} className="h-full w-full object-cover animate-fadeIn" referrerPolicy="no-referrer" />
                                        ) : (
                                          sub.nama.substring(0, 2).toUpperCase()
                                        )}
                                      </div>
                                      <div>
                                        <span className="block font-bold text-zinc-900 leading-tight">{sub.nama}</span>
                                        <span className="text-[10px] font-mono text-zinc-400 block mt-0.5">NIP. {sub.nip}</span>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="p-4">
                                    <span className="font-semibold text-zinc-700 block text-[11px] truncate max-w-[170px]" title={sub.perangkatDaerah}>
                                      {sub.perangkatDaerah}
                                    </span>
                                    <span className="inline-flex px-1.5 py-0.5 rounded text-[8.5px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200 mt-1 uppercase">
                                      {serviceYears} Tahun ({classTarget})
                                    </span>
                                  </td>
                                  <td className="p-4">
                                    <div className="flex items-center space-x-1" title="Berkas fisik yang lolos verifikasi">
                                      {['drh', 'skCpns', 'skPangkat', 'skJabatan', 'slks', 'suratDisiplin', 'suratPengantar'].map(docKey => {
                                        const hasFile = !!sub.documents[docKey];
                                        if (docKey === 'slks' && !sub.hasSlks) return null;
                                        return (
                                          <span
                                            key={docKey}
                                            className={`inline-flex items-center justify-center h-4.5 w-4.5 rounded text-[8px] font-bold border ${
                                              hasFile 
                                                ? 'bg-emerald-50 text-emerald-800 border-emerald-250' 
                                                : 'bg-zinc-50 text-zinc-400 border-zinc-150'
                                            }`}
                                            title={`${DOCUMENT_MAPPING[docKey] || docKey}: ${hasFile ? 'Ada' : 'Kosong'}`}
                                          >
                                            {docKey === 'drh' ? 'RH' : docKey === 'skCpns' ? 'CP' : docKey === 'skPangkat' ? 'PK' : docKey === 'skJabatan' ? 'JB' : docKey === 'slks' ? 'SL' : docKey === 'suratDisiplin' ? 'DP' : 'PT'}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  </td>
                                  <td className="p-4 pr-6">
                                    <span className="text-[10px] text-zinc-500 font-bold block">{sub.periode || activePeriodeState}</span>
                                    <span className="text-[10px] text-zinc-400 block font-bold mt-0.5">Tahun {sub.tahun || activeYearState}</span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Dynamic Interactive Preview Terminal */}
              {isBundlingGenerated && selectedSubmissionsForBundling.length > 0 && (
                <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-md overflow-hidden animate-slideUp">
                  <div className="p-5 border-b border-zinc-150 bg-zinc-50/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h4 className="font-bold text-xs text-zinc-950 uppercase tracking-widest flex items-center space-x-1.5">
                        <Layers className="h-4 w-4 text-zinc-500" />
                        <span>Tinjau Portofolio Buku Digital ({selectedSubmissionsForBundling.length} PNS)</span>
                      </h4>
                      <p className="text-[11px] text-zinc-400 mt-0.5">Halaman ini menguji draf output digital dari sistem sebelum dilakukan pencetakan resmi.</p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'cover', icon: Award, label: 'Lembar Sampul (Cover)' },
                        { id: 'index', icon: ListChecks, label: 'Lembar Indeks & Daftar Isi' },
                        { id: 'documents', icon: FileCheck, label: 'Isi Dokumen Individu' }
                      ].map(t => {
                        const IconComponent = t.icon;
                        const isBActive = activeBundlePreviewTab === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveBundlePreviewTab(t.id as any)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                              isBActive
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'bg-zinc-100 hover:bg-zinc-150 text-zinc-650'
                            }`}
                          >
                            <IconComponent className="h-3.5 w-3.5" />
                            <span>{t.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-6 md:p-8 bg-zinc-100/40 border-t border-zinc-100 min-h-[550px] flex items-start justify-center relative pb-20 sm:pb-24">
                    {activeBundlePreviewTab === 'cover' ? (
                      /* Sampul */
                      <div className="w-full max-w-2xl bg-white text-zinc-900 border border-zinc-200/70 shadow-md p-10 font-serif rounded-2xl text-left relative min-h-[580px] flex flex-col justify-between">
                        <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
                          <Award className="h-96 w-96 text-zinc-950 stroke-[1]" />
                        </div>

                        <div className="text-center space-y-2 border-b-2 border-zinc-900 pb-5">
                          <div className="h-14 w-14 border border-zinc-900 rounded-full flex items-center justify-center bg-zinc-100 font-extrabold text-[8.5px] font-sans tracking-tight mx-auto mb-2 text-zinc-800">
                            Pemerintah Kota Jambi
                          </div>
                          <h3 className="font-sans font-extrabold text-[13px] tracking-wider uppercase text-zinc-900">Pemerintah Kota Jambi</h3>
                          <h4 className="font-sans font-bold text-[10.5px] uppercase tracking-wide text-zinc-700">Badan Kepegawaian Dan Pengembangan Sumber Daya Manusia Daerah Kota Jambi</h4>
                          <p className="font-sans text-[8px] italic text-zinc-400">Jalan Kapten A. Zaidi Saleh, Kelurahan Paal Lima, Kecamatan Kota Baru, Kota Jambi, Jambi</p>
                        </div>

                        <div className="text-center my-8 space-y-3">
                          <p className="font-sans font-extrabold text-[9px] uppercase tracking-widest text-zinc-400">Berkas Kompilasi Terintegrasi</p>
                          <h2 className="font-sans font-extrabold text-zinc-950 text-xl sm:text-2xl tracking-tight uppercase">
                            DOKUMEN PORTOFOLIO DIGITAL RESMI
                          </h2>
                          <h3 className="font-serif font-bold text-zinc-800 text-sm sm:text-base leading-tight uppercase max-w-sm mx-auto">
                            Pegawai Pengusul Tanda Kehormatan Satyalancana Karya Satya
                          </h3>
                          
                          <div className="inline-block mt-4 text-[10px] font-sans font-extrabold uppercase tracking-wider bg-gradient-to-r from-blue-700 to-orange-500 text-white rounded-md px-3 py-1 shadow-sm">
                            {selectedPeriodFilter === 'All' ? activePeriodeState : selectedPeriodFilter} — Tahun {selectedYearFilter === 'All' ? activeYearState : selectedYearFilter}
                          </div>
                        </div>

                        <div className="font-sans text-xs flex flex-col sm:flex-row justify-between items-start sm:items-end border-t border-zinc-150 pt-6 mt-auto gap-4">
                          <div className="space-y-1.5 text-zinc-650">
                            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Metrik Bundel Digital:</p>
                            <p className="text-zinc-800"><span className="text-zinc-400 font-semibold mb-0.5">Pegawai Terkait:</span> <strong className="text-zinc-950 text-[12px]">{selectedSubmissionsForBundling.length} PNS</strong></p>
                            <p className="text-zinc-800"><span className="text-zinc-400 font-semibold mb-0.5">Penyusun Elektronik:</span> Satyalancana BKPSDMD Kota Jambi v1.0</p>
                            <p className="text-zinc-850"><span className="text-zinc-400 font-semibold mb-0.5">Dicetak Terbit:</span> {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
                          </div>

                          <div className="text-center">
                            <div className="inline-flex space-x-[2.5px] h-7 bg-white p-1 border border-zinc-200 rounded">
                              <div className="w-[1.5px] h-full bg-zinc-900" />
                              <div className="w-[3px] h-full bg-zinc-900" />
                              <div className="w-[1.5px] h-full bg-zinc-900" />
                              <div className="w-[2.5px] h-full bg-zinc-900" />
                              <div className="w-[1px] h-full bg-zinc-950" />
                              <div className="w-[3.2px] h-full bg-zinc-900" />
                              <div className="w-[1.2px] h-full bg-zinc-900" />
                            </div>
                            <p className="text-[7px] text-zinc-400 font-mono mt-0.5 uppercase tracking-wider">BKPSDMD_COV_{selectedSubmissionsForBundling.length}PNS</p>
                          </div>
                        </div>
                      </div>
                    ) : activeBundlePreviewTab === 'index' ? (
                      /* Daftar Isi / Indeks */
                      <div className="w-full max-w-2xl bg-white text-zinc-900 border border-zinc-200/70 shadow-md p-10 font-sans rounded-2xl text-left relative min-h-[580px] flex flex-col justify-between">
                        <div>
                          <div className="border-b border-zinc-200 pb-3 flex items-center justify-between">
                            <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-950 font-serif">Daftar Isi & Lembar Indeks Pegawai</h3>
                            <span className="text-[9px] text-zinc-400 font-mono font-bold uppercase">Halaman II - INDEKS</span>
                          </div>

                          <p className="text-xs text-zinc-500 mt-3 leading-relaxed">Berikut ini merupakan daftar nama dan struktur indeks pegawai yang seluru berkas usulannya telah berhasil dikompilasi ke dalam satu entitas buku bundel digital:</p>
                          
                          <div className="mt-5 overflow-x-auto">
                            <table className="w-full text-xs text-left">
                              <thead>
                                <tr className="border-b border-zinc-250 font-extrabold text-[10px] text-zinc-400 tracking-wider uppercase bg-zinc-50/50">
                                  <th className="py-2.5 px-2 w-8">No.</th>
                                  <th className="py-2.5 px-2">Nama & NIP Pegawai</th>
                                  <th className="py-2.5 px-2">Perangkat Daerah / OPD</th>
                                  <th className="py-2.5 px-2 text-right">Target Lencana</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-150">
                                {submissions.filter(s => selectedSubmissionsForBundling.includes(s.nip)).map((sub, idx) => {
                                  const catDetails = getSubmissionCategory(sub, activeYearState);
                                  const lClassName = catDetails.lClassName;
                                  return (
                                    <tr key={sub.nip} className="hover:bg-zinc-50">
                                      <td className="py-2.5 px-2 font-bold font-mono text-zinc-400">{idx + 1}.</td>
                                      <td className="py-2.5 px-2">
                                        <strong className="block text-zinc-900">{sub.nama}</strong>
                                        <span className="text-[10px] text-zinc-400 font-mono block">NIP. {sub.nip}</span>
                                      </td>
                                      <td className="py-2.5 px-2 font-semibold text-zinc-700">{sub.perangkatDaerah}</td>
                                      <td className="py-2.5 px-2 text-right font-extrabold text-amber-700 text-[10.5px]">{lClassName}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <div className="mt-6 border-t border-zinc-150 pt-4 flex justify-between items-center text-[8.5px] text-zinc-400 font-sans">
                          <span>Disatukan otomatis oleh BKPSDMD Kota Jambi Elektronik Portal</span>
                          <span className="font-bold">SATYALANCANA KARYA SATYA — KOTA JAMBI</span>
                        </div>
                      </div>
                    ) : (
                      /* File Dokumen Terpasang */
                      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                        
                        <div className="md:col-span-4 bg-white rounded-xl border border-zinc-200/80 p-4 space-y-4 shadow-6xs">
                          <div>
                            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">Pilih Pegawai:</label>
                            <select
                              value={selectedPreviewDocNip || ''}
                              onChange={(e) => setSelectedPreviewDocNip(e.target.value)}
                              className="w-full text-xs p-2 rounded-lg border border-zinc-200 bg-white font-semibold mt-1 outline-none"
                            >
                              {submissions.filter(s => selectedSubmissionsForBundling.includes(s.nip)).map(s => (
                                <option key={s.nip} value={s.nip}>{s.nama}</option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">Pilih Macam Dokumen:</label>
                            <div className="space-y-1">
                              {[
                                { id: 'drh', label: 'Daftar Riwayat Hidup' },
                                { id: 'skCpns', label: 'Petikan SK CPNS' },
                                { id: 'skPangkat', label: 'SK Kenaikan Pangkat' },
                                { id: 'skJabatan', label: 'SK Jabatan Terakhir' },
                                { id: 'slks', label: 'Piagam SLKS Lainnya' },
                                { id: 'suratDisiplin', label: 'Surat Bebas Disiplin' },
                                { id: 'suratPengantar', label: 'Surat Pengantar OPD' },
                              ].map(item => {
                                const selectedSubObj = submissions.find(s => s.nip === selectedPreviewDocNip);
                                const hasDoc = !!selectedSubObj?.documents[item.id];
                                const isDocExcluded = !selectedDocTypesBundle[item.id];
                                const isSlksHidden = item.id === 'slks' && !selectedSubObj?.hasSlks;
                                
                                if (isSlksHidden) return null;

                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setSelectedPreviewDocType(item.id)}
                                    className={`w-full text-left p-2 rounded-lg text-xs font-bold flex items-center justify-between transition-colors border cursor-pointer ${
                                      selectedPreviewDocType === item.id 
                                        ? 'bg-blue-600 text-white border-transparent shadow-sm' 
                                        : 'hover:bg-blue-50/40 text-zinc-800 bg-white border-zinc-150'
                                    }`}
                                  >
                                    <span className="truncate">{item.label}</span>
                                    <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                                      !hasDoc 
                                        ? 'bg-red-50 text-red-700' 
                                        : isDocExcluded 
                                          ? 'bg-zinc-100 text-zinc-500' 
                                          : 'bg-emerald-50 text-emerald-800'
                                    }`}>
                                      {!hasDoc ? 'KOSONG' : isDocExcluded ? 'EKSKLUD' : 'SIAP'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="md:col-span-8 bg-zinc-200/30 border border-zinc-200/60 p-4 rounded-2xl flex items-center justify-center">
                          {(() => {
                            const subObj = submissions.find(s => s.nip === selectedPreviewDocNip);
                            const docMeta = subObj?.documents[selectedPreviewDocType];
                            const isExcluded = !selectedDocTypesBundle[selectedPreviewDocType];

                            if (!subObj) return <div className="text-zinc-400 p-8 text-xs italic">Hubungkan nama pegawai di bar kiri</div>;
                            
                            if (!docMeta) {
                              return (
                                <div className="bg-white border text-center border-red-100 text-red-800 p-8 rounded-xl space-y-2 text-xs w-full max-w-sm">
                                  <AlertTriangle className="h-6 w-6 text-red-500 mx-auto" />
                                  <p className="font-bold">File Berkas Berkenaan Belum Terunggah</p>
                                  <p className="text-zinc-500 text-[11px]">Pegawai bersangkutan belum menyelesaikan atau belum mengunggah dokumen fisik [{DOCUMENT_MAPPING[selectedPreviewDocType] || selectedPreviewDocType}] ke sistem pendaftaran.</p>
                                </div>
                              );
                            }

                            if (isExcluded) {
                              return (
                                <div className="bg-white border text-center border-zinc-200 text-zinc-500 p-8 rounded-xl space-y-2 text-xs w-full max-w-sm">
                                  <Layers className="h-6 w-6 text-zinc-400 mx-auto" />
                                  <p className="font-bold">Macam Dokumen Ini Dikecualikan</p>
                                  <p className="text-zinc-400 text-[11px]">Jenis berkas [{selectedPreviewDocType}] sedang Anda matikan pada kotak preferensi "Konfigurasi Bundel" di sebelah kiri.</p>
                                </div>
                              );
                            }

                            const urlStr = docMeta.fileUrl || '';
                            const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(docMeta.fileName || '') || urlStr.startsWith('data:image/');
                            const isMockPdf = urlStr === 'mock_pdf_content';

                            if (!isMockPdf) {
                              let safeUrl = '';
                              if (urlStr.startsWith('data:') || urlStr.startsWith('http://') || urlStr.startsWith('https://') || urlStr.startsWith('blob:')) {
                                safeUrl = urlStr;
                              } else if (urlStr) {
                                const pathWithSlash = urlStr.startsWith('/') ? urlStr : `/${urlStr}`;
                                const origin = window.location.origin;
                                if (origin && origin !== 'null' && origin !== 'undefined') {
                                  const cleanOrigin = origin.endsWith('/') ? origin.slice(0, -1) : origin;
                                  safeUrl = `${cleanOrigin}${pathWithSlash}`;
                                } else {
                                  safeUrl = pathWithSlash;
                                }
                              }

                              if (isImage) {
                                return (
                                  <div className="w-full max-w-xl shadow-md border border-zinc-200 rounded-xl overflow-hidden bg-white">
                                    <div className="p-3 bg-gradient-to-r from-blue-700 to-orange-500 text-white flex items-center justify-between text-xs font-mono">
                                      <span className="truncate mr-2 font-bold">{docMeta.fileName}</span>
                                      <div className="flex items-center space-x-2 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => setPreviewFile({
                                            id: selectedPreviewDocType,
                                            label: DOCUMENT_MAPPING[selectedPreviewDocType] || selectedPreviewDocType,
                                            name: docMeta.fileName,
                                            url: docMeta.fileUrl
                                          })}
                                          className="bg-white hover:bg-zinc-100 text-blue-700 font-bold text-[10px] px-2.5 py-1 rounded transition-colors cursor-pointer"
                                        >
                                          Perbesar
                                        </button>
                                        <span className="bg-emerald-500 text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded leading-none">ASLI - LAYOUT</span>
                                      </div>
                                    </div>
                                    <div className="p-4 flex items-center justify-center bg-zinc-50 min-h-[480px]">
                                      <img 
                                        src={safeUrl} 
                                        alt={docMeta.fileName} 
                                        className="max-h-[440px] object-contain rounded border border-zinc-200 shadow-xs"
                                        referrerPolicy="no-referrer"
                                      />
                                    </div>
                                  </div>
                                );
                              }

                              return (
                                <div className="w-full max-w-xl shadow-md border border-zinc-200 rounded-xl overflow-hidden bg-white flex flex-col">
                                  <div className="p-3 bg-gradient-to-r from-blue-700 to-orange-500 text-white flex items-center justify-between text-xs font-mono font-sans font-bold">
                                    <span className="truncate mr-3">{docMeta.fileName}</span>
                                    <div className="flex items-center space-x-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewFile({
                                          id: selectedPreviewDocType,
                                          label: DOCUMENT_MAPPING[selectedPreviewDocType] || selectedPreviewDocType,
                                          name: docMeta.fileName,
                                          url: docMeta.fileUrl
                                        })}
                                        className="bg-white hover:bg-zinc-100 text-blue-700 font-bold text-[10px] px-2.5 py-1 rounded transition-colors cursor-pointer"
                                      >
                                        Layar Penuh
                                      </button>
                                      <span className="bg-emerald-500 text-white font-bold text-[9px] px-1.5 py-0.5 rounded leading-none">ASLI - PDF</span>
                                    </div>
                                  </div>
                                  <div className="p-2 bg-zinc-50 flex-1 min-h-[480px] max-h-[60vh] overflow-y-auto">
                                    <PdfCanvasViewer url={safeUrl} zoom={65} />
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div className="w-full max-w-xl shadow-md border border-zinc-205 border-zinc-200 rounded-xl overflow-hidden bg-white">
                                <div className="p-3 bg-gradient-to-r from-blue-700 to-orange-500 text-white flex items-center justify-between text-xs font-mono">
                                  <span>{docMeta.fileName}</span>
                                  <span className="bg-emerald-500 text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded leading-none">VALID - READY</span>
                                </div>

                                <div className="p-8 font-serif text-left leading-relaxed text-zinc-900 bg-white min-h-[500px]" style={{ fontSize: '11px' }}>
                                  <div className="text-center space-y-1 font-sans border-b-2 border-double border-zinc-900 pb-3">
                                    <h4 className="font-bold text-[11px] tracking-wider uppercase text-zinc-900">Pemerintah Kota Jambi</h4>
                                    <h5 className="font-bold text-[9px] uppercase tracking-wide text-zinc-800">Badan Kepegawaian Dan Pengembangan Sumber Daya Manusia Daerah Kota Jambi</h5>
                                    <p className="text-[7.5px] text-zinc-400 font-normal italic">Jalan Kapten A. Zaidi Saleh, Kelurahan Paal Lima, Kecamatan Kota Baru, Kota Jambi, Jambi</p>
                                  </div>

                                  <div className="mt-6 space-y-3">
                                    {selectedPreviewDocType === 'drh' ? (
                                      <>
                                        <p className="font-bold text-center underline font-sans text-xs uppercase text-zinc-950">Daftar Riwayat Hidup (DRH) Resmi</p>
                                        <table className="w-full text-[11px] mt-4 font-sans">
                                          <tbody>
                                            <tr className="border-b border-zinc-100"><td className="py-1.5 font-bold w-1/3 text-zinc-650">Nama Lengkap PNS</td><td className="py-1.5 text-zinc-900 font-semibold">: {subObj.nama}</td></tr>
                                            <tr className="border-b border-zinc-100"><td className="py-1.5 font-bold text-zinc-650">Nomor Induk Pegawai</td><td className="py-1.5 text-zinc-900 font-mono">: {subObj.nip}</td></tr>
                                            <tr className="border-b border-zinc-100"><td className="py-1.5 font-bold text-zinc-650">Perangkat Daerah / OPD</td><td className="py-1.5 text-zinc-900">: {subObj.perangkatDaerah}</td></tr>
                                            <tr className="border-b border-zinc-100"><td className="py-1.5 font-bold text-zinc-650">Pangkat-Golongan</td><td className="py-1.5 text-zinc-900">: Pembina - IV/u</td></tr>
                                            <tr className="border-b border-zinc-100"><td className="py-1.5 font-bold text-zinc-650">Instansi Pengusul</td><td className="py-1.5 text-zinc-900">: BKPSDMD Kota Jambi</td></tr>
                                          </tbody>
                                        </table>
                                        <p className="text-[9px] text-zinc-400 italic pt-6 font-sans">Data telah bersertifikasi sah oleh SIM-ASN terpusat Jambi.</p>
                                      </>
                                    ) : selectedPreviewDocType === 'suratDisiplin' ? (
                                      <>
                                        <p className="font-bold text-center underline font-sans text-xs uppercase text-zinc-950">Surat Keterangan Bebas Hukuman Disiplin</p>
                                        <div className="mt-4 space-y-3 font-sans text-[11px] leading-relaxed text-justify">
                                          <p>Dengan ini Kepala Badan Kepegawaian dan Pengembangan Sumber Daya Manusia Daerah Kota Jambi menetapkan secara mutlak bahwa:</p>
                                          <div className="bg-zinc-50 border p-3 rounded font-bold">
                                            <p>Nama: {subObj.nama}</p>
                                            <p className="font-mono text-zinc-500 font-normal">NIP: {subObj.nip}</p>
                                            <p className="font-normal text-zinc-650">Unit Kerja: {subObj.perangkatDaerah}</p>
                                          </div>
                                          <p>Dalam kurun waktu kedinasan pengabdian yang dipersayaratkan, PNS yang bersangkutan memiliki catatan disiplin luar biasa bersih, tidak pernah dijatuhi sanksi hukuman sedang maupun berat, serta senantiasa menjunjung tinggi nilai integritas aparatur sipil negara.</p>
                                        </div>
                                      </>
                                    ) : (
                                      <>
                                        <p className="font-bold text-center underline font-sans text-xs uppercase text-zinc-950">Draft Kelengkapan Dokumen Usul</p>
                                        <p className="text-[10px] text-center font-bold font-sans text-teal-700 uppercase">Verifikasi Portofolio Valid</p>
                                        <div className="mt-4 space-y-3 font-sans text-[11px] leading-relaxed text-justify">
                                          <p>Dokumen digital di bawah ini merupakan draft sah hasil unggahan berkas asli fisik berbentuk pdf dari PNS:</p>
                                          <div className="bg-zinc-50 border p-3 rounded text-zinc-805">
                                            <p className="font-bold">Pegawai: {subObj.nama}</p>
                                            <p className="font-mono text-zinc-400">NIP: {subObj.nip}</p>
                                            <p>Berkas Dokumen: {DOCUMENT_MAPPING[selectedPreviewDocType] || selectedPreviewDocType}</p>
                                          </div>
                                          <p className="text-zinc-500 italic text-[10px]">Telah disaring, diinspeksi, dan dideclare valid oleh unit verifikator BKPSDMD Kota Jambi.</p>
                                        </div>
                                      </>
                                    )}

                                    <div className="mt-8 flex justify-between items-end font-sans pt-4 border-t border-zinc-100">
                                      <div className="text-[8px] text-zinc-400 font-mono">
                                        <p>REF_ID: SATYA_{subObj.nip}</p>
                                      </div>
                                      <div className="text-left space-y-0.5 text-[10px]">
                                        <p className="font-bold text-zinc-900 leading-none">Menyetujui Verifikator,</p>
                                        <div className="py-1 flex items-center space-x-1 border border-teal-200 px-1.5 bg-teal-50 rounded text-teal-800 font-bold max-w-[120px] mt-1 text-[9.5px]">
                                          <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                                          <span>ASN_TTE_VERIFIED</span>
                                        </div>
                                        <p className="font-bold text-zinc-800 pt-1 leading-none text-[10.5px]">BKPSDMD KOTA JAMBI</p>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    )}

                    {/* Bottom-Right Float Actions Pane for Compilation saving */}
                    <div className={`absolute bottom-4 right-4 z-20 flex flex-col items-stretch bg-white/98 backdrop-blur-md p-3.5 rounded-xl border border-zinc-200 shadow-2xl transition-all duration-200 ${
                      isBundlingPanelMinimized 
                        ? 'w-72 shadow-lg' 
                        : 'max-w-lg min-w-[320px] md:min-w-[480px]'
                    }`}>
                      {/* Header bar always present - Clickable to toggle collapse */}
                      <div 
                        onClick={() => setIsBundlingPanelMinimized(!isBundlingPanelMinimized)}
                        className="flex items-center justify-between pb-1.5 cursor-pointer select-none border-b border-zinc-100 mb-2 hover:opacity-90"
                        title={isBundlingPanelMinimized ? "Klik untuk memperbesar panel" : "Klik untuk memperkecil panel"}
                      >
                        <div className="flex items-center space-x-2.5">
                          <FolderArchive className="h-4 w-4 text-orange-500 shrink-0" />
                          <div className="text-left">
                            <p className="text-[9px] font-bold text-zinc-400 tracking-wider leading-none uppercase">Kompilasi & Unduh Portofolio</p>
                            <p className="text-xs text-zinc-800 font-extrabold mt-1 leading-none">{selectedSubmissionsForBundling.length} PNS Terpilih</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <span className="text-[9px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-extrabold uppercase">Ready</span>
                          <span className="p-1 hover:bg-zinc-100 rounded text-zinc-500 transition-colors">
                            {isBundlingPanelMinimized ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </span>
                        </div>
                      </div>

                      {isCompilingPdf ? (
                        <div className="flex items-center space-x-2.5 px-3 py-1.5 text-xs text-blue-700 font-bold shrink-0">
                          <RefreshCw className="h-4 w-4 animate-spin text-orange-500 font-bold" />
                          <span className="animate-pulse">{pdfCompileProgress || 'Sedang memproses...'}</span>
                        </div>
                      ) : (
                        !isBundlingPanelMinimized && (
                          <div className="space-y-3 pt-1 animate-fadeIn">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <button
                                type="button"
                                id="btn-simpan-file-lengkap"
                                onClick={() => handleSaveBundleFile('pdf_complete')}
                                className="px-3.5 py-2.5 bg-zinc-900 hover:bg-zinc-950 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center space-x-1.5 transition-all cursor-pointer border border-zinc-850 hover:border-zinc-900 hover:scale-[1.01] shadow-sm"
                                title="Unduh seluruh portofolio terpilih dalam 1 PDF (Disertai Lembar Sampul / Cover, Lembar Indeks, dan Daftar Isi)"
                              >
                                <Download className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                                <div className="text-left">
                                  <span className="block font-bold text-left">1. Bundel Lengkap PDF</span>
                                  <span className="block text-[8.5px] font-medium text-zinc-400 leading-tight">Cover, Indeks + Semua Berkas</span>
                                </div>
                              </button>

                              <button
                                type="button"
                                id="btn-simpan-file-individu-saja"
                                onClick={() => handleSaveBundleFile('pdf_individual_only')}
                                className="px-3.5 py-2.5 bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center space-x-1.5 transition-all cursor-pointer hover:scale-[1.01] shadow-md shadow-orange-500/10 hover:shadow-orange-500/20"
                                title="Unduh berkas portofolio asli tiap pegawai terpisah (Khusus isi dokumen, disimpan otomatis sesuai nama lengkap beserta gelar yang benar)"
                              >
                                <Download className="h-3.5 w-3.5 text-amber-300 shrink-0 animate-bounce" />
                                <div className="text-left">
                                  <span className="block font-bold text-left">2. Dokumen Individu Saja</span>
                                  <span className="block text-[8.5px] font-medium text-orange-200 leading-tight flex items-center">Format Nama & Gelar Rapi</span>
                                </div>
                              </button>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === 'kemendagri' ? (
            <div className="p-6 md:p-8 space-y-8 bg-zinc-50/20">
              {/* Stats Overview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-zinc-150 shadow-6xs flex items-center space-x-4">
                  <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                    <Award className="h-6 w-6" />
                  </div>
                  <div>
                    <h5 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Hasil Kemendagri Selesai</h5>
                    <p className="text-xl font-black text-zinc-900">
                      {submissions.filter(s => s.kemendagriStatus === 'Diterima').length} <span className="text-xs font-normal text-zinc-500">PNS</span>
                    </p>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-zinc-150 shadow-6xs flex items-center space-x-4">
                  <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h5 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Sertifikat Telah Diambil</h5>
                    <p className="text-xl font-black text-zinc-900">
                      {submissions.filter(s => s.kemendagriStatus === 'Diterima' && s.certificateCollected).length} <span className="text-xs font-normal text-zinc-500">PNS</span>
                    </p>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-zinc-150 shadow-6xs flex items-center space-x-4">
                  <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
                    <Clock className="h-6 w-6" />
                  </div>
                  <div>
                    <h5 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Sertifikat Belum Diambil</h5>
                    <p className="text-xl font-black text-zinc-900">
                      {submissions.filter(s => s.kemendagriStatus === 'Diterima' && !s.certificateCollected).length} <span className="text-xs font-normal text-zinc-500">PNS</span>
                    </p>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-zinc-150 shadow-6xs flex items-center space-x-4">
                  <div className="p-3 bg-zinc-50 text-zinc-650 rounded-xl">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div>
                    <h5 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Dokumen SK Diunggah</h5>
                    <p className="text-xl font-black text-zinc-900">
                      {(systemSettings.releasedFiles || []).length} <span className="text-xs font-normal text-zinc-500">Berkas</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Two Column Workspace */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Left Column: Pengumuman & File Uploads (lg:col-span-5) */}
                <div className="lg:col-span-5 space-y-6">
                  
                  {/* Menu Upload PDF/Excel/Word */}
                  <div className="p-6 bg-white border border-zinc-200/80 rounded-2xl shadow-6xs space-y-4">
                    <div className="flex items-center space-x-2 border-b border-zinc-100 pb-3">
                      <Upload className="h-4 w-4 text-blue-600 animate-pulse" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-800">Unggah Daftar Penerima SK Kemendagri</h4>
                    </div>

                    <p className="text-[11px] text-zinc-400 leading-normal">
                      Sediakan berkas PDF/Excel/Word daftar nama-nama PNS penerima penghargaan yang pengusulannya sudah sah keluar dari Kemendagri agar dapat diunduh oleh Pegawai.
                    </p>

                    <div className="space-y-3 pt-1">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase">Nama / Judul Berkas</label>
                        <input
                          type="text"
                          value={newFileTitle}
                          onChange={(e) => setNewFileTitle(e.target.value)}
                          placeholder="Contoh: Lampiran Nama Penerima Satyalancana 2026"
                          className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 bg-zinc-50/50"
                        />
                      </div>

                      <div className="relative border-2 border-dashed border-zinc-250 hover:border-blue-500 rounded-xl p-6 text-center bg-zinc-50/30 transition-all cursor-pointer">
                        <input
                          type="file"
                          accept=".pdf,.xlsx,.csv,.xls,.doc,.docx"
                          onChange={handleUploadOutcomeFile}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          disabled={isUploadingOutcomes}
                        />
                        <div className="space-y-1.5">
                          <Upload className="mx-auto h-5 w-5 text-zinc-400" />
                          <div className="text-xs text-zinc-650">
                            {isUploadingOutcomes ? (
                              <span className="text-blue-600 font-bold animate-pulse">Sedang mengunggah...</span>
                            ) : (
                              <span>Pilih berkas dari perangkat Anda</span>
                            )}
                          </div>
                          <p className="text-[10px] text-zinc-400">Mendukung PDF, Word, Excel (Max 15MB)</p>
                        </div>
                      </div>
                    </div>

                    {/* List of Uploaded Files */}
                    <div className="space-y-2 pt-2 border-t border-zinc-100">
                      <h5 className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide">Daftar Berkas Terunggah</h5>
                      {(!systemSettings.releasedFiles || systemSettings.releasedFiles.length === 0) ? (
                        <p className="text-[11px] text-zinc-405 italic p-3 text-center bg-zinc-50 rounded-lg">Belum ada berkas daftar nama diunggah.</p>
                      ) : (
                        <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                          {systemSettings.releasedFiles.map((file) => (
                            <div key={file.id} className="p-2.5 bg-zinc-50 border border-zinc-150 rounded-xl flex items-center justify-between text-xs hover:bg-zinc-100/50 transition-all">
                              <div className="min-w-0 pr-3">
                                <p className="font-semibold text-zinc-800 truncate" title={file.title}>{file.title}</p>
                                <p className="text-[10px] text-zinc-400 truncate flex items-center">
                                  <span className="font-mono text-[9px] text-zinc-550 max-w-[120px] truncate block">{file.fileName}</span>
                                  <span className="mx-1">•</span>
                                  <span>{new Date(file.uploadedAt).toLocaleDateString('id-ID')}</span>
                                </p>
                              </div>
                              <div className="flex items-center space-x-1.5">
                                <a
                                  href={file.fileUrl}
                                  download={file.fileName}
                                  className="p-1 px-2 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded text-[10px] font-bold shrink-0 text-center"
                                  title="Unduh Berkas"
                                >
                                  Unduh
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOutcomeFile(file.id)}
                                  className="p-1 text-red-650 hover:bg-red-50 rounded shrink-0 cursor-pointer"
                                  title="Hapus Berkas"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Kelola Pengumuman Resmi */}
                  <div className="p-6 bg-white border border-zinc-200/80 rounded-2xl shadow-6xs space-y-4">
                    <div className="flex items-center space-x-2 border-b border-zinc-100 pb-3">
                      <MessageSquare className="h-4 w-4 text-emerald-600" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-800">Kelola Pengumuman Pegawai</h4>
                    </div>

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-3">
                        <div className="col-span-2 space-y-1">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase">Judul Pengumuman</label>
                          <input
                            type="text"
                            value={newAnnTitle}
                            onChange={(e) => setNewAnnTitle(e.target.value)}
                            placeholder="Contoh: Pengambilan Piagam Satyalancana"
                            className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 bg-zinc-50/50"
                          />
                        </div>
                        <div className="col-span-1 space-y-1">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase">Kategori</label>
                          <select
                            value={newAnnCategory}
                            onChange={(e) => setNewAnnCategory(e.target.value as 'URGENT' | 'PENGUMUMAN' | 'INFORMASI')}
                            className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 bg-zinc-50/50 text-[10px] font-semibold"
                          >
                            <option value="URGENT">URGENT</option>
                            <option value="PENGUMUMAN">PENGUMUMAN</option>
                            <option value="INFORMASI">INFORMASI</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase">Isi Pengumuman</label>
                        <textarea
                          rows={3}
                          value={newAnnContent}
                          onChange={(e) => setNewAnnContent(e.target.value)}
                          placeholder="Isikan pesan pengumuman pengusulan lengkap..."
                          className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 bg-zinc-50/50"
                        />
                      </div>

                      {/* Upload lampiran berkas */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide">Lampiran Dokumen Tambahan (Opsional)</label>
                        {newAnnAttachmentName ? (
                          <div className="p-2.5 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between text-xs">
                            <span className="font-semibold text-green-900 truncate max-w-[200px]" title={newAnnAttachmentName}>
                              📎 {newAnnAttachmentName}
                            </span>
                            <button
                              type="button"
                              onClick={handleRemoveAnnAttachment}
                              className="text-red-650 hover:text-red-800 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              Hapus Berkas
                            </button>
                          </div>
                        ) : (
                          <div className="relative border border-dashed border-zinc-250 hover:border-emerald-500 rounded-lg p-3 text-center bg-zinc-50/50 transition-all cursor-pointer">
                            <input
                              type="file"
                              accept=".pdf,.xlsx,.csv,.xls,.doc,.docx"
                              onChange={handleUploadAnnAttachment}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              disabled={isUploadingAnnAttachment}
                            />
                            <div className="flex items-center justify-center gap-1.5 text-xs text-zinc-650">
                              <Upload className="h-3.5 w-3.5 text-zinc-400" />
                              <span>{isUploadingAnnAttachment ? 'Membaca berkas...' : 'Sisipkan Berkas Lampiran .pdf/.docx/.xlsx'}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleAddAnnouncement}
                        className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
                      >
                        Terbitkan Pengumuman Resmi
                      </button>
                    </div>

                    {/* Announcement Board Feed */}
                    <div className="space-y-2 pt-2 border-t border-zinc-100">
                      <h5 className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide">Papan Pengumuman Aktif</h5>
                      {(!systemSettings.announcements || systemSettings.announcements.length === 0) ? (
                        <p className="text-[11px] text-zinc-405 italic p-3 text-center bg-zinc-50 rounded-lg">Belum ada pengumuman yang aktif diterbitkan.</p>
                      ) : (
                        <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1 text-left">
                          {systemSettings.announcements.map((ann) => (
                            <div key={ann.id} className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-1 text-xs relative group text-left">
                              <button
                                type="button"
                                onClick={() => handleDeleteAnnouncement(ann.id)}
                                className="absolute top-2.5 right-2.5 p-1 text-red-500 hover:bg-red-50 rounded opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                                title="Hapus Pengumuman"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                              <div className="flex items-center space-x-2">
                                <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold ${
                                  ann.category === 'URGENT' ? 'bg-red-100 text-red-750' : ann.category === 'PENGUMUMAN' ? 'bg-blue-100 text-blue-755' : 'bg-emerald-100 text-emerald-755'
                                }`}>
                                  {ann.category}
                                </span>
                                <span className="text-[9px] text-zinc-400">{new Date(ann.createdAt).toLocaleString('id-ID')}</span>
                              </div>
                              <h6 className="font-bold text-zinc-900 leading-tight pr-5">{ann.title}</h6>
                              <p className="text-[11px] text-zinc-650 leading-normal whitespace-pre-line">{ann.content}</p>
                              {ann.attachmentName && ann.attachmentUrl && (
                                <div className="mt-2 text-right">
                                  <a
                                    href={ann.attachmentUrl}
                                    download={ann.attachmentName}
                                    className="inline-flex items-center gap-1 text-[10px] bg-white border border-zinc-200 rounded px-2 py-0.5 font-bold text-blue-650 hover:text-blue-800 hover:bg-zinc-50 cursor-pointer shadow-6xs"
                                  >
                                    <Download className="h-3 w-3" />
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

                {/* Right Column: submissions with Disetujui status for handovers (lg:col-span-7) */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="p-6 bg-white border border-zinc-200/80 rounded-2xl shadow-6xs space-y-5">
                    
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-150 pb-3 text-left">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-800 flex items-center">
                          <ListChecks className="h-4 w-4 mr-1.5 text-blue-600" />
                          Daftar Status Pengambilan Sertifikat & Piagam
                        </h4>
                        <p className="text-[10px] text-zinc-403">Khusus menyaring pegawai dengan berkas administrasi yang telah disetujui untuk BKPSDMD Kota Jambi.</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleExportHandoversToExcel}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all shadow-3xs cursor-pointer select-none border border-emerald-700"
                        >
                          <Download className="h-3 w-3" />
                          <span>Ekspor Excel (.csv)</span>
                        </button>
                        <div className="text-[10px] font-semibold text-zinc-650 bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1 flex items-center shrink-0 w-fit">
                          <span>Terpilih: {getFilteredHandovers().length} PNS</span>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto text-left">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-bold uppercase text-[9px] tracking-wider">
                            <th className="p-3">Nama PNS & NIP</th>
                            <th className="p-3">Unit Perangkat Daerah</th>
                            <th className="p-3 text-center">Status Kemendagri</th>
                            <th className="p-3 text-right">Serah Terima Fisik</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 text-zinc-700">
                          {(() => {
                            const filteredSubsList = submissions
                              .filter(s => s.status === 'Disetujui')
                              .filter(s => {
                                const matchesSearch = s.nama.toLowerCase().includes(searchQuery.toLowerCase()) || s.nip.includes(searchQuery);
                                const matchesOpd = selectedOpd === '' ? true : s.perangkatDaerah === selectedOpd;
                                const matchesYear = selectedYearFilter === 'All' ? true : s.tahun === selectedYearFilter;
                                const matchesPeriod = selectedPeriodFilter === 'All' ? true : s.periode === selectedPeriodFilter;
                                return matchesSearch && matchesOpd && matchesYear && matchesPeriod;
                              });

                            if (filteredSubsList.length === 0) {
                              return (
                                <tr>
                                  <td colSpan={4} className="p-6 text-center text-zinc-405 italic bg-zinc-50/40 rounded-xl">
                                    Tidak ada berkas berstatus 'Disetujui' sesuai kriteria pencarian / verifikasi.
                                  </td>
                                </tr>
                              );
                            }

                            return filteredSubsList.map((sub) => {
                              const { kategoriBadge } = getSubmissionCategory(sub, activeYearState);
                              return (
                                <tr key={sub.nip} className="hover:bg-zinc-50/40 transition-colors">
                                  <td className="p-3 min-w-[160px]">
                                    <p className="font-bold text-zinc-900 leading-tight">{sub.nama}</p>
                                    <p className="font-mono text-[9px] text-zinc-450 mt-0.5">NIP: {sub.nip}</p>
                                    <div className="mt-1">{kategoriBadge}</div>
                                  </td>
                                  <td className="p-3 text-[11px] text-zinc-500 leading-normal max-w-[180px] break-words" title={sub.perangkatDaerah}>
                                    {sub.perangkatDaerah}
                                  </td>
                                  <td className="p-3">
                                    <div className="flex justify-center">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const nextStatus = sub.kemendagriStatus === 'Diterima' ? 'Belum' : 'Diterima';
                                          if (onUpdateSubmissionFull) {
                                            onUpdateSubmissionFull(sub.nip, {
                                              kemendagriStatus: nextStatus,
                                              ...(nextStatus === 'Belum' ? { certificateCollected: false, certificateCollectedAt: undefined } : {})
                                            });
                                            triggerToast(`Status Kemendagri ${sub.nama} diubah!`, 'success');
                                          }
                                        }}
                                        className={`px-2 py-1 rounded text-[10px] font-extrabold cursor-pointer border flex items-center space-x-1 justify-center transition-all ${
                                          sub.kemendagriStatus === 'Diterima'
                                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                                            : 'bg-zinc-100/80 text-zinc-500 border-zinc-200 hover:bg-zinc-100 hover:text-zinc-700'
                                        }`}
                                      >
                                        {sub.kemendagriStatus === 'Diterima' ? (
                                          <>
                                            <Check className="h-3 w-3 shrink-0" />
                                            <span>Diterima</span>
                                          </>
                                        ) : (
                                          <>
                                            <Clock className="h-3 w-3 shrink-0" />
                                            <span>Belum Keluar</span>
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  </td>
                                  <td className="p-3 text-right">
                                    <div className="flex flex-col items-end space-y-1">
                                      {sub.kemendagriStatus === 'Diterima' ? (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const nextCollected = !sub.certificateCollected;
                                              if (onUpdateSubmissionFull) {
                                                onUpdateSubmissionFull(sub.nip, {
                                                  certificateCollected: nextCollected,
                                                  certificateCollectedAt: nextCollected ? new Date().toISOString() : undefined
                                                });
                                                triggerToast(`Serah terima sertifikat ${sub.nama} dicatat!`, 'success');
                                              }
                                            }}
                                            className={`px-2.5 py-1 rounded text-[10px] font-extrabold cursor-pointer border inline-flex items-center space-x-1.5 transition-all text-right ${
                                              sub.certificateCollected
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-250 hover:bg-emerald-100'
                                                : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                            }`}
                                          >
                                            {sub.certificateCollected ? (
                                              <>
                                                <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" />
                                                <span>✓ SUDAH DIAMBIL</span>
                                              </>
                                            ) : (
                                              <>
                                                <AlertTriangle className="h-3 w-3 shrink-0 text-amber-500" />
                                                <span>BELUM DIAMBIL</span>
                                              </>
                                            )}
                                          </button>
                                          {sub.certificateCollected && sub.certificateCollectedAt && (
                                            <p className="text-[9px] text-zinc-400 font-mono pr-1 text-right">
                                              Tgl: {new Date(sub.certificateCollectedAt).toLocaleDateString('id-ID')}
                                            </p>
                                          )}
                                        </>
                                      ) : (
                                        <span className="text-[10px] text-zinc-350 italic pr-3">Menunggu Kemendagri</span>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          ) : (
            filteredAccounts.length === 0 ? (
              <div className="p-12 text-center text-zinc-500 space-y-2">
                <span className="inline-block p-2.5 rounded-lg bg-zinc-100 text-zinc-400">
                  <Users className="h-6 w-6" />
                </span>
                <p className="text-xs font-bold text-zinc-900">Tidak ada pegawai yang cocok</p>
                <p className="text-[11px] text-zinc-400">Coba sesuaikan kata kunci pencarian atau filter instansi Anda.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 text-zinc-500 text-[10px] uppercase font-bold border-b border-zinc-200">
                      <th className="p-4 pl-6">Pegawai</th>
                      <th className="p-4">NIP, Email & No. WA</th>
                      <th className="p-4">Perangkat Daerah</th>
                      <th className="p-4">Tanggal Registrasi</th>
                      <th className="p-4">Status Pengajuan</th>
                      <th className="p-4 pr-6 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-xs text-zinc-700">
                    {filteredAccounts.map((acc) => {
                      const sub = submissions.find((s) => s.nip === acc.nip);
                      return (
                        <tr key={acc.nip} className="hover:bg-zinc-50/50 transition-colors">
                          <td className="p-4 pl-6">
                            <div className="flex items-center space-x-3">
                              {acc.fotoUrl ? (
                                <img 
                                  src={acc.fotoUrl} 
                                  alt={acc.nama} 
                                  className="h-8 w-8 rounded-lg object-cover border border-zinc-200"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="h-8 w-8 rounded-lg bg-zinc-100 text-zinc-900 font-bold text-[11px] flex items-center justify-center border border-zinc-200">
                                  {acc.nama.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <p className="font-bold text-zinc-900 leading-tight">{acc.nama}</p>
                                {acc.role === 'petugas' ? (
                                  <span className="inline-flex items-center px-1.5 py-0.5 mt-1 rounded text-[9px] font-bold bg-indigo-55 text-indigo-800 border border-indigo-200">
                                    Petugas Verifikasi
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-1.5 py-0.5 mt-1 rounded text-[9px] font-medium bg-zinc-100 text-zinc-550 border border-zinc-200">
                                    Pegawai (Pengusul)
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
   
                          <td className="p-4">
                            <p className="font-mono text-zinc-900">NIP: {acc.nip}</p>
                            <p className="text-[10px] text-zinc-400 mt-0.5">{acc.email || '-'}</p>
                            {acc.whatsapp ? (
                              <p className="text-[10px] text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
                                <span className="bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded text-[9px] font-mono border border-emerald-200">WA: {acc.whatsapp}</span>
                              </p>
                            ) : (
                              <p className="text-[10px] text-zinc-400 italic mt-0.5">No. WA belum diisi</p>
                            )}
                          </td>
   
                          <td className="p-4 text-zinc-650 max-w-xs truncate" title={acc.perangkatDaerah}>
                            {acc.perangkatDaerah}
                          </td>
   
                          <td className="p-4 text-zinc-500">
                            {acc.registeredAt 
                              ? new Date(acc.registeredAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                              : '-'
                            }
                          </td>
   
                          <td className="p-4">
                            {sub ? (
                              sub.status === 'Menunggu Verifikasi' && (
                                <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                  Antrian
                                </span>
                              ) ||
                              sub.status === 'Diproses' && (
                                <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-blue-50 text-blue-750 border border-blue-200">
                                  Diproses
                                </span>
                              ) ||
                              sub.status === 'Perlu Revisi' && (
                                <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-red-50 text-red-800 border border-red-200">
                                  Revisi
                                </span>
                              ) ||
                              sub.status === 'Disetujui' && (
                                <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  Data Valid - Disetujui
                                </span>
                              )
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-medium text-zinc-400 bg-zinc-50 italic">
                                Belum Mengajukan
                              </span>
                            )}
                          </td>
   
                          <td className="p-4 pr-6 text-right">
                            <div className="flex items-center justify-end space-x-2">
                              {sub && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedSubmission(sub);
                                    setShowRevisionInput(false);
                                    setRevisionNotes(sub.notes || '');
                                  }}
                                  className="p-1 px-2.5 text-zinc-900 hover:text-zinc-950 bg-white hover:bg-zinc-50 rounded-lg border border-zinc-200 text-xs font-bold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                                  title="Periksa Berkas Usulan"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span className="hidden xl:inline">Periksa</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleEditAccountClick(acc)}
                                className="p-1 px-2.5 text-zinc-900 hover:text-zinc-950 bg-white hover:bg-zinc-50 rounded-lg border border-zinc-200 text-xs font-bold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                                title="Edit Profil Pegawai"
                              >
                                <Pencil className="h-3.5 w-3.5 text-zinc-550" />
                                <span className="hidden xl:inline">Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDialog({
                                    isOpen: true,
                                    title: 'Hapus Pegawai Terdaftar',
                                    message: `Apakah Anda yakin ingin menghapus pegawai ${acc.nama} (NIP: ${acc.nip})? Seluruh data pengajuan milik pegawai ini juga akan dihapus secara permanen.`,
                                    onConfirm: async () => {
                                      if (onDeleteAccount) {
                                        await onDeleteAccount(acc.nip);
                                        triggerToast('Satu pegawai dan seluruh data usulannya berhasil dihapus!', 'success');
                                      }
                                      setConfirmDialog(null);
                                    }
                                  });
                                }}
                                className="p-1 px-2.5 text-red-650 hover:text-red-750 bg-red-50 hover:bg-red-100 rounded-lg border border-transparent text-xs font-bold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                                title="Hapus Pegawai"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span className="hidden xl:inline">Hapus</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          )}

        </div>

      </main>
    </div>

      {/* --- MODAL DEEP REVIEWER FILES PANEL --- */}
      {selectedSubmission && activeReviewUser && (
        <div className="fixed inset-0 bg-blue-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl overflow-hidden flex flex-col my-8 max-h-[90vh] border border-blue-200">
            
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-700 to-orange-500 text-white p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-3">
                <CircleUser className="h-8 w-8 text-zinc-400" />
                <div>
                  <h4 className="font-bold text-sm">Lembar Verifikasi Dokumen Satyalancana</h4>
                  <p className="text-[11px] text-zinc-400">Verifikasi berkas usulan milik: <strong className="text-white font-medium">{selectedSubmission.nama}</strong></p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="text-zinc-400 hover:text-white font-semibold text-xs cursor-pointer"
              >
                Tutup [X]
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-6 bg-zinc-50/50">
              
              {/* Employee brief BIO details */}
              <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-[0_1px_3px_rgba(0,0,0,0.01)] grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                <div className="flex items-center space-x-3">
                  <img src={activeReviewUser.fotoUrl} alt={activeReviewUser.nama} className="h-12 w-12 rounded-lg object-cover border border-zinc-200" />
                  <div>
                    <h5 className="font-bold text-zinc-900 text-xs">{activeReviewUser.nama}</h5>
                    <p className="text-[10px] text-zinc-500">NIP. {activeReviewUser.nip}</p>
                    <p className="text-[10px] text-zinc-400">{activeReviewUser.email}</p>
                    {activeReviewUser.whatsapp ? (
                      <div className="mt-1 flex items-center space-x-1">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          WA: {activeReviewUser.whatsapp}
                        </span>
                      </div>
                    ) : (
                      <p className="text-[9px] text-zinc-400 italic mt-0.5">No. WA belum diisi</p>
                    )}
                  </div>
                </div>
                <div className="text-xs text-zinc-600">
                  <span className="font-bold text-zinc-700 block">Perangkat Daerah / OPD:</span>
                  {activeReviewUser.perangkatDaerah}
                </div>
                <div className="text-xs text-zinc-650 text-zinc-600">
                  <span className="font-bold text-zinc-700 block">Status Saat Ini:</span>
                  {selectedSubmission.status === 'Menunggu Verifikasi' && (
                    <span className="inline-flex px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-[10px] font-bold mt-1 border border-amber-200 uppercase tracking-wide">
                      Menunggu Verifikasi
                    </span>
                  )}
                  {selectedSubmission.status === 'Diproses' && (
                    <span className="inline-flex px-2.5 py-1 rounded-lg bg-blue-50 text-blue-750 text-[10px] font-bold mt-1 border border-blue-200 tracking-wide uppercase">
                      Sedang Diproses
                    </span>
                  )}
                  {selectedSubmission.status === 'Perlu Revisi' && (
                    <span className="inline-flex px-2.5 py-1 rounded-lg bg-red-50 text-red-800 text-[10px] font-bold mt-1 border border-red-250 tracking-wide uppercase">
                      Perlu Revisi Dokumen
                    </span>
                  )}
                  {selectedSubmission.status === 'Disetujui' && (
                    <span className="inline-flex px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[10px] font-bold mt-1 border border-emerald-250 tracking-wide uppercase">
                      Dokumen Disetujui
                    </span>
                  )}
                </div>
              </div>

              {/* LAYANAN BKD & RIWAYAT SLKS SEBELUMNYA */}
              <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-[0_1px_3px_rgba(0,0,0,0.01)] space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-150 pb-2">
                  <div className="flex items-center space-x-2">
                    <Award className="h-5 w-5 text-amber-600" />
                    <h5 className="text-xs font-black text-zinc-900 uppercase tracking-wider">Verifikasi Riwayat Satyalancana (SLKS)</h5>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-100 text-zinc-650 border border-zinc-200">
                    Masa Kerja CPNS: {getSubmissionCategory(selectedSubmission, activeYearState).years} Tahun
                  </span>
                </div>

                {/* Regulatory banner from BKD */}
                <div className="p-3 bg-blue-50/70 border border-blue-150 text-blue-900 rounded-lg text-[10px] sm:text-[11px] leading-relaxed font-bold flex items-start space-x-2">
                  <span className="text-base shrink-0">📢</span>
                  <p>
                    <strong>REGULASI BKD KOTA JAMBI:</strong> Jika petikan/piagam fisik SLKS hilang dan tidak memiliki salinan digital (softcopy), pegawai diperbolehkan mengunggah <strong>Surat Tanda Penerimaan Laporan Kehilangan asli dari Kepolisian</strong> sebagai penggantinya di berkas penunjang.
                  </p>
                </div>

                {!selectedSubmission.hasSlks ? (
                  <div className="p-3.5 bg-zinc-50 rounded-lg border border-zinc-150 text-[11px] text-zinc-650 font-bold">
                    💡 PEGAWAI MENYATAKAN: <u>BELUM PERNAH</u> memiliki penghargaan Satyalancana Karya Satya sebelumnya. Pengusulan jenjang kembali dari awal (10 Tahun - Perunggu).
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* SLKS 10 TAHUN */}
                    <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-200 space-y-2">
                      <div className="flex items-center justify-between border-b border-zinc-150 pb-1.5">
                        <span className="text-[10px] font-black text-zinc-500">RIWAYAT SLKS X TAHUN</span>
                        {selectedSubmission.documents['_prevSlks10LostButS20Exists']?.fileUrl === 'true' ? (
                          <span className="px-1.5 py-0.5 rounded text-[8px] bg-amber-100 text-amber-800 border border-amber-250 font-extrabold uppercase">
                            ℹ️ SK 10 HILANG (SK 20 ADA)
                          </span>
                        ) : selectedSubmission.documents['_prevSlks10Lost']?.fileUrl === 'true' ? (
                          <span className="px-1.5 py-0.5 rounded text-[8px] bg-red-100 text-red-750 font-extrabold uppercase border border-red-200">
                            🚨 SK HILANG
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[8px] bg-green-100 text-green-700 font-extrabold uppercase border border-green-250">
                            ✓ ADA FISIK
                          </span>
                        )}
                      </div>
                      
                      <div className="space-y-1 text-[11px] text-zinc-650 font-semibold">
                        {selectedSubmission.documents['_prevSlks10LostButS20Exists']?.fileUrl === 'true' ? (
                          <p className="text-[10px] italic text-zinc-500 leading-snug">
                            Sistem membebaskan pengisian SK 10 Tahun karena berkas & data SK 20 Tahun terbukti lengkap / terisi.
                          </p>
                        ) : (
                          <>
                            <p className="flex justify-between">
                              <span>{selectedSubmission.documents['_prevSlks10Lost']?.fileUrl === 'true' ? 'No. Lap Kehilangan:' : 'No. SK Piagam:'}</span>
                              <span className="font-extrabold text-zinc-900 text-right font-mono truncate max-w-[135px]" title={selectedSubmission.documents['_prevSlks10Number']?.fileUrl}>
                                {selectedSubmission.documents['_prevSlks10Number']?.fileUrl || '-'}
                              </span>
                            </p>
                            <p className="flex justify-between">
                              <span>{selectedSubmission.documents['_prevSlks10Lost']?.fileUrl === 'true' ? 'Tgl Kehilangan:' : 'Tanggal SK:'}</span>
                              <span className="font-extrabold text-zinc-900 text-right truncate max-w-[135px]" title={selectedSubmission.documents['_prevSlks10Date']?.fileUrl}>
                                {selectedSubmission.documents['_prevSlks10Date']?.fileUrl || '-'}
                              </span>
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    {/* SLKS 20 TAHUN */}
                    <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-200 space-y-2">
                      <div className="flex items-center justify-between border-b border-zinc-150 pb-1.5">
                        <span className="text-[10px] font-black text-zinc-500">RIWAYAT SLKS XX TAHUN</span>
                        {selectedSubmission.documents['_prevSlks20Lost']?.fileUrl === 'true' ? (
                          <span className="px-1.5 py-0.5 rounded text-[8px] bg-red-100 text-red-750 font-extrabold uppercase border border-red-200">
                            🚨 SK HILANG
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[8px] bg-green-100 text-green-700 font-extrabold uppercase border border-green-250">
                            ✓ ADA FISIK
                          </span>
                        )}
                      </div>
                      
                      <div className="space-y-1 text-[11px] text-zinc-650 font-semibold">
                        <p className="flex justify-between">
                          <span>{selectedSubmission.documents['_prevSlks20Lost']?.fileUrl === 'true' ? 'No. Lap Kehilangan:' : 'No. SK Piagam:'}</span>
                          <span className="font-extrabold text-zinc-900 text-right font-mono truncate max-w-[135px]" title={selectedSubmission.documents['_prevSlks20Number']?.fileUrl}>
                            {selectedSubmission.documents['_prevSlks20Number']?.fileUrl || '-'}
                          </span>
                        </p>
                        <p className="flex justify-between">
                          <span>{selectedSubmission.documents['_prevSlks20Lost']?.fileUrl === 'true' ? 'Tgl Kehilangan:' : 'Tanggal SK:'}</span>
                          <span className="font-extrabold text-zinc-900 text-right truncate max-w-[135px]" title={selectedSubmission.documents['_prevSlks20Date']?.fileUrl}>
                            {selectedSubmission.documents['_prevSlks20Date']?.fileUrl || '-'}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* OVERRIDE ACTION PANEL */}
                <div className="pt-3 border-t border-zinc-150 space-y-2.5">
                  <div className="flex items-center space-x-1.5">
                    <Settings className="h-4 w-4 text-zinc-500" />
                    <label className="text-xs font-black text-zinc-805 uppercase tracking-wide">
                      Penetapan Jenjang Sasaran Khusus (Override BKD):
                    </label>
                  </div>
                  
                  <div className="flex flex-wrap gap-2">
                    {[
                      { value: 'default', label: 'Bawaan Otomatis' },
                      { value: '10', label: '10 Thn (Perunggu)' },
                      { value: '20', label: '20 Thn (Perak)' },
                      { value: '30', label: '30 Thn (Emas)' },
                    ].map((opt) => {
                      const currentVal = selectedSubmission.documents?.['_adminOverrideCategory']?.fileUrl || 'default';
                      const isSelected = currentVal === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            const updatedDocs = { ...selectedSubmission.documents };
                            updatedDocs['_adminOverrideCategory'] = {
                              fileName: 'Target Kategori Paksaan Admin',
                              fileUrl: opt.value,
                              uploadedAt: new Date().toISOString()
                            };
                            
                            onUpdateStatus(selectedSubmission.nip, selectedSubmission.status, selectedSubmission.notes || '', updatedDocs);
                            
                            setSelectedSubmission({
                              ...selectedSubmission,
                              documents: updatedDocs
                            });

                            triggerToast(`Jenjang dicalonkan berhasil dipaksa ke: ${opt.label}`, 'success');
                          }}
                          className={`px-3 py-1.5 rounded-lg text-[10.5px] font-black transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-zinc-950 text-white shadow-xs focus:ring-2 focus:ring-zinc-500'
                              : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                          }`}
                        >
                          {isSelected ? '✓ ' : ''}{opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-zinc-400 font-semibold italic leading-snug">
                    * Gunakan opsi di atas apabila berkas piagam SLKS 10/20 tahun hilang, namun pegawai tetap diloloskan syarat khusus oleh BKD untuk mendaftar jenjang 20/30 tahun.
                  </p>
                </div>
              </div>

              {/* Documents Checklist verification files */}
              <div className="space-y-3">
                <h5 className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Berkas Penunjang Pengajuan</h5>
                          <div className="grid grid-cols-1 gap-2">
                  {DOCUMENT_MAPPING.map((doc) => {
                    // Skip SLKS mapping checking if employee doesn't have it
                    if (doc.id === 'slks' && !selectedSubmission.hasSlks) return null;

                    const fileEntry = selectedSubmission.documents[doc.id];
                    const hasFile = !!fileEntry;
                    const isFileRejected = hasFile && !!fileEntry.isRejected;

                    return (
                      <div 
                        key={doc.id} 
                        className={`p-3 rounded-lg border flex items-center justify-between text-xs gap-4 transition-all ${
                          isFileRejected 
                            ? 'bg-red-55/75 border-red-300 ring-1 ring-red-200' 
                            : 'bg-white border-zinc-200/80 shadow-6xs'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2">
                            <span className={`font-bold ${isFileRejected ? 'text-red-950' : 'text-zinc-900'}`}>{doc.label}</span>
                            {doc.required ? (
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${isFileRejected ? 'bg-red-600 text-white' : 'bg-zinc-100 text-zinc-500'}`}>Wajib</span>
                            ) : (
                              <span className="text-[9px] text-zinc-400 font-medium bg-zinc-50 px-1.5 py-0.5 rounded">Opsional</span>
                            )}
                            {isFileRejected && (
                              <span className="text-[9px] text-red-600 bg-red-100 px-1.5 py-0.5 rounded font-bold border border-red-200 uppercase tracking-wide">Bermasalah / Perlu Revisi</span>
                            )}
                          </div>
                          {hasFile ? (
                            <span className={`text-[10px] font-mono block mt-1 truncate ${isFileRejected ? 'text-red-800 font-semibold' : 'text-zinc-650'}`}>
                              {isFileRejected ? '✗ ' : '✓ '} {fileEntry.fileName}
                            </span>
                          ) : (
                            <span className="text-[10px] text-zinc-400 italic block mt-1">
                              Belum diupload oleh pegawai
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-2">
                          {hasFile ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const updatedDocs = { ...selectedSubmission.documents };
                                  if (updatedDocs[doc.id]) {
                                    updatedDocs[doc.id] = {
                                      ...updatedDocs[doc.id],
                                      isRejected: !updatedDocs[doc.id].isRejected
                                    };
                                    setSelectedSubmission({
                                      ...selectedSubmission,
                                      documents: updatedDocs
                                    });
                                  }
                                }}
                                className={`px-2 py-1 rounded font-bold text-[10px] transition-all cursor-pointer inline-flex items-center space-x-1.5 ${
                                  isFileRejected
                                    ? 'bg-red-600 text-white hover:bg-red-700 border border-red-600 shadow-sm'
                                    : 'bg-zinc-100 hover:bg-red-50 text-zinc-700 hover:text-red-650 border border-zinc-200 hover:border-red-200'
                                }`}
                                title={isFileRejected ? 'Tandai dokumen ini sudah Beres/Sesuai' : 'Tandai dokumen ini perlu direvisi'}
                              >
                                <AlertTriangle className="h-3 w-3" />
                                <span>{isFileRejected ? 'Perlu Revisi (Merah)' : 'Tandai Bermasalah'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setPreviewFile({
                                  id: doc.id,
                                  label: doc.label,
                                  name: fileEntry.fileName,
                                  url: fileEntry.fileUrl
                                })}
                                className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-800 border border-zinc-200 rounded font-bold text-[10px] transition-all cursor-pointer inline-flex items-center space-x-1"
                              >
                                <Eye className="h-3.5 w-3.5 text-zinc-500" />
                                <span>Pratinjau</span>
                              </button>
                            </>
                          ) : (
                            <span className="text-[10px] text-zinc-400 italic bg-zinc-50 px-2 py-1 rounded">
                              Kosong
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Show previous revision comments if present */}
              {selectedSubmission.notes && (
                <div className="bg-zinc-50 p-4 border border-zinc-200 text-zinc-900 rounded-lg space-y-1">
                  <p className="text-xs font-bold">Catatan Revisi Saat Ini:</p>
                  <p className="text-[11px] font-medium leading-relaxed">{selectedSubmission.notes}</p>
                </div>
              )}

              {/* Revision formulation text feedback panel */}
              {showRevisionInput && (
                <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg space-y-3">
                  <label className="block text-xs font-bold text-zinc-800">
                    Isikan Catatan Revisi Dokumen yang tidak Sesuai / Buram:
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={revisionNotes}
                    onChange={(e) => setRevisionNotes(e.target.value)}
                    placeholder="Contoh: SK Pangkat Terakhir halaman kedua terpotong dan tidak terbaca jelas. Mohon upload ulang dengan format scan PDF jelas."
                    className="w-full p-2.5 bg-white border border-zinc-200 rounded-lg text-xs text-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors"
                  />
                   <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleUpdateStatusAction('Perlu Revisi')}
                      className="px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-bold shadow-md transition-all cursor-pointer"
                    >
                      Kirim Feedback (Sistem)
                    </button>
                    {activeReviewUser.whatsapp && (
                      <button
                        type="button"
                        onClick={handleSendRevisionToWhatsApp}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Kirim & Hubungi WA Pegawai
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowRevisionInput(false);
                        setRevisionNotes('');
                      }}
                      className="px-3.5 py-1.5 hover:bg-zinc-100 text-zinc-650 text-zinc-600 rounded-lg border border-zinc-200 text-xs font-semibold transition-all cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Bottom Actions Decision Controls */}
            <div className="p-5 bg-white border-t border-zinc-200 flex flex-wrap justify-between items-center gap-3 shrink-0">
              
              {/* Reset simulator deletion tool for cleanup */}
              <button
                type="button"
                onClick={() => {
                  setConfirmDialog({
                    isOpen: true,
                    title: 'Hapus Berkas Pengajuan',
                    message: `Apakah Anda yakin ingin menghapus berkas pengajuan milik ${selectedSubmission.nama}? Tindakan ini bersifat permanen.`,
                    onConfirm: () => {
                      onDeleteSubmission(selectedSubmission.nip);
                      setSelectedSubmission(null);
                      setConfirmDialog(null);
                    }
                  });
                }}
                className="inline-flex items-center space-x-1.5 text-zinc-400 hover:text-red-650 hover:text-red-600 font-semibold text-xs py-2 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus Pengajuan</span>
              </button>

              {/* State modifiers selection */}
              <div className="flex items-center space-x-1.5">
                
                {/* Decision 1: Process */}
                {selectedSubmission.status === 'Menunggu Verifikasi' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatusAction('Diproses')}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center space-x-1.5"
                  >
                    <RefreshCw className="h-3 w-3 animate-spin" />
                    <span>Mulai Proses Verifikasi</span>
                  </button>
                )}

                {/* Decision 2: Ask Revision */}
                {selectedSubmission.status !== 'Disetujui' && !showRevisionInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowRevisionInput(true);
                      setRevisionNotes(selectedSubmission.notes || '');
                    }}
                    className="px-3.5 py-2 bg-white hover:bg-zinc-100 text-zinc-900 border border-zinc-200 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center space-x-1.5"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-zinc-500" />
                    <span>Minta Revisi Berkas</span>
                  </button>
                )}

                {/* Decision 3: Approve BKPSDMD */}
                {selectedSubmission.status !== 'Disetujui' && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDialog({
                        isOpen: true,
                        title: 'Validasi Persetujuan BKPSDMD',
                        message: `Setujui berkas usulan Satyalancana milik ${selectedSubmission.nama} untuk diproses dalam tahap penganugerahan oleh BKPSDMD Kota Jambi?`,
                        onConfirm: () => {
                          handleUpdateStatusAction('Disetujui');
                          setConfirmDialog(null);
                        }
                      });
                    }}
                    className="px-3.5 py-2 bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 text-white rounded-lg text-xs font-bold shadow-md transition-all cursor-pointer flex items-center space-x-1.5"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Setujui (Validasi BKPSDMD)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedSubmission(null)}
                  className="px-3.5 py-2 hover:bg-zinc-100 text-zinc-700 rounded-lg text-xs font-semibold border border-zinc-200 transition-all cursor-pointer"
                >
                  Keluar
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* --- ELECTRONIC ARSIP PREVIEW MODAL --- */}
      <DocumentPreviewModal 
        previewFile={previewFile ? {
          ...previewFile,
          nip: activeReviewUser?.nip,
          userName: activeReviewUser?.nama,
          userPerangkatDaerah: activeReviewUser?.perangkatDaerah
        } : null}
        onClose={() => setPreviewFile(null)}
      />

      {/* Toast Notification Container */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 transition-all duration-300">
          <div className={`p-4 rounded-xl shadow-lg border text-xs font-semibold flex items-center space-x-2.5 ${
            toast.type === 'success' 
              ? 'bg-gradient-to-r from-blue-900 to-orange-950 border-blue-800 text-white shadow-xl' 
              : toast.type === 'error' 
                ? 'bg-red-50 text-red-950 border-red-205' 
                : 'bg-white text-zinc-900 border-zinc-200'
          }`}>
            {toast.type === 'success' && <Check className="h-4 w-4 text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />}
            {toast.type === 'info' && <Activity className="h-4 w-4 text-zinc-550 text-zinc-500 shrink-0" />}
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 hover:opacity-75 focus:outline-none cursor-pointer">
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* --- ADD / EDIT PEGAWAI MODAL --- */}
      {showAccountModal && (
        <div className="fixed inset-0 bg-blue-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col border border-blue-200">
            
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-700 to-orange-500 text-white p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2.5">
                <CircleUser className="h-5 w-5 text-zinc-400" />
                <h4 className="font-bold text-sm">
                  {modalMode === 'add' ? 'Registrasi Pegawai / Petugas Baru' : 'Edit Profil Akun / Peran'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="text-zinc-400 hover:text-white transition-colors font-bold text-xs cursor-pointer"
              >
                Tutup [X]
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleSaveAccountSubmit} className="p-6 space-y-4 text-left">
              
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">NIP (Nomor Induk Pegawai) <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 198711202010011003"
                  value={formNip}
                  onChange={(e) => setFormNip(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all"
                />
                {modalMode === 'edit' && (
                  <p className="text-[10px] text-orange-600 font-semibold">• Sebagai Superadmin, Anda dapat mengubah NIP jika terdapat kesalahan input. Sistem akan mensinkronisasi seluruh usulan pegawai ini secara otomatis.</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Nama Lengkap <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Asep Saepudin, S.Kom."
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Alamat Email Institusi</label>
                <input
                  type="email"
                  placeholder="Contoh: asep.saepudin@jambikota.go.id"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Nomor WhatsApp Pegawai <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 08123456789 atau 628123456789"
                  value={formWhatsapp}
                  onChange={(e) => setFormWhatsapp(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Unit Perangkat Daerah (Satyalancana OPD) <span className="text-red-500">*</span></label>
                <select
                  required
                  value={formPerangkatDaerah}
                  onChange={(e) => setFormPerangkatDaerah(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all cursor-pointer"
                >
                  <option value="">-- Pilih Unit Perangkat Daerah --</option>
                  {OPD_LIST.map((opd, idx) => (
                    <option key={idx} value={opd}>
                      {opd}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Hak Akses / Peran (Role) <span className="text-red-500">*</span></label>
                <select
                  required
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as 'pegawai' | 'petugas')}
                  className="w-full text-xs p-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all cursor-pointer"
                >
                  <option value="pegawai">Pegawai Biasa (Pengusul Satyalancana)</option>
                  <option value="petugas">Petugas Verifikasi (Cek Kelengkapan Data Pegawai)</option>
                </select>
                {formRole === 'petugas' && (
                  <p className="text-[10px] text-indigo-700 font-semibold bg-indigo-50 p-2.5 rounded-lg leading-relaxed mt-1 border border-indigo-100">
                    ℹ️ <strong>Hak Akses Petugas:</strong> Akun ini akan langsung diarahkan ke Dashboard Petugas Verifikasi untuk meninjau status kelengkapan data, memeriksa persyaratan dokumen, serta memberikan instruksi catatan perbaikan data pegawai.
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Kata Sandi Akun (Password) <span className="text-red-500">*</span></label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    required
                    placeholder="Password untuk log-in. Default: 123"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    className="flex-1 text-xs p-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setFormPassword('123');
                      triggerToast('Sandi berhasil di-reset menjadi default "123"!', 'success');
                    }}
                    className="px-3 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 hover:border-zinc-300 rounded-lg text-xs font-bold transition-all flex items-center space-x-1 whitespace-nowrap cursor-pointer"
                    title="Reset ke Kata Sandi Default '123'"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-zinc-650" />
                    <span>Reset Default (123)</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-500 uppercase block">Foto Profil</label>
                <div className="flex items-center space-x-4">
                  {/* Photo Preview Indicator */}
                  <div className="h-14 w-14 rounded-full overflow-hidden bg-zinc-100 border border-zinc-300 flex items-center justify-center shrink-0 relative group shadow-sm">
                    {formFotoFile || formFotoUrl ? (
                      <img
                        src={formFotoFile ? URL.createObjectURL(formFotoFile) : formFotoUrl}
                        alt="Preview Foto"
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=256";
                        }}
                      />
                    ) : (
                      <CircleUser className="h-7 w-7 text-zinc-450" />
                    )}
                    {isUploadingFoto && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <RefreshCw className="h-4 w-4 animate-spin text-white" />
                      </div>
                    )}
                  </div>

                  {/* Upload Dropzone / Button */}
                  <div className="flex-1">
                    <label className="relative flex flex-col items-center justify-center px-4 py-3 bg-zinc-50 border border-dashed border-zinc-300 rounded-xl cursor-pointer hover:bg-zinc-100/70 hover:border-zinc-450 transition-all group">
                      <input
                        type="file"
                        accept="image/png, image/jpeg, image/jpg"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setFormFotoFile(file);
                          }
                        }}
                      />
                      <div className="flex flex-col items-center text-center space-y-1">
                        <Upload className="h-4 w-4 text-zinc-500 group-hover:text-zinc-800 transition-colors" />
                        <span className="text-xs font-semibold text-zinc-700">
                          {formFotoFile ? formFotoFile.name : 'Pilih atau drop berkas foto'}
                        </span>
                        <span className="text-[10px] text-zinc-450">PNG, JPG, atau JPEG max 5MB</span>
                      </div>
                    </label>
                    {formFotoFile && (
                      <div className="flex items-center justify-between mt-1.5 px-1">
                        <span className="text-[10px] text-zinc-500 font-medium">Foto siap diunggah saat simpan</span>
                        <button
                          type="button"
                          onClick={() => setFormFotoFile(null)}
                          className="text-[10px] text-red-650 font-bold hover:underline cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-2 pt-4 border-t border-zinc-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  className="px-4 py-2 hover:bg-zinc-100 text-zinc-700 rounded-lg text-xs font-semibold border border-zinc-200 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer"
                >
                  {modalMode === 'add' ? 'Daftarkan Pegawai' : 'Simpan Profil'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}



      {/* Custom Confirm Dialog Modal */}
      {confirmDialog && confirmDialog.isOpen && (
        <div className="fixed inset-0 bg-blue-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-lg border border-blue-100 max-w-md w-full overflow-hidden p-5 space-y-4">
            <div className="flex items-start space-x-3">
              <div className="h-9 w-9 rounded-lg bg-orange-50 border border-orange-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-4 w-4 text-orange-600" />
              </div>
              <div>
                <h4 className="text-zinc-900 font-bold text-sm">{confirmDialog.title}</h4>
                <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{confirmDialog.message}</p>
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-3 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-3.5 py-1.5 hover:bg-zinc-100 text-zinc-700 rounded-lg text-xs font-semibold border border-zinc-200 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmDialog.onConfirm();
                }}
                className="px-3.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
              >
                Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
