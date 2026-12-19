export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

export const AREA_COORDS: Record<string, [number, number]> = {
  Kukatpally: [17.4849, 78.4138],
  Miyapur: [17.4969, 78.3548],
  KPHB: [17.4933, 78.3995],
  Madhapur: [17.4483, 78.3915],
  Gachibowli: [17.4401, 78.3489],
  Ameerpet: [17.4375, 78.4483],
  Kondapur: [17.4698, 78.3578],
  Secunderabad: [17.4399, 78.4983],
  Begumpet: [17.4447, 78.4664],
  "Banjara Hills": [17.4156, 78.4347],
  Uppal: [17.4058, 78.5591],
  "Jubilee Hills": [17.4319, 78.4073],
};

export const MANUAL_AREAS = Object.keys(AREA_COORDS);

export function getBrowserLocation(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("Geolocation is not supported in this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error("Location permission was denied. You can select your area manually."));
        } else {
          reject(new Error("Unable to detect your location right now. Please select an area manually."));
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  });
}
