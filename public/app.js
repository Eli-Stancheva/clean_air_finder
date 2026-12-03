const searchForm = document.getElementById('searchForm')
const fromInput = document.getElementById('from')
const toInput = document.getElementById('to')
const searchButton = document.getElementById('searchButton')

const loading = document.getElementById('loading')
const errorMessage = document.getElementById('error')
const results = document.getElementById('results')

const cleanestCity = document.getElementById('cleanestCity')
const cleanestPm25 = document.getElementById('cleanestPm25')
const selectedPeriod = document.getElementById('selectedPeriod')
const rankingBody = document.getElementById('rankingBody')

function initializeDates() {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    fromInput.max = yesterday
    toInput.max = yesterday
}

searchForm.addEventListener('submit', async (event) => {
    event.preventDefault()

    const from = fromInput.value
    const to = toInput.value

    errorMessage.hidden = true
    results.hidden = true

    if (from > to) {
        showError('Start date cannot be after end date')
        return
    }

    setLoading(true)

    try {
        const params = new URLSearchParams({ from, to })
        const response = await fetch(`/air-quality?${params}`)
        const data = await response.json()

        if (!response.ok) {
            throw new Error(
                data.message || 'Failed to load air quality data'
            )
        }

        renderResults(data)
    } catch (error) {
        showError(error.message)
    } finally {
        setLoading(false)
    }
})

function renderResults(data) {
    cleanestCity.textContent = data.cleanestCity.city
    cleanestPm25.textContent = formatPm25(data.cleanestCity.pm25)
    selectedPeriod.textContent = `Period: ${data.from} — ${data.to}`
    rankingBody.replaceChildren()

    const colors = [
        '#29966e',
        '#80b784',
        '#d0b54c',
        '#df9848',
        '#d96b57'
    ]

    const maxPm25 = Math.max(...data.ranking.map(city => city.pm25 ?? 0))

    let rank = 1

    for (const city of data.ranking) {
        const row = document.createElement('tr')

        const rankCell = document.createElement('td')
        const cityCell = document.createElement('td')
        const barCell = document.createElement('td')
        const pm25Cell = document.createElement('td')

        const barTrack = document.createElement('div')
        const barFill = document.createElement('div')

        barCell.className = 'bar-cell'
        barTrack.className = 'bar-track'
        barFill.className = 'bar-fill'

        const hasData = city.pm25 !== null

        const percentage = hasData && maxPm25 > 0
            ? (city.pm25 / maxPm25) * 100
            : 0

        barFill.style.width = `${percentage}%`
        barFill.style.backgroundColor = colors[rank - 1]

        barTrack.appendChild(barFill)
        barCell.appendChild(barTrack)

        rankCell.textContent = hasData ? rank++ : '—'
        cityCell.textContent = city.city
        pm25Cell.textContent = formatPm25(city.pm25)

        row.append(rankCell, cityCell, barCell, pm25Cell)

        rankingBody.appendChild(row)
    }

    results.hidden = false
}

function formatPm25(value) {
    return value === null ? 'No data' : value.toFixed(2)
}

function showError(message) {
    errorMessage.textContent = message
    errorMessage.hidden = false
}

function setLoading(isLoading) {
    loading.hidden = !isLoading
    searchButton.disabled = isLoading

    searchButton.textContent = isLoading ? 'Searching...' : 'Find cleanest city'
}

initializeDates()