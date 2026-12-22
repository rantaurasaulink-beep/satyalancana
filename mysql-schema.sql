-- =========================================================================
-- DATABASE SCHEMA SATYALANCANA KOTA JAMBI FOR MySQL
-- Use this script to set up your MySQL database tables and seed data.
-- =========================================================================

-- 1. DROP EXISTING TABLES (IF ANY)
-- DROP TABLE IF EXISTS submissions;
-- DROP TABLE IF EXISTS user_accounts;

-- 2. CREATE USER ACCOUNTS TABLE
CREATE TABLE IF NOT EXISTS `user_accounts` (
    `nip` VARCHAR(255) NOT NULL,
    `nama` VARCHAR(255) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `perangkatDaerah` VARCHAR(255) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `fotoUrl` TEXT NOT NULL,
    `registeredAt` VARCHAR(255) NOT NULL,
    `whatsapp` VARCHAR(255) NULL,
    PRIMARY KEY (`nip`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. CREATE SUBMISSIONS TABLE
CREATE TABLE IF NOT EXISTS `submissions` (
    `nip` VARCHAR(255) NOT NULL,
    `nama` VARCHAR(255) NOT NULL,
    `perangkatDaerah` VARCHAR(255) NOT NULL,
    `submittedAt` VARCHAR(255) NOT NULL,
    `updatedAt` VARCHAR(255) NOT NULL,
    `status` VARCHAR(50) NOT NULL, -- 'Menunggu Verifikasi' | 'Diproses' | 'Perlu Revisi' | 'Disetujui'
    `documents` LONGTEXT NOT NULL, -- Stored as JSON string
    `notes` TEXT NULL,
    `hasSlks` TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (`nip`),
    FOREIGN KEY (`nip`) REFERENCES `user_accounts` (`nip`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. INSERT DEMO DATA (SEEDING) 
-- Adds default employee records so the administration flows can be accessed immediately

INSERT IGNORE INTO `user_accounts` (`nip`, `nama`, `passwordHash`, `perangkatDaerah`, `email`, `fotoUrl`, `registeredAt`)
VALUES 
('123', 'H. Syarif Fasha, S.E., M.E.', '123', 'Dinas Komunikasi Dan Informatika Kota Jambi', 'syarif.fasha@jambikota.go.id', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=256', '2026-05-10T09:00:00Z'),
('198711202010011003', 'Asep Saepudin, S.Kom.', '123', 'BKPSDMD Kota Jambi', 'asep.saepudin@jambikota.go.id', 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=256', '2026-05-15T08:30:00Z'),
('199205122015022001', 'Rizki Amanda, S.STP.', '123', 'Dinas Kesehatan Kota Jambi', 'rizki.amanda@jambikota.go.id', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=256', '2026-05-18T10:15:00Z'),
('198503142009041002', 'Dedi Hermawan, M.Si.', '123', 'Bappeda Kota Jambi', 'dedi.hermawan@jambikota.go.id', 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&q=80&w=256', '2026-05-20T14:45:00Z');

INSERT IGNORE INTO `submissions` (`nip`, `nama`, `perangkatDaerah`, `submittedAt`, `updatedAt`, `status`, `documents`, `notes`, `hasSlks`)
VALUES
('198711202010011003', 'Asep Saepudin, S.Kom.', 'BKPSDMD Kota Jambi', '2026-05-28T09:12:00Z', '2026-05-28T09:12:00Z', 'Menunggu Verifikasi', 
 '{\n    "drh": {"fileName": "DRH_Asep_Saepudin.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-28T09:02:00Z"},\n    "skCpns": {"fileName": "SK_CPNS_Asep.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-28T09:04:00Z"},\n    "skPangkat": {"fileName": "SK_Pangkat_Terakhir_Asep.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-28T09:05:00Z"},\n    "skJabatan": {"fileName": "SK_Jabatan_Asep.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-28T09:07:00Z"},\n    "suratDisiplin": {"fileName": "SKHD_Disiplin_Asep.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-28T09:10:00Z"},\n    "suratPengantar": {"fileName": "Surat_Pengantar_OPD_Asep.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-28T09:12:00Z"}\n }', NULL, 0),
('199205122015022001', 'Rizki Amanda, S.STP.', 'Dinas Kesehatan Kota Jambi', '2026-05-27T11:45:00Z', '2026-05-27T14:30:00Z', 'Diproses', 
 '{\n    "drh": {"fileName": "DRH_Rizki_Amanda.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-27T11:20:00Z"},\n    "skCpns": {"fileName": "SK_CPNS_Rizki.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-27T11:22:00Z"},\n    "skPangkat": {"fileName": "SK_Pangkat_Terakhir_Rizki.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-27T11:25:00Z"},\n    "skJabatan": {"fileName": "SK_Jabatan_Rizki.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-27T11:28:00Z"},\n    "slks": {"fileName": "SLKS_10_Tahun_Rizki.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-27T11:35:00Z"},\n    "suratDisiplin": {"fileName": "Surat_Bebas_Hukuman_Rizki.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-27T11:40:00Z"},\n    "suratPengantar": {"fileName": "Surat_Pengantar_Diskes_Rizki.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-27T11:45:00Z"}\n }', NULL, 1),
('198503142009041002', 'Dedi Hermawan, M.Si.', 'Bappeda Kota Jambi', '2026-05-25T15:20:00Z', '2026-05-26T16:00:00Z', 'Perlu Revisi', 
 '{\n    "drh": {"fileName": "DRH_Dedi_Hermawan.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-25T15:00:00Z"},\n    "skCpns": {"fileName": "SK_CPNS_Dedi.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-25T15:05:00Z"},\n    "skPangkat": {"fileName": "SK_Pangkat_Terakhir_Dedi_BURAM.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-25T15:08:00Z"},\n    "skJabatan": {"fileName": "SK_Jabatan_Dedi.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-25T15:10:00Z"},\n    "suratDisiplin": {"fileName": "Bebas_Hukuman_Bappeda_Dedi.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-25T15:15:00Z"},\n    "suratPengantar": {"fileName": "Pengantar_Bappeda_Dedi.pdf", "fileUrl": "mock_pdf_content", "uploadedAt": "2026-05-25T15:20:00Z"}\n }', 'SK Pangkat Terakhir buram dan tidak terbaca. Harap pindai ulang dengan resolusi minimal 150 DPI dalam bentuk format PDF.', 0);
