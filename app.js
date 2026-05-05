// RTL Bus Live Tracker – Main Application

const api = new RTLApiClient(RTL_CONFIG);

// ── State ──────────────────────────────────────────────────
const state = {
  map: null,
  busMarkers: {},       // vehicleId → Leaflet marker
  routePolylines: {},   // routeId  → Leaflet polyline
  stopMarkers: [],
  routes: [],           // loaded once
  busCount: 0,
  refreshTimer: null,
  consecutiveErrors: 0,
};

// ── DOM refs ───────────────────────────────────────────────
const $clock       = document.getElementById("clock");
const $statusDot   = document.getElementById("statusDot");
const $statusText  = document.getElementById("statusText");
const $busCount    = document.getElementById("busCount");
const $lastUpdate  = document.getElementById("lastUpdate");
const $routeList   = document.getElementById("routeList");
const $errOverlay  = document.getElementById("errorOverlay");
const $errMsg      = document.getElementById("errorMsg");

// ── Clock ──────────────────────────────────────────────────
function tickClock() {
  const now = new Date();
  $clock.textContent = now.toLocaleTimeString("en-MV", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });
}
setInterval(tickClock, 1000);
tickClock();

// ── Map initialisation ─────────────────────────────────────
function initMap() {
  state.map = L.map("map", {
    center: RTL_CONFIG.MAP.center,
    zoom:   RTL_CONFIG.MAP.zoom,
    minZoom: RTL_CONFIG.MAP.minZoom,
    maxZoom: RTL_CONFIG.MAP.maxZoom,
    zoomControl: true,
    attributionControl: true,
  });

  L.tileLayer(RTL_CONFIG.TILES.url, {
    attribution: RTL_CONFIG.TILES.attribution,
    maxZoom: 19,
  }).addTo(state.map);

  // Keep zoom control out of the top-left (topbar overlap)
  state.map.zoomControl.setPosition("bottomright");
}

// ── Route colour helper ────────────────────────────────────
function routeColor(routeId) {
  const colors = RTL_CONFIG.ROUTE_COLORS;
  const idx = (typeof routeId === "number" ? routeId : parseInt(routeId, 10) || 0);
  return colors[idx % colors.length];
}

// ── Bus marker icon ────────────────────────────────────────
function makeBusIcon(routeShort, color) {
  const html = `
    <div class="bus-marker-wrap">
      <div class="bus-icon" style="background:${color};color:${color};">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
             stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="4" width="20" height="14" rx="3"/>
          <path d="M2 9h20"/>
          <circle cx="7" cy="19" r="1.5"/>
          <circle cx="17" cy="19" r="1.5"/>
          <path d="M12 4v5"/>
        </svg>
      </div>
    </div>`;
  return L.divIcon({ html, className: "", iconSize: [36, 44], iconAnchor: [18, 44] });
}

// ── Bus popup content ──────────────────────────────────────
function busPopupHtml(v, routeName) {
  return `
    <div class="popup-title">${routeName || "Bus"}</div>
    ${v.license_plate ? `<div class="popup-row"><span class="popup-label">Plate</span>${v.license_plate}</div>` : ""}
    ${v.speed != null  ? `<div class="popup-row"><span class="popup-label">Speed</span>${Math.round(v.speed)} km/h</div>` : ""}
    ${v.heading != null ? `<div class="popup-row"><span class="popup-label">Heading</span>${Math.round(v.heading)}°</div>` : ""}`;
}

// ── Render / update bus markers ────────────────────────────
function updateBusMarkers(vehicles) {
  const seen = new Set();

  vehicles.forEach(v => {
    const lat = v.lat ?? v.latitude ?? v.y;
    const lng = v.lng ?? v.longitude ?? v.x;
    if (lat == null || lng == null) return;

    const id    = String(v.id ?? v.vehicle_id ?? v.device_id);
    const rid   = v.route_id ?? v.routeId ?? 0;
    const color = routeColor(rid);
    const route = state.routes.find(r => String(r.id) === String(rid));
    const short = route?.short_name ?? route?.name ?? String(rid);

    seen.add(id);

    if (state.busMarkers[id]) {
      // Smooth animated move
      state.busMarkers[id].setLatLng([lat, lng]);
      state.busMarkers[id].setIcon(makeBusIcon(short, color));
    } else {
      const marker = L.marker([lat, lng], { icon: makeBusIcon(short, color) })
        .bindPopup(busPopupHtml(v, route?.name ?? short))
        .addTo(state.map);
      state.busMarkers[id] = marker;
    }
    // Refresh popup content in case speed changed
    state.busMarkers[id].setPopupContent(busPopupHtml(v, route?.name ?? short));
  });

  // Remove stale markers
  Object.keys(state.busMarkers).forEach(id => {
    if (!seen.has(id)) {
      state.busMarkers[id].remove();
      delete state.busMarkers[id];
    }
  });

  state.busCount = seen.size;
}

// ── Render route polylines ─────────────────────────────────
function renderRoutes(routes) {
  // Clear old polylines
  Object.values(state.routePolylines).forEach(p => p.remove());
  state.routePolylines = {};

  routes.forEach((route, idx) => {
    const color = RTL_CONFIG.ROUTE_COLORS[idx % RTL_CONFIG.ROUTE_COLORS.length];
    const stops = route.stops ?? route.waypoints ?? [];
    const coords = stops.map(s => [s.lat ?? s.latitude, s.lng ?? s.longitude]);
    if (coords.length < 2) return;

    const poly = L.polyline(coords, { color, weight: 3, opacity: 0.7 })
      .addTo(state.map);
    state.routePolylines[route.id] = poly;
  });
}

// ── Render stop markers ────────────────────────────────────
function renderStops(stops) {
  state.stopMarkers.forEach(m => m.remove());
  state.stopMarkers = [];

  const stopIcon = L.divIcon({
    html: '<div class="stop-marker"></div>',
    className: "",
    iconSize: [10, 10],
    iconAnchor: [5, 5],
  });

  stops.forEach(stop => {
    const lat = stop.lat ?? stop.latitude;
    const lng = stop.lng ?? stop.longitude;
    if (lat == null || lng == null) return;
    const m = L.marker([lat, lng], { icon: stopIcon })
      .bindPopup(`<div class="popup-title">${stop.name ?? "Stop"}</div>`)
      .addTo(state.map);
    state.stopMarkers.push(m);
  });
}

// ── Sidebar: route list ────────────────────────────────────
function renderRouteList(routes, vehicles) {
  // Count buses per route
  const counts = {};
  vehicles.forEach(v => {
    const rid = String(v.route_id ?? v.routeId ?? "unknown");
    counts[rid] = (counts[rid] ?? 0) + 1;
  });

  $routeList.innerHTML = "";

  if (!routes.length) {
    $routeList.innerHTML = '<li class="route-item skeleton">No routes loaded</li>';
    return;
  }

  routes.forEach((route, idx) => {
    const color = RTL_CONFIG.ROUTE_COLORS[idx % RTL_CONFIG.ROUTE_COLORS.length];
    const count = counts[String(route.id)] ?? 0;
    const li = document.createElement("li");
    li.className = "route-item";
    li.innerHTML = `
      <span class="route-badge" style="background:${color}">${route.short_name ?? idx + 1}</span>
      <span class="route-name">${route.name ?? "Route " + (idx + 1)}</span>
      <span class="route-count">${count} 🚌</span>`;
    li.addEventListener("click", () => {
      if (state.routePolylines[route.id]) {
        state.map.fitBounds(state.routePolylines[route.id].getBounds(), { padding: [40, 40] });
      }
    });
    $routeList.appendChild(li);
  });
}

// ── Status indicator ───────────────────────────────────────
function setStatus(online, msg) {
  $statusDot.className = "status-dot " + (online ? "online" : "offline");
  $statusText.textContent = msg;
}

// ── Error overlay ──────────────────────────────────────────
function showError(msg) {
  $errMsg.textContent = msg;
  $errOverlay.classList.remove("hidden");
}
function hideError() {
  $errOverlay.classList.add("hidden");
}

// ── Update summary panel ───────────────────────────────────
function updateSummary() {
  $busCount.textContent = state.busCount;
  const now = new Date();
  $lastUpdate.textContent = "Last update: " + now.toLocaleTimeString("en-MV", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });
}

// ── Main refresh cycle ─────────────────────────────────────
async function refresh(vehicles = null) {
  try {
    const liveVehicles = vehicles ?? await api.fetchVehicles();
    updateBusMarkers(liveVehicles);
    renderRouteList(state.routes, liveVehicles);
    updateSummary();
    hideError();
    setStatus(true, "Live");
    state.consecutiveErrors = 0;
  } catch (err) {
    state.consecutiveErrors++;
    console.error("Vehicle refresh failed:", err);
    setStatus(false, "Retrying…");
    if (state.consecutiveErrors >= 3) {
      showError("Cannot reach RTL API: " + err.message);
    }
  }
}

// ── Bootstrap ──────────────────────────────────────────────
async function boot() {
  initMap();
  setStatus(false, "Connecting…");

  // 1. Load routes (once, static-ish data)
  try {
    state.routes = await api.fetchRoutes();
    renderRoutes(state.routes);
  } catch (e) {
    console.warn("Could not load routes:", e.message);
    // Non-fatal – bus positions can still show without route shapes
  }

  // 2. Load stops (once)
  try {
    const stops = await api.fetchStops();
    renderStops(stops);
  } catch (e) {
    console.warn("Could not load stops:", e.message);
  }

  // 3. First vehicle poll
  await refresh();

  // 4. Recurring poll
  state.refreshTimer = setInterval(refresh, RTL_CONFIG.REFRESH_INTERVAL);
}

// Start when DOM is ready
document.addEventListener("DOMContentLoaded", boot);
