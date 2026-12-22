import { UserAccount, Submission } from './types';

export const DOCUMENT_MAPPING = [
  {
    id: 'drh',
    label: 'Daftar Riwayat Hidup',
    description: 'Format terlampir harus diisi lengkap dan ditandatangani.',
    required: true,
  },
  {
    id: 'skCpns',
    label: 'SK CPNS/PNS',
    description: 'Surat Keputusan Calon Pegawai Negeri Sipil.',
    required: true,
  },
  {
    id: 'skPangkat',
    label: 'SK Pangkat Terakhir',
    description: 'Surat Keputusan Kenaikan Pangkat terakhir.',
    required: true,
  },
  {
    id: 'skJabatan',
    label: 'SK Jabatan Terakhir',
    description: 'Surat Keputusan Jabatan struktural/fungsional terbaru.',
    required: true,
  },
  {
    id: 'slks',
    label: 'Tanda Kehormatan (SLKS)',
    description: 'Wajib bagi yang sudah pernah memiliki Satyalancana Karya Satya sebelumnya.',
    required: false,
  },
  {
    id: 'suratDisiplin',
    label: 'Surat Keterangan Bebas Hukuman Disiplin (BKPSDMD)',
    description: 'Surat peryataan dari Atasan Langsung/Kepala Perangkat Daerah tidak pernah dijatuhi hukuman disiplin tingkat sedang/berat.',
    required: true,
  },
  {
    id: 'suratPengantar',
    label: 'Surat Pengantar Perangkat Daerah',
    description: 'Surat Pengantar resmi yang ditandatangani oleh Kepala Perangkat Daerah / OPD.',
    required: true,
  },
];

export const INITIAL_PEGAWAI: UserAccount[] = [
  {
    nip: '123',
    nama: 'H. Syarif Fasha, S.E., M.E.',
    passwordHash: '123',
    perangkatDaerah: 'Dinas Komunikasi Dan Informatika Kota Jambi',
    email: 'syarif.fasha@jambikota.go.id',
    fotoUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=256',
    registeredAt: '2026-05-10T09:00:00Z',
  },
  {
    nip: '198711202010011003',
    nama: 'Asep Saepudin, S.Kom.',
    passwordHash: '123',
    perangkatDaerah: 'BKPSDMD Kota Jambi',
    email: 'asep.saepudin@jambikota.go.id',
    fotoUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=256',
    registeredAt: '2026-05-15T08:30:00Z',
  },
  {
    nip: '199205122015022001',
    nama: 'Rizki Amanda, S.STP.',
    passwordHash: '123',
    perangkatDaerah: 'Dinas Kesehatan Kota Jambi',
    email: 'rizki.amanda@jambikota.go.id',
    fotoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=256',
    registeredAt: '2026-05-18T10:15:00Z',
  },
  {
    nip: '198503142009041002',
    nama: 'Dedi Hermawan, M.Si.',
    passwordHash: '123',
    perangkatDaerah: 'Bappeda Kota Jambi',
    email: 'dedi.hermawan@jambikota.go.id',
    fotoUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&q=80&w=256',
    registeredAt: '2026-05-20T14:45:00Z',
  }
];

export const INITIAL_SUBMISSIONS: Submission[] = [
  {
    nip: '198711202010011003',
    nama: 'Asep Saepudin, S.Kom.',
    perangkatDaerah: 'BKPSDMD Kota Jambi',
    submittedAt: '2026-05-28T09:12:00Z',
    updatedAt: '2026-05-28T09:12:00Z',
    status: 'Menunggu Verifikasi',
    hasSlks: false,
    periode: 'Periode I',
    tahun: '2026',
    documents: {
      drh: { fileName: 'DRH_Asep_Saepudin.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-28T09:02:00Z' },
      skCpns: { fileName: 'SK_CPNS_Asep.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-28T09:04:00Z' },
      skPangkat: { fileName: 'SK_Pangkat_Terakhir_Asep.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-28T09:05:00Z' },
      skJabatan: { fileName: 'SK_Jabatan_Asep.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-28T09:07:00Z' },
      suratDisiplin: { fileName: 'SKHD_Disiplin_Asep.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-28T09:10:00Z' },
      suratPengantar: { fileName: 'Surat_Pengantar_OPD_Asep.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-28T09:12:00Z' }
    }
  },
  {
    nip: '199205122015022001',
    nama: 'Rizki Amanda, S.STP.',
    perangkatDaerah: 'Dinas Kesehatan Kota Jambi',
    submittedAt: '2026-05-27T11:45:00Z',
    updatedAt: '2026-05-27T14:30:00Z',
    status: 'Diproses',
    hasSlks: true,
    periode: 'Periode II',
    tahun: '2025',
    documents: {
      drh: { fileName: 'DRH_Rizki_Amanda.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-27T11:20:00Z' },
      skCpns: { fileName: 'SK_CPNS_Rizki.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-27T11:22:00Z' },
      skPangkat: { fileName: 'SK_Pangkat_Terakhir_Rizki.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-27T11:25:00Z' },
      skJabatan: { fileName: 'SK_Jabatan_Rizki.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-27T11:28:00Z' },
      slks: { fileName: 'SLKS_10_Tahun_Rizki.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-27T11:35:00Z' },
      suratDisiplin: { fileName: 'Surat_Bebas_Hukuman_Rizki.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-27T11:40:00Z' },
      suratPengantar: { fileName: 'Surat_Pengantar_Diskes_Rizki.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-27T11:45:00Z' }
    }
  },
  {
    nip: '198503142009041002',
    nama: 'Dedi Hermawan, M.Si.',
    perangkatDaerah: 'Bappeda Kota Jambi',
    submittedAt: '2026-05-25T15:20:00Z',
    updatedAt: '2026-05-26T16:00:00Z',
    status: 'Perlu Revisi',
    hasSlks: false,
    periode: 'Periode I',
    tahun: '2026',
    documents: {
      drh: { fileName: 'DRH_Dedi_Hermawan.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-25T15:00:00Z' },
      skCpns: { fileName: 'SK_CPNS_Dedi.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-25T15:05:00Z' },
      skPangkat: { fileName: 'SK_Pangkat_Terakhir_Dedi_BURAM.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-25T15:08:00Z' },
      skJabatan: { fileName: 'SK_Jabatan_Dedi.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-25T15:10:00Z' },
      suratDisiplin: { fileName: 'Bebas_Hukuman_Bappeda_Dedi.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-25T15:15:00Z' },
      suratPengantar: { fileName: 'Pengantar_Bappeda_Dedi.pdf', fileUrl: 'mock_pdf_content', uploadedAt: '2026-05-25T15:20:00Z' }
    }
  }
];

export const DRH_TEMPLATE_RAW = `-------------------------------------------------------------------------------------------------
                       PEMERINTAH KOTA JAMBI
                DAFTAR RIWAYAT HIDUP (FORMAT SE-KOTA JAMBI)
-------------------------------------------------------------------------------------------------

I. DATA PRIBADI
1. Nama Lengkap           : ..............................................................
2. N.I.P                  : ..............................................................
3. Pangkat / Golongan     : ..............................................................
4. Jabatan                : ..............................................................
5. Instansi / OPD         : ..............................................................
6. Tempat / Tanggal Lahir : ..............................................................
7. Jenis Kelamin          : Laki-laki / Perempuan * (Coret salah satu)
8. Agama                  : ..............................................................
9. Alamat Rumah Pas       : ..............................................................

II. RIWAYAT PENDIDIKAN
No | Tingkat Pendidikan | Nama Sekolah / Universitas | Kelulusan (Tahun) | Jurusan
-------------------------------------------------------------------------------------------------
1  | SD                 | .......................... | .............     | -
2  | SMP                | .......................... | .............     | -
3  | SMA / SMK          | .......................... | .............     | .............
4  | Diploma / S1       | .......................... | .............     | .............
5  | S2 / S3            | .......................... | .............     | .............

III. RIWAYAT JABATAN / KEPANGKATAN
No | Golongan / Ruang | T.M.T Pangkat | Jabatan / Eselon | T.M.T Jabatan | Unit Kerja
-------------------------------------------------------------------------------------------------
1  | ................ | ............. | ................ | ............. | ........................
2  | ................ | ............. | ................ | ............. | ........................
3  | ................ | ............. | ................ | ............. | ........................

IV. TANDA JASA / KEHORMATAN YANG PERNAH DITERIMA
No | Nama Penghargaan / SLKS | Tahun Perolehan | Pemberi Penghargaan (Negara / Instansi)
-------------------------------------------------------------------------------------------------
1  | ....................... | .............   | ....................................................

Demikian daftar riwayat hidup ini saya buat dengan data yang sebenar-benarnya untuk digunakan 
sebagai salah satu syarat usulan Penganugerahan Tanda Kehormatan Satyalancana Karya Satya.

                                                      Jambi, .......................... 2026

                                                      Hormat Saya,



                                                      ( ......................................... )
                                                      NIP. ........................................
`;
