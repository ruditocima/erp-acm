window.AcmDocumentControlModule = {
addDocStatus() {
this.projectDocStatus.push({
id: 'DOC-' + Date.now(),
kodeProject: '',
docName: 'BAST 100%',
status: 'Pending'
});
this.saveLocalState();
this.showToast('Status dokumen diperbarui.');
}
};