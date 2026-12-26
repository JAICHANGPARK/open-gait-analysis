<script lang="ts">
	import { RANCHO_PHASES, STAIR_ASCENT_PHASES } from '#lib/gait/normative';
	import { getMessages, getPhaseName, getPhaseTask } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import { createFocusTrap, handleRovingKeydown } from '#lib/ui/a11y';

	interface Props {
		open: boolean;
		onClose: () => void;
	}

	let { open, onClose }: Props = $props();
	let tab = $state<'clinical' | 'sample'>('clinical');
	let dialogEl: HTMLDivElement | undefined = $state();
	const t = $derived(getMessages(i18n.locale));

	$effect(() => {
		if (!open || !dialogEl) return;
		return createFocusTrap(dialogEl, onClose);
	});
</script>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
		style="background: rgba(15, 20, 25, 0.55);"
		role="dialog"
		aria-modal="true"
		aria-labelledby="sample-guide-title"
	>
		<button
			type="button"
			tabindex="-1"
			aria-hidden="true"
			class="fixed inset-0 cursor-default border-0 bg-transparent"
			onclick={onClose}
		></button>

		<div
			bind:this={dialogEl}
			tabindex="-1"
			class="relative z-10 w-full max-w-2xl rounded-xl p-4 sm:p-6 max-h-[88dvh] overflow-y-auto flex flex-col gap-4"
			style="background: var(--bg-surface); border: 1px solid var(--border-hairline); box-shadow: 0 20px 50px rgba(15, 20, 25, 0.2);"
		>
			<div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style="border-color: var(--border-hairline);">
				<h2 id="sample-guide-title" class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
					{t.modal.title}
				</h2>
				<div class="flex flex-wrap items-center gap-2">
					<div
						class="seg-group"
						role="tablist"
						tabindex="-1"
						aria-label={t.modal.tabsAria}
						onkeydown={(e) => handleRovingKeydown(e, '[role="tab"]', 'horizontal')}
					>
						<button
							type="button"
							role="tab"
							aria-selected={tab === 'clinical'}
							tabindex={tab === 'clinical' ? 0 : -1}
							class="seg-option"
							onclick={() => (tab = 'clinical')}
						>
							{t.modal.tabClinical}
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={tab === 'sample'}
							tabindex={tab === 'sample' ? 0 : -1}
							class="seg-option"
							onclick={() => (tab = 'sample')}
						>
							{t.modal.tabSample}
						</button>
					</div>
					<button type="button" class="btn-ghost" onclick={onClose}>{t.modal.close}</button>
				</div>
			</div>

			{#if tab === 'clinical'}
				<div class="flex flex-col gap-4 text-body" style="color: var(--ink-primary);">
					<div>
						<h3 class="text-body font-semibold m-0 mb-1.5">{t.modal.secRancho}</h3>
						<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
						<div class="table-scroll-wrap rounded-lg border" tabindex="0" role="region" aria-label={t.modal.secRancho} style="border-color: var(--border-hairline);">
							<table class="w-full min-w-[440px] text-left border-collapse text-sm-ui tabular-nums">
								<thead>
									<tr style="background: var(--bg-subtle); color: var(--ink-muted);" class="border-b">
										<th scope="col" class="py-1.5 px-3 font-semibold">{t.modal.colAbbr}</th>
										<th scope="col" class="py-1.5 px-3 font-semibold">{t.modal.colName}</th>
										<th scope="col" class="py-1.5 px-3 font-semibold">{t.modal.colTask}</th>
										<th scope="col" class="py-1.5 px-3 font-semibold text-right">{t.modal.colSpan}</th>
									</tr>
								</thead>
								<tbody>
									{#each RANCHO_PHASES as ph}
										<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline);">
											<td class="py-1.5 px-3 font-semibold">{ph.id}</td>
											<td class="py-1.5 px-3">{getPhaseName(ph.id, i18n.locale)} ({ph.nameEn})</td>
											<td class="py-1.5 px-3" style="color: var(--ink-muted);">{getPhaseTask(ph.id, i18n.locale)}</td>
											<td class="py-1.5 px-3 text-right">{ph.startPct}–{ph.endPct}%</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</div>

					<div class="pt-3 border-t flex flex-col gap-1.5 text-sm-ui" style="border-color: var(--border-hairline); color: var(--ink-muted);">
						<h3 class="text-body font-semibold m-0 mb-1" style="color: var(--ink-primary);">{t.modal.secStairs}</h3>
						<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
						<div class="table-scroll-wrap rounded-lg border" tabindex="0" role="region" aria-label={t.modal.secStairs} style="border-color: var(--border-hairline);">
							<table class="w-full min-w-[440px] text-left border-collapse text-sm-ui tabular-nums">
								<thead>
									<tr style="background: var(--bg-subtle); color: var(--ink-muted);" class="border-b">
										<th scope="col" class="py-1.5 px-3 font-semibold">{t.modal.colAbbr}</th>
										<th scope="col" class="py-1.5 px-3 font-semibold">{t.modal.colName}</th>
										<th scope="col" class="py-1.5 px-3 font-semibold">{t.modal.colTask}</th>
										<th scope="col" class="py-1.5 px-3 font-semibold text-right">{t.modal.colSpan}</th>
									</tr>
								</thead>
								<tbody>
									{#each STAIR_ASCENT_PHASES as ph}
										<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline); color: var(--ink-primary);">
											<td class="py-1.5 px-3 font-semibold">{ph.id}</td>
											<td class="py-1.5 px-3">{getPhaseName(ph.id, i18n.locale)} ({ph.nameEn})</td>
											<td class="py-1.5 px-3" style="color: var(--ink-muted);">{getPhaseTask(ph.id, i18n.locale)}</td>
											<td class="py-1.5 px-3 text-right">{ph.startPct}–{ph.endPct}%</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</div>

					<div class="pt-3 border-t flex flex-col gap-1.5 text-sm-ui" style="border-color: var(--border-hairline); color: var(--ink-muted);">
						<h3 class="text-body font-semibold m-0 mb-1" style="color: var(--ink-primary);">{t.modal.secFormulas}</h3>
						<p class="m-0"><strong style="color: var(--ink-primary);">{t.modal.formulaSignTitle}</strong> {t.modal.formulaSignBody}</p>
						<p class="m-0"><strong style="color: var(--ink-primary);">{t.modal.formulaEventTitle}</strong> {t.modal.formulaEventBody}</p>
						<p class="m-0"><strong style="color: var(--ink-primary);">{t.modal.formulaMtcTitle}</strong> {t.modal.formulaMtcBody}</p>
						<p class="m-0"><strong style="color: var(--ink-primary);">{t.modal.formulaSiTitle}</strong> {t.modal.formulaSiBody}</p>
						<p class="m-0"><strong style="color: var(--ink-primary);">{t.modal.formulaFilterTitle}</strong> {t.modal.formulaFilterBody}</p>
					</div>

					<div class="pt-3 border-t text-sm-ui" style="border-color: var(--border-hairline); color: var(--ink-muted);">
						<h3 class="text-body font-semibold m-0 mb-1" style="color: var(--ink-primary);">{t.modal.secRefs}</h3>
						<ul class="m-0 pl-5 flex flex-col gap-0.5">
							<li>Perry J, Burnfield JM. <em>Gait Analysis: Normal and Pathological Function</em> (2nd ed., 2010).</li>
							<li>Winter DA. <em>Biomechanics and Motor Control of Human Movement</em> (4th ed., 2009, Table 4.1).</li>
							<li>Bohannon RW, Williams Andrews A (2011) · Hof AL (1996) · DeVita P, Hortobagyi T (2000).</li>
							<li>Lay AN, Hass CJ, Gregor RJ (2006) &amp; McIntosh AS, et al. (2006). Uphill/incline walking biomechanics.</li>
							<li>McFadyen BJ, Winter DA (1988) &amp; Riener R, et al. (2002). Stair ascent 5-phase kinematics.</li>
						</ul>
					</div>
				</div>
			{:else}
				<div class="flex flex-col gap-5 text-body" style="color: var(--ink-primary);">
					<div>
						<h3 class="text-body font-semibold m-0 mb-1.5">{t.modal.sampleSecRec}</h3>
						<ul class="m-0 pl-5 flex flex-col gap-1 text-body" style="color: var(--ink-muted);">
							<li>{t.modal.rec1}</li>
							<li>{t.modal.rec2}</li>
							<li>{t.modal.rec3}</li>
							<li>{t.modal.rec4}</li>
						</ul>
					</div>

					<div class="pt-4 border-t" style="border-color: var(--border-hairline);">
						<h3 class="text-body font-semibold m-0 mb-2">{t.modal.sampleSecData}</h3>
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
									{t.modal.gavdDesc}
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
									{t.modal.gaitItDesc}
								</p>
							</div>
						</div>
					</div>

					<div class="pt-4 border-t" style="border-color: var(--border-hairline);">
						<h3 class="text-body font-semibold m-0 mb-1.5">{t.modal.sampleSecScript}</h3>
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
