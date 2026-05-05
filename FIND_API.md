# How to find the RTL API endpoints

The sandbox Claude runs in cannot reach rtl.mv directly.
Follow these steps to capture the real API endpoints, then update `config.js`.

## Steps

1. Open **https://rtl.mv/#/home** in Chrome or Firefox.
2. Open **DevTools → Network tab** (F12 → Network).
3. Click **"Travel By Bus"** in the RTL site.
4. Watch the XHR/Fetch requests appear. Look for JSON calls going to a domain
   like `api.rtl.mv`, `tracking.rtl.mv`, or `mtcc.mv/api/…`.
5. Click each request and note:
   - **Request URL** (the full URL)
   - **Method** (GET / POST)
   - **Request headers** (look for `Authorization`, `X-API-Key`, `X-Token`, etc.)
   - **Response JSON shape** (expand the response body)

## What to look for

| Data              | Likely URL pattern                             |
|-------------------|------------------------------------------------|
| Live bus positions | `/vehicles`, `/buses/live`, `/tracking/vehicles` |
| Routes            | `/routes`, `/bus-routes`                        |
| Stops             | `/stops`, `/bus-stops`                          |

## Update config.js

Once you have the URLs, edit `config.js`:

```js
const RTL_CONFIG = {
  API_BASE: "https://ACTUAL-API-HOST",   // ← replace
  ENDPOINTS: {
    vehicles: "/ACTUAL/VEHICLES/PATH",   // ← replace
    routes:   "/ACTUAL/ROUTES/PATH",
    stops:    "/ACTUAL/STOPS/PATH",
  },
  ...
};
```

## JSON shape adjustments

If the vehicle JSON uses different field names, update the field mappings
in `app.js` inside `updateBusMarkers()`:

```js
const lat = v.lat ?? v.latitude ?? v.y;   // ← add aliases here
const lng = v.lng ?? v.longitude ?? v.x;
const id  = v.id  ?? v.vehicle_id ?? v.device_id;
```

## WebSocket alternative

If the site uses a WebSocket instead of REST polling, look for a `wss://` URL
in the Network → WS tab. Replace the polling loop in `app.js` with:

```js
const ws = new WebSocket("wss://ACTUAL-WS-URL");
ws.onmessage = e => {
  const vehicles = JSON.parse(e.data);
  refresh(vehicles);
};
```
