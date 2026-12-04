import { SensorCsvData, SensorData } from "./models"

export class SensorDataMapper {
    static mapCsvRecord(row: Record<string, string>): SensorCsvData {
        return {
            sensorId: row.sensor_id,
            sensorType: row.sensor_type,
            location: row.location,
            latitude: row.lat,
            longitude: row.lon,
            timestamp: row.timestamp,
            P2: row.P2,
        }
    }

    static mapSensorData(data: any): SensorData {
        return {
            id: data.id,
            timestamp: data.timestamp,
            sensor: {
                id: data.sensor.id,
                sensorType: {
                    id: data.sensor.sensor_type.id,
                    name: data.sensor.sensor_type.name
                }
            },
            location: {
                id: data.location.id,
                indoor: data.location.indoor,
                country: data.location.country,
                latitude: data.location.latitude,
                longitude: data.location.longitude
            },
            sensorDataValues: data.sensordatavalues.map(value => ({
                valueType: value.value_type,
                value: value.value
            }))
        }
    }
}