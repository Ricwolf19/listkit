// @vitest-environment happy-dom
/**
 * React Router navigates asynchronously, so the adapter's render snapshot is
 * stale until the router re-renders: writes made in between must build on each
 * other, or the last one wins and erases the rest.
 */
import { cleanup, render, waitFor } from '@testing-library/react'
import { type ReactNode, useEffect } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'

import { memoryAdapter } from './adapters/memory'
import { ListView } from './components/ListView'
import { defineListConfig } from './config/defineListConfig'
import { ListKitProvider } from './context/ListKitContext'
import { useReactRouterAdapter } from './react-router'

afterEach(cleanup)

const mount = (element: ReactNode, url = '/list') => {
	const router = createMemoryRouter([{ path: '/list', element }], {
		initialEntries: [url],
	})
	render(<RouterProvider router={router} />)
	return router
}

const search = (router: ReturnType<typeof mount>) =>
	new URLSearchParams(router.state.location.search)

describe('useReactRouterAdapter', () => {
	it('composes writes made before the router re-renders', async () => {
		const Probe = () => {
			const adapter = useReactRouterAdapter()
			useEffect(() => {
				adapter.setMany?.({ f_date: '2026-11-11..2026-11-11', page: '2' })
				adapter.set('sort', 'date:desc')
				adapter.setMany?.({ page: null })
				// Mount-only, as ListView seeds its defaults: both writes in one tick.
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, [])
			return null
		}
		const router = mount(<Probe />)
		await waitFor(() =>
			expect(router.state.location.search).toBe(
				'?f_date=2026-11-11..2026-11-11&sort=date:desc'
			)
		)
	})

	it('starts from the URL again once the router rendered it', async () => {
		let write: (updates: Record<string, string | null>) => void = () => {}
		let seen = ''
		const Probe = () => {
			const adapter = useReactRouterAdapter()
			write = updates => adapter.setMany?.(updates)
			seen = `${adapter.get('page')}|${adapter.get('sort')}`
			return null
		}
		const router = mount(<Probe />, '/list?page=3')
		write({ f_status: 'open' })
		await waitFor(() => expect(search(router).get('f_status')).toBe('open'))
		// A navigation the adapter did not make (the back button, a link),
		// rendered before the next write as any user action would be.
		await router.navigate('/list?sort=name:asc')
		await waitFor(() => expect(seen).toBe('null|name:asc'))
		write({ page: '2' })
		await waitFor(() =>
			expect(router.state.location.search).toBe('?sort=name:asc&page=2')
		)
	})

	it("keeps a ListView's filter defaults next to its default sort", async () => {
		type Row = { id: number; status: string }
		const config = defineListConfig<Row>({
			id: 'rr-defaults',
			table: {
				columns: [{ key: 'status', header: 'Status', sortable: true }],
			},
			getItemKey: row => row.id,
			defaultSort: { field: 'status', dir: 'asc' },
			filters: [
				{
					id: 'main',
					filters: [
						{
							id: 'status',
							field: 'status',
							label: 'Status',
							type: 'select',
							options: [{ value: 'open', label: 'Open' }],
							defaultValue: 'open',
						},
					],
				},
			],
		})
		const List = () => (
			<ListKitProvider router={useReactRouterAdapter()}>
				<ListView
					config={config}
					adapter={memoryAdapter([{ id: 1, status: 'open' }])}
				/>
			</ListKitProvider>
		)
		const router = mount(<List />)
		await waitFor(() => {
			expect(search(router).get('f_status')).toBe('open')
			expect(search(router).get('sort')).toBe('status:asc')
		})
	})
})
