/**
 * Imported first (see main.tsx): proxy-analytics patches fetch before anything
 * else grabs it. It records which fields of the API's responses the shop
 * actually reads, and sends counts (never values) to the dashboard.
 */
import { install } from 'proxy-analytics'
import { API_URL, DASHBOARD_URL, PA_KEY } from './config'

install({
	apis: API_URL,
	endpoint: PA_KEY === '' ? undefined : `${DASHBOARD_URL}/api/collect?key=${PA_KEY}`,
	debug: PA_KEY === '',
})

if (PA_KEY === '') console.info('[demo] no VITE_PA_KEY: usage is tracked but not sent.')
