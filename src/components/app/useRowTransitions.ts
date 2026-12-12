import { useRef } from 'react';
import { useReducedMotion } from '@mantine/hooks';

const DURATION_MS = 220;
const EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/** The list's gap above this row, so it opens and closes together with the row (no jump below it). */
const gapAbove = (element: HTMLElement) =>
	element.previousElementSibling && element.parentElement ? Number.parseFloat(getComputedStyle(element.parentElement).rowGap) || 0 : 0;

const collapsed = (element: HTMLElement): Keyframe => ({ height: '0px', marginTop: `${-gapAbove(element)}px`, opacity: 0 });
const expanded = (element: HTMLElement): Keyframe => ({ height: `${element.offsetHeight}px`, marginTop: '0px', opacity: 1 });

/**
 * Added rows grow open and removed rows shrink closed, animating their real height so the rest of
 * the list slides instead of jumping. Rows on screen when the list first appears don't animate.
 */
export const useRowTransitions = <T extends { id: string }>(items: T[], onChange: (items: T[]) => void) => {
	const reduceMotion = useReducedMotion();
	const seenIds = useRef(new Set(items.map((item) => item.id)));
	const elements = useRef(new Map<string, HTMLElement>());
	// Edits made while a row is closing must not be lost when it's finally removed
	const latest = useRef({ items, onChange });
	latest.current = { items, onChange };

	const rowRef = (id: string) => (element: HTMLElement | null) => {
		if (!element) {
			elements.current.delete(id);
			return;
		}
		elements.current.set(id, element);
		if (seenIds.current.has(id)) return;
		seenIds.current.add(id);
		if (reduceMotion) return;

		element.style.overflow = 'hidden';
		const animation = element.animate([collapsed(element), expanded(element)], { duration: DURATION_MS, easing: EASING });
		animation.onfinish = () => {
			element.style.overflow = '';
		};
	};

	const removeRow = (id: string) => {
		const element = elements.current.get(id);
		const remove = () => latest.current.onChange(latest.current.items.filter((item) => item.id !== id));
		if (reduceMotion || !element) {
			remove();
			return;
		}

		element.style.overflow = 'hidden';
		element.style.pointerEvents = 'none';
		const animation = element.animate([expanded(element), collapsed(element)], { duration: DURATION_MS, easing: EASING, fill: 'forwards' });
		animation.onfinish = remove;
	};

	return { rowRef, removeRow };
};
