import { SensorDataValue } from "./SensorDataValue"

export interface SensoreData {
    id: string
    timestamp: number
    sensor: {
        id: number
        sensorType: {
            id: number
            name: string
        }
    }
    location: {
        id: number
        indoor: number
        country: string
        latitude: string
        longitude: string
    }

    sensorDataValues: SensorDataValue[]
}