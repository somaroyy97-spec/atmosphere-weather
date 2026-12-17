// Motion never changes forecast data. Each effect is tied to the reported WMO condition.
export function sceneFor(code: number, daylight = 1) {
  if (!Number.isInteger(code) || code < 0 || code > 99) return 'quiet'
  if (code >= 95) return 'thunder'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain'
  if (code === 45 || code === 48) return 'mist'
  if (code === 3) return 'cloud'
  if (code <= 2) return daylight ? (code === 0 ? 'sun' : 'breeze') : 'night'
  return 'quiet'
}
export function windLean(kmh: number, fromDegrees: number) {
  if (!Number.isFinite(kmh) || !Number.isFinite(fromDegrees)) return 0
  // Horizontal component of the wind, from meteorological direction to screen direction.
  return Math.round(Math.min(24, Math.max(0, kmh) * 0.65) * Math.sin((fromDegrees * Math.PI) / 180)) || 0
}
export function shouldAnimate(enabled: boolean, reduced: boolean, saveData: boolean, visible: boolean) {
  return enabled && !reduced && !saveData && visible
}
