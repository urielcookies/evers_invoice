import { useEffect, useState } from 'react';
import { NumberInput, type NumberInputProps } from '@mantine/core';

interface NumberFieldProps extends Omit<NumberInputProps, 'value' | 'onChange'> {
	value: number;
	onNumberChange: (value: number) => void;
}

const toNumber = (value: number | string): number => (typeof value === 'number' ? value : Number.parseFloat(value) || 0);

/**
 * A NumberInput that keeps what's being typed. While typing "7." the input reports the
 * unfinished text, which would otherwise be turned into a number and wipe the decimal point.
 */
const NumberField = ({ value, onNumberChange, ...props }: NumberFieldProps) => {
	const [typed, setTyped] = useState<number | string>(value);

	// Follow outside changes (e.g. "Fill with sample data"), but not our own keystrokes
	useEffect(() => {
		setTyped((current) => (toNumber(current) === value ? current : value));
	}, [value]);

	return (
		<NumberInput
			{...props}
			value={typed}
			onChange={(next) => {
				setTyped(next);
				onNumberChange(toNumber(next));
			}}
		/>
	);
};

export default NumberField;
