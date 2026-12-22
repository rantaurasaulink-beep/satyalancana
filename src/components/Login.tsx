import React, { useState } from 'react';
import { User, Lock, UserPlus, KeyRound, HelpCircle, ArrowLeft, Mail, ChevronRight, Eye, EyeOff, ShieldAlert, Check, Upload, Phone } from 'lucide-react';
import { UserAccount, SystemSettings } from '../types';
import { uploadDocumentFile, fetchPresensiByNip } from '../supabaseClient';
import { OPD_LIST } from '../opdData';

const formatNameToEyd = (raw: string): string => {
  if (!raw) return '';
  
  // Clean consecutive spaces
  let cleaned = raw.replace(/\s+/g, ' ');
  
  // Check for comma dividing name and gelar
  const lastCommaIndex = cleaned.lastIndexOf(',');
  let namePart = cleaned;
  let titlePart = '';

  if (lastCommaIndex !== -1) {
    namePart = cleaned.slice(0, lastCommaIndex);
    titlePart = cleaned.slice(lastCommaIndex + 1);
  }

  // Formatting namePart to Title Case
  const nameWords = namePart.trim().split(' ').map(word => {
    if (!word) return '';
    const lower = word.toLowerCase();
    if (lower === 'dr' || lower === 'dr.') return 'Dr.';
    if (lower === 'drs' || lower === 'drs.') return 'Drs.';
    if (lower === 'dra' || lower === 'dra.') return 'Dra.';
    if (lower === 'hj' || lower === 'hj.') return 'Hj.';
    if (lower === 'h' || lower === 'h.') return 'H.';
    if (lower === 'prof' || lower === 'prof.') return 'Prof.';
    
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }).filter(Boolean);

  let formattedName = nameWords.join(' ');

  // Formatting titlePart
  if (titlePart.trim()) {
    const titles = titlePart.split(',').map(t => {
      let tTrim = t.trim();
      if (!tTrim) return '';

      const lowerNoDot = tTrim.toLowerCase().replace(/\./g, '');
      const mapping: { [key: string]: string } = {
        skom: 'S.Kom.',
        msi: 'M.Si.',
        sstp: 'S.STP.',
        se: 'S.E.',
        me: 'M.E.',
        sh: 'S.H.',
        ssos: 'S.Sos.',
        spd: 'S.Pd.',
        mpd: 'M.Pd.',
        st: 'S.T.',
        mt: 'M.T.',
        amd: 'A.Md.',
        mkom: 'M.Kom.',
        sp: 'S.P.',
        mp: 'M.P.',
        drs: 'Drs.',
        dra: 'Dra.',
        dr: 'Dr.',
        prof: 'Prof.'
      };

      if (mapping[lowerNoDot]) {
        return mapping[lowerNoDot];
      }

      const lettersAndSyllables = tTrim.split('.').filter(Boolean);
      if (lettersAndSyllables.length === 0) return '';
      
      const parts = lettersAndSyllables.map(part => {
        const pClean = part.trim();
        if (!pClean) return '';
        if (pClean.toLowerCase() === 'stp') return 'STP';
        if (pClean.toLowerCase() === 'kom') return 'Kom';
        if (pClean.toLowerCase() === 'sos') return 'Sos';
        if (pClean.toLowerCase() === 'pd') return 'Pd';
        if (pClean.toLowerCase() === 'md') return 'Md';
        if (pClean.length === 1) return pClean.toUpperCase();
        return pClean.charAt(0).toUpperCase() + pClean.slice(1).toLowerCase();
      }).filter(Boolean);

      return parts.join('.') + '.';
    }).filter(Boolean);

    if (titles.length > 0) {
      return `${formattedName}, ${titles.join(', ')}`;
    }
  }

  return formattedName;
};

interface LoginProps {
  onLoginSuccess: (role: 'superadmin' | 'pegawai' | 'petugas', userNip?: string) => void;
  accounts: UserAccount[];
  onRegisterAccount: (newAccount: UserAccount) => Promise<void> | void;
  onResetPassword: (nip: string, newPass: string) => boolean | Promise<boolean>;
  systemSettings?: SystemSettings;
  onSendResetRequest?: (nip: string, email: string) => Promise<boolean>;
}

export default function Login({ 
  onLoginSuccess, 
  accounts, 
  onRegisterAccount, 
  onResetPassword,
  systemSettings,
  onSendResetRequest
}: LoginProps) {
  const [role, setRole] = useState<'pegawai' | 'superadmin'>('pegawai');
  const [isRegister, setIsRegister] = useState(false);
  const [isForgot, setIsForgot] = useState(false);

  // Form states - Login
  const [loginNip, setLoginNip] = useState('');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Form states - Presensi Jambi Integration
  const [loginMethod, setLoginMethod] = useState<'instant' | 'manual'>('manual');
  const [isVerifyingNip, setIsVerifyingNip] = useState(false);
  const [presensiSuccessMessage, setPresensiSuccessMessage] = useState('');
  const [apiNotice, setApiNotice] = useState<{ live: boolean; msg: string } | null>(null);

  // Form states - Register
  const [regNip, setRegNip] = useState('');
  const [regNama, setRegNama] = useState('');
  const [regPerangkat, setRegPerangkat] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regWhatsapp, setRegWhatsapp] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regFotoUrl, setRegFotoUrl] = useState('');
  const [regFotoFile, setRegFotoFile] = useState<File | null>(null);
  const [isUploadingFoto, setIsUploadingFoto] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState(false);

  // Form states - Forgot Password
  const [forgotNip, setForgotNip] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotConfirmPass, setForgotConfirmPass] = useState('');
  const [forgotStep, setForgotStep] = useState(1); // 1 = verify identity, 2 = input new pass, 3 = success, 4 = email sandbox
  const [forgotError, setForgotError] = useState('');
  const [forgotNama, setForgotNama] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isSendingRequestBtn, setIsSendingRequestBtn] = useState(false);
  const [requestBtnSuccess, setRequestBtnSuccess] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    if (role === 'superadmin') {
      const usernameClean = loginUsername.trim().toLowerCase();
      if (usernameClean === 'superadmin' && loginPassword === '123') {
        onLoginSuccess('superadmin');
      } else {
        setLoginError('Username atau Password Superadmin salah!');
      }
    } else {
      const nipClean = loginNip.trim();
      const user = accounts.find((acc) => acc.nip === nipClean);
      if (user && user.passwordHash === loginPassword) {
        if (user.role === 'petugas') {
          onLoginSuccess('petugas', user.nip);
        } else {
          onLoginSuccess('pegawai', user.nip);
        }
      } else {
        setLoginError('NIP atau Password pegawai salah! Silakan coba lagi.');
      }
    }
  };

  const handleInstantLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setPresensiSuccessMessage('');
    setApiNotice(null);

    const nipClean = loginNip.trim();
    if (nipClean.length !== 18) {
      setLoginError('NIP tidak valid! Untuk integrasi resmi data Presensi Pemkot Jambi, NIP Anda wajib berjumlah tepat 18-digit angka.');
      return;
    }

    setIsVerifyingNip(true);
    try {
      const response = await fetchPresensiByNip(nipClean);
      if (response && response.found && response.pegawai) {
        const emp = response.pegawai;
        
        if (response.usedLiveApi) {
          setApiNotice({ live: true, msg: "Terkoneksi langsung ke Server Absen Pemkot Jambi (Live)." });
        } else {
          setApiNotice({ live: false, msg: `Virtual Database: Profil disinkronkan otomatis sesuai NIP (${emp.perangkatDaerah}).` });
        }

        // Check if account already exists locally
        const existingAcc = accounts.find(a => a.nip === nipClean);

        if (existingAcc) {
          // If the cached profile differs from latest live API data, update it immediately in the DB!
          if (
            existingAcc.nama !== emp.nama ||
            existingAcc.perangkatDaerah !== emp.perangkatDaerah ||
            existingAcc.email !== emp.email ||
            existingAcc.whatsapp !== emp.whatsapp
          ) {
            console.log(`[Sync] Local stale profile detected for ${existingAcc.nama}. Syncing name/OPD with latest API: ${emp.nama}`);
            const updatedAcc: UserAccount = {
              ...existingAcc,
              nama: emp.nama,
              perangkatDaerah: emp.perangkatDaerah,
              email: emp.email,
              whatsapp: emp.whatsapp
            };
            await onRegisterAccount(updatedAcc);
          }

          setPresensiSuccessMessage(`Sinkronisasi Berhasil! Selamat datang kembali, ${emp.nama}.`);
          setTimeout(() => {
            onLoginSuccess('pegawai', nipClean);
            setIsVerifyingNip(false);
          }, 1800);
        } else {
          // Provision/Register automatically on-the-fly!
          const autoAcc: UserAccount = {
            nip: nipClean,
            nama: emp.nama,
            passwordHash: nipClean, // Default pass matches NIP so they can log in manually too
            perangkatDaerah: emp.perangkatDaerah,
            email: emp.email,
            fotoUrl: [
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256',
              'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256',
              'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256',
              'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256'
            ][Math.floor(Math.random() * 4)],
            registeredAt: new Date().toISOString(),
            whatsapp: emp.whatsapp || "08123456789"
          };

          setPresensiSuccessMessage(`NIP Terdeteksi di Database Presensi Jambi! Membuat akun & menyinkronkan data profil ${emp.nama} secara otomatis...`);
          await onRegisterAccount(autoAcc);

          setTimeout(() => {
            onLoginSuccess('pegawai', nipClean);
            setIsVerifyingNip(false);
          }, 2400);
        }
      } else {
        setLoginError('NIP tidak ditemukan di Database Presensi Jambi. Harap pastikan digit NIP terinput benar.');
        setIsVerifyingNip(false);
      }
    } catch (err: any) {
      console.error(err);
      setLoginError(`Gagal menghubungi API Presensi Pemkot Jambi: ${err.message || 'Masalah jaringan'}.`);
      setIsVerifyingNip(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess(false);

    if (!regNip || !regNama || !regPerangkat || !regEmail || !regWhatsapp || !regPassword) {
      setRegError('Mohon isi seluruh data yang wajib!');
      return;
    }

    // 1. Strict 18 digit checking
    const nipClean = regNip.trim();
    if (nipClean.length !== 18) {
      setRegError('NIP tidak valid! Pendaftaran ditolak. NIP harus berjumlah tepat 18 digit angka (tidak boleh kurang atau lebih).');
      return;
    }

    // 2. Already registered block with admin message
    if (accounts.some((acc) => acc.nip === nipClean)) {
      setRegError('NIP sudah terdaftar! Apabila Anda ingin mendaftar kembali atau mengalami kesulitan, harap hubungi admin BKPSDMD Kota Jambi.');
      return;
    }

    // 3. Email validation
    const emailClean = regEmail.trim();
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(emailClean)) {
      setRegError('Format email tidak benar! Silakan masukkan alamat email yang valid (contoh: nama@domain.com atau email@jambikota.go.id).');
      return;
    }

    // 4. EYD Name & Title formatting checks
    let nameFormatted = formatNameToEyd(regNama.trim());
    
    // Check if they typed common academic suffixes but forgot the comma separator (strict EYD rule)
    if (!regNama.includes(',')) {
      const commonTitles = ['skom', 'msi', 'sstp', 'se', 'me', 'sh', 'ssos', 'spd', 'mpd', 'st', 'mt', 'amd', 'mkom', 'sp', 'mp'];
      const words = regNama.toLowerCase().trim().split(/\s+/);
      const lastWord = words[words.length - 1].replace(/\./g, '');
      if (commonTitles.includes(lastWord)) {
        setRegError(
          'Gelar terdeteksi tanpa koordinat koma (,). Sesuai Pedoman EYD, wajib menggunakan tanda koma (,) sebagai pemisah antara nama dan gelar (contoh: ' + 
          formatNameToEyd(regNama.slice(0, regNama.toLowerCase().lastIndexOf(words[words.length - 1]))) + ', ' + formatNameToEyd(words[words.length - 1]) + ').'
        );
        return;
      }
    }

    if (regPassword !== regConfirmPassword) {
      setRegError('Password dan Konfirmasi Password tidak sesuai!');
      return;
    }

    const defaultFotos = [
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256'
    ];

    let finalFoto = regFotoUrl;
    if (regFotoFile) {
      setIsUploadingFoto(true);
      try {
        finalFoto = await uploadDocumentFile(nipClean, 'profile', regFotoFile);
      } catch (err) {
        console.warn('Gagal mengunggah foto ke Supabase Storage, menggunakan base64:', err);
      } finally {
        setIsUploadingFoto(false);
      }
    }

    if (!finalFoto) {
      finalFoto = defaultFotos[Math.floor(Math.random() * defaultFotos.length)];
    }

    const newAcc: UserAccount = {
      nip: nipClean,
      nama: nameFormatted,
      passwordHash: regPassword,
      perangkatDaerah: regPerangkat,
      email: emailClean,
      fotoUrl: finalFoto,
      registeredAt: new Date().toISOString(),
      whatsapp: regWhatsapp.trim()
    };

    try {
      await onRegisterAccount(newAcc);
      setRegSuccess(true);
      setLoginNip(nipClean); // Autofill NIP for login screen
      setTimeout(() => {
        setIsRegister(false);
        setRegSuccess(false);
        // reset form
        setRegNip('');
        setRegNama('');
        setRegPerangkat('');
        setRegEmail('');
        setRegWhatsapp('');
        setRegPassword('');
        setRegConfirmPassword('');
        setRegFotoUrl('');
        setRegFotoFile(null);
      }, 2000);
    } catch (err: any) {
      console.error('Gagal mendaftarkan akun:', err);
      setRegError(err?.message || 'Registrasi gagal! Terjadi kesalahan koneksi atau database.');
    }
  };

  const handleForgotVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');

    const user = accounts.find(
      (acc) => acc.nip.trim() === forgotNip.trim() && acc.email.trim().toLowerCase() === forgotEmail.trim().toLowerCase()
    );

    if (user) {
      setForgotNama(user.nama);
      setIsSendingEmail(true);
      setTimeout(() => {
        setIsSendingEmail(false);
        setForgotStep(4); // Step 4 shows the interactive simulated mail inbox where they have received the link
      }, 1500);
    } else {
      setForgotError('NIP atau Email tidak cocok atau belum terdaftar dalam sistem!');
    }
  };

  const handleSendResetRequestToAdmin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setForgotError('');
    setRequestBtnSuccess(false);
    
    if (!forgotNip.trim() || !forgotEmail.trim()) {
      setForgotError('Silakan masukkan NIP dan Email Terdaftar terlebih dahulu sebelum mengirim permintaan ke Admin!');
      return;
    }

    const user = accounts.find(
      (acc) => acc.nip.trim() === forgotNip.trim() && acc.email.trim().toLowerCase() === forgotEmail.trim().toLowerCase()
    );

    if (!user) {
      setForgotError('NIP atau Email tidak cocok atau belum terdaftar dalam sistem!');
      return;
    }

    setIsSendingRequestBtn(true);
    try {
      if (onSendResetRequest) {
        const ok = await onSendResetRequest(forgotNip.trim(), forgotEmail.trim());
        if (ok) {
          setRequestBtnSuccess(true);
        }
      } else {
        setForgotError('Fitur pengiriman belum siap atau callback tidak tersedia.');
      }
    } catch (err: any) {
      setForgotError(err?.message || 'Gagal mengirim permintaan ke Admin.');
    } finally {
      setIsSendingRequestBtn(false);
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');

    if (!forgotNewPass) {
      setForgotError('Password baru tidak boleh kosong.');
      return;
    }

    if (forgotNewPass !== forgotConfirmPass) {
      setForgotError('Konfirmasi password baru tidak cocok!');
      return;
    }

    const success = await onResetPassword(forgotNip.trim(), forgotNewPass);
    if (success) {
      setForgotStep(3);
    } else {
      setForgotError('Gagal mereset password. Silakan coba kembali.');
    }
  };

  const resetForgotState = () => {
    setIsForgot(false);
    setForgotStep(1);
    setForgotNip('');
    setForgotEmail('');
    setForgotNewPass('');
    setForgotConfirmPass('');
    setForgotError('');
    setForgotNama('');
    setIsSendingEmail(false);
    setIsSendingRequestBtn(false);
    setRequestBtnSuccess(false);
  };

  const listSkpd = OPD_LIST;

  return (
    <div className="min-h-screen w-full relative overflow-hidden flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8 bg-zinc-950 font-sans selection:bg-blue-600 selection:text-white">
      
      {/* Moving Vertical Futuristic Technology Background */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none bg-zinc-955">
        
        {/* Animated Tech Grid Base */}
        <div 
          className="absolute inset-0 opacity-[0.14] animate-tech-grid-move" 
          style={{
            backgroundImage: `linear-gradient(rgba(59, 130, 246, 0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(59, 130, 246, 0.25) 1px, transparent 1px)`,
            backgroundSize: '50px 50px'
          }}
        />

        {/* Diagonal cyber scan lines */}
        <div 
          className="absolute inset-0 opacity-[0.04]" 
          style={{
            backgroundImage: `repeating-linear-gradient(0deg, #000, #000 2px, transparent 2px, transparent 4px)`
          }}
        />

        {/* Glow Nodes Atmosphere */}
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-blue-600 opacity-[0.24] blur-[100px] animate-cyber-pulse" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-orange-600 opacity-[0.18] blur-[100px] animate-cyber-pulse" style={{ animationDelay: '2.5s' }} />
        <div className="absolute top-1/2 left-1/3 w-80 h-80 rounded-full bg-cyan-500 opacity-[0.12] blur-[120px] animate-cyber-pulse" style={{ animationDelay: '1.2s' }} />

        {/* 1. Hardware-Accelerated Static Tracks */}
        <div className="tech-track-line left-[8%]" />
        <div className="tech-track-line left-[22%]" />
        <div className="tech-track-line left-[36%]" />
        <div className="tech-track-line left-[50%]" />
        <div className="tech-track-line left-[64%]" />
        <div className="tech-track-line left-[78%]" />
        <div className="tech-track-line left-[92%]" />

        {/* 2. Vertically Moving Glowing Streams (Upward Streams) */}
        <div className="absolute left-[8%] w-[2px] h-[350px] bg-gradient-to-t from-transparent via-cyan-400 to-transparent animate-vertical-flow-up opacity-60" style={{ animationDuration: '14s', animationDelay: '0s' }} />
        <div className="absolute left-[36%] w-[1.5px] h-[250px] bg-gradient-to-t from-transparent via-blue-500 to-transparent animate-vertical-flow-up opacity-80" style={{ animationDuration: '18s', animationDelay: '3s' }} />
        <div className="absolute left-[64%] w-[2px] h-[400px] bg-gradient-to-t from-transparent via-indigo-400 to-transparent animate-vertical-flow-up opacity-50" style={{ animationDuration: '22s', animationDelay: '6s' }} />
        <div className="absolute left-[92%] w-[1px] h-[300px] bg-gradient-to-t from-transparent via-sky-400 to-transparent animate-vertical-flow-up opacity-70" style={{ animationDuration: '15s', animationDelay: '2s' }} />

        {/* 3. Vertically Moving Glowing Streams (Downward Streams) */}
        <div className="absolute left-[22%] w-[2px] h-[300px] bg-gradient-to-b from-transparent via-orange-400 to-transparent animate-vertical-flow-down opacity-60" style={{ animationDuration: '15s', animationDelay: '4s' }} />
        <div className="absolute left-[50%] w-[1.5px] h-[450px] bg-gradient-to-b from-transparent via-cyan-500 to-transparent animate-vertical-flow-down opacity-75" style={{ animationDuration: '19s', animationDelay: '1s' }} />
        <div className="absolute left-[78%] w-[2.5px] h-[280px] bg-gradient-to-b from-transparent via-amber-500 to-transparent animate-vertical-flow-down opacity-65" style={{ animationDuration: '17s', animationDelay: '7s' }} />

        {/* 4. Vertically Moving Cyber Coding Numbers & Binary Cascades */}
        <div className="absolute left-[5%] text-[8px] font-mono text-cyan-400/25 animate-vertical-flow-up whitespace-pre select-none leading-none tracking-widest" style={{ animationDuration: '21s', animationDelay: '1s' }}>
          {`01011001\nDATA_OK\n00101110\nBKPSDMD\n11101011\nSECURE\n11002016`}
        </div>
        <div className="absolute left-[29%] text-[7px] font-mono text-blue-400/30 animate-vertical-flow-down whitespace-pre select-none leading-none tracking-widest" style={{ animationDuration: '25s', animationDelay: '5s' }}>
          {`10011011\nLIVE_PORT\n11010010\nSATYALANCANA\n01010110\nONLINE\n2026_SYS`}
        </div>
        <div className="absolute left-[45%] text-[8px] font-mono text-orange-400/25 animate-vertical-flow-up whitespace-pre select-none leading-none tracking-widest" style={{ animationDuration: '19s', animationDelay: '8s' }}>
          {`11101011\nVERIFY_OK\n01010111\nSYS_SYNC\n10101100\nJAMBI_CITY`}
        </div>
        <div className="absolute left-[70%] text-[7px] font-mono text-indigo-400/30 animate-vertical-flow-down whitespace-pre select-none leading-none tracking-widest" style={{ animationDuration: '28s', animationDelay: '2s' }}>
          {`00101101\nPORTAL_UP\n11011001\nSYSTEM_SET\n01010101\nACTIVE`}
        </div>
        <div className="absolute left-[85%] text-[8px] font-mono text-cyan-400/20 animate-vertical-flow-up whitespace-pre select-none leading-none tracking-widest" style={{ animationDuration: '24s', animationDelay: '10s' }}>
          {`11001100\nKEY_PASS\n01011010\nENCRYPT_S\n11110000\nLOCAL_DB`}
        </div>

        {/* 5. Glowing Circular Data Orbs moving vertically */}
        <div className="absolute left-[8%] -ml-[4px] w-2 h-2 rounded-full bg-cyan-400 animate-vertical-flow-up shadow-[0_0_8px_#22d3ee]" style={{ animationDuration: '14s', animationDelay: '0s' }} />
        <div className="absolute left-[22%] -ml-[4px] w-2 h-2 rounded-full bg-orange-400 animate-vertical-flow-down shadow-[0_0_8px_#fb923c]" style={{ animationDuration: '15s', animationDelay: '4s' }} />
        <div className="absolute left-[50%] -ml-[3.5px] w-1.5 h-1.5 rounded-full bg-cyan-300 animate-vertical-flow-down shadow-[0_0_6px_#67e8f9]" style={{ animationDuration: '19s', animationDelay: '1s' }} />
        <div className="absolute left-[64%] -ml-[4px] w-2 h-2 rounded-full bg-indigo-400 animate-vertical-flow-up shadow-[0_0_8px_#818cf8]" style={{ animationDuration: '22s', animationDelay: '6s' }} />
        <div className="absolute left-[78%] -ml-[5px] w-2.5 h-2.5 rounded-full bg-amber-400 animate-vertical-flow-down shadow-[0_0_10px_#fbbf24]" style={{ animationDuration: '17s', animationDelay: '7s' }} />

      </div>

      <div className="max-w-md w-full space-y-8 relative z-10 animate-fade-in">
        
        {/* Logo and Header Block */}
        <div className="text-center space-y-3">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-xl bg-white p-2 border border-white/40 shadow-sm">
            {/* Jambi official logo */}
            <img 
              src="/logo-bkd.png" 
              alt="Logo Pemerintah Kota Jambi" 
              className="h-full w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-blue-700 to-orange-500 bg-clip-text text-transparent">
              Satyalancana
            </h2>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
              BKPSDMD Kota Jambi
            </p>
          </div>
          <div className="text-[11px] text-zinc-500 font-medium max-w-xs mx-auto leading-relaxed">
            Sistem Informasi Pengusulan Tanda Kehormatan Satyalancana Karya Satya
          </div>
        </div>

        {/* SYSTEM CLOSED WARNING BANNER */}
        {systemSettings?.isClosed && !isRegister && !isForgot && (
          <div className="bg-red-50 border border-red-200/80 p-5 rounded-2xl text-red-950 relative shadow-sm overflow-hidden flex items-start space-x-3.5 z-10 text-left">
            <div className="absolute top-0 right-0 p-4 -mr-8 -mt-8 opacity-10 text-red-900/30 shrink-0 select-none pointer-events-none">
              <Lock className="h-28 w-28 rotate-12" />
            </div>
            <div className="p-2.5 rounded-xl bg-red-100 text-red-700 shrink-0">
              <ShieldAlert className="h-5 w-5 stroke-[2]" />
            </div>
            <div>
              <h4 className="font-extrabold text-xs text-red-950 uppercase tracking-widest flex items-center">
                PEMBERITAHUAN PORTAL SEDANG DITUTUP
              </h4>
              <p className="text-xs text-red-850 leading-relaxed mt-1.5 whitespace-pre-line font-bold">
                {systemSettings.announcement || 'Batas pengiriman usulan berkas administrasi Satyalancana Karya Satya telah berakhir untuk periode ini. Silakan hubungi admin BKPSDMD jika ada pertanyaan.'}
              </p>
              {systemSettings.closedStartDate && systemSettings.closedEndDate && (
                <div className="mt-2.5 inline-flex items-center space-x-1 px-2.5 py-0.5 rounded text-[10px] bg-white text-red-800 border border-red-200/60 font-bold whitespace-nowrap">
                  <span>Periode Tutup: {new Date(systemSettings.closedStartDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} s.d {new Date(systemSettings.closedEndDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Card Frame */}
        <div className="glass-surface p-8 rounded-2xl shadow-xl transition-all border border-white/60">
          
          {/* REGISTER SCHEMATIC */}
          {isRegister ? (
            <div className="space-y-6">
              <div className="flex items-center space-x-2 pb-3 border-b border-zinc-100">
                <button 
                  onClick={() => setIsRegister(false)} 
                  className="p-1 hover:bg-zinc-50 rounded-lg transition-colors text-zinc-400 hover:text-zinc-950"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <h3 className="text-sm font-semibold text-zinc-900">Registrasi Akun Pegawai</h3>
              </div>

              {regSuccess ? (
                <div className="bg-zinc-50 text-zinc-900 p-6 rounded-lg border border-zinc-200/80 text-center space-y-3">
                  <div className="mx-auto flex items-center justify-center h-9 w-9 rounded-full bg-gradient-to-r from-blue-700 to-orange-500 text-white shadow-md">
                    <Check className="h-4 w-4" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-semibold text-zinc-900">Pendaftaran Berhasil</h4>
                    <p className="text-[10px] text-zinc-500">Mengalihkan kembali ke halaman masuk...</p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  {regError && (
                    <div className="p-3 bg-red-50 text-red-800 border border-red-100 text-xs rounded-lg font-medium">
                      {regError}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-[10px] font-extrabold text-zinc-950 uppercase tracking-wider">
                      NIP Pegawai <span className="text-red-600 font-black">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <User className="h-3.5 w-3.5 text-zinc-500" />
                      </div>
                      <input
                        type="text"
                        required
                        maxLength={18}
                        value={regNip}
                        onChange={(e) => setRegNip(e.target.value.replace(/\D/g, ''))}
                        placeholder="NIP Anda (misal: 198711...)"
                        className="pl-9 pr-3 py-2 w-full border border-zinc-350 bg-white rounded-lg text-xs font-semibold text-zinc-955 placeholder:text-zinc-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors shadow-2xs"
                      />
                    </div>
                    {regNip.length > 0 && regNip.length < 18 && (
                      <p className="text-[9.5px] text-amber-600 font-bold block mt-0.5">
                        ⚠️ NIP harus 18 digit (kurang {18 - regNip.length} digit lagi).
                      </p>
                    )}
                    {regNip.length === 18 && accounts.some(acc => acc.nip === regNip) && (
                      <div className="p-2 bg-red-50 text-red-800 border border-red-200 text-[10px] rounded-lg mt-1 font-bold space-y-0.5 text-left">
                        <p>⚠️ NIP ini sudah terdaftar dalam sistem!</p>
                        <p className="text-[9px] text-zinc-500 font-medium leading-normal">Silakan masukkan NIP lain atau hubungi admin BKPSDMD jika butuh bantuan.</p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-extrabold text-zinc-955 uppercase tracking-wider">
                      Nama Lengkap &amp; Gelar <span className="text-red-600 font-black">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={regNama}
                      onChange={(e) => setRegNama(e.target.value)}
                      onBlur={() => setRegNama(formatNameToEyd(regNama))}
                      placeholder="Nama Lengkap sesuai SK CPNS"
                      className="px-3 py-2 w-full border border-zinc-350 bg-white rounded-lg text-xs font-semibold text-zinc-955 placeholder:text-zinc-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors shadow-2xs"
                    />
                    <p className="text-[9.5px] text-zinc-500 leading-relaxed mt-1 block text-left">
                      💡 <span className="font-extrabold text-zinc-700">Aturan EYD:</span> Gunakan tanda koma (<strong className="text-zinc-900 font-black">,</strong>) sebagai pemisah nama &amp; gelar, serta tanda titik (<strong className="text-zinc-900 font-black">.</strong>) sebagai penghubung setiap unsur singkatan gelar (contoh: <strong className="text-zinc-900">Asep Saepudin, S.Kom.</strong> atau <strong className="text-zinc-900">H. Rizki Amanda, S.STP., M.Si.</strong>)
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-extrabold text-zinc-950 uppercase tracking-wider">
                      Perangkat Daerah / OPD <span className="text-red-600 font-black">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      list="register-opd-suggestions"
                      placeholder="Ketik nama unit kerja, OPD, sekolah, atau puskesmas..."
                      value={regPerangkat}
                      onChange={(e) => setRegPerangkat(e.target.value)}
                      className="px-3 py-2 w-full border border-zinc-350 bg-white rounded-lg text-xs font-semibold text-zinc-955 placeholder:text-zinc-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors shadow-2xs"
                    />
                    <datalist id="register-opd-suggestions">
                      {listSkpd.map((skpd, idx) => (
                        <option key={idx} value={skpd} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-extrabold text-zinc-950 uppercase tracking-wider">
                      Alamat Email <span className="text-red-600 font-black">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-3.5 w-3.5 text-zinc-500" />
                      </div>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="email@jambikota.go.id"
                        className="pl-9 pr-3 py-2 w-full border border-zinc-350 bg-white rounded-lg text-xs font-semibold text-zinc-955 placeholder:text-zinc-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors shadow-2xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-extrabold text-zinc-950 uppercase tracking-wider">
                      Nomor WhatsApp Aktif <span className="text-red-600 font-black">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Phone className="h-3.5 w-3.5 text-zinc-500" />
                      </div>
                      <input
                        type="text"
                        required
                        value={regWhatsapp}
                        onChange={(e) => setRegWhatsapp(e.target.value)}
                        placeholder="Contoh: 08123456789 atau 628123456789"
                        className="pl-9 pr-3 py-2 w-full border border-zinc-350 bg-white rounded-lg text-xs font-semibold text-zinc-955 placeholder:text-zinc-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors shadow-2xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-extrabold text-zinc-950 uppercase tracking-wider">
                        Sandi <span className="text-red-600 font-black">*</span>
                      </label>
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min. 3 sandi"
                        className="px-3 py-2 w-full border border-zinc-350 bg-white rounded-lg text-xs font-semibold text-zinc-955 placeholder:text-zinc-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors shadow-2xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-extrabold text-zinc-950 uppercase tracking-wider">
                        Konfirmasi <span className="text-red-600 font-black">*</span>
                      </label>
                      <input
                        type="password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Ulangi sandi"
                        className="px-3 py-2 w-full border border-zinc-350 bg-white rounded-lg text-xs font-semibold text-zinc-955 placeholder:text-zinc-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-colors shadow-2xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pb-1">
                    <label className="block text-[10px] font-extrabold text-zinc-950 uppercase tracking-wider">
                      Foto Profil <span className="text-zinc-650 text-[9px] font-bold">(Opsional - Langsung Upload File)</span>
                    </label>
                    <div className="flex items-center space-x-3.5 bg-zinc-55 p-2.5 rounded-lg border border-zinc-250">
                      <div className="relative shrink-0">
                        {regFotoUrl ? (
                          <img
                            src={regFotoUrl}
                            alt="Pre-visualisasi Profil"
                            className="h-11 w-11 rounded-full object-cover border border-zinc-200"
                          />
                        ) : (
                          <div className="h-11 w-11 rounded-full bg-zinc-200 border border-zinc-300 flex items-center justify-center text-zinc-500">
                            <User className="h-5 w-5" />
                          </div>
                        )}
                        {isUploadingFoto && (
                          <div className="absolute inset-0 bg-white/75 rounded-full flex items-center justify-center">
                            <div className="h-4.5 w-4.5 border-2 border-zinc-950 border-t-transparent animate-spin rounded-full" />
                          </div>
                        )}
                      </div>
                      
                      <div className="grow">
                        <label className="inline-flex items-center px-2.5 py-1.5 border border-zinc-200 rounded-lg text-[11px] font-semibold text-zinc-800 bg-white hover:bg-zinc-50 cursor-pointer shadow-sm transition-all focus-within:ring-1 focus-within:ring-zinc-950">
                          <Upload className="h-3 w-3 mr-1.5 text-zinc-500" />
                          <span>Pilih Foto Profil</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              
                              setIsUploadingFoto(true);
                              try {
                                const reader = new FileReader();
                                reader.onload = () => {
                                  setRegFotoUrl(reader.result as string);
                                };
                                reader.readAsDataURL(file);
                                setRegFotoFile(file);
                              } catch (err) {
                                console.error('Gagal memproses file foto:', err);
                              } finally {
                                setIsUploadingFoto(false);
                              }
                            }}
                          />
                        </label>
                        <p className="text-[9px] text-zinc-400 mt-1">Kosongkan untuk memilih foto avatar profesional secara acak.</p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full mt-4 flex items-center justify-center px-4 py-2 text-white font-bold bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 rounded-lg text-xs tracking-wider uppercase transition-all duration-150 cursor-pointer shadow-md"
                  >
                    Kirim Registrasi <ChevronRight className="h-3.5 w-3.5 ml-1" />
                  </button>
                </form>
              )}
            </div>
          ) : isForgot ? (
            /* LUPA PASSWORD WORKFLOW */
            <div className="space-y-6">
              <div className="flex items-center space-x-2 pb-3 border-b border-zinc-100">
                <button 
                  onClick={resetForgotState} 
                  className="p-1 hover:bg-zinc-50 rounded-lg transition-colors text-zinc-400 hover:text-zinc-950"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <h3 className="text-sm font-semibold text-zinc-900">Pemulihan Password</h3>
              </div>

              {forgotError && (
                <div className="p-3 bg-red-50 text-red-800 border border-red-100 text-xs rounded-lg font-medium flex items-start space-x-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{forgotError}</span>
                </div>
              )}

              {forgotStep === 1 && (
                <form onSubmit={handleSendResetRequestToAdmin} className="space-y-4">
                  <p className="text-[11.5px] text-white font-bold leading-relaxed drop-shadow-xs">
                    Sebutkan NIP dan email yang terdaftar untuk verifikasi identitas pegawai Anda sebelum mengajukan reset kata sandi ke Admin.
                  </p>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-white uppercase tracking-wider drop-shadow-sm">
                      NIP Terdaftar <span className="text-white font-black">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <User className="h-3.5 w-3.5 text-zinc-400" />
                      </div>
                      <input
                        type="text"
                        required
                        value={forgotNip}
                        onChange={(e) => setForgotNip(e.target.value.replace(/\D/g, ''))}
                        placeholder="Masukkan NIP"
                        className="pl-9 pr-3 py-2.5 w-full glass-input rounded-lg text-xs text-zinc-950 placeholder:text-zinc-500 focus:outline-none transition-colors font-bold"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-white uppercase tracking-wider drop-shadow-sm">
                      Email Terdaftar <span className="text-white font-black">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-3.5 w-3.5 text-zinc-400" />
                      </div>
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="contoh@jambikota.go.id"
                        className="pl-9 pr-3 py-2.5 w-full glass-input rounded-lg text-xs text-zinc-950 placeholder:text-zinc-500 focus:outline-none transition-colors font-bold"
                      />
                    </div>
                  </div>

                  {requestBtnSuccess && (
                    <div className="p-3 bg-emerald-50 text-emerald-900 border-2 border-emerald-300 text-xs rounded-xl font-bold flex items-start space-x-2 animate-fade-in">
                      <Check className="h-4.5 w-4.5 shrink-0 text-emerald-600 mt-0.5" />
                      <div>
                        <p className="font-extrabold text-emerald-950">Permintaan Reset Terkirim!</p>
                        <p className="text-[10px] font-semibold text-emerald-800 leading-relaxed mt-0.5">
                          Permintaan telah diteruskan ke Admin. Silakan hubungi admin atau tunggu hingga dihubungi via nomor WhatsApp Anda.
                        </p>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSendingRequestBtn}
                    className="w-full flex items-center justify-center px-4 py-2.5 text-amber-950 font-black bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 rounded-lg text-xs tracking-wider uppercase transition-all shadow-md cursor-pointer border border-amber-600/30"
                  >
                    {isSendingRequestBtn ? (
                      <div className="h-3.5 w-3.5 border-2 border-amber-950/20 border-t-amber-950 rounded-full animate-spin mr-2" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 mr-1.5" />
                    )}
                    Minta Reset Sandi Ke Admin
                  </button>
                </form>
              )}

              {forgotStep === 4 && (
                <div className="space-y-4 animate-fade-in text-zinc-900">
                  <div className="text-center space-y-2 pb-4 border-b border-zinc-150">
                    <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-emerald-100 text-emerald-800 border-2 border-emerald-300 shadow-sm">
                      <Mail className="h-6 w-6 animate-pulse" />
                    </div>
                    <h4 className="font-extrabold text-white text-sm tracking-wide drop-shadow-sm">Email Pemulihan Terkirim!</h4>
                    <p className="text-[11px] text-zinc-200 font-bold leading-relaxed">
                      Tautan reset kata sandi telah terkirim ke email terdaftar Anda: <strong className="text-yellow-400 font-black">{forgotEmail}</strong>
                    </p>
                  </div>

                  {/* Sandbox Simulated Notification / Mail Box Client */}
                  <div className="p-3 bg-zinc-950/90 rounded-xl border-2 border-zinc-800 shadow-xl space-y-3">
                    <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                      <div className="flex items-center space-x-1.5 animate-pulse">
                        <div className="h-2 w-2 rounded-full bg-emerald-500" />
                        <span className="text-[9.5px] font-black tracking-widest text-emerald-400 uppercase font-mono">SANDBOX MAIL SERVER</span>
                      </div>
                      <span className="text-[9.5px] text-zinc-400 font-bold font-mono">Baru Saja</span>
                    </div>

                    <div className="p-3 bg-white rounded-lg border border-zinc-200 text-left text-zinc-800 text-[11px] space-y-2 leading-relaxed font-semibold animate-fade-in">
                      <div className="border-b border-zinc-100 pb-2 mb-2 space-y-0.5 text-[10px] text-zinc-500">
                        <p><span className="font-black text-zinc-700">Pengirim:</span> bkpsdmd-noreply@jambikota.go.id</p>
                        <p><span className="font-black text-zinc-700">Penerima:</span> {forgotEmail}</p>
                        <p><span className="font-black text-zinc-700">Subjek:</span> Reset Kata Sandi Akun Satyalancana BKPSDMD Kota Jambi</p>
                      </div>

                      <p className="text-xs font-bold text-zinc-900">Yth. Bapak/Ibu {forgotNama || 'Pegawai'},</p>
                      <p>
                        Kami menerima laporan permintaan penyetelan ulang kata sandi Anda untuk akun Satyalancana BKPSDMD Kota Jambi. Silakan gunakan tautan berikut untuk memulihkan akun seketika:
                      </p>

                      <div className="pt-2 text-center pb-1">
                        <button
                          type="button"
                          onClick={() => setForgotStep(2)}
                          className="inline-flex items-center px-4.5 py-2.5 text-white font-extrabold bg-blue-600 hover:bg-blue-750 active:bg-blue-800 rounded-lg text-xs uppercase tracking-wide shadow-md transition-all cursor-pointer hover:scale-103 active:scale-97"
                        >
                          Atur Ulang Kata Sandi Baru <ChevronRight className="h-4 w-4 ml-1.5" />
                        </button>
                      </div>

                      <p className="text-[9.5px] text-zinc-400 leading-snug pt-1 border-t border-zinc-100">
                        *Tautan otentikasi ini bersifat sekali pakai dan hanya berjalan pada portal sandbox ini. Jika Anda tidak merasa membuat pendaftaran atau permohonan ini, hubungi Admin BKPSDMD Kota Jambi.
                      </p>
                    </div>
                  </div>

                  <p className="text-[10.5px] text-zinc-400 text-center leading-relaxed font-semibold">
                    Belum menerima email? Periksa folder spam atau silakan <button type="button" onClick={() => setForgotStep(1)} className="text-blue-400 font-black underline hover:text-blue-300">kirim ulang permintaan</button>.
                  </p>
                </div>
              )}

              {forgotStep === 2 && (
                <form onSubmit={handleForgotReset} className="space-y-4">
                  <div className="bg-emerald-50 text-emerald-950 text-xs p-3.5 rounded-lg border-2 border-emerald-200 font-bold leading-relaxed">
                    Tautan terverifikasi! Silakan simpan kata sandi baru untuk akun Anda.
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-white uppercase tracking-wider drop-shadow-sm">
                      Password Baru <span className="text-white font-black">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={forgotNewPass}
                      onChange={(e) => setForgotNewPass(e.target.value)}
                      placeholder="Masukkan sandi baru"
                      className="pl-3 pr-3 py-2.5 w-full glass-input rounded-lg text-xs text-zinc-950 placeholder:text-zinc-500 focus:outline-none transition-colors font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-white uppercase tracking-wider drop-shadow-sm">
                      Konfirmasi Password Baru <span className="text-white font-black">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={forgotConfirmPass}
                      onChange={(e) => setForgotConfirmPass(e.target.value)}
                      placeholder="Konfirmasi sandi baru"
                      className="pl-3 pr-3 py-2.5 w-full glass-input rounded-lg text-xs text-zinc-950 placeholder:text-zinc-500 focus:outline-none transition-colors font-bold"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center px-4 py-2.5 text-white font-bold bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 rounded-lg text-xs tracking-wider uppercase transition-all shadow-md cursor-pointer"
                  >
                    Simpan Password Baru <Check className="h-3.5 w-3.5 ml-1" />
                  </button>
                </form>
              )}

              {forgotStep === 3 && (
                <div className="text-center p-4 space-y-4 animate-fade-in">
                  <div className="mx-auto flex items-center justify-center h-10 w-10 rounded-full bg-zinc-100 text-zinc-900 border border-zinc-200 shadow-sm">
                    <Check className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-semibold text-zinc-900 text-sm">Sandi Berhasil Diubah</h4>
                    <p className="text-[11px] text-zinc-500">
                      Sandi untuk NIP <strong>{forgotNip}</strong> telah aman diperbarui.
                    </p>
                  </div>
                  <button
                    onClick={resetForgotState}
                    className="w-full px-4 py-2 text-white font-bold bg-gradient-to-r from-blue-700 to-orange-500 hover:from-blue-800 hover:to-orange-600 rounded-lg text-xs tracking-wider uppercase shadow-md transition-all cursor-pointer"
                  >
                    Masuk Sekarang
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* STANDARD LOGIN BLOCK */
            <div className="space-y-6">
              
              {/* Role Toggle Switch */}
              <div className="flex bg-blue-50/75 p-1 rounded-lg border border-blue-100">
                <button
                  type="button"
                  onClick={() => {
                    setRole('pegawai');
                    setLoginError('');
                  }}
                  className={`flex-1 text-center py-2 text-[11px] font-bold rounded-md select-none transition-all ${
                    role === 'pegawai'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-blue-700 hover:text-blue-900 bg-transparent'
                  }`}
                >
                  Pegawai (NIP)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRole('superadmin');
                    setLoginError('');
                  }}
                  className={`flex-1 text-center py-2 text-[11px] font-bold rounded-md select-none transition-all ${
                    role === 'superadmin'
                      ? 'bg-orange-500 text-white shadow-sm'
                      : 'text-orange-750 hover:text-orange-950 bg-transparent'
                  }`}
                >
                  Superadmin
                </button>
              </div>

              {loginError && (
                <div className="p-3 bg-red-50 text-red-800 border border-red-100 text-xs rounded-lg font-medium leading-relaxed font-sans">
                  {loginError}
                </div>
              )}

              {presensiSuccessMessage && (
                <div className="p-3.5 bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs rounded-lg font-bold leading-relaxed font-sans space-y-1">
                  <div className="flex items-center space-x-1.5">
                    <span className="inline-block w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
                    <span>{presensiSuccessMessage}</span>
                  </div>
                  {apiNotice && (
                    <p className={`text-[10px] font-medium ${apiNotice.live ? 'text-blue-700' : 'text-amber-800'} pt-1 border-t border-emerald-100`}>
                      {apiNotice.live ? '✔️ ' : 'ℹ️ '}{apiNotice.msg}
                    </p>
                  )}
                </div>
              )}

              {/* Login Form */}
              <form onSubmit={handleLogin} className="space-y-4">
                {role === 'pegawai' ? (
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-white uppercase tracking-wider drop-shadow-sm">
                      Nomor Induk Pegawai (NIP) <span className="text-white font-black">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <User className="h-3.5 w-3.5 text-zinc-400" />
                      </div>
                      <input
                        id="user-login-nip"
                        type="text"
                        required
                        value={loginNip}
                        onChange={(e) => setLoginNip(e.target.value.replace(/\D/g, ''))}
                        placeholder="Masukkan NIP Anda"
                        maxLength={18}
                        className="pl-9 pr-3 py-2.5 w-full glass-input rounded-lg text-xs text-zinc-950 placeholder:text-zinc-500 focus:outline-none transition-colors font-bold"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-white uppercase tracking-wider drop-shadow-sm">
                      Username Admin <span className="text-white font-black">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <User className="h-3.5 w-3.5 text-zinc-400" />
                      </div>
                      <input
                        id="admin-login-username"
                        type="text"
                        required
                        value={loginUsername}
                        onChange={(e) => setLoginUsername(e.target.value)}
                        placeholder="superadmin"
                        className="pl-9 pr-3 py-2.5 w-full glass-input rounded-lg text-xs text-zinc-950 placeholder:text-zinc-500 focus:outline-none transition-colors font-bold"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="block text-[10px] font-black text-white uppercase tracking-wider drop-shadow-sm">
                      Password <span className="text-white font-black">*</span>
                    </label>
                    {role === 'pegawai' && (
                      <button
                        type="button"
                        onClick={() => setIsForgot(true)}
                        className="text-[10px] font-bold text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer"
                      >
                        Lupa Password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-3.5 w-3.5 text-zinc-400" />
                    </div>
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan Password"
                      className="pl-9 pr-10 py-2.5 w-full glass-input rounded-lg text-xs text-zinc-950 placeholder:text-zinc-500 focus:outline-none transition-colors font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-zinc-650 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full mt-2 py-2.5 text-white font-bold rounded-lg text-xs tracking-wider uppercase bg-gradient-to-r from-blue-750 to-orange-500 hover:from-blue-850 hover:to-orange-600 transition-all cursor-pointer shadow-md"
                >
                  Masuk Ke Portal &rarr;
                </button>
              </form>

              {/* Pegawai Extra Menu Footer */}
              {role === 'pegawai' && (
                <div className="pt-5 border-t border-white/20 text-center space-y-2">
                  <p className="text-[11px] text-white font-semibold">Belum terdaftar sebagai pengusul?</p>
                  <button
                    onClick={() => {
                      setIsRegister(true);
                      setRegError('');
                    }}
                    className="inline-flex items-center space-x-1.5 px-4 py-1.5 text-[11px] text-zinc-950 bg-zinc-100 hover:bg-zinc-200/80 rounded-lg font-semibold transition-all cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Daftarkan NIP Baru</span>
                  </button>
                </div>
              )}

            </div>
          )}

        </div>

        {/* Small footer */}
        <div className="text-center text-[10px] text-zinc-400 space-y-1.5">
          <p>
            © 2026 BKPSDMD Kota Jambi |{' '}
            <a 
              href="https://siginjainetwork.jambikota.web.id" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-blue-600 hover:underline hover:text-blue-800 font-semibold"
            >
              Siginjai Network
            </a>
          </p>
          <p className="font-semibold text-white">Portal Pelayanan Satyalancana Karya Satya</p>
        </div>

      </div>
    </div>
  );
}

