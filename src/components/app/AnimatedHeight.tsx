import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useReducedMotion } from '@mantine/hooks';

interface AnimatedHeightProps {
	/** The height animates only when this changes (e.g. the active tab), not on every content change. */
	animateKey: string;
	children: ReactNode;
}

/** Glides between the old and new height when switching views, instead of snapping. */
const AnimatedHeight = ({ animateKey, children }: AnimatedHeightProps) => {
	const ref = useRef<HTMLDivElement>(null);
	const reduceMotion = useReducedMotion();
	const lastHeight = useRef<number | null>(null);
	const lastKey = useRef(animateKey);

	useLayoutEffect(() => {
		const element = ref.current;
		if (!element) return;
		const height = element.offsetHeight;
		const from = lastHeight.current;

		if (lastKey.current !== animateKey && from !== null && from !== height && !reduceMotion) {
			element.style.overflow = 'hidden';
			const animation = element.animate([{ height: `${from}px` }, { height: `${height}px` }], {
				duration: 220,
				easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
			});
			animation.onfinish = () => {
				element.style.overflow = '';
			};
		}

		lastKey.current = animateKey;
		lastHeight.current = height;
	});

	return <div ref={ref}>{children}</div>;
};

export default AnimatedHeight;
