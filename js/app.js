function acmErpApp() {
    return Object.assign(
        {},
        window.ACM_State || {},
        window.ACM_AuthSync || {},
        window.ACM_RelationalSync || {},
        window.ACM_Helpers || {},
        window.ACM_ModulesProject || {},
        window.ACM_ModulesFinance || {}
    );
}