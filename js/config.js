const SUPABASE_URL = 'https://mvdbkmgsywjrspkgccsk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im12ZGJrbWdzeXdqcnNwa2djY3NrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NTkyMTEsImV4cCI6MjExMjAzNTIxMX0.L6kqmkwWxiXfIkzMhAD3FxKrh6QHpmha8rxOU14M2O4';
const SUPABASE_WORKSPACE_ID = 'ACM-YOFC-MAIN';

// Isi dengan URL publik aplikasi Anda (tanpa garis miring di akhir), misal: 'https://erp-acm.vercel.app'
// Jika dikosongkan (''), sistem otomatis memakai domain yang sedang dibuka di browser.
const APP_PUBLIC_URL = 'https://erp-acm.vercel.app';

// Upload Google Drive ditangani aman melalui Supabase Edge Function 'gdrive-upload'
const GDRIVE_EDGE_FUNCTION = 'gdrive-upload';
const GSHEET_SYNC_FUNCTION = 'sync-projects-sheet';

const noOpLock = async (name, acquireTimeout, fn) => {
    return await fn();
};

function createSupabaseInstance(customUrl = '', customKey = '') {
    if (!window.supabase) return null;
    const finalUrl = (customUrl || SUPABASE_URL || '').trim();
    const finalKey = (customKey || SUPABASE_ANON_KEY || '').trim();
    if (!finalUrl || !finalKey || finalUrl.includes('YOUR_PROJECT_ID') || finalKey === 'YOUR_SUPABASE_ANON_KEY') {
        return null;
    }
    try {
        return window.supabase.createClient(finalUrl, finalKey, {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true,
                lock: noOpLock
            }
        });
    } catch (e) {
        console.error('Supabase init error:', e);
        return null;
    }
}

let supabaseClient = createSupabaseInstance();
