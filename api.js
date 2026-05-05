// RTL Bus Tracking - API Client
// Handles all communication with the RTL backend

class RTLApiClient {
  constructor(config) {
    this.base = config.API_BASE;
    this.endpoints = config.ENDPOINTS;
  }

  async _get(path, params = {}) {
    const url = new URL(this.base + path);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    const res = await fetch(url, {
      headers: { "Accept": "application/json" },
    });
    if (!res.ok) throw new Error(`RTL API ${path} → ${res.status}`);
    return res.json();
  }

  // Returns array of live vehicle positions
  // Expected shape: [{ id, route_id, lat, lng, heading, speed, license_plate }, ...]
  fetchVehicles() {
    return this._get(this.endpoints.vehicles);
  }

  // Returns array of routes
  // Expected shape: [{ id, name, short_name, color, stops: [{lat,lng,name},...] }, ...]
  fetchRoutes() {
    return this._get(this.endpoints.routes);
  }

  // Returns array of stops
  fetchStops() {
    return this._get(this.endpoints.stops);
  }
}
