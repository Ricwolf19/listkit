// @vitest-environment happy-dom
/**
 * `router.replace` lands asynchronously and `useSearchParams` is the render's
 * snapshot, so writes made before the next render must build on each other.
 */
import { cleanup, render } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const replace = vi.fn()
// Next hands back the same snapshot object until it renders a new URL.
const snapshot = new URLSearchParams('page=3')

vi.mock('next/navigation', () => ({
	useSearchParams: () => snapshot,
	useRouter: () => ({ replace }),
	usePathname: () => '/list',
}))

const { useNextRouterAdapter } = await import('./next')

afterEach(() => {
	cleanup()
	replace.mockClear()
})

describe('useNextRouterAdapter', () => {
	it('composes writes made before the router re-renders', () => {
		const Probe = () => {
			const adapter = useNextRouterAdapter()
			useEffect(() => {
				adapter.setMany?.({ f_date: '2026-11-11..2026-11-11', page: null })
				adapter.set('sort', 'date:desc')
				// Mount-only, as ListView seeds its defaults: both writes in one tick.
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, [])
			return null
		}
		render(<Probe />)
		expect(replace).toHaveBeenLastCalledWith(
			'/list?f_date=2026-11-11..2026-11-11&sort=date:desc',
			{ scroll: false }
		)
	})
})
