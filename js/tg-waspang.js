function tgWaspangApp() {
    const base = acmErpApp();
    const baseLogin = base.login;
    const baseLogout = base.logout;

    return Object.assign(base, {
        tgInTelegram: false,
        tgChecking: true,
        tgLinked: false,
        tgInitData: '',
        tgUserPreview: null,
        tgStatusMessage: 'Menghubungkan dengan Telegram...',

        async init() {
            this.isMobile = true;
            if (typeof this.$watch === 'function') {
                const refresh = () => this.scheduleIconRefresh();
                this.$watch('isLoggedIn', refresh);
                this.$watch('activeModal', refresh);
                this.$watch('waspangLogs', refresh);
            }

            if (!supabaseClient && this.supaConfigForm.url && this.supaConfigForm.anonKey) {
                supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
            }

            const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null;
            if (tg) {
                try {
                    tg.ready();
                    tg.expand();
                    if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#0b1120');
                    if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#080d1a');
                } catch (_) {}
                this.tgInitData = tg.initData || '';
                this.tgInTelegram = Boolean(this.tgInitData);
            }

            if (!supabaseClient) {
                this.tgChecking = false;
                this.loginError = 'Konfigurasi Supabase belum aktif.';
                return;
            }

            this.supabaseReady = true;

            try {
                // 1. Jika sesi Supabase masih aktif
                const { data: sessData } = await supabaseClient.auth.getSession();
                if (sessData?.session?.user) {
                    if (sessData.session.access_token && supabaseClient.realtime) {
                        supabaseClient.realtime.setAuth(sessData.session.access_token);
                    }
                    const ok = await this.hydrateUserProfileAndRole(sessData.session.user);
                    if (ok) {
                        this.currentTab = 'waspang-daily';
                        this.subscribeSupabaseRealtime();
                        this.tgLinked = true;
                        this.tgChecking = false;
                        return;
                    }
                }

                // 2. Auto-login menggunakan initData Telegram
                if (this.tgInitData) {
                    this.tgStatusMessage = 'Memverifikasi akun Telegram Anda...';
                    const { data: fnRes, error: fnErr } = await supabaseClient.functions.invoke('telegram-miniapp-auth', {
                        body: { mode: 'login', initData: this.tgInitData }
                    });

                    if (fnErr || (fnRes && fnRes.ok === false)) {
                        throw new Error(fnErr?.message || fnRes?.error || 'Gagal verifikasi Telegram.');
                    }

                    if (fnRes?.linked && fnRes?.token_hash) {
                        this.tgStatusMessage = 'Membuka sesi ACM-ERP...';
                        const { data: otpData, error: otpErr } = await supabaseClient.auth.verifyOtp({
                            token_hash: fnRes.token_hash,
                            type: 'email'
                        });
                        if (otpErr || !otpData?.user) {
                            throw new Error(otpErr?.message || 'Gagal memverifikasi token sesi.');
                        }
                        if (otpData.session?.access_token && supabaseClient.realtime) {
                            supabaseClient.realtime.setAuth(otpData.session.access_token);
                        }
                        const ok = await this.hydrateUserProfileAndRole(otpData.user);
                        if (ok) {
                            this.currentTab = 'waspang-daily';
                            this.subscribeSupabaseRealtime();
                            this.tgLinked = true;
                        }
                    } else {
                        this.tgLinked = false;
                        this.tgUserPreview = fnRes?.tgUser || null;
                    }
                }
            } catch (err) {
                console.warn('Telegram Mini App init error:', err);
                this.loginError = err.message || 'Gagal menghubungkan akun Telegram.';
            } finally {
                this.tgChecking = false;
                this.scheduleIconRefresh();
            }
        },

        async login() {
            await baseLogin.call(this);
            if (!this.isLoggedIn) return;

            this.currentTab = 'waspang-daily';

            if (this.tgInitData && supabaseClient) {
                try {
                    const { data: linkRes, error: linkErr } = await supabaseClient.functions.invoke('telegram-miniapp-auth', {
                        body: { mode: 'link', initData: this.tgInitData }
                    });
                    if (linkErr || (linkRes && linkRes.ok === false)) {
                        throw new Error(linkErr?.message || linkRes?.error || 'Gagal menautkan Telegram.');
                    }
                    this.tgLinked = true;
                    this.showToast('Akun Telegram berhasil ditautkan! Login berikutnya otomatis.');
                } catch (err) {
                    this.showToast('Login berhasil, namun gagal menautkan Telegram: ' + (err.message || err));
                }
            }
        },

        async unlinkTelegramAndLogout() {
            if (this.tgInitData && supabaseClient) {
                try {
                    await supabaseClient.functions.invoke('telegram-miniapp-auth', {
                        body: { mode: 'unlink', initData: this.tgInitData }
                    });
                    this.tgLinked = false;
                } catch (err) {
                    console.warn('Unlink warning:', err);
                }
            }
            await baseLogout.call(this, 'manual');
        },

        async submitWaspangFromTg() {
            const prevCount = (this.waspangLogs || []).length;
            await this.submitWaspangDaily();
            if ((this.waspangLogs || []).length > prevCount) {
                try {
                    window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred('success');
                } catch (_) {}
            }
        },

        closeMiniApp() {
            const tg = window.Telegram?.WebApp;
            if (tg && typeof tg.close === 'function') {
                tg.close();
            }
        }
    });
}