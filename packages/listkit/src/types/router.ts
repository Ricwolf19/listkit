/**
 * Bridges list state (search, page, filters, sort) to a URL query string.
 * Provide one to {@link ListKitProvider} to sync state to the URL; omit it to
 * keep state in component-local React state.
 *
 * @remarks
 * Use a built-in adapter — {@link useNextRouterAdapter} (Next.js),
 * `useReactRouterAdapter` (React Router) or `useBrowserRouterAdapter` (History
 * API) — or implement this interface for a custom router.
 */
export type RouterAdapter = {
	/** Read a query-string param, or `null` when absent. */
	get(key: string): string | null
	/** Write a single param; `null`/`''` removes it. */
	set(key: string, value: string | null): void
	/**
	 * Apply several param changes in a single navigation (e.g. applying filters
	 * + resetting the page). Every write, `set` or `setMany`, must build on the
	 * earlier ones even before the router re-renders: a list writes more than
	 * once in one tick (on mount, its filter defaults then its default sort).
	 * The built-in adapters do; a custom one over a per-render snapshot of the
	 * query string must carry its unrendered writes forward, or the last write
	 * erases the rest.
	 */
	setMany?(updates: Record<string, string | null>): void
}
