import type { ReactNode } from 'react'

import { cn } from '../utils/cn'

/** Props for {@link Card}. */
export type CardProps = {
	children: ReactNode
	className?: string
	/** Makes the whole card a target — adds the pointer and press affordance. */
	onClick?: () => void
}

/**
 * Default card chrome (border, padding, hover) wrapping card content.
 *
 * @remarks
 * Deliberately the same surface as the table panel: a flat `border-gray-200`
 * on white with no shadow, so switching views changes the layout and not the
 * material. Hover darkens the border rather than tinting the fill, since a
 * card's content supplies its own backgrounds (badges, thumbnails) that a tint
 * would fight.
 */
export function Card({ children, className, onClick }: CardProps) {
	return (
		<div
			onClick={onClick}
			className={cn(
				'flex min-w-0 flex-col rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900',
				onClick &&
					'cursor-pointer hover:border-gray-300 active:scale-[0.99] dark:hover:border-gray-500',
				className
			)}
		>
			{children}
		</div>
	)
}
