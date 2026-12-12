import { useState } from 'react';
import { Document, Page, Text, pdf } from '@react-pdf/renderer';

const TestPdf = () => (
	<Document>
		<Page size="LETTER" style={{ padding: 48 }}>
			<Text>RG Construction Group — test PDF</Text>
		</Page>
	</Document>
);

const Test = () => {
	const [count, setCount] = useState(0);

	const handleDownload = async () => {
		const blob = await pdf(<TestPdf />).toBlob();
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = 'test.pdf';
		link.click();
		URL.revokeObjectURL(url);
	};

	return (
		<div>
			<button onClick={() => setCount(count + 1)}>React works: {count}</button>
			<button onClick={handleDownload}>Download test PDF</button>
		</div>
	);
};

export default Test;
