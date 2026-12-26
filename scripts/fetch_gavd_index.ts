/**
 * Fetches and filters sample pathological gait video references from the open-access
 * GAVD (Gait Abnormality in Video Dataset) GitHub repository.
 *
 * Usage:
 *   bun run scripts/fetch_gavd_index.ts --pattern parkinsons --limit 10
 *   bun run scripts/fetch_gavd_index.ts --list-patterns
 */

interface Args {
	pattern?: string;
	limit: number;
	listPatterns: boolean;
}

function parseArgs(argv: string[]): Args {
	const args: Args = { limit: 10, listPatterns: false };
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a === '--pattern' && argv[i + 1]) {
			args.pattern = argv[++i].toLowerCase();
		} else if (a === '--limit' && argv[i + 1]) {
			args.limit = Math.max(1, parseInt(argv[++i], 10) || 10);
		} else if (a === '--list-patterns') {
			args.listPatterns = true;
		}
	}
	return args;
}

function parseCsvLine(line: string): string[] {
	const out: string[] = [];
	let cur = '';
	let inQuote = false;
	for (let i = 0; i < line.length; i++) {
		const ch = line[i];
		if (ch === '"') {
			inQuote = !inQuote;
		} else if (ch === ',' && !inQuote) {
			out.push(cur.trim());
			cur = '';
		} else {
			cur += ch;
		}
	}
	out.push(cur.trim());
	return out;
}

async function fetchCsvUrls(): Promise<string[]> {
	const apiUrl = 'https://api.github.com/repos/Rahmyyy/GAVD/contents/data';
	const res = await fetch(apiUrl, {
		headers: { 'User-Agent': 'gait-lab-sample-fetcher' }
	});
	if (!res.ok) {
		throw new Error(
			`GitHub API 요청 실패 (${res.status}). 브라우저에서 직접 확인하세요: https://github.com/Rahmyyy/GAVD`
		);
	}
	const items = (await res.json()) as Array<{ name: string; download_url?: string }>;
	return items
		.filter((item) => item.name.endsWith('.csv') && item.download_url)
		.map((item) => item.download_url!);
}

async function main() {
	const args = parseArgs(process.argv.slice(2));
	console.log('GAVD 공개 데이터셋 인덱스 조회 중...');

	const csvUrls = await fetchCsvUrls();
	if (csvUrls.length === 0) {
		console.log('data/ 디렉토리에서 CSV 파일을 찾지 못했습니다.');
		console.log('직접 확인: https://github.com/Rahmyyy/GAVD');
		return;
	}

	const patternCounts = new Map<string, number>();
	const seenSeq = new Set<string>();
	const matches: Array<{ seq: string; gaitPat: string; camView: string; url: string }> = [];

	// Read first 2 annotation CSVs for quick interactive listing
	for (const csvUrl of csvUrls.slice(0, 2)) {
		const res = await fetch(csvUrl);
		if (!res.ok) continue;
		const text = await res.text();
		const lines = text.split(/\r?\n/).filter(Boolean);
		if (lines.length < 2) continue;

		const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
		const seqIdx = header.indexOf('seq');
		const patIdx = header.indexOf('gait_pat');
		const urlIdx = header.indexOf('url');
		const viewIdx = header.indexOf('cam_view');

		if (patIdx === -1 || urlIdx === -1) continue;

		for (let i = 1; i < lines.length; i++) {
			const cols = parseCsvLine(lines[i]);
			const seq = seqIdx >= 0 ? cols[seqIdx] : `${i}`;
			if (seenSeq.has(seq)) continue;
			seenSeq.add(seq);

			const gaitPat = (cols[patIdx] ?? 'unknown').toLowerCase();
			const url = cols[urlIdx] ?? '';
			const camView = viewIdx >= 0 ? cols[viewIdx] : '';

			patternCounts.set(gaitPat, (patternCounts.get(gaitPat) ?? 0) + 1);

			if (!args.listPatterns && (!args.pattern || gaitPat.includes(args.pattern))) {
				if (matches.length < args.limit && url) {
					matches.push({ seq, gaitPat, camView, url });
				}
			}
		}
	}

	console.log('\n발견된 보행 패턴 분포:');
	for (const [pat, cnt] of [...patternCounts.entries()].sort((a, b) => b[1] - a[1])) {
		console.log(`  - ${pat}: ${cnt}개 시퀀스`);
	}

	if (!args.listPatterns) {
		console.log(`\n조회 결과 (${matches.length}건${args.pattern ? `, 필터: "${args.pattern}"` : ''}):`);
		for (const item of matches) {
			console.log(`  [${item.gaitPat}] (${item.camView || 'view?'}) ${item.url}`);
		}
		console.log('\n참고: 연구·개발 목적으로만 사용하며, 영상 이용 시 원본 출처의 라이선스를 준수하세요.');
	}
}

main().catch((err) => {
	console.error(err instanceof Error ? err.message : err);
	process.exit(1);
});
