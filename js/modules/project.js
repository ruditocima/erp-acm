window.AcmProjectModule = {
addKhsItem() {
this.khsItems.push({
id: 'KHS-' + Date.now(),
khsVersionId: this.selectedKhsVersionId,
itemCode: '',
itemName: '',
unit: 'Mtr',
unitPrice: 0
});
this.saveLocalState();
this.showToast('Item KHS baru ditambahkan.');
},
removeKhsItem(id) {
this.khsItems = this.khsItems.filter(i => i.id !== id);
this.saveLocalState();
this.showToast('Item KHS dihapus.');
},
addMasterProject() {
this.masterProject.push({
kodeProject: 'PRJ-' + Math.floor(Math.random() * 10000),
noPO: 'PO-' + Math.floor(Math.random() * 100000),
region: 'SUMSEL',
projectName: 'New FTTH Deployment',
clientId: 'CLI-YOFC',
khsVersionId: 'KHSV-YOFC-2026',
subcontIds: ['SUB-01']
});
this.saveLocalState();
this.showToast('Project baru ditambahkan.');
}
};