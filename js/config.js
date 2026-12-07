        const SUPABASE_URL = 'https://mvdbkmgsywjrspkgccsk.supabase.co';
        const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im12ZGJrbWdzeXdqcnNwa2djY3NrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NTkyMTEsImV4cCI6MjExMjAzNTIxMX0.L6kqmkwWxiXfIkzMhAD3FxKrh6QHpmha8rxOU14M2O4';
        const SUPABASE_WORKSPACE_ID = 'ACM-YOFC-MAIN';

        function createSupabaseInstance() {
            if (!window.supabase) return null;
            const savedUrl = (localStorage.getItem('acm_supabase_url') || '').trim();
            const savedKey = (localStorage.getItem('acm_supabase_anon_key') || '').trim();
            const finalUrl = (!SUPABASE_URL.includes('YOUR_PROJECT_ID') && SUPABASE_URL) ? SUPABASE_URL : savedUrl;
            const finalKey = (SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY' && SUPABASE_ANON_KEY) ? SUPABASE_ANON_KEY : savedKey;
            if (!finalUrl || !finalKey || finalUrl.includes('YOUR_PROJECT_ID')) return null;
            try {
                return window.supabase.createClient(finalUrl, finalKey);
            } catch (e) {
                console.error('Supabase init error:', e);
                return null;
            }
        }
        let supabaseClient = createSupabaseInstance();
