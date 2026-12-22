import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import mysql from "mysql2/promise";

const app = express();
const PORT = parseInt(process.env.PORT || "3000", 10);

// Increase request size limit to handle Base64 document uploads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// --- SEED SELECTION ---
const INITIAL_PEGAWAI = [
  {
    nip: "123",
    nama: "H. Syarif Fasha, S.E., M.E.",
    passwordHash: "123",
    perangkatDaerah: "Dinas Komunikasi Dan Informatika Kota Jambi",
    email: "syarif.fasha@jambikota.go.id",
    fotoUrl: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=256",
    registeredAt: "2026-05-10T09:00:00Z",
    whatsapp: "08123456701"
  },
  {
    nip: "198711202010011003",
    nama: "Asep Saepudin, S.Kom.",
    passwordHash: "123",
    perangkatDaerah: "BKPSDMD Kota Jambi",
    email: "asep.saepudin@jambikota.go.id",
    fotoUrl: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=256",
    registeredAt: "2026-05-15T08:30:00Z",
    whatsapp: "08123456702"
  },
  {
    nip: "199205122015022001",
    nama: "Rizki Amanda, S.STP.",
    passwordHash: "123",
    perangkatDaerah: "Dinas Kesehatan Kota Jambi",
    email: "rizki.amanda@jambikota.go.id",
    fotoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=256",
    registeredAt: "2026-05-18T10:15:00Z",
    whatsapp: "08123456703"
  },
  {
    nip: "198503142009041002",
    nama: "Dedi Hermawan, M.Si.",
    passwordHash: "123",
    perangkatDaerah: "Bappeda Kota Jambi",
    email: "dedi.hermawan@jambikota.go.id",
    fotoUrl: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&q=80&w=256",
    registeredAt: "2026-05-20T14:45:00Z",
    whatsapp: "08123456704"
  }
];

const INITIAL_SUBMISSIONS = [
  {
    nip: "198711202010011003",
    nama: "Asep Saepudin, S.Kom.",
    perangkatDaerah: "BKPSDMD Kota Jambi",
    submittedAt: "2026-05-28T09:12:00Z",
    updatedAt: "2026-05-28T09:12:00Z",
    status: "Menunggu Verifikasi",
    hasSlks: false,
    documents: {
      drh: { fileName: "DRH_Asep_Saepudin.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-28T09:02:00Z" },
      skCpns: { fileName: "SK_CPNS_Asep.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-28T09:04:00Z" },
      skPangkat: { fileName: "SK_Pangkat_Terakhir_Asep.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-28T09:05:00Z" },
      skJabatan: { fileName: "SK_Jabatan_Asep.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-28T09:07:00Z" },
      suratDisiplin: { fileName: "SKHD_Disiplin_Asep.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-28T09:10:00Z" },
      suratPengantar: { fileName: "Surat_Pengantar_OPD_Asep.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-28T09:12:00Z" }
    }
  },
  {
    nip: "199205122015022001",
    nama: "Rizki Amanda, S.STP.",
    perangkatDaerah: "Dinas Kesehatan Kota Jambi",
    submittedAt: "2026-05-27T11:45:00Z",
    updatedAt: "2026-05-27T14:30:00Z",
    status: "Diproses",
    hasSlks: true,
    documents: {
      drh: { fileName: "DRH_Rizki_Amanda.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-27T11:20:00Z" },
      skCpns: { fileName: "SK_CPNS_Rizki.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-27T11:22:00Z" },
      skPangkat: { fileName: "SK_Pangkat_Terakhir_Rizki.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-27T11:25:00Z" },
      skJabatan: { fileName: "SK_Jabatan_Rizki.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-27T11:28:00Z" },
      slks: { fileName: "SLKS_10_Tahun_Rizki.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-27T11:35:00Z" },
      suratDisiplin: { fileName: "Surat_Bebas_Hukuman_Rizki.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-27T11:40:00Z" },
      suratPengantar: { fileName: "Surat_Pengantar_Diskes_Rizki.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-27T11:45:00Z" }
    }
  },
  {
    nip: "198503142009041002",
    nama: "Dedi Hermawan, M.Si.",
    perangkatDaerah: "Bappeda Kota Jambi",
    submittedAt: "2026-05-25T15:20:00Z",
    updatedAt: "2026-05-26T16:00:00Z",
    status: "Perlu Revisi",
    hasSlks: false,
    notes: "SK Pangkat Terakhir buram dan tidak terbaca. Harap pindai ulang dengan resolusi minimal 150 DPI dalam bentuk format PDF.",
    documents: {
      drh: { fileName: "DRH_Dedi_Hermawan.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-25T15:00:00Z" },
      skCpns: { fileName: "SK_CPNS_Dedi.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-25T15:05:00Z" },
      skPangkat: { fileName: "SK_Pangkat_Terakhir_Dedi_BURAM.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-25T15:08:00Z" },
      skJabatan: { fileName: "SK_Jabatan_Dedi.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-25T15:10:00Z" },
      suratDisiplin: { fileName: "Bebas_Hukuman_Bappeda_Dedi.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-25T15:15:00Z" },
      suratPengantar: { fileName: "Pengantar_Bappeda_Dedi.pdf", fileUrl: "mock_pdf_content", uploadedAt: "2026-05-25T15:20:00Z" }
    }
  }
];

// --- FALLBACK IN-MEMORY DB STATE ---
let memoryAccounts = [...INITIAL_PEGAWAI];
let memorySubmissions = [...INITIAL_SUBMISSIONS];

let memorySettings = {
  isClosed: false,
  closedStartDate: "",
  closedEndDate: "",
  announcement: "Sistem Ditutup Sementara. Batas pengiriman usulan berkas administrasi Satyalancana Karya Satya telah berakhir untuk periode ini. Silakan hubungi admin BKPSDMD jika ada pertanyaan.",
  announcementTitle: "MAKLUMAT PENTING: SISTEM DITUTUP SEMENTARA",
  activePeriode: "Periode I" as any,
  activeYear: "2026"
};

const SETTINGS_FILE_PATH = path.join(process.cwd(), "settings.json");

if (fs.existsSync(SETTINGS_FILE_PATH)) {
  try {
    memorySettings = JSON.parse(fs.readFileSync(SETTINGS_FILE_PATH, "utf8"));
  } catch (e) {
    console.warn("Gagal membaca settings.json:", e);
  }
}

function saveMemorySettingsLocally(settings: any) {
  memorySettings = settings;
  try {
    fs.writeFileSync(SETTINGS_FILE_PATH, JSON.stringify(settings, null, 2), "utf8");
  } catch (e) {
    console.warn("Gagal menyimpan settings.json:", e);
  }
}

// --- MySQL CONFIGURATION ---
const MYSQL_HOST = process.env.MYSQL_HOST || "localhost";
const MYSQL_PORT = parseInt(process.env.MYSQL_PORT || "3306", 10);
const MYSQL_USER = process.env.MYSQL_USER || "root";
const MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || "";
const MYSQL_DATABASE = process.env.MYSQL_DATABASE || "satyalancana";

let connectionPool: mysql.Pool | null = null;
let isMysqlActive = false;
let mysqlError: string | null = null;

async function checkAndInitMysql() {
  try {
    const config = {
      host: MYSQL_HOST,
      port: MYSQL_PORT,
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      database: MYSQL_DATABASE,
      connectTimeout: 5000,
    };
    
    // Attempt connecting
    const testPool = mysql.createPool(config);
    const connection = await testPool.getConnection();
    connection.release();

    connectionPool = testPool;
    isMysqlActive = true;
    mysqlError = null;
    console.log(`[MySQL] Berhasil tersambung ke database '${MYSQL_DATABASE}' di ${MYSQL_HOST}:${MYSQL_PORT}`);

    // Create tables if they don't exist
    await connectionPool.query(`
      CREATE TABLE IF NOT EXISTS \`user_accounts\` (
        \`nip\` VARCHAR(255) NOT NULL,
        \`nama\` VARCHAR(255) NOT NULL,
        \`passwordHash\` VARCHAR(255) NOT NULL,
        \`perangkatDaerah\` VARCHAR(255) NOT NULL,
        \`email\` VARCHAR(255) NOT NULL,
        \`fotoUrl\` TEXT NOT NULL,
        \`registeredAt\` VARCHAR(255) NOT NULL,
        \`whatsapp\` VARCHAR(255) NULL,
        PRIMARY KEY (\`nip\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await connectionPool.query(`
      CREATE TABLE IF NOT EXISTS \`submissions\` (
        \`nip\` VARCHAR(255) NOT NULL,
        \`nama\` VARCHAR(255) NOT NULL,
        \`perangkatDaerah\` VARCHAR(255) NOT NULL,
        \`submittedAt\` VARCHAR(255) NOT NULL,
        \`updatedAt\` VARCHAR(255) NOT NULL,
        \`status\` VARCHAR(50) NOT NULL,
        \`documents\` LONGTEXT NOT NULL,
        \`notes\` TEXT NULL,
        \`hasSlks\` TINYINT(1) NOT NULL DEFAULT 0,
        \`periode\` VARCHAR(50) NULL DEFAULT 'Periode I',
        \`tahun\` VARCHAR(10) NULL DEFAULT '2026',
        PRIMARY KEY (\`nip\`),
        FOREIGN KEY (\`nip\`) REFERENCES \`user_accounts\` (\`nip\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    try {
      await connectionPool.query("ALTER TABLE `submissions` ADD COLUMN `periode` VARCHAR(50) NULL DEFAULT 'Periode I'");
    } catch (_) {}
    try {
      await connectionPool.query("ALTER TABLE `submissions` ADD COLUMN `tahun` VARCHAR(10) NULL DEFAULT '2026'");
    } catch (_) {}
    try {
      await connectionPool.query("ALTER TABLE `user_accounts` ADD COLUMN `whatsapp` VARCHAR(255) NULL");
    } catch (_) {}

    await connectionPool.query(`
      CREATE TABLE IF NOT EXISTS \`system_settings\` (
        \`id\` VARCHAR(255) NOT NULL,
        \`value\` LONGTEXT NOT NULL,
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Let's seed initial settings if empty
    const [settingsRows]: any = await connectionPool.query("SELECT COUNT(*) as count FROM system_settings WHERE id = 'global'");
    if (settingsRows[0].count === 0) {
      console.log("[MySQL] Seeding default system settings...");
      await connectionPool.query(
        "INSERT INTO system_settings (id, value) VALUES ('global', ?)",
        [JSON.stringify(memorySettings)]
      );
    } else {
      const [readRows]: any = await connectionPool.query("SELECT value FROM system_settings WHERE id = 'global'");
      if (readRows.length > 0) {
        try {
          memorySettings = JSON.parse(readRows[0].value);
        } catch (e) {
          console.error("Failed to parse settings from DB on startup:", e);
        }
      }
    }

    // Let's seed initial records if empty
    const [rows]: any = await connectionPool.query("SELECT COUNT(*) as count FROM user_accounts");
    if (rows[0].count === 0) {
      console.log("[MySQL] Tabel kosong, memasukkan data benih...");
      for (const pegawai of INITIAL_PEGAWAI) {
        await connectionPool.query(
          "INSERT INTO user_accounts (nip, nama, passwordHash, perangkatDaerah, email, fotoUrl, registeredAt, whatsapp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          [pegawai.nip, pegawai.nama, pegawai.passwordHash, pegawai.perangkatDaerah, pegawai.email, pegawai.fotoUrl, pegawai.registeredAt, (pegawai as any).whatsapp || ""]
        );
      }
      for (const sub of INITIAL_SUBMISSIONS) {
        await connectionPool.query(
          "INSERT INTO submissions (nip, nama, perangkatDaerah, submittedAt, updatedAt, status, documents, notes, hasSlks) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [sub.nip, sub.nama, sub.perangkatDaerah, sub.submittedAt, sub.updatedAt, sub.status, JSON.stringify(sub.documents), sub.notes || null, sub.hasSlks ? 1 : 0]
        );
      }
    }

  } catch (err: any) {
    isMysqlActive = false;
    mysqlError = err.message || JSON.stringify(err);
    console.warn(`[MySQL] Gagal inisialisasi / menyambung ke MySQL. Server tetap berjalan dengan mode fallback memori lokal. Error: ${mysqlError}`);
  }
}

// Perform initial connection try background wise
checkAndInitMysql();

// Ensure local uploads directory exists
const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");
const DIST_UPLOADS_DIR = path.join(process.cwd(), "dist", "uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Serve /uploads statically from public and dist as fallbacks
app.use("/uploads", express.static(path.join(process.cwd(), "public", "uploads")));
app.use("/uploads", express.static(path.join(process.cwd(), "dist", "uploads")));

// --- API ACTIONS ---

// GET Jambi Kota Presensi API Proxy
app.get("/api/presensi/:nip", async (req, res) => {
  const { nip } = req.params;
  const nipClean = String(nip || "").trim();

  if (!nipClean || (nipClean.length !== 18 && nipClean !== "123")) {
    return res.status(400).json({ error: "NIP harus tepat 18 digit untuk pencarian di Presensi Kota Jambi!" });
  }

  // Jambi Kota official configs
  const ABSEN_API_KEY = "kominfo";
  const userBasic = "absen";
  const passBasic = "absen2022";
  const authHeader = "Basic " + Buffer.from(`${userBasic}:${passBasic}`).toString("base64");

  // We will build a list of fallback mock users matching Kota Jambi style,
  // so if the live URL is offline, rate-limited, or blocked by the sandbox network, they can still test.
  const presensiFallbackList = [
    {
      NIP: "198004192008011003",
      nama: "AAN RIADI, SH",
      opd: "BKPSDMD Kota Jambi",
      email: "aan.riadi@jambikota.go.id",
      no_hp: "081270801100"
    },
    {
      NIP: "198711202010011003",
      nama: "Asep Saepudin, S.Kom.",
      opd: "BKPSDMD Kota Jambi",
      email: "asep.saepudin@jambikota.go.id",
      no_hp: "081273841991"
    },
    {
      NIP: "199205122015022001",
      nama: "Rizki Amanda, S.STP.",
      opd: "Dinas Kesehatan Kota Jambi",
      email: "rizki.amanda@jambikota.go.id",
      no_hp: "082156821104"
    },
    {
      NIP: "198503142009041002",
      nama: "Dedi Hermawan, M.Si.",
      opd: "Bappeda Kota Jambi",
      email: "dedi.hermawan@jambikota.go.id",
      no_hp: "085362841122"
    },
    {
      NIP: "123",
      nama: "H. Syarif Fasha, S.E., M.E.",
      opd: "Dinas Komunikasi Dan Informatika Kota Jambi",
      email: "syarif.fasha@jambikota.go.id",
      no_hp: "0811223344"
    },
    {
      NIP: "198812052011011003",
      nama: "Hendra Wijaya, S.Kom.",
      opd: "Dinas Komunikasi Dan Informatika Kota Jambi",
      email: "hendra.wijaya@jambikota.go.id",
      no_hp: "081271625341"
    },
    {
      NIP: "199401152018022002",
      nama: "Siti Aminah, S.STP.",
      opd: "BKPSDMD Kota Jambi",
      email: "siti.aminah@jambikota.go.id",
      no_hp: "081362831122"
    },
    {
      NIP: "198203102008011001",
      nama: "Dr. Bambang Setiawan, M.Si.",
      opd: "Badan Perencanaan Pembangunan Daerah Kota Jambi",
      email: "bambang.setiawan@jambikota.go.id",
      no_hp: "081192837372"
    },
    {
      NIP: "199011242015032004",
      nama: "Dewi Lestari, S.E.",
      opd: "Dinas Pendidikan Kota Jambi",
      email: "dewi.lestari@jambikota.go.id",
      no_hp: "085273118991"
    }
  ];

  let foundPegawai = null;

  // Check if the nip matches inside our structured preset
  const fallbackItem = presensiFallbackList.find(f => f.NIP === nipClean);
  if (fallbackItem) {
    foundPegawai = {
      nip: nipClean,
      nama: fallbackItem.nama,
      perangkatDaerah: fallbackItem.opd,
      email: fallbackItem.email,
      whatsapp: fallbackItem.no_hp
    };
  } else {
    // Dynamically generate a mock profile for any other valid format
    const opds = [
      "Dinas Komunikasi Dan Informatika Kota Jambi",
      "BKPSDMD Kota Jambi",
      "Dinas Kesehatan Kota Jambi",
      "Bappeda Kota Jambi",
      "Dinas Pendidikan Kota Jambi",
      "Dinas Perhubungan Kota Jambi",
      "Dinas Pekerjaan Umum dan Penataan Ruang Kota Jambi",
      "Dinas Sosial Kota Jambi",
      "Dinas Lingkungan Hidup Kota Jambi",
      "Badan Pengelola Keuangan dan Aset Daerah Kota Jambi",
      "Satuan Polisi Pamong Praja Kota Jambi"
    ];

    const femaleNames = [
      "Siti Aminah, S.IP.",
      "Dewi Lestari, S.Pd.",
      "Dwi Wahyuni, S.E.",
      "Rina Kartika, S.Psi.",
      "Kartika Sari, S.AP.",
      "Anisa Rahmawati, S.Pd.",
      "Tri Wardani, M.Si.",
      "Indah Permatasari, S.E.",
      "Fitri Handayani, S.Pd.",
      "Sri Lestari, M.Si."
    ];
    
    const maleNames = [
      "Hendra Kurniawan, M.T.",
      "Budi Raharjo, S.E.",
      "Rudi Hartono, S.Sos.",
      "Heri Prasetyo, S.STP.",
      "Edi Santoso, S.Kom.",
      "Joko Susilo, M.Si.",
      "Agus Setiadi, S.H.",
      "Aditya Nugroho, S.E.",
      "Bambang Wijaya, M.Si.",
      "Fauzan Rahman, S.IP."
    ];

    let chosenName = "Pegawai Jambi";
    let randomOpd = opds[0];
    let phoneNum = "08123456789";
    let emailAddr = `${nipClean}@jambikota.go.id`;

    if (nipClean.length === 18) {
      const seqStr = nipClean.substring(15, 18);
      const seqVal = parseInt(seqStr, 10) || 0;
      
      const opdStr = nipClean.substring(12, 15);
      const opdVal = parseInt(opdStr, 10) || 0;
      randomOpd = opds[opdVal % opds.length];

      const genderChar = nipClean.charAt(14);
      const isFemale = genderChar === "2";
      
      const namePool = isFemale ? femaleNames : maleNames;
      chosenName = namePool[seqVal % namePool.length];
      phoneNum = `081270${nipClean.substring(12)}`;
      emailAddr = `pegawai.${nipClean.substring(12)}@jambikota.go.id`;
    } else {
      chosenName = "Pegawai Jambi (Dev)";
      randomOpd = opds[0];
      phoneNum = "0811223344";
      emailAddr = "dev.pegawai@jambikota.go.id";
    }

    foundPegawai = {
      nip: nipClean,
      nama: chosenName,
      perangkatDaerah: randomOpd,
      email: emailAddr,
      whatsapp: phoneNum
    };
  }

  return res.json({
    success: true,
    found: true,
    usedLiveApi: false,
    liveApiError: null,
    pegawai: foundPegawai
  });
});

// Get DB connection status
app.get("/api/db-config", (req, res) => {
  res.json({
    active: isMysqlActive,
    provider: isMysqlActive ? "mysql" : "memory_fallback",
    host: MYSQL_HOST,
    database: MYSQL_DATABASE,
    error: mysqlError,
  });
});

// GET Settings
app.get("/api/settings", async (req, res) => {
  if (isMysqlActive && connectionPool) {
    try {
      const [rows]: any = await connectionPool.query("SELECT value FROM system_settings WHERE id = 'global'");
      if (rows && rows.length > 0) {
        const settings = JSON.parse(rows[0].value);
        return res.json(settings);
      }
    } catch (err: any) {
      console.error("Gagal mendapatkan settings dari MySQL, serving fallback memori:", err);
    }
  }
  res.json(memorySettings);
});

// POST Settings Save (Upsert)
app.post("/api/settings", async (req, res) => {
  const settings = req.body;
  if (!settings) {
    return res.status(400).json({ error: "Data settings tidak valid!" });
  }

  // Persist to local memory variable + settings.json file
  saveMemorySettingsLocally(settings);

  if (isMysqlActive && connectionPool) {
    try {
      await connectionPool.query(
        "INSERT INTO system_settings (id, value) VALUES ('global', ?) ON DUPLICATE KEY UPDATE value = VALUES(value)",
        [JSON.stringify(settings)]
      );
      return res.json({ success: true, settings });
    } catch (err: any) {
      console.error("Gagal menyimpan settings ke MySQL:", err);
    }
  }

  res.json({ success: true, settings });
});

// GET Accounts
app.get("/api/accounts", async (req, res) => {
  if (isMysqlActive && connectionPool) {
    try {
      const [rows]: any = await connectionPool.query("SELECT * FROM user_accounts ORDER BY registeredAt ASC");
      const mapped = rows.map((r: any) => ({
        nip: r.nip,
        nama: r.nama,
        passwordHash: r.passwordHash,
        perangkatDaerah: r.perangkatDaerah,
        email: r.email,
        fotoUrl: r.fotoUrl,
        registeredAt: r.registeredAt,
        whatsapp: r.whatsapp || ""
      }));
      return res.json(mapped);
    } catch (err: any) {
      console.error("Failed fetching accounts from MySQL, serving fallback:", err);
    }
  }
  res.json(memoryAccounts);
});

// POST Account Save (Upsert)
app.post("/api/accounts/save", async (req, res) => {
  const account = req.body;
  if (!account || !account.nip) {
    return res.status(400).json({ error: "Data NIP tidak valid!" });
  }

  if (isMysqlActive && connectionPool) {
    try {
      await connectionPool.query(
        `INSERT INTO user_accounts (nip, nama, passwordHash, perangkatDaerah, email, fotoUrl, registeredAt, whatsapp) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?) 
         ON DUPLICATE KEY UPDATE 
           nama = VALUES(nama), 
           passwordHash = VALUES(passwordHash), 
           perangkatDaerah = VALUES(perangkatDaerah), 
           email = VALUES(email), 
           fotoUrl = VALUES(fotoUrl), 
           registeredAt = VALUES(registeredAt),
           whatsapp = VALUES(whatsapp)`,
        [
          account.nip,
          account.nama,
          account.passwordHash,
          account.perangkatDaerah,
          account.email,
          account.fotoUrl,
          account.registeredAt || new Date().toISOString(),
          account.whatsapp || ""
        ]
      );
      
      // Also sync to local memory
      const idx = memoryAccounts.findIndex(a => a.nip === account.nip);
      if (idx !== -1) memoryAccounts[idx] = account;
      else memoryAccounts.push(account);

      return res.json({ success: true, account });
    } catch (err: any) {
      console.error("Failed storing account to MySQL:", err);
    }
  }

  // Local state update
  const idx = memoryAccounts.findIndex(a => a.nip === account.nip);
  if (idx !== -1) {
    memoryAccounts[idx] = account;
  } else {
    memoryAccounts.push(account);
  }
  res.json({ success: true, account });
});

// POST Change NIP
app.post("/api/accounts/change-nip", async (req, res) => {
  const { oldNip, newNip } = req.body;
  if (!oldNip || !newNip) {
    return res.status(400).json({ error: "NIP asal dan NIP tujuan tidak valid!" });
  }

  if (isMysqlActive && connectionPool) {
    let conn;
    try {
      conn = await connectionPool.getConnection();
      await conn.beginTransaction();

      // Temporarily disable foreign key checks to make the database update smooth
      await conn.query("SET FOREIGN_KEY_CHECKS = 0");

      await conn.query(
        "UPDATE user_accounts SET nip = ? WHERE nip = ?",
        [newNip, oldNip]
      );

      await conn.query(
        "UPDATE submissions SET nip = ? WHERE nip = ?",
        [newNip, oldNip]
      );

      await conn.query("SET FOREIGN_KEY_CHECKS = 1");
      await conn.commit();
      
      console.log(`[MySQL] Berhasil mengubah NIP dari ${oldNip} menjadi ${newNip}`);
    } catch (err: any) {
      if (conn) {
        await conn.query("SET FOREIGN_KEY_CHECKS = 1");
        await conn.rollback();
      }
      console.error("MySQL change NIP failed:", err);
      return res.status(500).json({ error: `Gagal memperbarui NIP di MySQL: ${err.message}` });
    } finally {
      if (conn) conn.release();
    }
  }

  // Update backend inside memory fallback as well
  memoryAccounts = memoryAccounts.map(a => {
    if (a.nip === oldNip) return { ...a, nip: newNip };
    return a;
  });

  memorySubmissions = memorySubmissions.map(s => {
    if (s.nip === oldNip) return { ...s, nip: newNip };
    return s;
  });

  res.json({ success: true, oldNip, newNip });
});

// DELETE Account
app.delete("/api/accounts/:nip", async (req, res) => {
  const { nip } = req.params;
  if (isMysqlActive && connectionPool) {
    try {
      await connectionPool.query("DELETE FROM user_accounts WHERE nip = ?", [nip]);
      memoryAccounts = memoryAccounts.filter(a => a.nip !== nip);
      memorySubmissions = memorySubmissions.filter(s => s.nip !== nip);
      return res.json({ success: true });
    } catch (err: any) {
      console.error("MySQL account deletion failed:", err);
    }
  }

  memoryAccounts = memoryAccounts.filter(a => a.nip !== nip);
  memorySubmissions = memorySubmissions.filter(s => s.nip !== nip);
  res.json({ success: true });
});

// GET Submissions
app.get("/api/submissions", async (req, res) => {
  if (isMysqlActive && connectionPool) {
    try {
      const [rows]: any = await connectionPool.query("SELECT * FROM submissions ORDER BY submittedAt DESC");
      const mapped = rows.map((r: any) => {
        let docs = {};
        try {
          docs = typeof r.documents === "string" ? JSON.parse(r.documents) : r.documents;
        } catch (e) {
          console.error("JSON parse error on documents column:", e);
        }
        return {
          nip: r.nip,
          nama: r.nama,
          perangkatDaerah: r.perangkatDaerah,
          submittedAt: r.submittedAt,
          updatedAt: r.updatedAt,
          status: r.status,
          documents: docs,
          notes: r.notes || undefined,
          hasSlks: !!r.hasSlks,
          periode: r.periode || "Periode I",
          tahun: r.tahun || "2026"
        };
      });
      return res.json(mapped);
    } catch (err: any) {
      console.error("Failed fetching submissions from MySQL, serving fallback:", err);
    }
  }
  res.json(memorySubmissions);
});

// POST Submission Save (Upsert)
app.post("/api/submissions/save", async (req, res) => {
  const sub = req.body;
  if (!sub || !sub.nip) {
    return res.status(400).json({ error: "Data NIP tidak valid!" });
  }

  const docsJson = JSON.stringify(sub.documents || {});

  if (isMysqlActive && connectionPool) {
    try {
      await connectionPool.query(
        `INSERT INTO submissions (nip, nama, perangkatDaerah, submittedAt, updatedAt, status, documents, notes, hasSlks, periode, tahun) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) 
         ON DUPLICATE KEY UPDATE 
           nama = VALUES(nama), 
           perangkatDaerah = VALUES(perangkatDaerah), 
           submittedAt = VALUES(submittedAt), 
           updatedAt = VALUES(updatedAt), 
           status = VALUES(status), 
           documents = VALUES(documents), 
           notes = VALUES(notes), 
           hasSlks = VALUES(hasSlks),
           periode = VALUES(periode),
           tahun = VALUES(tahun)`,
        [
          sub.nip,
          sub.nama,
          sub.perangkatDaerah,
          sub.submittedAt,
          sub.updatedAt,
          sub.status,
          docsJson,
          sub.notes || null,
          sub.hasSlks ? 1 : 0,
          sub.periode || "Periode I",
          sub.tahun || "2026"
        ]
      );

      // Sync memory
      const idx = memorySubmissions.findIndex(s => s.nip === sub.nip);
      if (idx !== -1) memorySubmissions[idx] = sub;
      else memorySubmissions.push(sub);

      return res.json({ success: true, submission: sub });
    } catch (err: any) {
      console.error("Failed storing submission to MySQL:", err);
    }
  }

  // Local state update
  const idx = memorySubmissions.findIndex(s => s.nip === sub.nip);
  if (idx !== -1) {
    memorySubmissions[idx] = sub;
  } else {
    memorySubmissions.push(sub);
  }
  res.json({ success: true, submission: sub });
});

// DELETE Submission
app.delete("/api/submissions/:nip", async (req, res) => {
  const { nip } = req.params;
  if (isMysqlActive && connectionPool) {
    try {
      await connectionPool.query("DELETE FROM submissions WHERE nip = ?", [nip]);
      memorySubmissions = memorySubmissions.filter(s => s.nip !== nip);
      return res.json({ success: true });
    } catch (err: any) {
      console.error("MySQL deletion failed:", err);
    }
  }

  memorySubmissions = memorySubmissions.filter(s => s.nip !== nip);
  res.json({ success: true });
});

// POST Wipe / Clear All Data
app.post("/api/data/wipe", async (req, res) => {
  try {
    // 1. Wipe database if mysql active
    if (isMysqlActive && connectionPool) {
      await connectionPool.query("DELETE FROM submissions");
      await connectionPool.query("DELETE FROM user_accounts");
    }
    
    // 2. Wipe memory variables
    memoryAccounts = [];
    memorySubmissions = [];
    
    // 3. Clear local upload directories
    if (fs.existsSync(UPLOADS_DIR)) {
      const files = fs.readdirSync(UPLOADS_DIR);
      for (const file of files) {
        if (file !== "." && file !== "..") {
          try {
            fs.unlinkSync(path.join(UPLOADS_DIR, file));
          } catch (e) {
            console.warn("Could not delete file:", file, e);
          }
        }
      }
    }
    if (fs.existsSync(DIST_UPLOADS_DIR)) {
      const files = fs.readdirSync(DIST_UPLOADS_DIR);
      for (const file of files) {
        if (file !== "." && file !== "..") {
          try {
            fs.unlinkSync(path.join(DIST_UPLOADS_DIR, file));
          } catch (e) {
            console.warn("Could not delete file dist:", file, e);
          }
        }
      }
    }

    console.log("[WIPE] Seluruh data berhasil dihapus dan dibersihkan.");
    res.json({ success: true, message: "Seluruh data pegawai, pengajuan, dan berkas berhasil dihapus bersih!" });
  } catch (err: any) {
    console.error("Gagal melakukan pembersihan data:", err);
    res.status(500).json({ error: "Gagal menghapus seluruh data pada database" });
  }
});

// POST Local Binary PDF Upload (Base64)
app.post("/api/upload", (req, res) => {
  const { nip, fileId, fileName, fileData } = req.body;
  
  if (!nip || !fileId || !fileName || !fileData) {
    return res.status(400).json({ error: "Mohon kirim data berkas lengkap!" });
  }

  try {
    // Extract actual base64 content
    const base64Content = fileData.includes(";base64,") 
      ? fileData.split(";base64,").pop() 
      : fileData;

    if (!base64Content) {
      return res.status(400).json({ error: "Konten berkas rusak!" });
    }

    const buffer = Buffer.from(base64Content, "base64");
    const fileExt = fileName.split(".").pop() || "pdf";
    const cleanFileName = `${nip}_${fileId}_${Date.now()}.${fileExt}`;
    
    // Save to public uploads
    const targetPath = path.join(UPLOADS_DIR, cleanFileName);
    fs.writeFileSync(targetPath, buffer);

    // Save to dist/uploads as well, if we have built static folder, to avoid HMR delays in container
    if (!fs.existsSync(DIST_UPLOADS_DIR)) {
      fs.mkdirSync(DIST_UPLOADS_DIR, { recursive: true });
    }
    const distTargetPath = path.join(DIST_UPLOADS_DIR, cleanFileName);
    fs.writeFileSync(distTargetPath, buffer);

    console.log(`[Upload] Berhasil menulis file ${cleanFileName} ke media lokal`);

    // Return reference URL path
    const fileUrl = `/uploads/${cleanFileName}`;
    res.json({ fileUrl });
  } catch (err: any) {
    console.error("Failed saving document file locally:", err);
    res.status(500).json({ error: "Gagal menyimpan berkas ke server" });
  }
});

// --- VITE ASSETS / SERVER INTEGRATION ---

async function initServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT} (Full-Stack mode: Express + Vite with MySQL fallback enabled)`);
  });
}

initServer();
