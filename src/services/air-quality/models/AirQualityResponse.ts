import { CityAirQuality } from "./CityAirQuality"

export interface AirQualityResponse {
    from: string
    to: string
    cleanestCity: CityAirQuality,
    ranking: CityAirQuality[]
}
