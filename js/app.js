function acmErpApp() {
    const app = Object.assign(
        {},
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

    const origOpenNotif = app.openNotificationAction;
    if (typeof origOpenNotif === 'function') {
        app.openNotificationAction = function (n) {
            if (n && ['CLIENT_REKON_SUBMITTED', 'CLIENT_REKON_APPROVED', 'CLIENT_REKON_REJECTED'].includes(n.type)) {
                return this.openClientRekonNotificationAction(n);
            }
            return origOpenNotif.call(this, n);
        };
    }

    return app;
}
