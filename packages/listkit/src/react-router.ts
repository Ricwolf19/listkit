import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import type { RouterAdapter } from './types/router'
import { toReadableQuery } from './utils/readableQuery'

export type { RouterAdapter }

/**
 * Router adapter for React Router (v6+). This is a hook: call it inside a
 * component rendered within a `<Router>` (typically where you render
 * `<ListKitProvider>`). It reads the current query string reactively and writes
 * updates with `navigate`, through `toReadableQuery` — `setSearchParams` would
 * percent-encode the commas of a readable filter (`f_status=a,b`).
 */
export function useReactRouterAdapter(): RouterAdapter {
	const [searchParams] = useSearchParams()
	const navigate = useNavigate()
	const { hash } = useLocation()

	const commit = (updates: Record<string, string | null>) => {
		const params = new URLSearchParams(searchParams)
		for (const [key, value] of Object.entries(updates)) {
			if (value === null || value === '') {
				params.delete(key)
			} else {
				params.set(key, value)
			}
		}
		const query = toReadableQuery(params)
		navigate({ search: query ? `?${query}` : '', hash }, { replace: true })
	}

	return {
		get(key) {
			return searchParams.get(key)
		},
		set(key, value) {
			commit({ [key]: value })
		},
		setMany: commit,
	}
}
