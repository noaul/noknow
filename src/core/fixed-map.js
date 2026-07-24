function finiteCoordinate(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function roundCoordinate(value) {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function normalizeMapPoint(point = {}, fallback = { latitude: 0, longitude: 0 }) {
  const fallbackLatitude = finiteCoordinate(fallback.latitude, 0);
  const fallbackLongitude = finiteCoordinate(fallback.longitude, 0);
  const latitude = finiteCoordinate(point.latitude, fallbackLatitude);
  const longitude = finiteCoordinate(point.longitude, fallbackLongitude);

  return {
    latitude: roundCoordinate(Math.min(90, Math.max(-90, latitude))),
    longitude: roundCoordinate(Math.min(180, Math.max(-180, longitude))),
  };
}
