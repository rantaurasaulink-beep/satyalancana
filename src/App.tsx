import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import PegawaiDashboard from './components/PegawaiDashboard';
import SuperadminDashboard from './components/SuperadminDashboard';
import PetugasDashboard from './components/PetugasDashboard';
import FloatingWA from './components/FloatingWA';
import { UserAccount, Submission, DocumentStatus, SystemSettings } from './types';
import { INITIAL_PEGAWAI, INITIAL_SUBMISSIONS } from './data';
import { getAccounts, saveAccount, deleteAccount, changeNip, getSubmissions, saveSubmission, deleteSubmission, getSystemSettings, saveSystemSettings, wipeAllData } from './supabaseClient';

export default function App() {
  // Core persistent states
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings>({
    isClosed: false,
    closedStartDate: '',
    closedEndDate: '',
    announcement: 'Sistem Ditutup Sementara. Batas pengiriman usulan berkas administrasi Satyalancana Karya Satya telah berakhir untuk periode ini. Silakan hubungi admin BKPSDMD jika ada pertanyaan.',
    announcementTitle: 'MAKLUMAT PENTING: SISTEM DITUTUP SEMENTARA',
    activePeriode: 'Periode I',
    activeYear: '2026',
    availableYears: ['2024', '2025', '2026', '2027'],
    periodGuidelinesI: 'Dibuka rutin pada Maret s.d Mei setiap tahunnya. Diperuntukkan bagi penganugerahan penghargaan bertepatan dengan upacara Peringatan Hari Proklamasi Kemerdekaan Republik Indonesia (17 Agustus) mendatang.',
    periodGuidelinesII: 'Dibuka rutin pada Agustus s.d Oktober setiap tahunnya. Diperuntukkan bagi penganugerahan penghargaan bertepatan dengan upacara Hari Bela Negara / Hari KORPRI / Hari Amal Bakti Departemen/Instansi di awal/akhir tahun berikutnya.',
    periodNotes: 'Masa kerja dihitung secara tepat bersumber pada tanggal SK CPNS atau SK Pangkat Terakhir ditarik maju hingga hari penganugerahan. Harap lengkapi semua dokumen sebelum batas waktu penutupan sistem berlalu.'
  });

  // Auth/Session states
  const [currentUserRole, setCurrentUserRole] = useState<'superadmin' | 'pegawai' | 'petugas' | null>(null);
  const [currentNip, setCurrentNip] = useState<string | null>(null);

  // Load state on mount (via Supabase if configured, fallback to localStorage)
  useEffect(() => {
    async function loadInitialData() {
      try {
        const fetchedAccounts = await getAccounts();
        setAccounts(fetchedAccounts);

        const fetchedSubmissions = await getSubmissions();
        setSubmissions(fetchedSubmissions);

        const fetchedSettings = await getSystemSettings();
        setSystemSettings(fetchedSettings);

        // Check for active demo session
        const savedRole = localStorage.getItem('satyalancana_active_role');
        const savedNip = localStorage.getItem('satyalancana_active_nip');
        if (savedRole) {
          setCurrentUserRole(savedRole as 'superadmin' | 'pegawai' | 'petugas');
          if (savedNip) setCurrentNip(savedNip);
        }
      } catch (e) {
        console.error('Failed reading initial state:', e);
      }
    }
    loadInitialData();
  }, []);

  // Sync utilities
  const saveAccountsToStorage = async (updatedList: UserAccount[]) => {
    setAccounts(updatedList);
    localStorage.setItem('satyalancana_accounts', JSON.stringify(updatedList));
  };

  const saveSubmissionsToStorage = async (updatedList: Submission[]) => {
    setSubmissions(updatedList);
    localStorage.setItem('satyalancana_submissions', JSON.stringify(updatedList));
  };

  // Auth triggers
  const handleLoginSuccess = (role: 'superadmin' | 'pegawai' | 'petugas', userNip?: string) => {
    setCurrentUserRole(role);
    localStorage.setItem('satyalancana_active_role', role);
    if (userNip) {
      setCurrentNip(userNip);
      localStorage.setItem('satyalancana_active_nip', userNip);
    } else {
      setCurrentNip(null);
      localStorage.removeItem('satyalancana_active_nip');
    }
  };

  const handleLogout = () => {
    setCurrentUserRole(null);
    setCurrentNip(null);
    localStorage.removeItem('satyalancana_active_role');
    localStorage.removeItem('satyalancana_active_nip');
  };

  // Registration callback
  const handleRegisterAccount = async (newAccount: UserAccount) => {
    const updated = await saveAccount(newAccount, accounts);
    setAccounts(updated);

    // Also update and sync submission details corresponding to this NIP if they exist
    const subIdx = submissions.findIndex(s => s.nip === newAccount.nip);
    if (subIdx !== -1) {
      const updatedSub = {
        ...submissions[subIdx],
        nama: newAccount.nama,
        perangkatDaerah: newAccount.perangkatDaerah
      };
      const updatedSubList = await saveSubmission(updatedSub, submissions);
      setSubmissions(updatedSubList);
    }
  };

  const handleChangeNip = async (oldNip: string, newNip: string): Promise<boolean> => {
    if (oldNip === newNip) return true;
    if (accounts.some(a => a.nip === newNip)) {
      throw new Error(`NIP ${newNip} sudah digunakan oleh pegawai lain!`);
    }
    const { updatedAccounts, updatedSubmissions } = await changeNip(oldNip, newNip, accounts, submissions);
    setAccounts(updatedAccounts);
    setSubmissions(updatedSubmissions);
    return true;
  };

  const handleDeleteAccount = async (nip: string) => {
    const updated = await deleteAccount(nip, accounts);
    setAccounts(updated);
    
    // Also delete their submissions if any correspond to this NIP
    const existingSubIdx = submissions.findIndex(s => s.nip === nip);
    if (existingSubIdx !== -1) {
      const updatedSubList = await deleteSubmission(nip, submissions);
      setSubmissions(updatedSubList);
    }
  };

  // Password reset callback
  const handleResetPassword = async (nip: string, newPass: string): Promise<boolean> => {
    const targetIdx = accounts.findIndex((acc) => acc.nip === nip);
    if (targetIdx !== -1) {
      const updatedAccount = {
        ...accounts[targetIdx],
        passwordHash: newPass
      };
      const updatedList = await saveAccount(updatedAccount, accounts);
      setAccounts(updatedList);
      return true;
    }
    return false;
  };

  // Profile update callback
  const handleUpdateProfile = async (nip: string, updatedFields: Partial<UserAccount>) => {
    const targetIdx = accounts.findIndex((acc) => acc.nip === nip);
    if (targetIdx !== -1) {
      const updatedAccount = {
        ...accounts[targetIdx],
        ...updatedFields
      };
      const updatedList = await saveAccount(updatedAccount, accounts);
      setAccounts(updatedList);

      // Also update submissions details corresponding to this NIP if they exist
      const subIdx = submissions.findIndex(s => s.nip === nip);
      if (subIdx !== -1) {
        const updatedSub = {
          ...submissions[subIdx],
          nama: updatedFields.nama || submissions[subIdx].nama,
          perangkatDaerah: updatedFields.perangkatDaerah || submissions[subIdx].perangkatDaerah
        };
        const updatedSubList = await saveSubmission(updatedSub, submissions);
        setSubmissions(updatedSubList);
      }
    }
  };

  // Submission / file uploads updates
  const handleUpdateSubmission = async (nip: string, updatedDocs: Submission['documents'], hasSlks: boolean) => {
    const userInQuestion = accounts.find((a) => a.nip === nip);
    if (!userInQuestion) return;

    const existingIdx = submissions.findIndex((s) => s.nip === nip);
    const nowString = new Date().toISOString();

    if (existingIdx !== -1) {
      // Document modification on existing submission
      const previousStatus = submissions[existingIdx].status;
      
      // Smart feature: If document is previously in 'Perlu Revisi', any new file upload or change 
      // automatically shifts it back to 'Menunggu Verifikasi' so the admin knows it is updated and ready!
      let nextStatus = previousStatus;
      if (previousStatus === 'Perlu Revisi') {
        nextStatus = 'Menunggu Verifikasi';
      }

      const updatedSub: Submission = {
        ...submissions[existingIdx],
        documents: updatedDocs,
        hasSlks,
        status: nextStatus,
        updatedAt: nowString,
        notes: nextStatus === 'Menunggu Verifikasi' ? '' : submissions[existingIdx].notes, // Clear old notes when resubmitted
        periode: submissions[existingIdx].periode || systemSettings?.activePeriode || 'Periode I',
        tahun: submissions[existingIdx].tahun || systemSettings?.activeYear || '2026'
      };
      const updatedSubList = await saveSubmission(updatedSub, submissions);
      setSubmissions(updatedSubList);
    } else {
      // Initial document submission
      const newSubmission: Submission = {
        nip: userInQuestion.nip,
        nama: userInQuestion.nama,
        perangkatDaerah: userInQuestion.perangkatDaerah,
        submittedAt: nowString,
        updatedAt: nowString,
        status: 'Menunggu Verifikasi',
        documents: updatedDocs,
        hasSlks,
        periode: systemSettings?.activePeriode || 'Periode I',
        tahun: systemSettings?.activeYear || '2026'
      };
      const updatedSubList = await saveSubmission(newSubmission, submissions);
      setSubmissions(updatedSubList);
    }
  };

  // Superadmin document status updates (decision)
  const handleUpdateStatus = async (nip: string, newStatus: DocumentStatus, notes?: string, updatedDocs?: Submission['documents']) => {
    const targetIdx = submissions.findIndex((s) => s.nip === nip);
    if (targetIdx !== -1) {
      const updatedSub: Submission = {
        ...submissions[targetIdx],
        status: newStatus,
        notes: notes || undefined,
        documents: updatedDocs || submissions[targetIdx].documents,
        updatedAt: new Date().toISOString()
      };
      const updatedSubList = await saveSubmission(updatedSub, submissions);
      setSubmissions(updatedSubList);
    }
  };

  const handleUpdateSubmissionFull = async (nip: string, fields: Partial<Submission>) => {
    const targetIdx = submissions.findIndex((s) => s.nip === nip);
    if (targetIdx !== -1) {
      const updatedSub: Submission = {
        ...submissions[targetIdx],
        ...fields,
        updatedAt: new Date().toISOString()
      };
      const updatedSubList = await saveSubmission(updatedSub, submissions);
      setSubmissions(updatedSubList);
    }
  };

  // Delete submission
  const handleDeleteSubmission = async (nip: string) => {
    const updatedSubList = await deleteSubmission(nip, submissions);
    setSubmissions(updatedSubList);
  };

  const handleWipeAll = async () => {
    const res = await wipeAllData();
    if (res.success) {
      setAccounts([]);
      setSubmissions([]);
    }
    return res;
  };

  const handleUpdateSettings = async (newSettings: SystemSettings) => {
    const updated = await saveSystemSettings(newSettings);
    setSystemSettings(updated);
  };

  const handleRequestPasswordReset = async (nip: string, email: string): Promise<boolean> => {
    const user = accounts.find(
      (a) => a.nip.trim() === nip.trim() && a.email.trim().toLowerCase() === email.trim().toLowerCase()
    );
    if (!user) {
      throw new Error("NIP atau Email tidak cocok atau belum terdaftar dalam sistem!");
    }
    
    const newRequest = {
      nip: user.nip,
      nama: user.nama,
      email: user.email,
      perangkatDaerah: user.perangkatDaerah,
      whatsapp: user.whatsapp || '',
      requestedAt: new Date().toISOString(),
      status: 'pending' as const
    };

    const currentRequests = systemSettings?.forgotRequests || [];
    // Avoid duplicate pendings: filter out existing ones for this NIP that are pending
    const filteredRequests = currentRequests.filter(r => !(r.nip === nip && r.status === 'pending'));
    const updatedSettings: SystemSettings = {
      ...systemSettings,
      forgotRequests: [newRequest, ...filteredRequests]
    };
    
    await handleUpdateSettings(updatedSettings);
    return true;
  };

  // Get active editing submission for logged-in employee 
  const currentSubmission = currentNip 
    ? submissions.find((sub) => sub.nip === currentNip) || null 
    : null;

  const currentLoggedPegawai = currentNip
    ? accounts.find((acc) => acc.nip === currentNip) || null
    : null;

  // Root Router Switches
  const renderPortal = () => {
    if (currentUserRole === 'superadmin') {
      return (
        <SuperadminDashboard
          accounts={accounts}
          submissions={submissions}
          onUpdateStatus={handleUpdateStatus}
          onLogout={handleLogout}
          onDeleteSubmission={handleDeleteSubmission}
          systemSettings={systemSettings}
          onUpdateSettings={handleUpdateSettings}
          onSaveAccount={handleRegisterAccount}
          onDeleteAccount={handleDeleteAccount}
          onWipeAllData={handleWipeAll}
          onChangeNip={handleChangeNip}
          onUpdateSubmissionFull={handleUpdateSubmissionFull}
        />
      );
    }

    if (currentUserRole === 'pegawai' && currentLoggedPegawai) {
      return (
        <PegawaiDashboard
          user={currentLoggedPegawai}
          submission={currentSubmission}
          onUpdateSubmission={handleUpdateSubmission}
          onLogout={handleLogout}
          onUpdateProfile={handleUpdateProfile}
          systemSettings={systemSettings}
        />
      );
    }

    if (currentUserRole === 'petugas' && currentLoggedPegawai) {
      return (
        <PetugasDashboard
          user={currentLoggedPegawai}
          submissions={submissions}
          accounts={accounts}
          onUpdateStatus={handleUpdateStatus}
          onLogout={handleLogout}
          systemSettings={systemSettings}
        />
      );
    }

    return (
      <Login
        onLoginSuccess={handleLoginSuccess}
        accounts={accounts}
        onRegisterAccount={handleRegisterAccount}
        onResetPassword={handleResetPassword}
        systemSettings={systemSettings}
        onSendResetRequest={handleRequestPasswordReset}
      />
    );
  };

  return (
    <div className="App selection:bg-orange-500 selection:text-white min-h-screen relative overflow-hidden bg-gradient-to-br from-blue-950 via-slate-900 to-orange-50 transition-colors duration-500">
      {/* Dynamic Yin & Yang Balanced Background (Orange & Blue Theme) */}
      <div className="fixed inset-0 -z-20 overflow-hidden pointer-events-none flex flex-col md:flex-row">
        {/* Blue Yin Side (Midnight tranquil indigo-blue) */}
        <div className="w-full md:w-1/2 h-1/2 md:h-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 transition-all duration-700 relative">
          {/* Sunny orange/golden orb inside the blue ocean */}
          <div className="absolute top-1/4 right-[15%] w-[40vw] h-[40vw] max-w-[340px] max-h-[340px] rounded-full bg-orange-500 opacity-[0.25] blur-[110px] animate-float-yang pointer-events-none" />
          <div className="absolute top-[8%] left-[10%] w-[30vw] h-[30vw] max-w-[220px] rounded-full bg-sky-400 opacity-[0.08] blur-[80px] animate-rotate-slow pointer-events-none" />
        </div>
        {/* Orange Yang Side (Warm glowing breeze) */}
        <div className="w-full md:w-1/2 h-1/2 md:h-full bg-gradient-to-tr from-amber-50 via-orange-50/50 to-blue-50 transition-all duration-700 relative">
          {/* Deep blue sapphire orb glowing inside the warm orange light */}
          <div className="absolute bottom-1/4 left-[15%] w-[40vw] h-[40vw] max-w-[340px] max-h-[340px] rounded-full bg-blue-600 opacity-[0.22] blur-[110px] animate-float-yin pointer-events-none" />
          <div className="absolute bottom-[8%] right-[10%] w-[30vw] h-[30vw] max-w-[220px] rounded-full bg-orange-300 opacity-[0.12] blur-[80px] animate-rotate-slow pointer-events-none" />
        </div>
      </div>

      <div className="relative z-10 min-h-screen flex flex-col">
        {renderPortal()}
      </div>
      <FloatingWA />
    </div>
  );
}
