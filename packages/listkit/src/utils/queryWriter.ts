import { toReadableQuery } from './readableQuery'

/**
 * A router adapter's write: `updates` (`null`/`''` removes) applied to the
 * query, as a {@link toReadableQuery} string.
 *
 * Adapters that read a per-render snapshot (`useSearchParams` in React Router
 * and Next) see their own write only once the router re-renders, and both
 * routers navigate asynchronously. Two writes in between would start from the
 * same snapshot and the second would erase the first — exactly what a list
 * does on mount, seeding its filters' `defaultValue`s and then its
 * `defaultSort`. So each write builds on the previous one until the snapshot
 * object changes, and from then on on the URL the router rendered.
 *
 * One per adapter instance: `const [write] = useState(createQueryWriter)`.
 */
export const createQueryWriter = () => {
	let pending: { from: URLSearchParams; params: URLSearchParams } | null = null
	return (
		snapshot: URLSearchParams,
		updates: Record<string, string | null>
	): string => {
		const params = new URLSearchParams(
			pending?.from === snapshot ? pending.params : snapshot
		)
		for (const [key, value] of Object.entries(updates)) {
			if (value === null || value === '') params.delete(key)
			else params.set(key, value)
		}
		pending = { from: snapshot, params }
		return toReadableQuery(params)
	}
}
