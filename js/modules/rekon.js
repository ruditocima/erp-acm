window.AcmRekonModule = {
addRekonMaterial() {
this.rekonMaterials.push({
id: 'MAT-' + Date.now(),
kodeProject: '',
materialName: 'ADSS 24 Core',
qtyUsed: 0,
unit: 'Mtr'
});
this.saveLocalState();
this.showToast('Material rekon ditambahkan.');
}
};