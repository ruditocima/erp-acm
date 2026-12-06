(function () {
  window.Utils = {
    formatRupiah: function (num) {
      const val = Number(num) || 0;
      return "Rp " + Math.round(val).toLocaleString("id-ID");
    },

    formatNumber: function (num) {
      const val = Number(num) || 0;
      return val.toLocaleString("id-ID");
    },

    formatDate: function (isoStr) {
      if (!isoStr) return "-";
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      return d.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      });
    },

    uid: function (prefix) {
      const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
      return (prefix || "ID") + "-" + Date.now().toString().slice(-4) + rand;
    },

    esc: function (str) {
      return String(str == null ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    },

    terbilang: function (nilai) {
      const angka = Math.floor(Math.abs(Number(nilai) || 0));
      if (angka === 0) return "Nol Rupiah";
      const huruf = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];
      function konversi(n) {
        if (n < 12) return huruf[n];
        if (n < 20) return konversi(n - 10) + " Belas";
        if (n < 100) return konversi(Math.floor(n / 10)) + " Puluh " + konversi(n % 10);
        if (n < 200) return "Seratus " + konversi(n - 100);
        if (n < 1000) return konversi(Math.floor(n / 100)) + " Ratus " + konversi(n % 100);
        if (n < 2000) return "Seribu " + konversi(n - 1000);
        if (n < 1000000) return konversi(Math.floor(n / 1000)) + " Ribu " + konversi(n % 1000);
        if (n < 1000000000) return konversi(Math.floor(n / 1000000)) + " Juta " + konversi(n % 1000000);
        if (n < 1000000000000) return konversi(Math.floor(n / 1000000000)) + " Miliar " + konversi(n % 1000000000);
        return konversi(Math.floor(n / 1000000000000)) + " Triliun " + konversi(n % 1000000000000);
      }
      return konversi(angka).replace(/\s+/g, " ").trim() + " Rupiah";
    },

    downloadCSV: function (filename, headers, rows) {
      const escapeCell = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
      const lines = [headers.map(escapeCell).join(",")];
      rows.forEach((r) => lines.push(r.map(escapeCell).join(",")));
      const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };
})();
