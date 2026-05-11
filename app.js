/* ============================================================
   PhoneTrack Maps — app.js
   ============================================================ */

// ── State ──────────────────────────────────────────────────
let contacts = JSON.parse(localStorage.getItem('phonetrack_contacts') || '[]');
let markers  = {};          // id → Leaflet marker
let activeId = null;        // currently highlighted contact
let pickMode = false;       // map-click picking mode
let selectedColor = '#4285F4';
let modalContactId = null;

// ── Default sample contacts (Indonesia cities) ──────────────
const SAMPLES = [
  { id: uid(), name: 'Budi Santoso',   phone: '+62 812-1111-2222', city: 'Jakarta',    lat: -6.2088,  lng: 106.8456, color: '#4285F4' },
  { id: uid(), name: 'Siti Rahayu',    phone: '+62 813-3333-4444', city: 'Surabaya',   lat: -7.2575,  lng: 112.7521, color: '#EA4335' },
  { id: uid(), name: 'Ahmad Fauzi',    phone: '+62 821-5555-6666', city: 'Bandung',    lat: -6.9175,  lng: 107.6191, color: '#34A853' },
  { id: uid(), name: 'Dewi Lestari',   phone: '+62 857-7777-8888', city: 'Yogyakarta', lat: -7.7956,  lng: 110.3695, color: '#FBBC05' },
  { id: uid(), name: 'Rizky Pratama',  phone: '+62 878-9999-0000', city: 'Medan',      lat:  3.5952,  lng:  98.6722, color: '#9C27B0' },
  { id: uid(), name: 'Nurul Hidayah',  phone: '+62 896-1234-5678', city: 'Makassar',   lat: -5.1477,  lng: 119.4327, color: '#FF5722' },
];

if (contacts.length === 0) {
  contacts = SAMPLES;
  save();
}

// ── Map init ────────────────────────────────────────────────
const map = L.map('map', {
  center: [-2.5, 118],
  zoom: 5,
  zoomControl: false,
});

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
}).addTo(map);

// Custom zoom control (bottom-right)
L.control.zoom({ position: 'bottomright' }).addTo(map);

// ── Helpers ─────────────────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function save() {
  localStorage.setItem('phonetrack_contacts', JSON.stringify(contacts));
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('');
}

function showToast(msg, duration = 2500) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), duration);
}

function makeMarkerIcon(contact) {
  const ini = initials(contact.name);
  const html = `
    <div class="custom-marker" style="width:38px;height:38px;background:${contact.color};">
      <div class="custom-marker-inner" style="font-size:${ini.length > 1 ? 12 : 15}px;">${ini}</div>
    </div>`;
  return L.divIcon({ html, className: '', iconSize: [38, 38], iconAnchor: [19, 38], popupAnchor: [0, -40] });
}

function popupHTML(c) {
  return `<div class="popup-card">
    <div class="popup-name">${c.name}</div>
    <div class="popup-phone">${c.phone}</div>
    <div class="popup-city">📍 ${c.city || 'Lokasi tidak diketahui'}</div>
    <div class="popup-coords">${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}</div>
  </div>`;
}

// ── Render markers ───────────────────────────────────────────
function renderMarkers() {
  // Remove old markers
  Object.values(markers).forEach(m => map.removeLayer(m));
  markers = {};

  contacts.forEach(c => {
    const marker = L.marker([c.lat, c.lng], { icon: makeMarkerIcon(c) })
      .addTo(map)
      .bindPopup(popupHTML(c), { maxWidth: 240 });

    marker.on('click', () => {
      setActive(c.id);
      scrollToContact(c.id);
    });

    markers[c.id] = marker;
  });
}

// ── Render sidebar list ──────────────────────────────────────
function renderList(filter = '') {
  const list = document.getElementById('contactList');
  const count = document.getElementById('contactCount');
  const q = filter.toLowerCase();

  const filtered = contacts.filter(c =>
    c.name.toLowerCase().includes(q) || c.phone.includes(q) || (c.city || '').toLowerCase().includes(q)
  );

  count.textContent = contacts.length;

  if (filtered.length === 0) {
    list.innerHTML = `<div class="empty-state">
      <div class="empty-icon">${filter ? '🔍' : '📋'}</div>
      <div>${filter ? 'Tidak ada hasil untuk "' + filter + '"' : 'Belum ada kontak.<br>Tambahkan kontak pertama Anda!'}</div>
    </div>`;
    return;
  }

  list.innerHTML = filtered.map(c => `
    <div class="contact-item ${c.id === activeId ? 'active' : ''}" data-id="${c.id}" id="ci-${c.id}">
      <div class="contact-avatar" style="background:${c.color};">${initials(c.name)}</div>
      <div class="contact-info">
        <div class="contact-name">${c.name}</div>
        <div class="contact-phone">${c.phone}</div>
        ${c.city ? `<div class="contact-city">📍 ${c.city}</div>` : ''}
      </div>
      <div class="contact-actions">
        <button class="btn-icon" data-action="locate" data-id="${c.id}" title="Tampilkan di peta">🗺</button>
        <button class="btn-icon" data-action="info" data-id="${c.id}" title="Detail">ℹ️</button>
        <button class="btn-icon" data-action="delete" data-id="${c.id}" title="Hapus">🗑</button>
      </div>
    </div>
  `).join('');
}

function scrollToContact(id) {
  const el = document.getElementById('ci-' + id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ── Active contact ───────────────────────────────────────────
function setActive(id) {
  activeId = id;
  renderList(document.getElementById('searchInput').value);
  const c = contacts.find(x => x.id === id);
  if (!c) return;
  map.flyTo([c.lat, c.lng], 13, { duration: 1.2 });
  setTimeout(() => markers[id]?.openPopup(), 1300);
}

// ── Add contact ──────────────────────────────────────────────
function addContact() {
  const name  = document.getElementById('inputName').value.trim();
  const phone = document.getElementById('inputPhone').value.trim();
  const city  = document.getElementById('inputCity').value.trim();
  const lat   = parseFloat(document.getElementById('inputLat').value);
  const lng   = parseFloat(document.getElementById('inputLng').value);

  if (!name)  { showToast('⚠️ Nama kontak wajib diisi'); return; }
  if (!phone) { showToast('⚠️ Nomor telepon wajib diisi'); return; }
  if (isNaN(lat) || isNaN(lng)) { showToast('⚠️ Koordinat latitude & longitude wajib diisi'); return; }
  if (lat < -90 || lat > 90)    { showToast('⚠️ Latitude harus antara -90 dan 90'); return; }
  if (lng < -180 || lng > 180)  { showToast('⚠️ Longitude harus antara -180 dan 180'); return; }

  const c = { id: uid(), name, phone, city, lat, lng, color: selectedColor };
  contacts.push(c);
  save();

  // Add marker
  const marker = L.marker([c.lat, c.lng], { icon: makeMarkerIcon(c) })
    .addTo(map)
    .bindPopup(popupHTML(c), { maxWidth: 240 });
  marker.on('click', () => { setActive(c.id); scrollToContact(c.id); });
  markers[c.id] = marker;

  renderList(document.getElementById('searchInput').value);
  clearForm();
  setActive(c.id);
  showToast(`✅ Kontak "${name}" berhasil ditambahkan`);
}

function clearForm() {
  ['inputName','inputPhone','inputCity','inputLat','inputLng'].forEach(id => {
    document.getElementById(id).value = '';
  });
}

// ── Delete contact ───────────────────────────────────────────
function deleteContact(id) {
  const c = contacts.find(x => x.id === id);
  if (!c) return;
  if (!confirm(`Hapus kontak "${c.name}"?`)) return;
  contacts = contacts.filter(x => x.id !== id);
  save();
  if (markers[id]) { map.removeLayer(markers[id]); delete markers[id]; }
  if (activeId === id) activeId = null;
  renderList(document.getElementById('searchInput').value);
  showToast(`🗑 Kontak "${c.name}" dihapus`);
}

// ── Modal ────────────────────────────────────────────────────
function openModal(id) {
  const c = contacts.find(x => x.id === id);
  if (!c) return;
  modalContactId = id;

  document.getElementById('modalAvatar').textContent = initials(c.name);
  document.getElementById('modalAvatar').style.background = c.color;
  document.getElementById('modalName').textContent = c.name;
  document.getElementById('modalPhone').textContent = c.phone;
  document.getElementById('modalCity').textContent = c.city ? '📍 ' + c.city : '';
  document.getElementById('modalCoords').textContent = `${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}`;

  document.getElementById('modalOverlay').classList.add('active');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('active');
  modalContactId = null;
}

// ── Pick from map ────────────────────────────────────────────
function enterPickMode() {
  pickMode = true;
  document.getElementById('pickBanner').classList.add('active');
  map.getContainer().style.cursor = 'crosshair';
}

function exitPickMode() {
  pickMode = false;
  document.getElementById('pickBanner').classList.remove('active');
  map.getContainer().style.cursor = '';
}

map.on('click', function(e) {
  if (!pickMode) return;
  const { lat, lng } = e.latlng;
  document.getElementById('inputLat').value = lat.toFixed(6);
  document.getElementById('inputLng').value = lng.toFixed(6);
  exitPickMode();
  showToast(`📌 Koordinat dipilih: ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
});

// ── Sidebar toggle ───────────────────────────────────────────
function closeSidebar() {
  document.getElementById('sidebar').classList.add('hidden');
  document.getElementById('map').classList.add('full');
  document.getElementById('openSidebarBtn').classList.add('visible');
}

function openSidebar() {
  document.getElementById('sidebar').classList.remove('hidden');
  document.getElementById('map').classList.remove('full');
  document.getElementById('openSidebarBtn').classList.remove('visible');
  setTimeout(() => map.invalidateSize(), 320);
}

// ── Export / Import ──────────────────────────────────────────
function exportJSON() {
  const blob = new Blob([JSON.stringify(contacts, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'phonetrack_contacts.json';
  a.click();
  showToast('⬇ Data berhasil diekspor');
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data)) throw new Error('Format tidak valid');
      const valid = data.filter(c => c.name && c.phone && typeof c.lat === 'number' && typeof c.lng === 'number');
      if (valid.length === 0) throw new Error('Tidak ada data valid');
      // Assign new IDs to avoid collision
      valid.forEach(c => { if (!c.id) c.id = uid(); if (!c.color) c.color = '#4285F4'; });
      contacts = [...contacts, ...valid];
      save();
      renderMarkers();
      renderList();
      showToast(`⬆ ${valid.length} kontak berhasil diimpor`);
    } catch (err) {
      showToast('❌ Gagal import: ' + err.message);
    }
  };
  reader.readAsText(file);
}

// ── Color picker ─────────────────────────────────────────────
document.getElementById('colorOptions').addEventListener('click', e => {
  const dot = e.target.closest('.color-dot');
  if (!dot) return;
  document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('selected'));
  dot.classList.add('selected');
  selectedColor = dot.dataset.color;
});

// ── Event listeners ──────────────────────────────────────────
document.getElementById('btnAdd').addEventListener('click', addContact);

document.getElementById('btnPickMap').addEventListener('click', enterPickMode);
document.getElementById('cancelPick').addEventListener('click', exitPickMode);

document.getElementById('sidebarToggle').addEventListener('click', closeSidebar);
document.getElementById('openSidebarBtn').addEventListener('click', openSidebar);

document.getElementById('searchInput').addEventListener('input', e => {
  renderList(e.target.value);
});

// Contact list delegation
document.getElementById('contactList').addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (btn) {
    e.stopPropagation();
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    if (action === 'locate') setActive(id);
    if (action === 'info')   openModal(id);
    if (action === 'delete') deleteContact(id);
    return;
  }
  const item = e.target.closest('.contact-item');
  if (item) setActive(item.dataset.id);
});

// Modal
document.getElementById('modalClose').addEventListener('click', closeModal);
document.getElementById('modalOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
});
document.getElementById('btnModalLocate').addEventListener('click', () => {
  if (modalContactId) { setActive(modalContactId); closeModal(); }
});
document.getElementById('btnModalDelete').addEventListener('click', () => {
  if (modalContactId) { closeModal(); deleteContact(modalContactId); }
});

// Export / Import
document.getElementById('btnExport').addEventListener('click', exportJSON);
document.getElementById('btnImport').addEventListener('click', () => {
  document.getElementById('fileImport').click();
});
document.getElementById('fileImport').addEventListener('change', e => {
  if (e.target.files[0]) importJSON(e.target.files[0]);
  e.target.value = '';
});

// Enter key on form
['inputName','inputPhone','inputCity','inputLat','inputLng'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', e => {
    if (e.key === 'Enter') addContact();
  });
});

// Keyboard shortcut: Escape closes modal / exits pick mode
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (pickMode) exitPickMode();
    else closeModal();
  }
});

// ── Initial render ───────────────────────────────────────────
renderMarkers();
renderList();

// Fit map to all markers on load
if (contacts.length > 0) {
  const bounds = L.latLngBounds(contacts.map(c => [c.lat, c.lng]));
  map.fitBounds(bounds, { padding: [60, 60] });
}

// Invalidate map size after sidebar animation
setTimeout(() => map.invalidateSize(), 350);
