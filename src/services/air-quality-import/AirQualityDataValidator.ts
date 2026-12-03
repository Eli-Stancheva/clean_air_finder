import { CITIES, CITY_RADIUS_KM } from "../../common/constants"
import { SensorData } from "../../clients/sensor-community/models"
import { calculateDistanceInKm } from "../../common/utils"
import { City } from "../../common/models"

export class AirQualityDataValidator {
    isOutdoorSensor(data: SensorData): boolean {
        return data.location?.indoor === 0
    }

    isPm25Sensor(data: SensorData): boolean {
        return data.sensorDataValues?.some((value) => value.valueType === 'P2') ?? false
    }

    hasValidCoordinates(latitude: number, longitude: number): boolean {
        return Number.isFinite(latitude) && Number.isFinite(longitude) &&
            latitude >= -90 && latitude <= 90 &&
            longitude >= -180 && longitude <= 180
    }

    findMatchingCity(latitude: number, longitude: number): City | undefined {
        return CITIES.find(city =>
            calculateDistanceInKm(
                city.latitude,
                city.longitude,
                latitude,
                longitude
            ) <= CITY_RADIUS_KM
        )
    }

    isValidPm25(value: number): boolean {
        return Number.isFinite(value) && value >= 0
    }

    resolveCityLocation(rawLatitude: string, rawLongitude: string): { latitude: number, longitude: number, city: City } | null {
        if (!rawLatitude?.trim() || !rawLongitude?.trim()) {
            return null
        }

        const latitude = Number(rawLatitude)
        const longitude = Number(rawLongitude)

        if (!this.hasValidCoordinates(latitude, longitude)) {
            return null
        }

        const city = this.findMatchingCity(latitude, longitude)
        if (!city) {
            return null
        }

        return { latitude, longitude, city }
    }

    parsePm25(rawValue: string): number | null {
        if (!rawValue?.trim()) {
            return null
        }

        const value = Number(rawValue)
        return this.isValidPm25(value) ? value : null
    }
}