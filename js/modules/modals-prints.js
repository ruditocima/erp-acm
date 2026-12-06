window.AcmModalsPrintsModule = {
openModal(modalName, title = '') {
this.activeModal = modalName;
this.modalTitle = title;
this.$nextTick(() => {
if (window.lucide) window.lucide.createIcons();
});
},
closeModal() {
this.activeModal = '';
this.modalTitle = '';
},
triggerPrint(mode) {
this.printMode = mode;
setTimeout(() => {
window.print();
setTimeout(() => { this.printMode = ''; }, 500);
}, 300);
}
};