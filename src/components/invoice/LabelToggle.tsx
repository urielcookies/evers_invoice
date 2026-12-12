import { ActionIcon, Tooltip } from '@mantine/core';
import type { Field } from '../../lib/db';
import { printsLabel } from '../../lib/fieldLabels';
import { useT } from '../../i18n/useT';
import { useIsMobile } from '../app/useIsMobile';
import { EyeIcon, EyeOffIcon } from './icons';

interface LabelToggleProps {
	field: Field;
	onChange: (patch: Partial<Field>) => void;
}

/** 👁 = the field's name prints on the invoice next to its value; crossed out = only the value prints. */
const LabelToggle = ({ field, onChange }: LabelToggleProps) => {
	const { t } = useT();
	const isMobile = useIsMobile();
	const isShown = printsLabel(field);
	const hint = isShown ? t.fields.nameShown(field.label) : t.fields.nameHidden(field.label);

	return (
		<Tooltip label={hint} multiline maw={260} withArrow events={{ hover: true, focus: true, touch: true }}>
			<ActionIcon
				variant={isShown ? 'light' : 'subtle'}
				color={isShown ? undefined : 'gray'}
				size={isMobile ? 'lg' : 'sm'}
				aria-label={hint}
				aria-pressed={isShown}
				onClick={() => onChange({ showLabel: !isShown })}
			>
				{isShown ? <EyeIcon /> : <EyeOffIcon />}
			</ActionIcon>
		</Tooltip>
	);
};

export default LabelToggle;
