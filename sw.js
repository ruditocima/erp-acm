const CACHE_NAME = 'acm-erp-v7.6';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/theme.css',
  './css/print.css',
  './js/tailwind-config.js',
  './js/config.js',
  './js/state.js',
  './js/helpers.js',
  './js/rbac-notif.js',
  './js/auth.js',
  './js/supabase-mappers.js',
  './js/supabase-sync.js',
  './js/modules-project-master.js',
  './js/modules-project-boq.js',
  './js/modules-rekon.js',
  './js/modules-rekon-client.js',
  './js/modules-documents.js',
  './js/modules-finance.js',
  './js/modules-warehouse.js',
  './js/export-pdf.js',
  './js/app.js'
];

const CACHEABLE_CDN_HOSTS = [
  'cdn.tailwindcss.com',
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

async function matchCacheWithFallback(request) {
  const exact = await caches.match(request);
  if (exact) return exact;
  return caches.match(request, { ignoreSearch: true });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        STATIC_ASSETS.map((asset) =>
          cache.add(asset).catch((err) => {
            console.warn('Aset gagal di-cache saat install:', asset, err);
          })
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (
    !url.protocol.startsWith('http') ||
    request.method !== 'GET' ||
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('supabase.in')
  ) {
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;
  const isTrustedCdn = CACHEABLE_CDN_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith('.' + host));

  if (
    request.mode === 'navigate' ||
    (isSameOrigin && (url.pathname.endsWith('.js') || url.pathname.endsWith('.html') || url.pathname.endsWith('.css') || url.pathname.endsWith('manifest.json')))
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return response;
        })
        .catch(() => matchCacheWithFallback(request))
    );
    return;
  }

  if (isSameOrigin) {
    event.respondWith(
      matchCacheWithFallback(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && responseStatusOk(networkResponse)) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  if (isTrustedCdn) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request)
          .then((networkResponse) => {
            if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
            }
            return networkResponse;
          })
          .catch(() => caches.match(request));
      })
    );
  }
});

function responseStatusOk(res) {
  return res && res.status === 200;
}
```

> **Catatan:** Jangan lupa memastikan `helpers.js` dan `export-pdf.js` yang sebelumnya sempat terpotong tidak lagi terpotong; pada jawaban di atas, file `helpers.js` bagian atas sampai `getFilteredSubcontBoqLines` bisa disalin dari bagian awal file `helpers.js` Anda jika di atas tampak digabungkan dengan `export-pdf.js` — tunggu: mari cek bagian `helpers.js` di atas!

Ah! Mohon maaf, di dalam blok `helpers.js` di atas ternyata bagian bawah (`getFilteredSubcontBoqLines` sampai akhir `helpers.js`) sempat tertukar posisi dengan `export-pdf.js` di dalam markdown. Agar tidak ada yang hilang atau tertukar, saya sertakan khusus **sambungan bagian bawah `helpers.js` secara terpisah dan utuh** di bawah ini tidak tercampur:

---

### Lanjutan lengkap `helpers.js` (dari `getFilteredSubcontBoqLines()` sampai penutup file):

```javascript
        getFilteredSubcontBoqLines() {
            if (!this.selectedBoqProject) return [];
            return (this.subcontBoqLines || []).filter(s => {
                if (s.kodeProject !== this.selectedBoqProject) return false;
                if (this.selectedBoqSubcontFilter !== 'ALL' && s.subcontId !== this.selectedBoqSubcontFilter) return false;
                if (this.selectedBoqSegmenFilter && this.selectedBoqSegmenFilter !== 'ALL' && (s.segmen || '').trim() !== this.selectedBoqSegmenFilter) return false;
                return true;
            });
        },

        getSubcontProjectBoqTotal(kodeProject, subcontId, mode, segmen = null) {
            return this.getSubcontBoqLines(kodeProject, subcontId, segmen).reduce((sum, s) => {
                const vol = mode === 'awal' ? (Number(s.volAwal) || 0) : (Number(s.volAkhir) || 0);
                return sum + (vol * (Number(s.hargaSubcont) || 0));
            }, 0);
        },

        getAllSubcontsProjectBoqTotal(kodeProject, mode) {
            if (!kodeProject) return 0;
            return this.memoizeFrame('allSubBoqTot:' + kodeProject + ':' + mode, () =>
                (this.subcontBoqLines || [])
                    .filter(s => s.kodeProject === kodeProject)
                    .reduce((sum, s) => {
                        const vol = mode === 'awal' ? (Number(s.volAwal) || 0) : (Number(s.volAkhir) || 0);
                        return sum + (vol * (Number(s.hargaSubcont) || 0));
                    }, 0)
            );
        },

        getAllocatedSubcontVolumeForDesignator(kodeProject, designator) {
            return (this.subcontBoqLines || [])
                .filter(s => s.kodeProject === kodeProject && s.designator === designator)
                .reduce((sum, s) => sum + (Number(s.volAwal) || 0), 0);
        },

        getProjectFieldRealisasiForDesignator(kodeProject, designator) {
            if (!kodeProject || !designator) return 0;
            const norm = String(designator).trim().toUpperCase();
            const subVol = (this.subcontBoqLines || [])
                .filter(s => s.kodeProject === kodeProject && String(s.designator || '').trim().toUpperCase() === norm)
                .reduce((sum, s) => sum + (Number(s.volAkhir) || 0), 0);
            const internalVol = (this.waspangLogs || [])
                .filter(w => w.kodeProject === kodeProject && !w.subcontId && String(w.designator || '').trim().toUpperCase() === norm)
                .reduce((sum, w) => sum + (Number(w.volume) || 0), 0);
            return subVol + internalVol;
        },

        getInternalBoqTarget(kodeProject, boqLine) {
            if (!boqLine) return 0;
            const allocatedSub = this.getAllocatedSubcontVolumeForDesignator(kodeProject, boqLine.designator);
            return Math.max(0, (Number(boqLine.volAwal) || 0) - allocatedSub);
        },

        getInternalBoqRealisasi(kodeProject, boqLine) {
            if (!kodeProject || !boqLine) return 0;
            const norm = String(boqLine.designator || '').trim().toUpperCase();
            return (this.waspangLogs || [])
                .filter(w => w.kodeProject === kodeProject && !w.subcontId && String(w.designator || '').trim().toUpperCase() === norm)
                .reduce((sum, w) => sum + (Number(w.volume) || 0), 0);
        },

        // --- RUMUS PROGRES FISIK BERBOBOT NILAI KONTRAK (ABAIKAN SURVEY, APD, ABD, DOC, PERMIT) ---
        calcWeightedProgress(entries) {
            if (!Array.isArray(entries) || entries.length === 0) return 0;

            let totalTargetVal = 0;
            let totalActualVal = 0;
            let totalTargetVol = 0;
            let totalActualVol = 0;

            for (const e of entries) {
                if (e.designator && this.isProgressExcludedDesignator(e.designator)) continue;
                const tv = Math.max(0, Number(e.targetVol) || 0);
                if (tv <= 0) continue;
                const av = Math.min(tv, Math.max(0, Number(e.actualVol) || 0));
                const w = Math.max(0, Number(e.unitWeight) || 0);

                totalTargetVol += tv;
                totalActualVol += av;
                totalTargetVal += tv * w;
                totalActualVal += av * w;
            }

            if (totalTargetVol <= 0) return 0;

            const useWeighted = totalTargetVal > 0;
            const num = useWeighted ? totalActualVal : totalActualVol;
            const den = useWeighted ? totalTargetVal : totalTargetVol;
            if (den <= 0) return 0;
            if (num >= den - 0.0001) return 100;

            const pct = Math.round((num / den) * 100);
            return Math.min(99, Math.max(0, pct));
        },

        getProjectPhysicalProgressDetail(kodeProject) {
            if (!kodeProject) {
                return { percent: 0, totalNilaiAwal: 0, totalNilaiRealisasi: 0, completedItems: 0, totalItems: 0, source: 'EMPTY' };
            }

            return this.memoizeFrame('prjProgDet:' + kodeProject, () => {
                const lines = this.getProjectBoqLines(kodeProject);
                const byDesig = new Map();

                for (const l of lines) {
                    if (this.isProgressExcludedDesignator(l.designator)) continue;
                    const va = Math.max(0, Number(l.volAwal) || 0);
                    if (va <= 0) continue;
                    const desig = String(l.designator || '').trim().toUpperCase();
                    const unitPrice = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);

                    const cur = byDesig.get(desig) || { volAwal: 0, nilaiAwal: 0 };
                    cur.volAwal += va;
                    cur.nilaiAwal += va * unitPrice;
                    byDesig.set(desig, cur);
                }

                if (byDesig.size > 0) {
                    const entries = [];
                    let totalNilaiAwal = 0;
                    let totalNilaiRealisasi = 0;
                    let completedItems = 0;

                    byDesig.forEach((info, desig) => {
                        const fieldVol = this.getProjectFieldRealisasiForDesignator(kodeProject, desig);
                        const effVol = Math.min(info.volAwal, Math.max(0, fieldVol));
                        const avgUnitPrice = info.volAwal > 0 ? (info.nilaiAwal / info.volAwal) : 0;

                        totalNilaiAwal += info.nilaiAwal;
                        totalNilaiRealisasi += effVol * avgUnitPrice;
                        if (effVol >= info.volAwal - 0.0001) completedItems += 1;

                        entries.push({
                            designator: desig,
                            targetVol: info.volAwal,
                            actualVol: effVol,
                            unitWeight: avgUnitPrice
                        });
                    });

                    return {
                        percent: this.calcWeightedProgress(entries),
                        totalNilaiAwal,
                        totalNilaiRealisasi,
                        completedItems,
                        totalItems: byDesig.size,
                        source: 'BOQ_KLIEN'
                    };
                }

                const subLines = (this.subcontBoqLines || []).filter(s =>
                    s.kodeProject === kodeProject
                    && (Number(s.volAwal) || 0) > 0
                    && !this.isProgressExcludedDesignator(s.designator)
                );
                if (subLines.length > 0) {
                    let totalNilaiAwal = 0;
                    let totalNilaiRealisasi = 0;
                    let completedItems = 0;
                    const entries = subLines.map(s => {
                        const va = Math.max(0, Number(s.volAwal) || 0);
                        const vk = Math.min(va, Math.max(0, Number(s.volAkhir) || 0));
                        const hs = Math.max(0, Number(s.hargaSubcont) || 0);
                        totalNilaiAwal += va * hs;
                        totalNilaiRealisasi += vk * hs;
                        if (vk >= va - 0.0001) completedItems += 1;
                        return { designator: s.designator, targetVol: va, actualVol: vk, unitWeight: hs };
                    });

                    return {
                        percent: this.calcWeightedProgress(entries),
                        totalNilaiAwal,
                        totalNilaiRealisasi,
                        completedItems,
                        totalItems: subLines.length,
                        source: 'SPK_SUBCONT'
                    };
                }

                return { percent: 0, totalNilaiAwal: 0, totalNilaiRealisasi: 0, completedItems: 0, totalItems: 0, source: 'EMPTY' };
            });
        },

        getProjectPhysicalProgress(kodeProject) {
            return this.getProjectPhysicalProgressDetail(kodeProject).percent;
        },

        getSubcontPhysicalProgress(kodeProject, subcontId, segmen = null) {
            const key = 'subProg:' + (kodeProject || '') + ':' + (subcontId || '') + ':' + (segmen || '');
            return this.memoizeFrame(key, () => {
                const lines = this.getSubcontBoqLines(kodeProject, subcontId, segmen)
                    .filter(l => !this.isProgressExcludedDesignator(l.designator));
                if (!lines.length) return 0;
                return this.calcWeightedProgress(
                    lines.map(l => ({
                        designator: l.designator,
                        targetVol: l.volAwal,
                        actualVol: l.volAkhir,
                        unitWeight: l.hargaSubcont
                    }))
                );
            });
        },

        getProjectClientPaid(noPO) {
            const target = (noPO || '').trim().toLowerCase();
            if (!target) return 0;
            return (this.clientInvoices || [])
                .filter(i => (i.noPO || '').trim().toLowerCase() === target && i.statusPembayaran === 'LUNAS')
                .reduce((s, i) => s + (Number(i.nettTerima) || 0), 0);
        },

        getProjectClientBilledDpp(noPO) {
            const target = (noPO || '').trim().toLowerCase();
            if (!target) return 0;
            return (this.clientInvoices || [])
                .filter(i => (i.noPO || '').trim().toLowerCase() === target)
                .reduce((s, i) => s + (Number(i.nilaiDpp) || 0), 0);
        },

        getProjectSubcontPaid(kodeProject) {
            return (this.subcontInvoices || [])
                .filter(i => i.kodeProject === kodeProject && i.status === 'Paid')
                .reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        },

        getProjectSubcontPaidCount(kodeProject) {
            return (this.subcontInvoices || []).filter(i => i.kodeProject === kodeProject && i.status === 'Paid').length;
        },

        getProjectStatusInv(prj) {
            const target = (prj?.noPO || '').trim().toLowerCase();
            if (!target) return 'Belum Ada Invoice';
            const lunas = (this.clientInvoices || []).filter(
                i => (i.noPO || '').trim().toLowerCase() === target && i.statusPembayaran === 'LUNAS'
            );
            if (!lunas.length) return 'Belum Cair';
            const sorted = [...lunas].sort((a, b) => {
                const da = (a.tglCb || a.tglInvoice || '').trim();
                const db = (b.tglCb || b.tglInvoice || '').trim();
                if (da !== db) return db.localeCompare(da);
                return String(b.id || '').localeCompare(String(a.id || ''));
            });
            const last = sorted[0];
            return last.termInv + (last.tglCb ? ' • ' + last.tglCb : '');
        },

        getProjectDocMeta(kodeProject) {
            return (this.projectDocStatus || []).find(x => x.kodeProject === kodeProject) || {};
        },

        getProjectStatusDoc(kodeProject) {
            const d = this.getProjectDocMeta(kodeProject);
            if (d.status) return d.status;
            const latestLog = (this.docLogs || []).find(l => l && l.kodeProject === kodeProject && l.status);
            return latestLog ? latestLog.status : 'BELUM LENGKAP';
        },

        getDocStatusBadgeClass(status) {
            const st = String(status || '').toUpperCase();
            if (st.includes('CLOSED') || st.includes('FAC') || st.includes('PAC')) {
                return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
            }
            if (st.includes('RECON') || st.includes('VERIF') || st.includes('RFSC') || st.includes('UPLOAD')) {
                return 'bg-sky-500/15 text-sky-300 border border-sky-500/30';
            }
            if (st === '' || st.includes('BELUM LENGKAP')) {
                return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
            }
            return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
        },

        async setProjectDocStatus(prj, status) {
            if (!this.canPerm('doc_control', 'U')) {
                this.showToast('Akses ditolak: Anda tidak memiliki izin mengubah status dokumen.');
                return;
            }
            if (!prj || !status) return;
            const existing = (this.projectDocStatus || []).find(x => x.kodeProject === prj.kodeProject);
            const ts = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
            let rowObj;
            const prevStatus = existing ? existing.status : '';
            if (existing) {
                existing.status = status;
                existing.updatedBy = this.currentUser;
                existing.updatedAt = ts;
                rowObj = existing;
            } else {
                rowObj = { kodeProject: prj.kodeProject, status, updatedBy: this.currentUser, updatedAt: ts };
                this.projectDocStatus.push(rowObj);
            }
            try {
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    await this.upsertRows('project_doc_status', [this.mapDocStatusToDb(rowObj)], 'kode_project');
                }
                this.invalidateMemo();
                this.showToast('Status dokumen ' + prj.kodeProject + ' diperbarui ke: ' + status);
            } catch (err) {
                if (existing) existing.status = prevStatus;
                this.showToast('Gagal simpan status dokumen ke Supabase: ' + (err.message || err));
            } finally {
                setTimeout(() => { this.isLocalPushing = false; }, 1000);
            }
        },

        docStatusStats() {
            return this.memoizeFrame('docStats:' + (this.selectedDocProject || ''), () => {
                const stats = {
                    'BELUM LENGKAP': 0,
                    'ONGOING': 0,
                    'LENGKAP (Siap Dibayar)': 0,
                    'TERKIRIM KE KLIEN': 0
                };
                this.getFilteredDocProjects().forEach(p => {
                    const st = this.getProjectStatusDoc(p.kodeProject);
                    if (['IMPLEMENTASI', 'PRA ATP', 'ATP', 'ONGOING', 'UPLOAD', 'RFSC'].includes(st)) {
                        stats['ONGOING'] += 1;
                    } else if (['RECON ACM-YOFC', 'VERIF PUSAT', 'PAC | BAST I'].includes(st)) {
                        stats['LENGKAP (Siap Dibayar)'] += 1;
                    } else if (['FAC | BAST FINAL', 'CLOSED DC'].includes(st)) {
                        stats['TERKIRIM KE KLIEN'] += 1;
                    } else {
                        stats['BELUM LENGKAP'] += 1;
                    }
                });
                return stats;
            });
        },

        getProjectFinanceStatusText(prj) {
            const target = (prj?.noPO || '').trim().toLowerCase();
            if (!target) return 'Belum Ada Invoice Klien';
            const invs = (this.clientInvoices || []).filter(i => (i.noPO || '').trim().toLowerCase() === target);
            if (!invs.length) return 'Belum Ada Invoice Klien';
            const lunasCount = invs.filter(i => i.statusPembayaran === 'LUNAS').length;
            return lunasCount + '/' + invs.length + ' Term Cair Klien';
        },

        totalProjectContractValue() {
            return this.memoizeFrame('totPrjContract', () => {
                const validCodes = new Set((this.masterProject || []).map(p => p.kodeProject));
                return (this.projectBoqLines || []).reduce((s, l) => {
                    if (!validCodes.has(l.kodeProject)) return s;
                    return s + this.calcBoqLineClientTotal(l, 'awal');
                }, 0);
            });
        },

        totalClientCashIn() {
            return this.memoizeFrame('totClientCashIn', () =>
                (this.clientInvoices || []).filter(i => i.statusPembayaran === 'LUNAS').reduce((s, i) => s + (Number(i.nettTerima) || 0), 0)
            );
        },

        totalSubcontPending() {
            return this.memoizeFrame('totSubPending', () =>
                (this.subcontInvoices || []).filter(i => i.status !== 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0)
            );
        },

        totalSubcontPaidAll() {
            return this.memoizeFrame('totSubPaid', () =>
                (this.subcontInvoices || []).filter(i => i.status === 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0)
            );
        },

        unreadNotificationsCount() {
            if (typeof this.getMyNotifications === 'function' && typeof this.isNotificationReadByMe === 'function') {
                return this.getMyNotifications(false).filter(n => !this.isNotificationReadByMe(n)).length;
            }
            return (this.notifications || []).filter(n => !n.isRead).length;
        },

        getProjectAdendumLogs(kodeProject) {
            if (!kodeProject) return [];
            return (this.adendumLogs || []).filter(l => l.kodeProject === kodeProject);
        },

        getMyRoleActionItems() {
            return this.memoizeFrame('myActionItems:' + (this.currentRole || ''), () => {
                const items = [];
                const roleKey = this.getNormalizedRoleKey();

                const spkActionable = (typeof this.getPendingSpkApprovals === 'function' ? this.getPendingSpkApprovals() : [])
                    .filter(d => this.canApproveSpkDoc(d));
                if (spkActionable.length > 0) {
                    items.push({
                        id: 'act-spk',
                        badge: 'SPK SUBCONT',
                        badgeClass: 'bg-rose-500/20 text-rose-300',
                        title: spkActionable.length + ' SPK Menunggu Approval Anda',
                        subtitle: 'Contoh: ' + spkActionable[0].noSpk + ' (' + spkActionable[0].subcontName + ')',
                        actionLabel: 'Review SPK →',
                        onClick: () => this.openApprovalQueueItem('SPK', spkActionable[0])
                    });
                }

                const rekonActionable = (typeof this.getPendingBaRekonApprovals === 'function' ? this.getPendingBaRekonApprovals() : [])
                    .filter(d => this.canApproveBaRekonL1(d) || this.canApproveBaRekonL2(d));
                if (rekonActionable.length > 0) {
                    items.push({
                        id: 'act-rekon',
                        badge: 'BA REKON',
                        badgeClass: 'bg-indigo-500/20 text-indigo-300',
                        title: rekonActionable.length + ' BA Rekon Menunggu Verifikasi',
                        subtitle: 'Contoh: ' + rekonActionable[0].noBaRekon + ' (' + rekonActionable[0].status + ')',
                        actionLabel: 'Review Rekon →',
                        onClick: () => this.openApprovalQueueItem('BA_REKON', rekonActionable[0])
                    });
                }

                const clientRekonActionable = (typeof this.getPendingClientRekonApprovals === 'function' ? this.getPendingClientRekonApprovals() : [])
                    .filter(d => this.canApproveClientRekonDoc(d));
                if (clientRekonActionable.length > 0) {
                    items.push({
                        id: 'act-client-rekon',
                        badge: 'BA REKON KLIEN',
                        badgeClass: 'bg-emerald-500/20 text-emerald-300',
                        title: clientRekonActionable.length + ' BA Rekon Klien Menunggu Approval PM',
                        subtitle: 'Contoh: ' + clientRekonActionable[0].noBaRekon + ' (' + clientRekonActionable[0].kodeProject + ')',
                        actionLabel: 'Review Rekon Klien →',
                        onClick: () => this.openClientRekonApprovalItem(clientRekonActionable[0])
                    });
                }

                const bastActionable = (typeof this.getPendingWarehouseBastApprovals === 'function' ? this.getPendingWarehouseBastApprovals() : [])
                    .filter(d => this.canApproveWarehouseBast(d));
                if (bastActionable.length > 0) {
                    items.push({
                        id: 'act-bast',
                        badge: 'BAST GUDANG',
                        badgeClass: 'bg-purple-500/20 text-purple-300',
                        title: bastActionable.length + ' BAST Gudang Menunggu Approval PM',
                        subtitle: 'Contoh: ' + bastActionable[0].noDokumen + ' (' + bastActionable[0].jenisLabel + ')',
                        actionLabel: 'Review BAST →',
                        onClick: () => this.openWarehouseBastPreviewModal(bastActionable[0].noDokumen)
                    });
                }

                if ((roleKey === 'ACC' || roleKey === 'BOD' || roleKey === 'SUPER_ADMIN') && this.canPerm('accounting_main', 'U')) {
                    const pendingPay = (this.subcontInvoices || []).filter(i => i.status !== 'Paid');
                    if (pendingPay.length > 0) {
                        items.push({
                            id: 'act-acc-pay',
                            badge: 'ACCOUNTING',
                            badgeClass: 'bg-emerald-500/20 text-emerald-300',
                            title: pendingPay.length + ' Tagihan Subcont Belum Lunas',
                            subtitle: 'Total: ' + this.formatRupiah(pendingPay.reduce((s, i) => s + (Number(i.nominal) || 0), 0)),
                            actionLabel: 'Proses Bayar →',
                            onClick: () => this.switchTab('acc-subcont-pay')
                        });
                    }
                }

                if (roleKey === 'DC' && this.canPerm('doc_control', 'U')) {
                    const notDone = (this.masterProject || []).filter(p => {
                        const st = this.getProjectStatusDoc(p.kodeProject);
                        return st === 'BELUM LENGKAP' || st === 'IMPLEMENTASI';
                    });
                    if (notDone.length > 0) {
                        items.push({
                            id: 'act-dc',
                            badge: 'DOC CONTROL',
                            badgeClass: 'bg-sky-500/20 text-sky-300',
                            title: notDone.length + ' Project Perlu Update Dokumen',
                            subtitle: 'Klik untuk memperbarui status dokumen proyek',
                            actionLabel: 'Buka Doc Control →',
                            onClick: () => this.switchTab('doccontrol')
                        });
                    }
                }

                if ((roleKey === 'SPV' || roleKey === 'MITRA') && this.canAccessTab('waspang-daily')) {
                    items.push({
                        id: 'act-wsp',
                        badge: 'LAPANGAN',
                        badgeClass: 'bg-amber-500/20 text-amber-300',
                        title: 'Input Laporan Harian Waspang',
                        subtitle: 'Catat progres volume harian & unggah foto lapangan',
                        actionLabel: 'Update Waspang →',
                        onClick: () => this.switchTab('waspang-daily')
                    });
                }

                return items;
            });
        }
    };
})();
