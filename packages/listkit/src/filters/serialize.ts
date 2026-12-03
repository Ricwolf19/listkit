import type { SortState } from '../types/data'
import type {
	ActiveFilterValue,
	FilterComponentType,
	FilterDefinition,
	FilterSection,
} from '../types/filters'
import { isFilterValueActive, parseFilterValue } from './schemas'

const PREFIX = 'f_'

export const filterParamKey = (id: string) => `${PREFIX}${id}`

/** URL param that carries the active column sort, encoded as `field:dir`. */
export const SORT_PARAM = 'sort'

/** URL param carrying the user's chosen rows-per-page. */
export const PAGE_SIZE_PARAM = 'size'

export const encodeSort = (sort: SortState): string =>
	`${sort.field}:${sort.dir}`

export function decodeSort(raw: string | null): SortState | undefined {
	if (!raw) return undefined
	const sep = raw.lastIndexOf(':')
	if (sep <= 0) return undefined
	const field = raw.slice(0, sep)
	const dir = raw.slice(sep + 1)
	if (dir !== 'asc' && dir !== 'desc') return undefined
	return { field, dir }
}

export function flattenFilters<T>(
	sections: FilterSection<T>[]
): FilterDefinition<T>[] {
	return sections.flatMap(section => section.filters)
}

const RANGE_SEPARATOR = '..'
const LIST_SEPARATOR = ','
const EXACT_MARK = '='
/** Marks a partial text whose own first character would read as a mark. */
const PARTIAL_MARK = '~'

/**
 * Links and bookmarks made before the readable format hold JSON, and must keep
 * opening. A readable value never starts like JSON: a text that would takes
 * the partial mark, an option that would is written as JSON.
 */
const JSON_START = /^[[{"]/

const escapeListItem = (item: string): string =>
	item.replace(/%/g, '%25').replace(/,/g, '%2C')

const unescapeListItem = (item: string): string =>
	item.replace(/%2C/gi, ',').replace(/%25/g, '%')

const formatRange = (from: unknown, to: unknown): string =>
	from == null && to == null ? '' : `${from ?? ''}${RANGE_SEPARATOR}${to ?? ''}`

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * A filter value as the address bar shows it:
 *
 * | Type           | In the URL               |
 * | -------------- | ------------------------ |
 * | `multi-select` | `pending,in_progress`    |
 * | `select`       | `with`                   |
 * | `boolean`      | `true`                   |
 * | `text`         | `ipad` (exact: `=ipad`)  |
 * | `date-range`   | `2026-09-01..2026-09-30` |
 * | `number-range` | `100..500`               |
 *
 * A range may be open on either side (`100..`, `..500`); an empty one encodes
 * to `''`, which every adapter deletes. A value that is not the shape its type
 * promises falls back to JSON, which {@link decodeFilterValue} still reads.
 */
export function encodeFilterValue(
	type: FilterComponentType,
	value: unknown
): string {
	switch (type) {
		case 'multi-select': {
			if (!Array.isArray(value)) break
			const list = value
				.map(item => escapeListItem(String(item)))
				.join(LIST_SEPARATOR)
			return JSON_START.test(list) ? JSON.stringify(value) : list
		}
		case 'select':
			if (typeof value !== 'string') break
			return JSON_START.test(value) ? JSON.stringify(value) : value
		case 'boolean':
			if (typeof value !== 'boolean') break
			return String(value)
		case 'text': {
			if (!isRecord(value) || typeof value.value !== 'string') break
			if (value.match === 'exact') return `${EXACT_MARK}${value.value}`
			const needsMark =
				value.value.startsWith(EXACT_MARK) ||
				value.value.startsWith(PARTIAL_MARK) ||
				JSON_START.test(value.value)
			return needsMark ? `${PARTIAL_MARK}${value.value}` : value.value
		}
		case 'date-range':
			if (!isRecord(value)) break
			return formatRange(value.from, value.to)
		case 'number-range':
			if (!isRecord(value)) break
			return formatRange(value.min, value.max)
	}
	return JSON.stringify(value)
}

const parseRange = (readable: string): [string, string] | null => {
	const at = readable.indexOf(RANGE_SEPARATOR)
	if (at < 0) return null
	return [readable.slice(0, at), readable.slice(at + RANGE_SEPARATOR.length)]
}

const parseNumber = (raw: string): number | undefined => {
	if (raw === '') return undefined
	const parsed = Number(raw)
	return Number.isFinite(parsed) ? parsed : undefined
}

/** The value a readable URL form stands for, before schema validation. */
function readReadable(type: FilterComponentType, raw: string): unknown {
	switch (type) {
		case 'multi-select':
			return raw.split(LIST_SEPARATOR).filter(Boolean).map(unescapeListItem)
		case 'select':
			return raw
		case 'boolean':
			return raw === 'true' ? true : raw === 'false' ? false : null
		case 'text':
			if (raw.startsWith(EXACT_MARK))
				return { value: raw.slice(1), match: 'exact' }
			return {
				value: raw.startsWith(PARTIAL_MARK) ? raw.slice(1) : raw,
				match: 'partial',
			}
		case 'date-range': {
			const range = parseRange(raw)
			if (!range) return null
			const [from, to] = range
			return { ...(from ? { from } : {}), ...(to ? { to } : {}) }
		}
		case 'number-range': {
			const range = parseRange(raw)
			if (!range) return null
			const [min, max] = [parseNumber(range[0]), parseNumber(range[1])]
			return {
				...(min === undefined ? {} : { min }),
				...(max === undefined ? {} : { max }),
			}
		}
		default:
			return null
	}
}

/**
 * The applied value a URL param holds, in either form: the readable one
 * {@link encodeFilterValue} writes, or the JSON every earlier version wrote —
 * so a shared link or a bookmark keeps opening. Invalid or inactive values
 * read as no filter.
 */
export function decodeFilterValue(
	type: FilterComponentType,
	raw: string | null
): unknown {
	if (!raw) return null
	let parsed: unknown
	if (JSON_START.test(raw)) {
		try {
			parsed = JSON.parse(raw)
		} catch {
			return null
		}
	} else {
		parsed = readReadable(type, raw)
	}
	const value = parseFilterValue(type, parsed)
	if (value == null) return null
	return isFilterValueActive(type, value) ? value : null
}

/**
 * The filters that carry a `defaultValue`, as adapter-ready active values.
 * Used to pre-apply defaults on a pristine list (no filters in the URL yet).
 */
export function buildDefaultActiveFilters<T>(
	defs: FilterDefinition<T>[]
): ActiveFilterValue[] {
	const active: ActiveFilterValue[] = []
	for (const def of defs) {
		const value = (def as { defaultValue?: unknown }).defaultValue
		if (value != null && isFilterValueActive(def.type, value)) {
			active.push({
				id: def.id,
				field: def.field as string,
				type: def.type,
				value,
			})
		}
	}
	return active
}

/**
 * The value a pinned chip applies when clicked: its own `pinnedValue`, else the
 * filter's `defaultValue`, else `true` for a boolean (the only type with an
 * obvious "on").
 *
 * @returns The value, or `undefined` when the filter offers none — a chip with
 * nothing to apply is not rendered.
 */
export function resolvePinnedValue<T>(def: FilterDefinition<T>): unknown {
	const { pinnedValue, defaultValue } = def
	if (pinnedValue != null && isFilterValueActive(def.type, pinnedValue))
		return pinnedValue

	if (defaultValue != null && isFilterValueActive(def.type, defaultValue))
		return defaultValue

	return def.type === 'boolean' ? true : undefined
}

/** The pinned filters that have a value to apply, in declaration order. */
export function pinnedFilterDefs<T>(
	defs: FilterDefinition<T>[]
): FilterDefinition<T>[] {
	return defs.filter(def => def.pinned && resolvePinnedValue(def) !== undefined)
}

/** The filters surfaced as quick pills under the search box, in declaration order. */
export function quickFilterDefs<T>(
	defs: FilterDefinition<T>[]
): FilterDefinition<T>[] {
	return defs.filter(def => def.quick)
}

/** Encode active filters as a `{ paramKey: encodedValue }` patch for the store. */
export function activeFiltersToParams(
	active: ActiveFilterValue[]
): Record<string, string> {
	const updates: Record<string, string> = {}
	for (const a of active) {
		updates[filterParamKey(a.id)] = encodeFilterValue(a.type, a.value)
	}
	return updates
}

/** Reads the applied filters from the param store into adapter-ready values. */
export function readActiveFilters<T>(
	filters: FilterDefinition<T>[],
	get: (key: string) => string | null
): ActiveFilterValue[] {
	const active: ActiveFilterValue[] = []
	for (const def of filters) {
		const value = decodeFilterValue(def.type, get(filterParamKey(def.id)))
		if (value != null) {
			active.push({
				id: def.id,
				field: def.field as string,
				type: def.type,
				value,
			})
		}
	}
	return active
}
