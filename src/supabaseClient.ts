import { UserAccount, Submission, SystemSettings } from './types';

// Helper to query MySQL Database connection status from backend
export async function getDbConfig() {
  try {
    const res = await fetch('/api/db-config');
    if (!res.ok) throw new Error('Network response bad');
    return await res.json();
  } catch (e) {
    return { active: false, provider: 'memory_fallback', error: 'Server unreachable' };
  }
}

// Keep export for backward compatibility so that standard front-end flow still executes correctly
export const isSupabaseConfigured = true;

/**
 * Loads all user accounts from MySQL database via Express API.
 * Fallback: Reads from localStorage.
 */
export async function getAccounts(): Promise<UserAccount[]> {
  try {
    const res = await fetch('/api/accounts');
    if (!res.ok) throw new Error('API server failed');
    const data = await res.json();
    localStorage.setItem('satyalancana_accounts', JSON.stringify(data));
    return data;
  } catch (err) {
    console.warn('API error fetching accounts, reading fallback localStorage:', err);
    const stored = localStorage.getItem('satyalancana_accounts');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        console.error('Error parsing stored accounts:', e);
      }
    }
    return [];
  }
}

/**
 * Saves or updates a user account in MySQL database via Express API.
 * Fallback: Updates localStorage.
 */
export async function saveAccount(account: UserAccount, allAccounts: UserAccount[]): Promise<UserAccount[]> {
  const updatedAccounts = [...allAccounts];
  const idx = updatedAccounts.findIndex(a => a.nip === account.nip);
  if (idx !== -1) {
    updatedAccounts[idx] = account;
  } else {
    updatedAccounts.push(account);
  }

  try {
    const res = await fetch('/api/accounts/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(account)
    });
    if (!res.ok) throw new Error('Error saving account via API');
  } catch (err) {
    console.warn('API error saving account, LocalStorage will be used:', err);
  }

  localStorage.setItem('satyalancana_accounts', JSON.stringify(updatedAccounts));
  return updatedAccounts;
}

/**
 * Deletes a user account by NIP in MySQL database via Express API.
 * Fallback: Updates localStorage.
 */
export async function deleteAccount(nip: string, allAccounts: UserAccount[]): Promise<UserAccount[]> {
  const updatedAccounts = allAccounts.filter(a => a.nip !== nip);

  try {
    const res = await fetch(`/api/accounts/${nip}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Delete API execution failed');
  } catch (err) {
    console.warn('API error deleting account, LocalStorage updated instead:', err);
  }

  localStorage.setItem('satyalancana_accounts', JSON.stringify(updatedAccounts));
  return updatedAccounts;
}

/**
 * Updates a user NIP across accounts and submissions globally in MySQL and LocalStorage.
 */
export async function changeNip(
  oldNip: string,
  newNip: string,
  allAccounts: UserAccount[],
  allSubmissions: Submission[]
): Promise<{ updatedAccounts: UserAccount[]; updatedSubmissions: Submission[] }> {
  const updatedAccounts = allAccounts.map(acc => {
    if (acc.nip === oldNip) {
      return { ...acc, nip: newNip };
    }
    return acc;
  });

  const updatedSubmissions = allSubmissions.map(sub => {
    if (sub.nip === oldNip) {
      return { ...sub, nip: newNip };
    }
    return sub;
  });

  try {
    const res = await fetch('/api/accounts/change-nip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldNip, newNip })
    });
    if (!res.ok) throw new Error('Coba ganti NIP via API gagal');
  } catch (err) {
    console.warn('API error updating NIP, only LocalStorage updated:', err);
  }

  localStorage.setItem('satyalancana_accounts', JSON.stringify(updatedAccounts));
  localStorage.setItem('satyalancana_submissions', JSON.stringify(updatedSubmissions));

  return { updatedAccounts, updatedSubmissions };
}

/**
 * Seed accounts
 */
export async function seedAccounts(accounts: UserAccount[]): Promise<void> {
  for (const acc of accounts) {
    try {
      await fetch('/api/accounts/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(acc)
      });
    } catch (e) {
      console.warn('Seeding element failed:', e);
    }
  }
}

/**
 * Loads all document submissions from MySQL database via Express API.
 * Fallback: Reads from localStorage.
 */
export async function getSubmissions(): Promise<Submission[]> {
  try {
    const res = await fetch('/api/submissions');
    if (!res.ok) throw new Error('API server failed to get submissions');
    const data = await res.json();
    localStorage.setItem('satyalancana_submissions', JSON.stringify(data));
    return data;
  } catch (err) {
    console.warn('API error fetching submissions, reading fallback localStorage:', err);
    const stored = localStorage.getItem('satyalancana_submissions');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        console.error('Error parsing stored submissions:', e);
      }
    }
    return [];
  }
}

/**
 * Saves or updates a submission in MySQL database via Express API.
 * Fallback: Updates localStorage.
 */
export async function saveSubmission(submission: Submission, allSubmissions: Submission[]): Promise<Submission[]> {
  const updatedSubmissions = [...allSubmissions];
  const idx = updatedSubmissions.findIndex(s => s.nip === submission.nip);
  
  if (idx !== -1) {
    updatedSubmissions[idx] = submission;
  } else {
    updatedSubmissions.push(submission);
  }

  try {
    const res = await fetch('/api/submissions/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submission)
    });
    if (!res.ok) throw new Error('Error saving submission via API');
  } catch (err) {
    console.warn('API error saving submission, LocalStorage will be used:', err);
  }

  localStorage.setItem('satyalancana_submissions', JSON.stringify(updatedSubmissions));
  return updatedSubmissions;
}

/**
 * Seed submissions
 */
export async function seedSubmissions(submissions: Submission[]): Promise<void> {
  for (const s of submissions) {
    try {
      await fetch('/api/submissions/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s)
      });
    } catch (e) {
      console.warn('Seeding element failed:', e);
    }
  }
}

/**
 * Deletes a submission by NIP in MySQL database via Express API.
 * Fallback: Updates localStorage.
 */
export async function deleteSubmission(nip: string, allSubmissions: Submission[]): Promise<Submission[]> {
  const updatedSubmissions = allSubmissions.filter(s => s.nip !== nip);

  try {
    const res = await fetch(`/api/submissions/${nip}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Delete API execution failed');
  } catch (err) {
    console.warn('API error deleting submission, LocalStorage updated instead:', err);
  }

  localStorage.setItem('satyalancana_submissions', JSON.stringify(updatedSubmissions));
  return updatedSubmissions;
}

/**
 * Uploads a document file to MySQL database via Express server local upload endpoint.
 * Encodes the file into a Base64 string, makes a POST request to Express,
 * which persists the media under the server's uploads folder and returns its public path.
 * Fallback: Returns inline Base64 data if server is unreachable, maintaining seamless demo functionality.
 */
export async function uploadDocumentFile(
  nip: string, 
  fileId: string, 
  file: File
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async () => {
      try {
        const base64Data = reader.result as string;
        
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nip,
            fileId,
            fileName: file.name,
            fileData: base64Data
          })
        });

        if (res.ok) {
          const data = await res.json();
          if (data.fileUrl) {
            resolve(data.fileUrl);
            return;
          }
        }
        
        // If HTTP post fails, fallback gracefully to returning raw Base64 data
        console.warn('Server upload returned unhealthy status, using inline Base64 fallback.');
        resolve(base64Data);
      } catch (err) {
        console.warn('Encountered exception while posting file upload, returning custom in-line base64:', err);
        resolve(reader.result as string);
      }
    };
    reader.onerror = (error) => {
      reject(error);
    };
  });
}

/**
 * Loads system settings from MySQL database via Express API.
 * Fallback: Reads from localStorage.
 */
export async function getSystemSettings(): Promise<SystemSettings> {
  const defaultSettings: SystemSettings = {
    isClosed: false,
    closedStartDate: '',
    closedEndDate: '',
    announcement: 'Sistem Ditutup Sementara. Batas pengiriman usulan berkas administrasi Satyalancana Karya Satya telah berakhir untuk periode ini. Silakan hubungi admin BKPSDMD jika ada pertanyaan.',
    announcementTitle: 'MAKLUMAT PENTING: SISTEM DITUTUP SEMENTARA'
  };

  try {
    const res = await fetch('/api/settings');
    if (!res.ok) throw new Error('API server failed to get settings');
    const data = await res.json();
    localStorage.setItem('satyalancana_settings', JSON.stringify(data));
    return data;
  } catch (err) {
    console.warn('API error fetching settings, reading fallback localStorage:', err);
    const stored = localStorage.getItem('satyalancana_settings');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        console.error('Error parsing stored settings:', e);
      }
    }
    return defaultSettings;
  }
}

/**
 * Saves or updates system settings in MySQL database via Express API.
 * Fallback: Updates localStorage.
 */
export async function saveSystemSettings(settings: SystemSettings): Promise<SystemSettings> {
  try {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    });
    if (!res.ok) throw new Error('Error saving settings via API');
    const data = await res.json();
    if (data.settings) {
      localStorage.setItem('satyalancana_settings', JSON.stringify(data.settings));
      return data.settings;
    }
  } catch (err) {
    console.warn('API error saving settings, LocalStorage will be used:', err);
  }

  localStorage.setItem('satyalancana_settings', JSON.stringify(settings));
  return settings;
}

/**
 * REST endpoint to wipe all data (accounts, submissions, attachments) on both MySQL and Fallback storages.
 * Also clears local client caches to guarantee a clean slate.
 */
export async function wipeAllData(): Promise<{ success: boolean; message: string }> {
  try {
    const res = await fetch('/api/data/wipe', {
      method: 'POST'
    });
    
    // Clear client side keys
    localStorage.removeItem('satyalancana_accounts');
    localStorage.removeItem('satyalancana_submissions');
    
    if (!res.ok) {
      throw new Error('Server returned an error while wiping data');
    }
    
    return await res.json();
  } catch (err: any) {
    console.error('Wipe data exception:', err);
    // Even if server request failed, we clear local storage
    localStorage.removeItem('satyalancana_accounts');
    localStorage.removeItem('satyalancana_submissions');
    return { 
      success: false, 
      message: err.message || 'Gagal menghapus data dari server, namun data lokal berhasil direset.' 
    };
  }
}

/**
 * Queries the Jambi Kota Presensi API proxy for a given NIP.
 */
export async function fetchPresensiByNip(nip: string): Promise<{
  success: boolean;
  found: boolean;
  usedLiveApi: boolean;
  liveApiError: string | null;
  pegawai?: {
    nip: string;
    nama: string;
    perangkatDaerah: string;
    email: string;
    whatsapp: string;
  };
}> {
  const cleanNip = nip.replace(/\D/g, '');
  const res = await fetch(`/api/presensi/${cleanNip}`);
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.error || `HTTP error! status: ${res.status}`);
  }
  return res.json();
}


