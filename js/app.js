function acmErpApp() {
    return Object.assign(
        {
            isSavingProject: false,
            projectFormError: ''
        },
        window.ACM_State || {},
        window.ACM_Helpers || {},
        window.ACM_RbacNotif || {},
        window.ACM_Auth || {},
        window.ACM_SupabaseMappers || {},
        window.ACM_SupabaseSync || {},
        window.ACM_ModulesProjectMaster || {},
        window.ACM_ModulesProjectBoq || {},
        window.ACM_ModulesRekon || {},
        window.ACM_ModulesRekonClient || {},
        window.ACM_ModulesDocuments || {},
        window.ACM_ModulesFinance || {},
        window.ACM_ModulesWarehouse || {},
        window.ACM_ExportPdf || {}
    );
}