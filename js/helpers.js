window.AcmHelpers = {
    formatRupiah(val) {
        const num = Number(val) || 0;
        const sign = num < 0 ? '-' : '';
        return sign + 'Rp ' + Math.abs(num).toLocaleString('id-ID');
    },

    terbilangRupiah(angka) {
        const num = Math.floor(Math.abs(Number(angka) || 0));
        if (num === 0) return 'nol rupiah';
        const satuan = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
        const konversi = (n) => {
            if (n < 12) return satuan[n];
            if (n < 20) return konversi(n - 10) + ' belas';
            if (n < 100) return konversi(Math.floor(n / 10)) + ' puluh ' + konversi(n % 10);
            if (n < 200) return 'seratus ' + konversi(n - 100);
            if (n < 1000) return konversi(Math.floor(n / 100)) + ' ratus ' + konversi(n % 100);
            if (n < 2000) return 'seribu ' + konversi(n - 1000);
            if (n < 1000000) return konversi(Math.floor(n / 1000)) + ' ribu ' + konversi(n % 1000);
            if (n < 1000000000) return konversi(Math.floor(n / 1000000)) + ' juta ' + konversi(n % 1000000);
            if (n < 1000000000000) return konversi(Math.floor(n / 1000000000)) + ' miliar ' + konversi(n % 1000000000);
            return konversi(Math.floor(n / 1000000000000)) + ' triliun ' + konversi(n % 1000000000000);
        };
        return konversi(num).replace(/\s+/g, ' ').trim() + ' rupiah';
    },

    isImageUrl(url) {
        if (!url) return false;
        return url.startsWith('data:image/') || /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url) || url.includes('placehold.co');
    }
};