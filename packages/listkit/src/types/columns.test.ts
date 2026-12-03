// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'

import { type ColumnPrefs, localStorageColumns } from './columns'

const KEY = 'listkit:cols:test'

beforeEach(() => window.localStorage.clear())

describe('localStorageColumns', () => {
	it('reads back every preference it writes', () => {
		const prefs: ColumnPrefs = {
			order: ['name', 'total'],
			hidden: ['total'],
			widths: { name: 180 },
			density: 'compact',
			pageSize: 100,
			quickFilters: false,
			view: 'cards',
		}
		localStorageColumns.set(KEY, prefs)

		expect(localStorageColumns.get(KEY)).toEqual(prefs)
	})

	it('drops a page size or quick-bar flag of the wrong shape', () => {
		window.localStorage.setItem(
			KEY,
			JSON.stringify({
				order: ['name'],
				hidden: [],
				pageSize: '100',
				quickFilters: 'yes',
			})
		)

		const prefs = localStorageColumns.get(KEY)
		expect(prefs?.pageSize).toBeUndefined()
		expect(prefs?.quickFilters).toBeUndefined()
	})

	it('drops a page size that is not a positive integer', () => {
		for (const pageSize of [0, -20, 12.5]) {
			window.localStorage.setItem(
				KEY,
				JSON.stringify({ order: [], hidden: [], pageSize })
			)
			expect(localStorageColumns.get(KEY)?.pageSize).toBeUndefined()
		}
	})
})
