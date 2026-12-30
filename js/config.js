const SUPABASE_URL = 'https://mvdbkmgsywjrspkgccsk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im12ZGJrbWdzeXdqcnNwa2djY3NrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NTkyMTEsImV4cCI6MjExMjAzNTIxMX0.L6kqmkwWxiXfIkzMhAD3FxKrh6QHpmha8rxOU14M2O4';
const SUPABASE_WORKSPACE_ID = 'ACM-YOFC-MAIN';

const GDRIVE_UPLOAD_URL = 'https://script.google.com/macros/s/AKfycbwrYL8QJo2xafJAf3n2F9FM0UB02qGh8hoqL-OzLINh510HEu9PcQEbV0EJYZYpYvw9zQ/exec';
const GDRIVE_UPLOAD_SECRET = '1dS4gl8m4jR5rDgt9-NMbZDzYzjphJSqR';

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
                persistSession: false,
                autoRefreshToken: true,
                detectSessionInUrl: false,
                lock: noOpLock
            }
        });
    } catch (e) {
        console.error('Supabase init error:', e);
        return null;
    }
}

let supabaseClient = createSupabaseInstance();
