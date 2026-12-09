(function () {
    const defaultState = {
        modalTitle: '',
        activeModal: '',
        selectedBoqProject: '',
        selectedRekonProject: '',
        supabaseReady: false,
        isSyncingSupabase: false,
        isLocalPushing: false,
        supabaseSyncStatus: 'Disconnected',
        lastSupabaseSync: '',
        clients: [
            { id: 'CLI-YOFC', name: 'PT YOFC International Indonesia' },
            { id: 'CLI-MORATEL', name: 'PT Moratelindo' },
            { id: 'CLI-EKAMAS', name: 'PT Ekamas Mora Republik' }
        ],
        khsVersions: [
            { id: 'KHS-YOFC-2026', clientId: 'CLI-YOFC', name: 'KHS FTTH 2026', isDefault: true }
        ],
        subcontractors: [],
        masterProject: [],
        projectBoqLines: [],
        subcontBoqLines: [],
        adendumLogs: [],
        rekonMaterials: [],
        waspangLogs: [],
        subcontInvoices: [],
        clientInvoices: [],
        projectDocStatus: [],
        notifications: [],
        waspangForm: { kodeProject: '', projectName: '' },
        formProject: { masa: '', kodeProject: '', noPO: '', clientId: '', khsVersionId: '', region: '', projectName: '', subcontIds: [] },
        formEditProject: { oldKodeProject: '', oldNoPO: '', masa: '', kodeProject: '', noPO: '', region: '', projectName: '' }
    };

    window.ACM_State = Object.assign({}, defaultState);
})();
