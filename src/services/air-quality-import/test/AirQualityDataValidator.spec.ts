import { CITIES } from '../../../common/constants'
import { AirQualityDataValidator } from '../AirQualityDataValidator'
import { SensorData } from '../../../clients/sensor-community/models'

describe(AirQualityDataValidator, () => {
    const validator = new AirQualityDataValidator()

    describe('isOutdoorSensor', () => {
        it('should accept outdoor sensors', () => {
            const data = {
                location: { indoor: 0 }
            } as SensorData

            expect(validator.isOutdoorSensor(data)).toBe(true)
        })

        it('should reject indoor sensors', () => {
            const data = {
                location: { indoor: 1 }
            } as SensorData

            expect(validator.isOutdoorSensor(data)).toBe(false)
        })
    })

    describe('isPm25Sensor', () => {
        it('should accept sensors measuring PM2.5', () => {
            const data = {
                sensorDataValues: [{ valueType: 'P2' }]
            } as SensorData

            expect(validator.isPm25Sensor(data)).toBe(true)
        })

        it('should reject sensors measuring only PM10', () => {
            const data = {
                sensorDataValues: [{ valueType: 'P1' }]
            } as SensorData

            expect(validator.isPm25Sensor(data)).toBe(false)
        })

        it('should reject temperature sensors', () => {
            const data = {
                sensorDataValues: [{ valueType: 'temperature' }]
            } as SensorData

            expect(validator.isPm25Sensor(data)).toBe(false)
        })

        it('should reject sensors without measurements', () => {
            const data = {
                sensorDataValues: []
            } as SensorData

            expect(validator.isPm25Sensor(data)).toBe(false)
        })
    })

    describe('hasValidCoordinates', () => {
        it('should accept valid coordinates', () => {
            expect(validator.hasValidCoordinates(42.6977, 23.3219)).toBe(true)
        })

        it('should accept zero coordinates', () => {
            expect(validator.hasValidCoordinates(0, 0)).toBe(true)
        })

        it('should accept maximum coordinates', () => {
            expect(validator.hasValidCoordinates(90, 180)).toBe(true)
        })

        it('should accept minimum coordinates', () => {
            expect(validator.hasValidCoordinates(-90, -180)).toBe(true)
        })

        it('should reject latitude above 90', () => {
            expect(validator.hasValidCoordinates(91, 23)).toBe(false)
        })

        it('should reject latitude below -90', () => {
            expect(validator.hasValidCoordinates(-91, 23)).toBe(false)
        })

        it('should reject longitude above 180', () => {
            expect(validator.hasValidCoordinates(42, 181)).toBe(false)
        })

        it('should reject longitude below -180', () => {
            expect(validator.hasValidCoordinates(42, -181)).toBe(false)
        })

        it('should reject NaN coordinates', () => {
            expect(validator.hasValidCoordinates(NaN, 23)).toBe(false)
        })

        it('should reject infinite coordinates', () => {
            expect(validator.hasValidCoordinates(42, Infinity)).toBe(false)
        })
    })

    describe('findMatchingCity', () => {
        it('should match Sofia', () => {
            const result = validator.findMatchingCity(42.6977, 23.3219)

            expect(result?.name).toBe('Sofia')
        })

        it('should match Plovdiv', () => {
            const result = validator.findMatchingCity(42.1354, 24.7453)

            expect(result?.name).toBe('Plovdiv')
        })

        it('should match Varna', () => {
            const result = validator.findMatchingCity(43.2141, 27.9147)

            expect(result?.name).toBe('Varna')
        })

        it('should match Burgas', () => {
            const result = validator.findMatchingCity(42.5048, 27.4626)

            expect(result?.name).toBe('Burgas')
        })

        it('should match Ruse', () => {
            const result = validator.findMatchingCity(43.8356, 25.9657)

            expect(result?.name).toBe('Ruse')
        })

        it('should match a sensor within 10 km of Sofia', () => {
            const result = validator.findMatchingCity(42.75, 23.3219)

            expect(result?.name).toBe('Sofia')
        })

        it('should not match a sensor outside the city radius', () => {
            const result = validator.findMatchingCity(42.80, 23.3219)

            expect(result).toBeUndefined()
        })
    })

    describe('isValidPm25', () => {
        it('should accept positive values', () => {
            expect(validator.isValidPm25(10)).toBe(true)
        })

        it('should accept zero', () => {
            expect(validator.isValidPm25(0)).toBe(true)
        })

        it('should accept decimal values', () => {
            expect(validator.isValidPm25(5.25)).toBe(true)
        })

        it('should reject negative values', () => {
            expect(validator.isValidPm25(-1)).toBe(false)
        })

        it('should reject NaN', () => {
            expect(validator.isValidPm25(NaN)).toBe(false)
        })

        it('should reject Infinity', () => {
            expect(validator.isValidPm25(Infinity)).toBe(false)
        })
    })

    describe('resolveCityLocation', () => {
        it('should resolve valid coordinates to Sofia', () => {
            const result = validator.resolveCityLocation('42.6977', '23.3219')

            expect(result).toEqual({
                latitude: 42.6977,
                longitude: 23.3219,
                city: CITIES.find(city => city.name === 'Sofia')
            })
        })

        it('should reject empty latitude', () => {
            expect(validator.resolveCityLocation('', '23.3219')).toBeNull()
        })

        it('should reject empty longitude', () => {
            expect(validator.resolveCityLocation('42.6977', '')).toBeNull()
        })

        it('should reject whitespace coordinates', () => {
            expect(validator.resolveCityLocation(' ', '23.3219')).toBeNull()
        })

        it('should reject non-numeric coordinates', () => {
            expect(validator.resolveCityLocation('abc', '23.3219')).toBeNull()
        })

        it('should reject invalid latitude', () => {
            expect(validator.resolveCityLocation('91', '23.3219')).toBeNull()
        })

        it('should reject invalid longitude', () => {
            expect(validator.resolveCityLocation('42.6977', '181')).toBeNull()
        })

        it('should reject locations outside all supported cities', () => {
            expect(validator.resolveCityLocation('0', '0')).toBeNull()
        })
    })

    describe('parsePm25', () => {
        it('should parse integer values', () => {
            expect(validator.parsePm25('10')).toBe(10)
        })

        it('should parse decimal values', () => {
            expect(validator.parsePm25('5.25')).toBe(5.25)
        })

        it('should parse zero', () => {
            expect(validator.parsePm25('0')).toBe(0)
        })

        it('should parse values containing whitespace', () => {
            expect(validator.parsePm25(' 12.5 ')).toBe(12.5)
        })

        it('should reject negative values', () => {
            expect(validator.parsePm25('-1')).toBeNull()
        })

        it('should reject empty values', () => {
            expect(validator.parsePm25('')).toBeNull()
        })

        it('should reject whitespace-only values', () => {
            expect(validator.parsePm25(' ')).toBeNull()
        })

        it('should reject non-numeric values', () => {
            expect(validator.parsePm25('abc')).toBeNull()
        })

        it('should reject NaN', () => {
            expect(validator.parsePm25('NaN')).toBeNull()
        })

        it('should reject Infinity', () => {
            expect(validator.parsePm25('Infinity')).toBeNull()
        })
    })
})