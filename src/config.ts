const trim = (value: string | undefined, fallback: string) => (value?.trim() || fallback).replace(/\/+$/, '')

/** The demo API, through the edge proxy. */
export const API_URL = trim(import.meta.env.VITE_API_URL, 'http://localhost:4001')
/** The proxy-analytics dashboard. */
export const DASHBOARD_URL = trim(import.meta.env.VITE_DASHBOARD_URL, 'https://proxyanalytics.dev')
/** The demo API's key (public: it can only send usage). */
export const PA_KEY = import.meta.env.VITE_PA_KEY?.trim() ?? ''
