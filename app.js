/* ============================================================
   PhoneTrack Maps — app.js
   Prototype sistem pelacakan lokasi dari nomor telepon
   ============================================================ */

// ── CITY COORDINATES DATABASE ──────────────────────────────
const CITY_COORDS = {
  jakarta:    { lat: -6.2088,  lng: 106.8456, label: 'Jakarta' },
  surabaya:   { lat: -7.2575,  lng: 112.7521, label: 'Surabaya' },
  bandung:    { lat: -6.9175,  lng: 107.6191, label: 'Bandung' },
  medan:      { lat: 3.5952,   lng: 98.6722,  label: 'Medan' },
  semarang:   { lat: -6.9932,  lng: 110.4203, label: 'Semarang' },
  makassar:   { lat: -5.1477,  lng: 119.4327, label: 'Makassar' },
  palembang:  { lat: -2.9761,  lng: 104.7754, label: 'Palembang' },
  yogyakarta: { lat: -7.7956,  lng: 110.3695, label: 'Yogyakarta' },
  denpasar:   { lat: -8.6705,  lng: 115.2126, label: 'Denpasar (Bali)' },
  balikpapan: { lat: -1.2379,  lng: 116.8529, label: 'Balikpapan' },
  manado:     { lat: 1.4748,   lng: 124.8421, label: 'Manado' },
  pontianak:  { lat: -0.0263,  lng: 109.3425, label: 'Pontianak' },
  pekanbaru:  { lat: 0.5071,   lng: 101.4478, label: 'Pekanbaru' },
  malang:     { lat: -7.9666,  lng: 112.6326, label: 'Malang' },
  solo:       { lat: -7.5755,  lng: 110.8243, label: 'Solo' },
};

// ── AVATAR COLORS ───────────────────────────────────────────
const AVATAR_COLORS = [
  '#1a73e8','#34a853','#ea4335','#fbbc04','#9c27b0',
  '#00bcd4','#ff5722','#607d8b','#e91e63','#3f51b5',
  '#009688','#ff9800','#795548','#8bc34a','#f44336',
];

// ── STATE ───────────────────────────────────────────────────
let contacts = [];
let markers  = {};
let map;
let selectedId = null;
let filterStatus = 'all';

// ── INIT ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initMap();
  loadContacts();
  bindEvents();
  addFilterChips();
  renderAll();
});

// ── MAP INIT ────────────────────────────────────────────────
function initMap() {
  map = L.map('map', {
    center: [-2.5, 118],
    zoom: 5,
    zoomControl: false,
  });

  // Tile layer (OpenStreetMap)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  }).addTo(map);

  // Custom zoom control position
  L.control.zoom({ position: 'bottomright' }).addTo(map);

  // Click on map to deselect
  map.on('click', () => {
    deselectContact();
    hideInfoPanel();
  });
}

// ── FILTER CHIPS ────────────────────────────────────────────
function addFilterChips() {
  const chips = document.createElement('div');
  chips.className = 'filter-chips';
  chips.innerHTML = `
    <span class="chip active" data-filter="all">Semua</span>
    <span class="chip chip-active" data-filter="active">🟢 Aktif</span>
    <span class="chip chip-idle" data-filter="idle">🟡 Idle</span>
    <span class="chip chip-offline" data-filter="offline">🔴 Offline</span>
  `;
  const sidebar = document.querySelector('.sidebar');
  const searchSection = sidebar.querySelector('.section:nth-child(3)');
  sidebar.insertBefore(chips, searchSection);

  chips.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      chips.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      filterStatus = chip.dataset.filter;
      renderContactList();
    });
  });
}

// ── BIND EVENTS ─────────────────────────────────────────────
function bindEvents() {
  // Add contact form
  document.getElementById('addContactForm').addEventListener('submit', e => {
    e.preventDefault();
    addContact();
  });

  // City select → show/hide custom coord
  document.getElementById('inputCity').addEventListener('change', e => {
    const show = e.target.value === 'custom';
    document.getElementById('customCoordGroup').style.display = show ? 'block' : 'none';
  });

  // Search
  document.getElementById('searchInput').addEventListener('input', renderContactList);

  // Sidebar toggle
  document.getElementById('sidebarToggle').addEventListener('click', collapseSidebar);
  document.getElementById('openSidebarBtn').addEventListener('click', expandSidebar);

  // Info panel close
  document.getElementById('infoPanelClose').addEventListener('click', () => {
    hideInfoPanel();
    deselectContact();
  });

  // Info panel delete
  document.getElementById('infoBtnDelete').addEventListener('click', () => {
    if (selectedId !== null) {
      deleteContact(selectedId);
      hideInfoPanel();
    }
  });
}

// ── SIDEBAR TOGGLE ───────────────────────────────────────────
function collapseSidebar() {
  document.querySelector('.sidebar').classList.add('collapsed');
  document.getElementById('map').classList.add('full-width');
  document.querySelector('.stats-bar').classList.add('full-width');
  document.getElementById('openSidebarBtn').classList.add('visible');
  document.querySelector('.info-panel')?.classList.add('sidebar-collapsed');
}

function expandSidebar() {
  document.querySelector('.sidebar').classList.remove('collapsed');
  document.getElementById('map').classList.remove('full-width');
  document.querySelector('.stats-bar').classList.remove('full-width');
  document.getElementById('openSidebarBtn').classList.remove('visible');
  document.querySelector('.info-panel')?.classList.remove('sidebar-collapsed');
  // Mobile
  document.querySelector('.sidebar').classList.add('open');
}

// ── ADD CONTACT ──────────────────────────────────────────────
function addContact() {
  const name   = document.getElementById('inputName').value.trim();
  const phone  = document.getElementById('inputPhone').value.trim();
  const city   = document.getElementById('inputCity').value;
  const status = document.getElementById('inputStatus').value;
  const coord  = document.getElementById('inputCoord').value.trim();

  if (!name || !phone || !city) {
    showToast('Lengkapi semua field yang diperlukan!', 'error');
    return;
  }

  let lat, lng, cityLabel;

  if (city === 'custom') {
    const parts = coord.split(',').map(s => parseFloat(s.trim()));
    if (parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) {
      showToast('Format koordinat tidak valid! Gunakan: lat, lng', 'error');
      return;
    }
    [lat, lng] = parts;
    cityLabel = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } else {
    const c = CITY_COORDS[city];
    // Add slight random offset so multiple contacts in same city don't overlap
    lat = c.lat + (Math.random() - 0.5) * 0.08;
    lng = c.lng + (Math.random() - 0.5) * 0.08;
    cityLabel = c.label;
  }

  const contact = {
    id: Date.now(),
    name,
    phone,
    city: cityLabel,
    lat,
    lng,
    status,
    color: AVATAR_COLORS[contacts.length % AVATAR_COLORS.length],
    addedAt: new Date().toLocaleString('id-ID'),
  };

  contacts.push(contact);
  saveContacts();
  addMarker(contact);
  renderAll();
  resetForm();
  showToast(`✅ ${name} berhasil ditambahkan!`, 'success');

  // Fly to new contact
  map.flyTo([lat, lng], 12, { duration: 1.5 });
  setTimeout(() => openMarkerPopup(contact.id), 1600);
}

// ── RESET FORM ───────────────────────────────────────────────
function resetForm() {
  document.getElementById('inputName').value = '';
  document.getElementById('inputPhone').value = '';
  document.getElementById('inputCity').value = '';
  document.getElementById('inputCoord').value = '';
  document.getElementById('inputStatus').value = 'active';
  document.getElementById('customCoordGroup').style.display = 'none';
}

// ── MARKERS ──────────────────────────────────────────────────
function addMarker(contact) {
  const size = 36;
  const initials = contact.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  const pulseHtml = contact.status === 'active'
    ? `<div class="pulse-ring" style="background:${contact.color}22;"></div>`
    : '';

  const icon = L.divIcon({
    className: '',
    html: `
      <div style="position:relative;">
        ${pulseHtml}
        <div class="custom-marker" style="
          width:${size}px; height:${size}px;
          background:${contact.color};
        ">
          <div class="marker-inner" style="font-size:${initials.length > 1 ? 11 : 14}px;">
            ${initials}
          </div>
        </div>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });

  const marker = L.marker([contact.lat, contact.lng], { icon })
    .addTo(map)
    .bindPopup(buildPopupHtml(contact), { maxWidth: 260, minWidth: 200 });

  marker.on('click', () => {
    selectContact(contact.id);
    showInfoPanel(contact);
  });

  markers[contact.id] = marker;
}

function buildPopupHtml(contact) {
  const statusLabel = { active: '🟢 Aktif', idle: '🟡 Idle', offline: '🔴 Offline' }[contact.status];
  return `
    <div class="popup-content">
      <div class="popup-name">${escHtml(contact.name)}</div>
      <div class="popup-phone">📞 ${escHtml(contact.phone)}</div>
      <div class="popup-phone">📍 ${escHtml(contact.city)}</div>
      <div class="popup-phone" style="margin-top:4px;font-size:11px;color:#9aa0a6;">
        Ditambahkan: ${contact.addedAt}
      </div>
      <span class="popup-status ${contact.status}">${statusLabel}</span>
    </div>
  `;
}

function openMarkerPopup(id) {
  if (markers[id]) markers[id].openPopup();
}

function removeMarker(id) {
  if (markers[id]) {
    map.removeLayer(markers[id]);
    delete markers[id];
  }
}

// ── DELETE CONTACT ───────────────────────────────────────────
function deleteContact(id) {
  const contact = contacts.find(c => c.id === id);
  if (!contact) return;
  contacts = contacts.filter(c => c.id !== id);
  removeMarker(id);
  saveContacts();
  renderAll();
  showToast(`🗑 ${contact.name} dihapus`, 'info');
  selectedId = null;
}

// ── SELECT / DESELECT ────────────────────────────────────────
function selectContact(id) {
  deselectContact();
  selectedId = id;
  document.querySelectorAll('.contact-card').forEach(card => {
    if (parseInt(card.dataset.id) === id) card.classList.add('active');
  });
}

function deselectContact() {
  selectedId = null;
  document.querySelectorAll('.contact-card').forEach(c => c.classList.remove('active'));
}

// ── INFO PANEL ───────────────────────────────────────────────
function showInfoPanel(contact) {
  const panel = document.getElementById('infoPanel');
  const initials = contact.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  const statusLabel = { active: '🟢 Aktif', idle: '🟡 Idle', offline: '🔴 Offline' }[contact.status];

  document.getElementById('infoAvatar').textContent = initials;
  document.getElementById('infoAvatar').style.background = contact.color;
  document.getElementById('infoName').textContent = contact.name;
  document.getElementById('infoPhone').textContent = '📞 ' + contact.phone;
  document.getElementById('infoLocation').textContent = '📍 ' + contact.city;
  document.getElementById('infoBadgeStatus').textContent = statusLabel;
  document.getElementById('infoBadgeTime').textContent = '🕐 ' + contact.addedAt;
  document.getElementById('infoBtnDelete').onclick = () => {
    deleteContact(contact.id);
    hideInfoPanel();
  };

  panel.style.display = 'block';

  // Adjust position if sidebar collapsed
  if (document.querySelector('.sidebar').classList.contains('collapsed')) {
    panel.classList.add('sidebar-collapsed');
  } else {
    panel.classList.remove('sidebar-collapsed');
  }
}

function hideInfoPanel() {
  document.getElementById('infoPanel').style.display = 'none';
}

// ── LOCATE CONTACT ───────────────────────────────────────────
function locateContact(id) {
  const contact = contacts.find(c => c.id === id);
  if (!contact) return;
  map.flyTo([contact.lat, contact.lng], 14, { duration: 1.2 });
  selectContact(id);
  showInfoPanel(contact);
  setTimeout(() => openMarkerPopup(id), 1300);
}

// ── RENDER ───────────────────────────────────────────────────
function renderAll() {
  renderContactList();
  updateStats();
}

function renderContactList() {
  const query = document.getElementById('searchInput').value.toLowerCase();
  const list  = document.getElementById('contactList');

  let filtered = contacts.filter(c => {
    const matchSearch = c.name.toLowerCase().includes(query) || c.phone.includes(query);
    const matchFilter = filterStatus === 'all' || c.status === filterStatus;
    return matchSearch && matchFilter;
  });

  document.getElementById('contactCount').textContent = filtered.length;

  if (filtered.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <p>${contacts.length === 0
          ? 'Belum ada kontak.<br>Tambahkan kontak pertama Anda!'
          : 'Tidak ada kontak yang cocok.'
        }</p>
      </div>
    `;
    return;
  }

  list.innerHTML = filtered.map(c => {
    const initials = c.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    return `
      <div class="contact-card ${selectedId === c.id ? 'active' : ''}" data-id="${c.id}"
           onclick="locateContact(${c.id})">
        <div class="contact-avatar" style="background:${c.color};">
          ${initials}
          <div class="status-dot ${c.status}"></div>
        </div>
        <div class="contact-info">
          <div class="contact-name">${escHtml(c.name)}</div>
          <div class="contact-phone">${escHtml(c.phone)}</div>
          <div class="contact-city">📍 ${escHtml(c.city)}</div>
        </div>
        <div class="contact-actions">
          <button class="icon-btn icon-btn-locate" title="Lacak" onclick="event.stopPropagation(); locateContact(${c.id})">🎯</button>
          <button class="icon-btn icon-btn-delete" title="Hapus" onclick="event.stopPropagation(); deleteContact(${c.id})">🗑</button>
        </div>
      </div>
    `;
  }).join('');
}

function updateStats() {
  document.getElementById('statTotal').textContent   = contacts.length;
  document.getElementById('statActive').textContent  = contacts.filter(c => c.status === 'active').length;
  document.getElementById('statIdle').textContent    = contacts.filter(c => c.status === 'idle').length;
  document.getElementById('statOffline').textContent = contacts.filter(c => c.status === 'offline').length;
}

// ── SIMULATE CALL ────────────────────────────────────────────
function simulateCall() {
  const contact = contacts.find(c => c.id === selectedId);
  if (!contact) return;
  showToast(`📞 Menghubungi ${contact.name} (${contact.phone})...`, 'info');
}

// ── PERSISTENCE ──────────────────────────────────────────────
function saveContacts() {
  try { localStorage.setItem('phonetrack_contacts', JSON.stringify(contacts)); } catch(e) {}
}

function loadContacts() {
  try {
    const saved = localStorage.getItem('phonetrack_contacts');
    if (saved) {
      contacts = JSON.parse(saved);
      contacts.forEach(c => addMarker(c));
    } else {
      loadDemoData();
    }
  } catch(e) {
    loadDemoData();
  }
}

// ── DEMO DATA ────────────────────────────────────────────────
function loadDemoData() {
  const demos = [
    { name: 'Budi Santoso',    phone: '+62 812-3456-7890', city: 'jakarta',    status: 'active'  },
    { name: 'Siti Rahayu',     phone: '+62 821-9876-5432', city: 'surabaya',   status: 'idle'    },
    { name: 'Ahmad Fauzi',     phone: '+62 813-1111-2222', city: 'bandung',    status: 'active'  },
    { name: 'Dewi Lestari',    phone: '+62 878-5555-6666', city: 'yogyakarta', status: 'offline' },
    { name: 'Rizky Pratama',   phone: '+62 857-7777-8888', city: 'medan',      status: 'active'  },
    { name: 'Nurul Hidayah',   phone: '+62 895-3333-4444', city: 'denpasar',   status: 'idle'    },
    { name: 'Eko Wahyudi',     phone: '+62 811-2222-3333', city: 'makassar',   status: 'active'  },
    { name: 'Fitri Handayani', phone: '+62 822-4444-5555', city: 'semarang',   status: 'offline' },
  ];

  demos.forEach((d, i) => {
    const c = CITY_COORDS[d.city];
    contacts.push({
      id: Date.now() + i,
      name: d.name,
      phone: d.phone,
      city: c.label,
      lat: c.lat + (Math.random() - 0.5) * 0.08,
      lng: c.lng + (Math.random() - 0.5) * 0.08,
      status: d.status,
      color: AVATAR_COLORS[i % AVATAR_COLORS.length],
      addedAt: new Date().toLocaleString('id-ID'),
    });
  });

  contacts.forEach(c => addMarker(c));
  saveContacts();
}

// ── TOAST ────────────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

// ── UTILS ────────────────────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
