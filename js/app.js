function acmErpApp() {
    const relational = Object.assign({}, window.ACM_RelationalSync || {});
    delete relational.pullFromSupabase;
    delete relational.pushToSupabaseNow;
    delete relational.saveLocalState;

    return Object.assign(
        {
            isSavingProject: false,
            projectFormError: ''
        },
        window.ACM_State || {},
        relational,
        window.ACM_AuthSync || {},
        window.ACM_Helpers || {},
        window.ACM_ModulesProject || {},
        window.ACM_ModulesFinance || {},
        window.ACM_ModulesWarehouse || {}
    );
}
