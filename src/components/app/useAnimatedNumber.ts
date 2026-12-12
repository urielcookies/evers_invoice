import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@mantine/hooks';

/** Rolls a number (e.g. cents) to its new value instead of jumping. Instant when Reduce motion is on. */
export const useAnimatedNumber = (target: number, duration = 300): number => {
	const reduceMotion = useReducedMotion();
	const [value, setValue] = useState(target);
	// The value currently on screen, so a change mid-animation continues from there
	const shownRef = useRef(target);

	useEffect(() => {
		const from = shownRef.current;
		if (reduceMotion || from === target) {
			shownRef.current = target;
			setValue(target);
			return;
		}

		let frame = 0;
		const start = performance.now();
		const tick = (now: number) => {
			const progress = Math.min(1, (now - start) / duration);
			const eased = 1 - (1 - progress) ** 3;
			const next = Math.round(from + (target - from) * eased);
			shownRef.current = next;
			setValue(next);
			if (progress < 1) frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [target, duration, reduceMotion]);

	return value;
};
