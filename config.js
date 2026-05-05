// RTL Bus Tracking - API Configuration
// Update these values once API endpoints are confirmed from network inspection

const RTL_CONFIG = {
  // Base API URL - inspect network tab on rtl.mv to confirm
  API_BASE: "https://api.rtl.mv",

  // Endpoints (paths relative to API_BASE)
  ENDPOINTS: {
    vehicles: "/vehicles",          // Live vehicle positions
    routes:   "/routes",            // All bus routes
    stops:    "/stops",             // Bus stops
    trips:    "/trips",             // Active trips
  },

  // How often to poll for bus positions (milliseconds)
  REFRESH_INTERVAL: 15000,

  // Map initial view - center between Male' and Hulhumale'
  MAP: {
    center: [4.1900, 73.5250],
    zoom: 14,
    minZoom: 13,
    maxZoom: 18,
  },

  // Tile provider - using OpenStreetMap (no API key required)
  TILES: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },

  // Bus icon appearance per route (color-coded)
  ROUTE_COLORS: [
    "#E63946", "#457B9D", "#2A9D8F", "#E9C46A",
    "#F4A261", "#264653", "#8338EC", "#06D6A0",
  ],
};
