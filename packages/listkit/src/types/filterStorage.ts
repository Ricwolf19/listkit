import type { SortState } from './data'

/**
 * A user's saved filters for one list: the applied value of each filter keyed
 * by its `id`, and the sort that went with them.
 *
 * Values are structured — the shape `query.filters` carries — never URL
 * strings, so a change to the URL format cannot strand what a user saved. The
 * list validates the entry against its current filter definitions every time
 * it reads one: an unknown id or a value of the wrong shape is dropped, never
 * applied.
 */
export type SavedFilters = {
	/** Format version. */
	v: 1
	/**
	 * Applied values keyed by filter `id`. `{}` saves "no filters", which also
	 * keeps the filters' `defaultValue`s off.
	 */
	filters: Record<string, unknown>
	/**
	 * The sort the list opens with. Absent opens unsorted, even when the config
	 * declares a `defaultSort` — the user saved an unsorted list.
	 */
	sort?: SortState
}

/**
 * Where a list's saved filters live. Passing one to `<ListView filterStorage>`
 * turns the feature on: the Options menu offers "Save filters" and "Reset
 * filters", and a list that opens with no filter in the URL starts from the
 * saved entry instead of the filters' `defaultValue`s.
 *
 * @remarks
 * Synchronous, like {@link ColumnStorage}, so the first fetch already carries
 * the saved filters. To back it with an async store (a user-settings table),
 * hydrate a cache up front and have `get` read it while `set`/`remove` fire the
 * write in the background. The key is per list; scope it per user inside your
 * implementation.
 *
 * @example
 * ```tsx
 * const userFilterStorage = (userId: string): FilterStorage => ({
 *   get: key => cache.get(`${userId}:${key}`) ?? null,
 *   set: (key, value) => { cache.set(`${userId}:${key}`, value); void api.saveFilters(userId, key, value) },
 *   remove: key => { cache.delete(`${userId}:${key}`); void api.deleteFilters(userId, key) },
 * })
 * <ListView config={config} adapter={adapter} filterStorage={userFilterStorage(user.id)} />
 * ```
 */
export type FilterStorage = {
	get: (key: string) => SavedFilters | null
	set: (key: string, value: SavedFilters) => void
	remove: (key: string) => void
}

/**
 * `localStorage`-backed {@link FilterStorage}. SSR/quota-safe. Not the default —
 * saved filters are opt-in — so pass it explicitly. Shared by every user of the
 * browser profile; prefix the key per user when that matters.
 */
export const localStorageFilters: FilterStorage = {
	get(key) {
		if (typeof window === 'undefined') return null
		try {
			const raw = window.localStorage.getItem(key)
			if (!raw) return null
			const parsed = JSON.parse(raw) as SavedFilters | null
			// The envelope only: the list validates every value against its
			// current definitions when it reads the entry.
			return parsed?.v === 1 &&
				typeof parsed.filters === 'object' &&
				parsed.filters !== null
				? parsed
				: null
		} catch {
			return null
		}
	},
	set(key, value) {
		if (typeof window === 'undefined') return
		try {
			window.localStorage.setItem(key, JSON.stringify(value))
		} catch {
			// ignore quota / privacy-mode errors
		}
	},
	remove(key) {
		if (typeof window === 'undefined') return
		try {
			window.localStorage.removeItem(key)
		} catch {
			// ignore privacy-mode errors
		}
	},
}
