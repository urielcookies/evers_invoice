import { useEffect, useRef, useState } from 'react';
import { Center, Loader, Stack, Text } from '@mantine/core';
import { useT } from '../../i18n/useT';
import { renderPdfPages } from '../../lib/pdfPages';

/** Shows a PDF as page images — works on every phone, unlike an embedded PDF viewer. */
const PdfPages = ({ blob }: { blob: Blob }) => {
	const { t } = useT();
	const containerRef = useRef<HTMLDivElement>(null);
	const [pages, setPages] = useState<string[] | null>(null);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let isCurrent = true;
		setPages(null);
		setFailed(false);
		const width = containerRef.current?.clientWidth || window.innerWidth;
		renderPdfPages(blob, width)
			.then((images) => {
				if (isCurrent) setPages(images);
			})
			.catch(() => {
				if (isCurrent) setFailed(true);
			});
		return () => {
			isCurrent = false;
		};
	}, [blob]);

	return (
		<Stack ref={containerRef} gap="md">
			{failed ? (
				<Text c="red">{t.common.pdfFailed}</Text>
			) : pages === null ? (
				<Center h="60vh">
					<Loader />
				</Center>
			) : (
				pages.map((src, index) => (
					<img
						key={src.slice(-32) + index}
						src={src}
						alt={t.preview.pageAlt(index + 1)}
						className="ei-fade-up"
						style={{
							display: 'block',
							width: '100%',
							borderRadius: 6,
							background: '#fff',
							boxShadow: '0 2px 12px rgba(0, 0, 0, 0.25)',
							animationDelay: `${index * 80}ms`,
						}}
					/>
				))
			)}
		</Stack>
	);
};

export default PdfPages;
