import { useSyncExternalStore } from 'react'

import type { RouterAdapter } from '../types/router'
import { toReadableQuery } from '../utils/readableQuery'

const listeners = new Set<() => void>()

function emit() {
	for (const listener of listeners) listener()
}

function subscribe(callback: () => void) {
	listeners.add(callback)
	window.addEventListener('popstate', callback)
	return () => {
		listeners.delete(callback)
		window.removeEventListener('popstate', callback)
	}
}

const getSnapshot = () => window.location.search
const getServerSnapshot = () => ''

/**
 * Framework-free RouterAdapter backed by the browser History API + the query
 * string. Use it (via ListKitProvider) in plain React/Vite apps to get URL sync
 * without Next.js or React Router. Writes use `history.replaceState`.
 */
export function useBrowserRouterAdapter(): RouterAdapter {
	// Re-renders the component when the query string changes (popstate or our own
	// writes). `get` reads `window.location` live, so it always returns fresh values.
	useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

	const commit = (updates: Record<string, string | null>) => {
		const params = new URLSearchParams(window.location.search)
		for (const [key, value] of Object.entries(updates)) {
			if (value === null || value === '') {
				params.delete(key)
			} else {
				params.set(key, value)
			}
		}
		const qs = toReadableQuery(params)
		window.history.replaceState(
			null,
			'',
			qs ? `?${qs}` : window.location.pathname
		)
		emit()
	}

	return {
		get(key) {
			if (typeof window === 'undefined') return null
			return new URLSearchParams(window.location.search).get(key)
		},
		set(key, value) {
			commit({ [key]: value })
		},
		setMany: commit,
	}
}
