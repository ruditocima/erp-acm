/**
 * ACM ERP - Core Utilities (Global Script Mode)
 * Lokasi: acm-erp/js/core/utils.js
 */
(function () {
  "use strict";

  function toNumber(val) {
    if (typeof val === "number") return Number.isFinite(val) ? val : 0;
    if (val === null || val === undefined || val === "") return 0;
    const cleaned = String(val).replace(/[^0-9.-]/g, "");
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? num : 0;
  }

  function formatCurrency(amount, withPrefix) {
    if (withPrefix === undefined) withPrefix = true;
    const num = Math.round(toNumber(amount));
    const sign = num < 0 ? "-" : "";
    const absStr = Math.abs(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return sign + (withPrefix ? "Rp " : "") + absStr;
  }

  function formatNumber(amount) {
    const num = toNumber(amount);
    return num.toLocaleString("id-ID");
  }

  function formatDate(dateStr, format) {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);

    const monthsShort = [
      "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
      "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
    ];
    const monthsLong = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];

    const day = String(d.getDate()).padStart(2, "0");
    const monthIdx = d.getMonth();
    const year = d.getFullYear();

    if (format === "iso") {
      return `${year}-${String(monthIdx + 1).padStart(2, "0")}-${day}`;
    }
    if (format === "long") {
      return `${day} ${monthsLong[monthIdx]} ${year}`;
    }
    return `${day} ${monthsShort[monthIdx]} ${year}`;
  }

  function _terbilangCore(n) {
    const satuan = [
      "", "Satu", "Dua", "Tiga", "Empat", "Lima",
      "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"
    ];
    n = Math.floor(Math.abs(n));
    if (n < 12) return satuan[n];
    if (n < 20) return _terbilangCore(n - 10) + " Belas";
    if (n < 100) {
      return _terbilangCore(Math.floor(n / 10)) + " Puluh" + (n % 10 ? " " + _terbilangCore(n % 10) : "");
    }
    if (n < 200) {
      return "Seratus" + (n - 100 ? " " + _terbilangCore(n - 100) : "");
    }
    if (n < 1000) {
      return _terbilangCore(Math.floor(n / 100)) + " Ratus" + (n % 100 ? " " + _terbilangCore(n % 100) : "");
    }
    if (n < 2000) {
      return "Seribu" + (n - 1000 ? " " + _terbilangCore(n - 1000) : "");
    }
    if (n < 1000000) {
      return _terbilangCore(Math.floor(n / 1000)) + " Ribu" + (n % 1000 ? " " + _terbilangCore(n % 1000) : "");
    }
    if (n < 1000000000) {
      return _terbilangCore(Math.floor(n / 1000000)) + " Juta" + (n % 1000000 ? " " + _terbilangCore(n % 1000000) : "");
    }
    if (n < 1000000000000) {
      return _terbilangCore(Math.floor(n / 1000000000)) + " Miliar" + (n % 1000000000 ? " " + _terbilangCore(n % 1000000000) : "");
    }
    return _terbilangCore(Math.floor(n / 1000000000000)) + " Triliun" + (n % 1000000000000 ? " " + _terbilangCore(n % 1000000000000) : "");
  }

  function terbilang(amount) {
    const num = Math.round(toNumber(amount));
    if (num === 0) return "Nol Rupiah";
    const prefix = num < 0 ? "Minus " : "";
    return (prefix + _terbilangCore(num) + " Rupiah").replace(/\s+/g, " ").trim();
  }

  function generateId(prefix) {
    const p = prefix ? String(prefix).toUpperCase() : "ID";
    const ts = Date.now().toString(36).toUpperCase();
    const rnd = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${p}-${ts}-${rnd}`;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function exportToCSV(filename, headers, rows) {
    const safeFilename = filename && filename.endsWith(".csv") ? filename : (filename || "export") + ".csv";
    const escapeCell = function (val) {
      const s = val === null || val === undefined ? "" : String(val);
      if (/[",\n\r;]/.test(s)) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    };

    const lines = [];
    if (Array.isArray(headers) && headers.length > 0) {
      lines.push(headers.map(escapeCell).join(","));
    }
    if (Array.isArray(rows)) {
      rows.forEach(function (row) {
        if (Array.isArray(row)) {
          lines.push(row.map(escapeCell).join(","));
        }
      });
    }

    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", safeFilename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function debounce(fn, delay) {
    let timer = null;
    const wait = typeof delay === "number" ? delay : 250;
    return function () {
      const ctx = this;
      const args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(ctx, args);
      }, wait);
    };
  }

  window.Utils = {
    toNumber: toNumber,
    formatCurrency: formatCurrency,
    formatRp: formatCurrency,
    formatNumber: formatNumber,
    formatDate: formatDate,
    terbilang: terbilang,
    generateId: generateId,
    escapeHtml: escapeHtml,
    exportToCSV: exportToCSV,
    debounce: debounce
  };
})();
