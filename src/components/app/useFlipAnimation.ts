import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useReducedMotion } from '@mantine/hooks';

/**
 * Makes reordered rows glide to their new spots (FLIP: measure, move, animate from the old position).
 * Rows need a `data-flip-id`; `order` should change only when the order does (e.g. the ids joined).
 */
export const useFlipAnimation = (containerRef: RefObject<HTMLElement | null>, order: string) => {
	const reduceMotion = useReducedMotion();
	const offsets = useRef(new Map<string, number>());
	const previousOrder = useRef(order);

	// Runs after every render so stored positions stay current (e.g. when an error message changes a row's height)
	useLayoutEffect(() => {
		const container = containerRef.current;
		if (!container) return;

		const orderChanged = previousOrder.current !== order;
		previousOrder.current = order;
		// Relative to the container, so scrolling between clicks doesn't count as movement
		const containerTop = container.getBoundingClientRect().top;

		container.querySelectorAll<HTMLElement>('[data-flip-id]').forEach((element) => {
			const id = element.dataset.flipId ?? '';
			const offset = element.getBoundingClientRect().top - containerTop;
			const previous = offsets.current.get(id);
			if (orderChanged && !reduceMotion && previous !== undefined && previous !== offset) {
				element.animate([{ transform: `translateY(${previous - offset}px)` }, { transform: 'none' }], {
					duration: 220,
					easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
				});
			}
			offsets.current.set(id, offset);
		});
	});
};
