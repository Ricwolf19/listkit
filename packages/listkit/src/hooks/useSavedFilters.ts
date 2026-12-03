import { useMemo, useState } from 'react'

import {
	type FilterState,
	readSavedFilters,
	sameFilterState,
	toSavedFilters,
} from '../filters/saved'
import {
	activeFiltersToParams,
	buildDefaultActiveFilters,
	encodeSort,
	filterParamKey,
	flattenFilters,
	readActiveFilters,
	SORT_PARAM,
} from '../filters/serialize'
import type { SortState } from '../types/data'
import type { FilterSection } from '../types/filters'
import type { FilterStorage } from '../types/filterStorage'
import type { ListParams } from './useListParams'

/** Options for {@link useSavedFilters}. */
export type UseSavedFiltersOptions<T> = {
	/** Where the entry lives. Omit to turn the feature off. */
	storage?: FilterStorage
	/** The key handed to `storage`. */
	storageKey: string
	sections: FilterSection<T>[]
	params: ListParams
	/** An SSR seed already answered a query; nothing is seeded over it. */
	hasInitialData: boolean
	/** Fields the list can sort by; a saved sort on any other is not applied. */
	sortFields: string[]
	/** The config's opening sort. */
	defaultSort?: SortState
}

/** The saved-filters surface a list renders and acts on. */
export type SavedFiltersControl = {
	/** A storage is active and the list has filters to save. */
	enabled: boolean
	/**
	 * The saved state the list opens with in place of its defaults, decided on
	 * the first render; `null` when the URL already carries filters, an SSR
	 * seed answered the first query, or nothing is saved.
	 */
	seed: FilterState | null
	/** A saved entry exists. */
	hasSaved: boolean
	/** `current` differs from what the list opens with: the saved entry, else the defaults. */
	isDirty: (current: FilterState) => boolean
	/** Saves `current` as the user's filters. */
	save: (current: FilterState) => void
	/** Drops the saved entry and applies the config's `defaultValue`s and `defaultSort`. */
	reset: () => void
}

/**
 * Seeds a pristine list from the user's saved filters and saves or resets
 * them on request.
 *
 * @remarks
 * Storage never becomes a second source of truth. The entry is read once, on
 * mount, and only seeds the URL — in place of the `defaultValue`s and under
 * the exact condition those seed (no SSR seed, no filter in the URL), so a
 * link that carries filters always opens as sent. From then on everything
 * reads the URL. It is written only by `save` and `reset`, i.e. by the user's
 * own click, never from render or an effect: consumers rebuild configs every
 * render, and a write there would save whatever the list happened to show.
 *
 * @typeParam T - The row type.
 */
export function useSavedFilters<T>({
	storage,
	storageKey,
	sections,
	params,
	hasInitialData,
	sortFields,
	defaultSort,
}: UseSavedFiltersOptions<T>): SavedFiltersControl {
	const defs = useMemo(() => flattenFilters(sections), [sections])
	const enabled = !!storage && defs.length > 0

	const [saved, setSaved] = useState<FilterState | null>(() =>
		storage && enabled
			? readSavedFilters(
					storage.get(storageKey),
					defs,
					new Set(sortFields),
					defaultSort
				)
			: null
	)
	const [seed] = useState(() =>
		saved && !hasInitialData && readActiveFilters(defs, params.get).length === 0
			? saved
			: null
	)

	const defaults = useMemo<FilterState>(
		() => ({ filters: buildDefaultActiveFilters(defs), sort: defaultSort }),
		[defs, defaultSort]
	)
	const baseline = saved ?? defaults

	const save = (current: FilterState) => {
		if (!storage) return
		storage.set(storageKey, toSavedFilters(current))
		setSaved(current)
	}

	const reset = () => {
		storage?.remove(storageKey)
		setSaved(null)
		const updates: Record<string, string | null> = {
			page: null,
			[SORT_PARAM]: defaultSort ? encodeSort(defaultSort) : null,
		}
		for (const def of defs) updates[filterParamKey(def.id)] = null
		params.setMany({ ...updates, ...activeFiltersToParams(defaults.filters) })
	}

	return {
		enabled,
		seed,
		hasSaved: saved != null,
		isDirty: current => !sameFilterState(current, baseline),
		save,
		reset,
	}
}
