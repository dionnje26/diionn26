// ===== PHONEMAP APPLICATION =====

// City coordinates database (Indonesia)
const CITY_COORDS = {
  jakarta:     { lat: -6.2088,  lng: 106.8456, name: 'Jakarta' },
  surabaya:    { lat: -7.2575,  lng: 112.7521, name: 'Surabaya' },
  bandung:     { lat: -6.9175,  lng: 107.6191, name: 'Bandung' },
  medan:       { lat: 3.5952,   lng: 98.6722,  name: 'Medan' },
  semarang:    { lat: -6.9932,  lng: 110.4203, name: 'Semarang' },
  makassar:    { lat: -5.1477,  lng: 119.4327, name: 'Makassar' },
  palembang:   { lat: -2.9761,  lng: 104.7754, name: 'Palembang' },
  tangerang:   { lat: -6.1781,  lng: 106.6297, name: 'Tangerang' },
  depok:       { lat: -6.4025,  lng: 106.7942, name: 'Depok' },
  bekasi:      { lat: -6.2383,  lng: 106.9756, name: 'Bekasi' },
  yogyakarta:  { lat: -7.7956,  lng: 110.3695, name: 'Yogyakarta' },
  bali:        { lat: -8.6705,  lng: 115.2126, name: 'Bali (Denpasar)' },
  balikpapan:  { lat: -1.2379,  lng: 116.8529, name: 'Balikpapan' },
  manado:      { lat: 1.4748,   lng: 124.8421, name: 'Manado' },
  pekanbaru:   { lat: 0.5071,   lng: 101.4478, name: 'Pekanbaru' },
};

// Avatar colors
const AVATAR_COLORS = [
  '#1a73e8','#e53935','#43a047','#fb8c00','#8e24aa',
  '#00acc1','#f4511e','#039be5','#7cb342','#d81b60'
];

// Default sample contacts
const DEFAULT_CONTACTS = [
  { id: 1, name: 'Budi Santoso',    phone: '+62 812-3456-7890', city: 'jakarta',    operator: 'Telkomsel',    status: 'online',  lastSeen: 'Baru saja' },
  { id: 2, name: 'Siti Rahayu',     phone: '+62 821-9876-5432', city: 'surabaya',   operator: 'Indosat',      status: 'offline', lastSeen: '2 jam lalu' },
  { id: 3, name: 'Ahmad Fauzi',     phone: '+62 857-1122-3344', city: 'bandung',    operator: 'XL Axiata',    status: 'online',  lastSeen: 'Baru saja' },
  { id: 4, name: 'Dewi Lestari',    phone: '+62 878-5566-7788', city: 'medan',      operator: 'Telkomsel',    status: 'away',    lastSeen: '15 menit lalu' },
  { id: 5, name: 'Rizky Pratama',   phone: '+62 895-4433-2211', city: 'semarang',   operator: 'Tri',          status: 'online',  lastSeen: 'Baru saja' },
  { id: 6, name: 'Nurul Hidayah',   phone: '+62 813-7788-9900', city: 'makassar',   operator: 'Smartfren',    status: 'offline', lastSeen: '1 hari lalu' },
  { id: 7, name: 'Hendra Wijaya',   phone: '+62 822-1234-5678', city: 'bali',       operator: 'Telkomsel',    status: 'online',  lastSeen: 'Baru saja' },
  { id: 8, name: 'Rina Kusuma',     phone: '+62 856-9988-7766', city: 'yogyakarta', operator: 'Indosat',      status: 'away',    lastSeen: '30 menit lalu' },
  { id: 9, name: 'Doni Setiawan',   phone: '+62 877-3344-5566', city: 'balikpapan', operator: 'XL Axiata',    status: 'online',  lastSeen: 'Baru saja' },
  { id: 10, name: 'Maya Putri',     phone: '+62 896-6677-8899', city: 'manado',     operator: 'Axis',         status: 'offline', lastSeen: '3 jam lalu' },
];

// ===== STATE =====
let contacts = [];
let markers = {};
let map = null;
let selectedContactId = null;
let nextId = 100;
let searchQuery = '';

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  initMap();
  loadContacts();
  bindEvents();
  setTimeout(() => {
    document.getElementById('loadingOverlay').style.display = 'none';
    renderContactsList();
    renderAllMarkers();
    updateStats();
    fitMapToMarkers();
  }, 1200);
});

// ===== MAP INIT =====
function initMap() {
  map = L.map('map', {
    center: [-2.5, 118],
    zoom: 5,
    zoomControl: true,
  });

  // OpenStreetMap tiles
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(map);

  // Alternative: CartoDB Positron (cleaner look)
  // L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
  //   attribution: '© OpenStreetMap contributors © CARTO',
  //   maxZoom: 19,
  // }).addTo(map);
}

// ===== LOAD CONTACTS =====
function loadContacts() {
  const saved = localStorage.getItem('phonemap_contacts');
  if (saved) {
    contacts = JSON.parse(saved);
    nextId = Math.max(...contacts.map(c => c.id), 99) + 1;
  } else {
    contacts = DEFAULT_CONTACTS.map(c => ({ ...c }));
    nextId = 101;
    saveContacts();
  }
}

function saveContacts() {
  localStorage.setItem('phonemap_contacts', JSON.stringify(contacts));
}

// ===== RENDER CONTACTS LIST =====
function renderContactsList(query = '') {
  const list = document.getElementById('contactsList');
  const countEl = document.getElementById('contactsCount');

  let filtered = contacts;
  if (query) {
    const q = query.toLowerCase();
    filtered = contacts.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (CITY_COORDS[c.city]?.name || '').toLowerCase().includes(q)
    );
  }

  countEl.textContent = `${filtered.length} kontak`;

  if (filtered.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${query ? '🔍' : '📋'}</div>
        <p>${query ? `Tidak ada kontak untuk "<strong>${query}</strong>"` : 'Belum ada kontak.<br>Tambahkan kontak pertama Anda!'}</p>
      </div>`;
    return;
  }

  list.innerHTML = filtered.map(c => {
    const cityInfo = CITY_COORDS[c.city];
    const cityName = cityInfo ? cityInfo.name : c.city;
    const initials = getInitials(c.name);
    const color = getAvatarColor(c.id);
    const opClass = getOperatorClass(c.operator);
    const nameHtml = query ? highlight(c.name, query) : c.name;
    const phoneHtml = query ? highlight(c.phone, query) : c.phone;

    return `
      <div class="contact-item ${selectedContactId === c.id ? 'active' : ''}" 
           data-id="${c.id}" onclick="selectContact(${c.id})">
        <div class="contact-avatar" style="background:${color}">
          ${initials}
          <span class="status-dot ${c.status}"></span>
        </div>
        <div class="contact-info">
          <div class="contact-name">${nameHtml}</div>
          <div class="contact-phone">${phoneHtml}</div>
          <div class="contact-city">📍 ${cityName} <span class="operator-badge ${opClass}">${c.operator}</span></div>
        </div>
        <div class="contact-actions">
          <button class="contact-action-btn" onclick="event.stopPropagation(); focusMarker(${c.id})" title="Lihat di peta">🗺️</button>
          <button class="contact-action-btn" onclick="event.stopPropagation(); deleteContact(${c.id})" title="Hapus">🗑️</button>
        </div>
      </div>`;
  }).join('');
}

// ===== RENDER MARKERS =====
function renderAllMarkers() {
  // Clear existing markers
  Object.values(markers).forEach(m => map.removeLayer(m));
  markers = {};

  contacts.forEach(c => addMarker(c));
}

function addMarker(contact) {
  const cityInfo = CITY_COORDS[contact.city];
  if (!cityInfo) return;

  // Add slight random offset so overlapping markers are visible
  const offset = 0.05;
  const lat = cityInfo.lat + (Math.random() - 0.5) * offset;
  const lng = cityInfo.lng + (Math.random() - 0.5) * offset;

  const color = getAvatarColor(contact.id);
  const initials = getInitials(contact.name);
  const statusColor = contact.status === 'online' ? '#34a853' : contact.status === 'away' ? '#fbbc04' : '#ea4335';

  const markerHtml = `
    <div style="
      width: 40px; height: 40px;
      background: ${color};
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 3px solid white;
      box-shadow: 0 3px 12px rgba(0,0,0,0.35);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer;
      position: relative;
    ">
      <span style="transform: rotate(45deg); font-size: 13px; font-weight: 700; color: white;">${initials}</span>
      <span style="
        position: absolute; bottom: -2px; right: -2px;
        width: 12px; height: 12px;
        background: ${statusColor};
        border-radius: 50%;
        border: 2px solid white;
        transform: rotate(45deg);
      "></span>
    </div>`;

  const icon = L.divIcon({
    html: markerHtml,
    className: '',
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -44],
  });

  const marker = L.marker([lat, lng], { icon })
    .addTo(map)
    .bindPopup(createPopupContent(contact), {
      maxWidth: 240,
      className: 'custom-popup',
    });

  marker.on('click', () => selectContact(contact.id));
  markers[contact.id] = marker;
  markers[contact.id]._latlng_custom = { lat, lng };
}

function createPopupContent(contact) {
  const cityInfo = CITY_COORDS[contact.city];
  const cityName = cityInfo ? cityInfo.name : contact.city;
  const statusLabel = { online: '🟢 Online', offline: '🔴 Offline', away: '🟡 Away' }[contact.status];

  return `
    <div class="popup-content">
      <div class="popup-name">${contact.name}</div>
      <div class="popup-phone">📞 ${contact.phone}</div>
      <span class="popup-status ${contact.status}">${statusLabel}</span>
      <div class="popup-city">📍 ${cityName} · ${contact.operator}</div>
    </div>`;
}

// ===== SELECT CONTACT =====
function selectContact(id) {
  selectedContactId = id;
  const contact = contacts.find(c => c.id === id);
  if (!contact) return;

  // Update list highlight
  document.querySelectorAll('.contact-item').forEach(el => {
    el.classList.toggle('active', parseInt(el.dataset.id) === id);
  });

  // Show detail panel
  showDetailPanel(contact);

  // Focus marker on map
  focusMarker(id);
}

function focusMarker(id) {
  const marker = markers[id];
  if (!marker) return;
  const latlng = marker._latlng_custom || marker.getLatLng();
  map.flyTo([latlng.lat, latlng.lng], 12, { duration: 1.2 });
  setTimeout(() => marker.openPopup(), 1300);
}

// ===== DETAIL PANEL =====
function showDetailPanel(contact) {
  const panel = document.getElementById('detailPanel');
  const cityInfo = CITY_COORDS[contact.city];
  const cityName = cityInfo ? cityInfo.name : contact.city;
  const color = getAvatarColor(contact.id);
  const statusLabel = { online: '🟢 Online', offline: '🔴 Offline', away: '🟡 Away' }[contact.status];
  const latlng = markers[contact.id]?._latlng_custom || (cityInfo ? { lat: cityInfo.lat, lng: cityInfo.lng } : null);

  document.getElementById('detailAvatar').textContent = getInitials(contact.name);
  document.getElementById('detailAvatar').style.background = color;
  document.getElementById('detailName').textContent = contact.name;
  document.getElementById('detailStatus').textContent = statusLabel;
  document.getElementById('detailPhone').textContent = contact.phone;
  document.getElementById('detailOperator').textContent = contact.operator;
  document.getElementById('detailLocation').textContent = cityName;
  document.getElementById('detailLastSeen').textContent = contact.lastSeen || 'Tidak diketahui';
  document.getElementById('detailCoords').textContent = latlng
    ? `${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`
    : 'Tidak tersedia';

  document.getElementById('detailCall').onclick = () => {
    showToast(`📞 Menghubungi ${contact.name}...`, 'info');
  };
  document.getElementById('detailLocate').onclick = () => focusMarker(contact.id);
  document.getElementById('detailDelete').onclick = () => {
    deleteContact(contact.id);
    panel.style.display = 'none';
  };

  panel.style.display = 'block';
}

// ===== DELETE CONTACT =====
function deleteContact(id) {
  const contact = contacts.find(c => c.id === id);
  if (!contact) return;

  contacts = contacts.filter(c => c.id !== id);
  saveContacts();

  if (markers[id]) {
    map.removeLayer(markers[id]);
    delete markers[id];
  }

  if (selectedContactId === id) {
    selectedContactId = null;
    document.getElementById('detailPanel').style.display = 'none';
  }

  renderContactsList(searchQuery);
  updateStats();
  showToast(`🗑️ ${contact.name} dihapus`, 'error');
}

// ===== ADD CONTACT =====
function addContact() {
  const name = document.getElementById('contactName').value.trim();
  const phone = document.getElementById('contactPhone').value.trim();
  const city = document.getElementById('contactCity').value;
  const operator = document.getElementById('contactOperator').value;
  const status = document.getElementById('contactStatus').value;

  if (!name) { showToast('⚠️ Nama tidak boleh kosong', 'error'); return; }
  if (!phone) { showToast('⚠️ Nomor telepon tidak boleh kosong', 'error'); return; }
  if (!city) { showToast('⚠️ Pilih kota terlebih dahulu', 'error'); return; }

  const lastSeenMap = { online: 'Baru saja', offline: 'Tidak diketahui', away: 'Beberapa menit lalu' };

  const newContact = {
    id: nextId++,
    name,
    phone,
    city,
    operator,
    status,
    lastSeen: lastSeenMap[status],
  };

  contacts.push(newContact);
  saveContacts();
  addMarker(newContact);
  renderContactsList(searchQuery);
  updateStats();

  // Reset form
  document.getElementById('contactName').value = '';
  document.getElementById('contactPhone').value = '';
  document.getElementById('contactCity').value = '';
  document.getElementById('addForm').style.display = 'none';

  showToast(`✅ ${name} berhasil ditambahkan!`, 'success');

  // Select new contact
  setTimeout(() => selectContact(newContact.id), 300);
}

// ===== STATS =====
function updateStats() {
  document.getElementById('totalContacts').textContent = contacts.length;
  document.getElementById('onlineContacts').textContent = contacts.filter(c => c.status === 'online').length;
  document.getElementById('offlineContacts').textContent = contacts.filter(c => c.status === 'offline').length;
  document.getElementById('awayContacts').textContent = contacts.filter(c => c.status === 'away').length;
}

// ===== FIT MAP =====
function fitMapToMarkers() {
  if (contacts.length === 0) return;
  const bounds = [];
  contacts.forEach(c => {
    const m = markers[c.id];
    if (m) bounds.push(m.getLatLng());
  });
  if (bounds.length > 0) {
    map.fitBounds(L.latLngBounds(bounds), { padding: [60, 60] });
  }
}

// ===== BIND EVENTS =====
function bindEvents() {
  // Sidebar toggle
  document.getElementById('sidebarToggle').addEventListener('click', () => {
    const sidebar = document.getElementById('sidebar');
    const openBtn = document.getElementById('sidebarOpenBtn');
    sidebar.classList.add('collapsed');
    openBtn.style.display = 'flex';
    setTimeout(() => map.invalidateSize(), 350);
  });

  document.getElementById('sidebarOpenBtn').addEventListener('click', () => {
    const sidebar = document.getElementById('sidebar');
    const openBtn = document.getElementById('sidebarOpenBtn');
    sidebar.classList.remove('collapsed');
    openBtn.style.display = 'none';
    setTimeout(() => map.invalidateSize(), 350);
  });

  // Search
  const searchInput = document.getElementById('searchInput');
  const clearBtn = document.getElementById('clearSearch');

  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    clearBtn.classList.toggle('visible', searchQuery.length > 0);
    renderContactsList(searchQuery);
  });

  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearBtn.classList.remove('visible');
    renderContactsList('');
    searchInput.focus();
  });

  // Add form toggle
  document.getElementById('toggleAddForm').addEventListener('click', () => {
    const form = document.getElementById('addForm');
    const isVisible = form.style.display !== 'none';
    form.style.display = isVisible ? 'none' : 'block';
    if (!isVisible) document.getElementById('contactName').focus();
  });

  document.getElementById('cancelAdd').addEventListener('click', () => {
    document.getElementById('addForm').style.display = 'none';
  });

  document.getElementById('saveContact').addEventListener('click', addContact);

  // Enter key in form
  ['contactName', 'contactPhone'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addContact();
    });
  });

  // Detail panel close
  document.getElementById('detailClose').addEventListener('click', () => {
    document.getElementById('detailPanel').style.display = 'none';
    selectedContactId = null;
    document.querySelectorAll('.contact-item').forEach(el => el.classList.remove('active'));
  });

  // Map controls
  document.getElementById('showAllBtn').addEventListener('click', () => {
    fitMapToMarkers();
    showToast('🗺️ Menampilkan semua kontak', 'info');
  });

  document.getElementById('myLocationBtn').addEventListener('click', () => {
    if (!navigator.geolocation) {
      showToast('❌ Geolokasi tidak didukung browser ini', 'error');
      return;
    }
    showToast('📍 Mencari lokasi Anda...', 'info');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        map.flyTo([latitude, longitude], 14, { duration: 1.5 });

        // Add "You are here" marker
        const youIcon = L.divIcon({
          html: `<div style="
            width: 20px; height: 20px;
            background: #1a73e8;
            border-radius: 50%;
            border: 3px solid white;
            box-shadow: 0 0 0 4px rgba(26,115,232,0.3);
            animation: pulse 2s infinite;
          "></div>`,
          className: '',
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });

        L.marker([latitude, longitude], { icon: youIcon })
          .addTo(map)
          .bindPopup('<b>📍 Lokasi Anda</b>')
          .openPopup();

        showToast('✅ Lokasi ditemukan!', 'success');
      },
      () => showToast('❌ Tidak dapat mengakses lokasi', 'error')
    );
  });

  document.getElementById('clusterBtn').addEventListener('click', function() {
    this.classList.toggle('active');
    showToast('🔵 Mode cluster diperbarui', 'info');
  });

  // Map click to close detail panel
  map.on('click', () => {
    // Don't close if clicking a marker
  });
}

// ===== UTILITIES =====
function getInitials(name) {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function getAvatarColor(id) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

function getOperatorClass(operator) {
  const map = {
    'Telkomsel': 'op-telkomsel',
    'Indosat': 'op-indosat',
    'Indosat Ooredoo': 'op-indosat',
    'XL Axiata': 'op-xl',
    'Tri': 'op-tri',
    'Smartfren': 'op-smartfren',
    'Axis': 'op-axis',
  };
  return map[operator] || 'op-telkomsel';
}

function highlight(text, query) {
  if (!query) return text;
  const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return text.replace(regex, '<mark class="highlight">$1</mark>');
}

function showToast(message, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// ===== SIMULATE REAL-TIME STATUS UPDATES =====
function simulateStatusUpdates() {
  setInterval(() => {
    if (contacts.length === 0) return;
    const randomIdx = Math.floor(Math.random() * contacts.length);
    const contact = contacts[randomIdx];
    const statuses = ['online', 'offline', 'away'];
    const newStatus = statuses[Math.floor(Math.random() * statuses.length)];

    if (contact.status !== newStatus) {
      contact.status = newStatus;
      const lastSeenMap = { online: 'Baru saja', offline: 'Beberapa menit lalu', away: 'Baru saja' };
      contact.lastSeen = lastSeenMap[newStatus];
      saveContacts();

      // Update marker
      if (markers[contact.id]) {
        map.removeLayer(markers[contact.id]);
        delete markers[contact.id];
        addMarker(contact);
      }

      renderContactsList(searchQuery);
      updateStats();

      // Update detail panel if open
      if (selectedContactId === contact.id) {
        showDetailPanel(contact);
      }
    }
  }, 8000); // Update every 8 seconds
}

// Start simulation after load
setTimeout(simulateStatusUpdates, 3000);
