window.AcmWaspangModule = {
addWaspangLog() {
this.waspangLogs.push({
id: 'WSP-' + Date.now(),
date: new Date().toISOString().split('T')[0],
kodeProject: '',
progressPercent: 0,
notes: ''
});
this.saveLocalState();
this.showToast('Progress waspang dicatat.');
}
};