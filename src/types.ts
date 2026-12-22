export type DocumentStatus = 'Menunggu Verifikasi' | 'Diproses' | 'Perlu Revisi' | 'Disetujui';

export interface UserProfile {
  nip: string;
  nama: string;
  perangkatDaerah: string;
  email: string;
  fotoUrl: string; // Base64 or placeholder URL
  whatsapp?: string;
}

export interface UserAccount {
  nip: string;
  nama: string;
  passwordHash: string;
  perangkatDaerah: string;
  email: string;
  fotoUrl: string;
  registeredAt: string;
  whatsapp?: string;
  role?: 'pegawai' | 'petugas';
}

export interface DocumentItem {
  id: string; // drh, skCpns, skPangkat, skJabatan, slks, suratDisiplin, suratPengantar
  name: string;
  label: string;
  required: boolean;
  fileUrl?: string; // Data URL or text mock
  fileName?: string;
  uploadedAt?: string;
  description?: string;
  hasSlks?: boolean; // specific for slks to toggle whether they have it
}

export interface Submission {
  nip: string;
  nama: string;
  perangkatDaerah: string;
  submittedAt: string;
  updatedAt: string;
  status: DocumentStatus;
  documents: { [key: string]: { fileName: string; fileUrl: string; uploadedAt: string; isRejected?: boolean } };
  notes?: string; // Revision notes or general review feedback
  hasSlks: boolean; // Has SLKS flag
  periode?: 'Periode I' | 'Periode II';
  tahun?: string;
  kemendagriStatus?: 'Belum' | 'Diterima'; // Diterima Kemendagri status
  certificateCollected?: boolean;            // Tanda sertifikat diambil
  certificateCollectedAt?: string;          // Tanggal pengambilan sertifikat
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  category: 'URGENT' | 'PENGUMUMAN' | 'INFORMASI';
  attachmentName?: string;
  attachmentUrl?: string;
}

export interface ReleasedFile {
  id: string;
  title: string;
  fileName: string;
  fileUrl: string; // Base64 or uploaded URL representation
  uploadedAt: string;
}

export interface RevisionHistory {
  date: string;
  status: DocumentStatus;
  notes: string;
  adminName: string;
}

export interface ForgotRequest {
  nip: string;
  nama: string;
  email: string;
  perangkatDaerah: string;
  whatsapp?: string;
  requestedAt: string;
  status: 'pending' | 'resolved';
}

export interface SystemSettings {
  isClosed: boolean;
  closedStartDate: string;
  closedEndDate: string;
  announcement: string;
  announcementTitle?: string;
  activePeriode?: 'Periode I' | 'Periode II';
  activeYear?: string;
  periodGuidelinesI?: string;
  periodGuidelinesII?: string;
  periodNotes?: string;
  availableYears?: string[];
  forgotRequests?: ForgotRequest[];
  announcements?: AnnouncementItem[];
  releasedFiles?: ReleasedFile[];
}

