import type { SortState } from '../types/data'
import type { ActiveFilterValue, FilterDefinition } from '../types/filters'
import type { SavedFilters } from '../types/filterStorage'
import { parseFilterValue } from './schemas'
import {
	activeFiltersToParams,
	decodeFilterValue,
	encodeFilterValue,
	encodeSort,
} from './serialize'

/** The filters and sort a list applies, as saved or as opened. */
export type FilterState = {
	filters: ActiveFilterValue[]
	sort?: SortState
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * The value `raw` reads back as once written to the URL, or `null` when it is
 * not a valid, active value for `def`. Going through the URL's own codec is
 * what makes a seeded list and the same list reloaded from its address bar
 * identical — same query, same cache key, no second fetch.
 */
function urlValue<T>(def: FilterDefinition<T>, raw: unknown): unknown {
	// Shape first, so nothing exotic ever reaches the encoder.
	const value = parseFilterValue(def.type, raw)
	if (value == null) return null
	return decodeFilterValue(def.type, encodeFilterValue(def.type, value))
}

/**
 * A stored entry, validated against the list it is opening: only filters the
 * list still defines, only values of their type's shape, in declaration
 * order. No sort opens unsorted, as saved; a sort on a field the list can no
 * longer sort by falls back to `defaultSort`.
 *
 * @returns `null` when `raw` is not a version-1 entry.
 */
export function readSavedFilters<T>(
	raw: unknown,
	defs: FilterDefinition<T>[],
	sortFields: ReadonlySet<string>,
	defaultSort: SortState | undefined
): FilterState | null {
	if (!isRecord(raw) || raw.v !== 1 || !isRecord(raw.filters)) return null
	const stored = raw.filters
	const filters: ActiveFilterValue[] = []
	for (const def of defs) {
		if (!Object.hasOwn(stored, def.id)) continue
		const value = urlValue(def, stored[def.id])
		if (value == null) continue
		filters.push({
			id: def.id,
			field: def.field as string,
			type: def.type,
			value,
		})
	}
	const sort = raw.sort
	if (sort == null) return { filters }
	if (
		isRecord(sort) &&
		typeof sort.field === 'string' &&
		sortFields.has(sort.field) &&
		(sort.dir === 'asc' || sort.dir === 'desc')
	) {
		return { filters, sort: { field: sort.field, dir: sort.dir } }
	}
	return { filters, sort: defaultSort }
}

/** The entry that saves `state` as it is applied now. */
export function toSavedFilters({ filters, sort }: FilterState): SavedFilters {
	return {
		v: 1,
		filters: Object.fromEntries(filters.map(f => [f.id, f.value])),
		...(sort ? { sort: { field: sort.field, dir: sort.dir } } : {}),
	}
}

// Two values that write the same URL params are the same filter, whatever the
// key order or the `undefined` bounds of the objects that produced them.
const stateKey = ({ filters, sort }: FilterState): string =>
	JSON.stringify([
		Object.entries(activeFiltersToParams(filters)).sort(([a], [b]) =>
			a < b ? -1 : a > b ? 1 : 0
		),
		sort ? encodeSort(sort) : null,
	])

/** Whether two states apply the same filters and the same sort. */
export const sameFilterState = (a: FilterState, b: FilterState): boolean =>
	stateKey(a) === stateKey(b)
