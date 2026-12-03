import haversine from 'haversine-distance'

export function calculateDistanceInKm(startLatitude: number, startLongitude: number, endLatitude: number, endLongitude: number): number {
    const start = { lat: startLatitude, lon: startLongitude }
    const end = { lat: endLatitude, lon: endLongitude }

    const distanceInMeters = haversine(start, end)
    const distanceInKm = distanceInMeters / 1000
    return distanceInKm
}   