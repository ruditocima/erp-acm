// auth.js - Modul Autentikasi untuk ACM-ERP

// Menginisialisasi klien Supabase (pastikan supabase.js sudah dikonfigurasi)
import { supabase } from './supabase.js';

/**
 * Fungsi untuk melakukan login pengguna
 * @param {string} email - Email pengguna
 * @param {string} password - Password pengguna
 * @returns {Promise<object>} Status dan data hasil login
 */
export async function loginUser(email, password) {
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password,
        });

        if (error) throw error;

        return { success: true, user: data.user, session: data.session };
    } catch (error) {
        console.error('Error saat login:', error.message);
        return { success: false, error: error.message };
    }
}

/**
 * Fungsi untuk memeriksa sesi aktif pengguna
 * @returns {Promise<object|null>} Data pengguna jika sesi aktif, atau null
 */
export async function checkSession() {
    try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        
        return session ? session.user : null;
    } catch (error) {
        console.error('Error saat memeriksa sesi:', error.message);
        return null;
    }
}

/**
 * Fungsi untuk melakukan logout
 * @returns {Promise<boolean>} Status keberhasilan logout
 */
export async function logoutUser() {
    try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        
        return true;
    } catch (error) {
        console.error('Error saat logout:', error.message);
        return false;
    }
}
