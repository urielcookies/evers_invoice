import type { Field } from './db';

/** Names that are obvious from the value itself (a phone number looks like a phone number). */
const SELF_EXPLANATORY = /^(owner|name|contact|contact person|billing contact|phone|cell|mobile|tel|telephone|email|e-mail|address|street|website|web|site)$/i;

/**
 * Whether a field's name prints on the invoice next to its value. The person's own choice (the 👁
 * toggle) wins; otherwise obvious names are hidden and everything else is shown.
 */
export const printsLabel = (field: Pick<Field, 'label' | 'showLabel'>): boolean => {
	if (field.label.trim() === '') return false;
	return field.showLabel ?? !SELF_EXPLANATORY.test(field.label.trim());
};
