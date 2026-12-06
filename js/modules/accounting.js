window.AcmAccountingModule = {
addClientInvoice() {
this.clientInvoices.push({
id: 'INV-' + Date.now(),
kodeProject: '',
amount: 0,
status: 'Unpaid'
});
this.saveLocalState();
this.showToast('Invoice klien berhasil dibuat.');
}
};