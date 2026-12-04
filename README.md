# Clean Air Finder

## Overview

Clean Air Finder is a web application that compares historical air
quality across five Bulgarian cities: Sofia, Plovdiv, Varna, Burgas
and Ruse.

The application uses real PM2.5 measurements from Sensor.Community
to identify the city with the cleanest air over a selected historical
period and provide a ranking of all five cities.

Historical measurements are downloaded, processed and stored locally.
User requests are served directly from the database without making
requests to external services.

## Getting Started

### Prerequisites

- Docker
- Docker Compose
- Internet connection
- Available ports 3000 and 5433

### Running the Application

From the root directory of the project, run:

```bash
docker compose up --build
```

Open the application in your browser:

http://localhost:3000

Docker Compose starts both the backend application and the PostgreSQL
database. No additional database configuration is required.

The project includes a database snapshot containing historical data
from September 2, 2026, to December 3, 2026, for all five cities.

The snapshot is automatically loaded when the PostgreSQL database
is initialized for the first time. Missing historical data is
automatically imported on application startup.

To stop the application while preserving the database:

```bash
docker compose down
```

## Technology Stack

- Node.js
- TypeScript
- NestJS
- PostgreSQL
- TypeORM
- HTML, CSS and JavaScript
- Jest
- Docker and Docker Compose

## Project Structure

```text
src/
├── clients/
│   └── sensor-community/
├── common/
│   ├── constants/
│   ├── database/
│   │   ├── entities/
│   │   ├── migrations/
│   │   └── repositories/
│   ├── models/
│   └── utils/
├── services/
│   ├── air-quality/
│   ├── air-quality-import/
│   └── health/
├── scripts/
├── AppModule.ts
└── main.ts

public/
├── index.html
├── styles.css
└── app.js

docker/
└── init/
    └── 01-snapshot.sql
```

### Main Components

- `clients/sensor-community` - communication with the external Sensor.Community API, CSV parsing and response mapping.

- `common/database` - database configuration, entities, migrations and repositories.

- `common/utils` - reusable date and geographic distance calculations.

- `services/air-quality` - request validation, PM2.5 calculation and city ranking.

- `services/air-quality-import` - sensor filtering, historical data collection, aggregation and scheduled imports.

- `services/health` - application health check and database connectivity verification.

- `public` - a lightweight web interface served directly by the NestJS application.

The application separates external API communication, business logic,
database access and presentation to improve maintainability and
testability.

## Data Collection and Import

The application uses the Sensor.Community live API to discover
eligible sensors and the historical CSV archive to retrieve
PM2.5 measurements.

### Sensor Selection

Only sensors that meet the following conditions are selected:

- Located in Bulgaria.
- Classified as outdoor sensors.
- Provide PM2.5 measurements (`P2`).
- Have valid geographic coordinates.
- Located within 10 km of a supported city centre.

The Haversine formula is used to calculate the distance between
a sensor and a city centre.

Sensors are deduplicated by their ID.

### Supported Cities

|  City   | Latitude | Longitude |
|---------|----------|-----------|
| Sofia   | 42.6977  | 23.3219   |
| Plovdiv | 42.1354  | 24.7453   |
| Varna   | 43.2141  | 27.9147   |
| Burgas  | 42.5048  | 27.4626   |
| Ruse    | 43.8356  | 25.9657   |

### Historical Import

The application aims to maintain at least the last three calendar
months of historical data, excluding the current incomplete day.

The import process:

1. Identifies missing or previously unsuccessful import dates.
2. Retrieves eligible sensors.
3. Downloads historical CSV files.
4. Validates measurement dates, coordinates and PM2.5 values.
5. Aggregates valid measurements by city and date.
6. Saves the results and updates the import status.

Historical files are downloaded with limited concurrency to avoid
overloading the external service.

Request timeouts and retry mechanisms are implemented to handle
temporary network failures.

Imports are triggered automatically on application startup and
every six hours through a scheduled job.

Successfully imported dates are skipped, and existing historical
data is retained.

An execution guard prevents overlapping historical imports within
the same application instance.

## Storage and Performance

### Why PostgreSQL?

PostgreSQL was chosen because it provides persistent storage,
transactional consistency, unique constraints and convenient
date-range queries.

TypeORM is used for database access, while migrations manage
the database schema.

The application uses two main tables:

- `daily_air_quality` - stores daily PM2.5 aggregations for each city.
- `import_history` - tracks the import status of each historical date.

Daily aggregations and their successful import status are saved
within the same database transaction.

Unique constraints and upsert operations prevent duplicate records.

### Daily Aggregation

Instead of storing millions of individual measurements,
the application stores one aggregated record per city per day.

Each record contains:

- City
- Date
- Sum of valid PM2.5 measurements (`pm25_sum`)
- Number of valid measurements (`sample_count`)

This significantly reduces storage requirements and the amount
of data processed during user requests.

For example, a 91-day period across five cities requires reading
at most 455 aggregated records.

No raw CSV files are read and no external API calls are made
when processing user requests.

### PM2.5 Calculation

The average PM2.5 concentration for a selected period is calculated
using the total sum of measurements divided by the total number
of measurements.

```text
Average PM2.5 = SUM(pm25_sum) / SUM(sample_count)
```

For example:

|  Day  | PM2.5 Sum | Sample Count | Daily Average |
|-------|-----------|--------------|---------------|
| Day 1 | 10        | 1            | 10            |
| Day 2 | 180       | 9            | 20            |

The measurement-weighted average for the entire period is:

```text
(10 + 180) / (1 + 9) = 19 µg/m³
```

Storing both the sum and the sample count avoids the loss of
information that would occur if only daily averages were stored.

Only cities with valid measurements for every day in the requested
period are eligible for ranking.

Cities are ranked in ascending order of average PM2.5 concentration.
The city with the lowest average is considered the cleanest.

Cities with incomplete daily coverage are placed at the end of
the ranking with a null PM2.5 value.

If no city has complete daily coverage, the API returns HTTP 404.

### Database Snapshot

A pre-generated SQL snapshot is included to avoid a lengthy
initial historical import.

It contains 465 daily aggregation records covering 93 days
across all five cities.

The snapshot is only used during the initial database setup.
Subsequent updates are handled automatically by the importer
and persisted in a Docker volume.

## API Endpoints

### GET /air-quality

Returns the cleanest city and the ranking of all supported cities
for a selected historical period.

Query parameters:

| Parameter |   Format   | Required |
|-----------|------------|----------|
| from      | YYYY-MM-DD | Yes      |
| to        | YYYY-MM-DD | Yes      |

Example:

```bash
curl "http://localhost:3000/air-quality?from=2026-12-01&to=2026-12-03"
```

The response contains the requested period, the cleanest city
and the city ranking with average PM2.5 values.

| HTTP Status |             Description                  |
|-------------|------------------------------------------|
|     200     | Successful request                       |
|     400     | Invalid dates or date range              |
|     404     | Requested historical data is unavailable |

### GET /health

Checks whether the application can communicate with the database.

```bash
curl http://localhost:3000/health
```

Successful response:

```json
{
    "status": "ok",
    "database": "up"
}
```

The endpoint returns HTTP 503 if the database is unavailable.

## Testing

Unit tests are implemented using Jest.

Install the dependencies:

```bash
npm ci
```

Run the unit tests:

```bash
npm test
```

The tests cover:

- PM2.5 averaging and city ranking.
- Date and request validation.
- Sensor and geographic filtering.
- Historical measurement aggregation.
- Import status handling.
- External API communication and error handling.
- Database health checks.
- Handling cities with incomplete daily data coverage.

External API and database dependencies are mocked during unit testing.

Manual testing was also performed using real historical measurements,
API requests, the web interface and a clean Docker installation.

## Logging and Observability

The application uses the NestJS Logger to report import progress,
successful imports, errors, retry attempts and health check failures.

Application logs can be inspected with:

```bash
docker compose logs -f app
```

The `/health` endpoint provides a lightweight database
connectivity check.

## Assumptions and Limitations

- PM2.5 is used as the primary indicator of air quality.
- Historical dates are interpreted in UTC.
- Both the start and end dates are inclusive.
- Only finite, non-negative PM2.5 measurements are considered valid.
- Sensors are assigned to cities using a 10 km radius rather than
  administrative boundaries.
- Sensor discovery relies on currently active sensors. Historical
  measurements from sensors that are no longer active may be missing.
- Historical CSV files do not contain indoor/outdoor classification.
  The current sensor classification is used as an approximation
  for historical measurements.
- Each valid measurement has equal weight in the final average.
  Sensors with higher reporting frequencies therefore contribute
  more measurements.
- A city must have valid measurements for every day of the selected
  period to be eligible for ranking.
- Complete daily coverage does not guarantee complete hourly
  measurement coverage.
- Historical data availability depends on the external archive.
- The import execution guard assumes a single application instance.
- Results represent available community sensor measurements rather
  than official city-wide air quality assessments.

## Future Improvements

With more development time, I would focus on:

- Adding historical air quality charts for each city.
- Displaying the number of measurements used in the calculations.
- Supporting additional air quality measurements, such as PM10.
- Improving the historical data import process.
- Adding integration and end-to-end tests.

## Data Source

Air quality measurements are provided by Sensor.Community
and its contributors.

- [Sensor.Community](https://sensor.community/)
- [Sensor.Community API](https://data.sensor.community/airrohr/v1/filter/country=BG)
- [Historical CSV Archive](https://archive.sensor.community/)

The included SQL snapshot contains aggregated data derived from
Sensor.Community measurements.

The data is subject to the applicable Open Database License (ODbL)
and Database Contents License (DbCL) terms.

- [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)
- [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/)