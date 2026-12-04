# AI Usage

During the development of Clean Air Finder, I used ChatGPT
as a development assistant.

## How I Used AI

- Discussing implementation approaches and evaluating
  suitable libraries for specific tasks.
- Exploring the Sensor.Community API and historical data archive.
- Reviewing implementation ideas and code structure.
- Troubleshooting technical issues.
- Assisting with frontend implementation and styling.
- Assisting with unit test setup and mock dependencies.
- Preparing Docker configuration and project documentation.

## Where AI Helped

AI was particularly helpful in exploring different approaches
to historical data collection, optimizing data storage through
daily aggregation, handling date and time zone issues, and
implementing retry mechanisms for external API requests.

It also helped identify potential problems with missing data,
concurrent imports and database transaction consistency.

## Where I Revised AI Suggestions

I did not follow every AI suggestion directly. I reviewed and
adapted the proposed solutions to keep the application simple,
readable and appropriate for the requirements.

For example:

- I rejected the monthly archive download approach after
  investigating the archive size and structure.
- I simplified repository and service implementations to avoid
  unnecessary abstraction.
- I preferred individual, readable unit tests over more complex
  parameterized tests.
- I chose to include a database snapshot to simplify and speed up
  the initial application setup.

## Final Responsibility

AI was used as a supporting tool throughout development.
I reviewed, adapted and tested the suggested solutions using
real historical data and a local Docker environment.

I take responsibility for the final implementation and the
technical decisions made in the project.