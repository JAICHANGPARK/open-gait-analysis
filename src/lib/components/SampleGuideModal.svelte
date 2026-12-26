<script lang="ts">
	import { RANCHO_PHASES, STAIR_ASCENT_PHASES } from '#lib/gait/normative';

	interface Props {
		open: boolean;
		onClose: () => void;
	}

	let { open, onClose }: Props = $props();
	let tab = $state<'clinical' | 'sample'>('clinical');

	$effect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onClose();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
</script>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center p-4"
		style="background: rgba(15, 20, 25, 0.55);"
		role="dialog"
		aria-modal="true"
		aria-labelledby="sample-guide-title"
	>
		<button
			type="button"
			class="fixed inset-0 cursor-default border-0 bg-transparent"
			aria-label="가이드 닫기"
			onclick={onClose}
		></button>

		<div
			class="relative z-10 w-full max-w-2xl rounded-xl p-6 max-h-[86vh] overflow-y-auto flex flex-col gap-4"
			style="background: var(--bg-surface); border: 1px solid var(--border-hairline); box-shadow: 0 20px 50px rgba(15, 20, 25, 0.2);"
		>
			<div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style="border-color: var(--border-hairline);">
				<h2 id="sample-guide-title" class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
					임상 기준 · 샘플 가이드
				</h2>
				<div class="flex items-center gap-2">
					<div class="seg-group" role="tablist" aria-label="가이드 탭">
						<button
							type="button"
							role="tab"
							aria-selected={tab === 'clinical'}
							class="seg-option"
							onclick={() => (tab = 'clinical')}
						>
							임상 기준·수식 검증
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={tab === 'sample'}
							class="seg-option"
							onclick={() => (tab = 'sample')}
						>
							샘플 영상 가이드
						</button>
					</div>
					<button type="button" class="btn-ghost" onclick={onClose}>닫기</button>
				</div>
			</div>

			{#if tab === 'clinical'}
				<div class="flex flex-col gap-4 text-body" style="color: var(--ink-primary);">
					<div>
						<h3 class="text-body font-semibold m-0 mb-1.5">1. Rancho Los Amigos 8단계 보행 주기</h3>
						<div class="overflow-x-auto rounded-lg border" style="border-color: var(--border-hairline);">
							<table class="w-full text-left border-collapse text-sm-ui tabular-nums">
								<thead>
									<tr style="background: var(--bg-subtle); color: var(--ink-muted);" class="border-b">
										<th class="py-1.5 px-3 font-semibold">약어</th>
										<th class="py-1.5 px-3 font-semibold">명칭</th>
										<th class="py-1.5 px-3 font-semibold">기능 과제</th>
										<th class="py-1.5 px-3 font-semibold text-right">구간 (% GC)</th>
									</tr>
								</thead>
								<tbody>
									{#each RANCHO_PHASES as ph}
										<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline);">
											<td class="py-1.5 px-3 font-semibold">{ph.id}</td>
											<td class="py-1.5 px-3">{ph.nameKo} ({ph.nameEn})</td>
											<td class="py-1.5 px-3" style="color: var(--ink-muted);">{ph.taskKo}</td>
											<td class="py-1.5 px-3 text-right">{ph.startPct}–{ph.endPct}%</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</div>

					<div class="pt-3 border-t flex flex-col gap-1.5 text-sm-ui" style="border-color: var(--border-hairline); color: var(--ink-muted);">
						<h3 class="text-body font-semibold m-0 mb-1" style="color: var(--ink-primary);">2. 계단 오르기 5단계 (McFadyen & Winter 1988)</h3>
						<div class="overflow-x-auto rounded-lg border" style="border-color: var(--border-hairline);">
							<table class="w-full text-left border-collapse text-sm-ui tabular-nums">
								<thead>
									<tr style="background: var(--bg-subtle); color: var(--ink-muted);" class="border-b">
										<th class="py-1.5 px-3 font-semibold">약어</th>
										<th class="py-1.5 px-3 font-semibold">명칭</th>
										<th class="py-1.5 px-3 font-semibold">기능 과제</th>
										<th class="py-1.5 px-3 font-semibold text-right">구간 (% GC)</th>
									</tr>
								</thead>
								<tbody>
									{#each STAIR_ASCENT_PHASES as ph}
										<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline); color: var(--ink-primary);">
											<td class="py-1.5 px-3 font-semibold">{ph.id}</td>
											<td class="py-1.5 px-3">{ph.nameKo} ({ph.nameEn})</td>
											<td class="py-1.5 px-3" style="color: var(--ink-muted);">{ph.taskKo}</td>
											<td class="py-1.5 px-3 text-right">{ph.startPct}–{ph.endPct}%</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</div>

					<div class="pt-3 border-t flex flex-col gap-1.5 text-sm-ui" style="border-color: var(--border-hairline); color: var(--ink-muted);">
						<h3 class="text-body font-semibold m-0 mb-1" style="color: var(--ink-primary);">3. 생체역학 계산식 및 부호 규약</h3>
						<p class="m-0"><strong style="color: var(--ink-primary);">시상면 관절 부호 (ISB/Winter 규약):</strong> 고관절·무릎 굴곡(+), 신전(−), 발목 배측굴곡(+), 저측굴곡(−), 체간 전방 숙임(+).</p>
						<p class="m-0"><strong style="color: var(--ink-primary);">이벤트 검출 (Zeni + 지면 이지 하이브리드):</strong> Initial Contact(HS)는 골반 기준 뒤꿈치 전방 최대점, Toe-Off(TO)는 적응형 지면 이지 전환점(심한 발 끌림 시 후반부 전후 최저점 폴백).</p>
						<p class="m-0"><strong style="color: var(--ink-primary);">최소 발끝 여유고 (MTC):</strong> 유각기 25–78%(중간 유각기) 구간에서 발끝 높이의 극소값 평균(cm). 정상 성인 약 1.2–2.0 cm.</p>
						<p class="m-0"><strong style="color: var(--ink-primary);">대칭성 지수 (Robinson SI):</strong> |L − R| / (0.5 × (|L| + |R|)) × 100 (%). 정상 성인 &lt; 5%.</p>
						<p class="m-0"><strong style="color: var(--ink-primary);">신호 필터링:</strong> 2차 제로-위상 Butterworth 저역통과 필터(`filtfilt`, 기본 5.5 Hz).</p>
					</div>

					<div class="pt-3 border-t text-sm-ui" style="border-color: var(--border-hairline); color: var(--ink-muted);">
						<h3 class="text-body font-semibold m-0 mb-1" style="color: var(--ink-primary);">4. 참고 문헌</h3>
						<ul class="m-0 pl-5 flex flex-col gap-0.5">
							<li>Perry J, Burnfield JM. <em>Gait Analysis: Normal and Pathological Function</em> (2nd ed., 2010).</li>
							<li>Winter DA. <em>Biomechanics and Motor Control of Human Movement</em> (4th ed., 2009, Table 4.1).</li>
							<li>Lay AN, Hass CJ, Gregor RJ (2006) &amp; McIntosh AS, et al. (2006). Uphill/incline walking biomechanics (<em>J Biomech</em>).</li>
							<li>McFadyen BJ, Winter DA (1988) &amp; Riener R, et al. (2002). Stair ascent 5-phase kinematics (<em>J Biomech</em> / <em>Gait &amp; Posture</em>).</li>
							<li>Zeni JA, Richards JG, Higginson JS (2008). Kinematic gait event detection (<em>Gait &amp; Posture</em>).</li>
						</ul>
					</div>
				</div>
			{:else}
				<div class="flex flex-col gap-5 text-body" style="color: var(--ink-primary);">
					<div>
						<h3 class="text-body font-semibold m-0 mb-1.5">1. 영상 촬영 권장 조건</h3>
						<ul class="m-0 pl-5 flex flex-col gap-1 text-body" style="color: var(--ink-muted);">
							<li>측면(Sagittal) 고정 카메라로 머리부터 발끝(신발)까지 전신이 들어오게 촬영합니다.</li>
							<li>최소 30fps 이상, 5~15초 길이로 4~6걸음 이상 포함되면 0–100% 주기 곡선이 안정화됩니다.</li>
							<li>정면(Frontal) 촬영 시 골반 기울기(Trendelenburg)·상체 흔들림·보간 폭 지표가 함께 표시됩니다.</li>
							<li>상단 입력란에 대상자 신장(cm)을 맞추면 속도(m/s)·보폭(cm)·MTC(cm)가 보정됩니다.</li>
						</ul>
					</div>

					<div class="pt-4 border-t" style="border-color: var(--border-hairline);">
						<h3 class="text-body font-semibold m-0 mb-2">2. 보행 장애 공개 데이터셋</h3>
						<div class="flex flex-col gap-3">
							<div class="flex flex-col gap-0.5">
								<a
									href="https://github.com/Rahmyyy/GAVD"
									target="_blank"
									rel="noopener noreferrer"
									class="font-semibold underline underline-offset-4"
									style="color: var(--accent-primary);"
								>
									GAVD (Gait Abnormality in Video Dataset)
								</a>
								<p class="m-0 text-sm-ui" style="color: var(--ink-muted);">
									실제 임상·일상 환경의 파킨슨, 뇌졸중(편마비), 뇌성마비 등 RGB 보행 영상 URL 및 임상 라벨 모음.
								</p>
							</div>

							<div class="flex flex-col gap-0.5">
								<a
									href="http://www.img.lx.it.pt/GAIT-IT/"
									target="_blank"
									rel="noopener noreferrer"
									class="font-semibold underline underline-offset-4"
									style="color: var(--accent-primary);"
								>
									GAIT-IT Dataset
								</a>
								<p class="m-0 text-sm-ui" style="color: var(--ink-muted);">
									정상·파킨슨·편마비·가위보행·계족보행을 스튜디오 배경에서 중증도별로 촬영한 828개 측면 시퀀스.
								</p>
							</div>
						</div>
					</div>

					<div class="pt-4 border-t" style="border-color: var(--border-hairline);">
						<h3 class="text-body font-semibold m-0 mb-1.5">3. 프로젝트 내 GAVD 목록 조회 스크립트</h3>
						<pre
							class="m-0 p-3 rounded-lg text-sm-ui whitespace-pre-wrap break-all"
							style="background: var(--bg-subtle); border: 1px solid var(--border-hairline); color: var(--ink-primary);"
						><code>bun run scripts/fetch_gavd_index.ts --pattern parkinsons --limit 10</code></pre>
					</div>
				</div>
			{/if}
		</div>
	</div>
{/if}
