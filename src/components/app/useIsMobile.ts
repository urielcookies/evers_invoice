import { useMediaQuery } from '@mantine/hooks';

/** Phones (and small tablets in portrait): narrower than Mantine's `sm` breakpoint, 48em / 768px. */
export const useIsMobile = (): boolean => useMediaQuery('(max-width: 47.99em)', false, { getInitialValueInEffect: false });
