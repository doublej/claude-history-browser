<script lang="ts">
	import { onMount } from 'svelte';
	import type { HourlyUsageSummary } from '$lib/types';
	import { settingsStore } from '$lib/settings.svelte';
	import HourlyUsageChart from '$lib/components/HourlyUsageChart.svelte';
	import Header from '$lib/components/Header.svelte';

	let data = $state<HourlyUsageSummary | null>(null);
	let loading = $state(true);
	let loadingMessage = $state('Loading hourly usage data...');
	let error = $state<string | null>(null);

	let cycleDay = $state(settingsStore.weeklyCycleDay);
	let cycleTime = $state(settingsStore.weeklyCycleTime);
	let cycleTimezone = $state(settingsStore.weeklyCycleTimezone);

	let limit = $state<number | null>(null);
	let scope = $state<'non-sonnet' | 'all' | 'both'>('both');

	const smoothingWindow = 6;

	let labels = $state<string[]>([]);
	let nonSonnetSeries = $state<number[]>([]);
	let allSeries = $state<number[]>([]);
	let targetSeries = $state<Array<number | null>>([]);

	let usedTokens = $state(0);
	let remainingTokens = $state(0);
	let targetPerHour = $state(0);

	const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const timezones = [
		'UTC',
		'America/New_York',
		'America/Chicago',
		'America/Denver',
		'America/Los_Angeles',
		'America/Toronto',
		'America/Vancouver',
		'Europe/London',
		'Europe/Paris',
		'Europe/Berlin',
		'Asia/Tokyo',
		'Asia/Shanghai',
		'Asia/Singapore',
		'Asia/Bangkok',
		'Asia/Dubai',
		'Australia/Sydney',
		'Pacific/Auckland'
	].sort();

	function formatNumber(num: number): string {
		if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
		if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
		return num.toLocaleString();
	}

	function movingAverage(values: number[], windowSize: number): number[] {
		if (windowSize <= 1) return values.slice();
		return values.map((_, index) => {
			const start = Math.max(0, index - windowSize + 1);
			const slice = values.slice(start, index + 1);
			const sum = slice.reduce((acc, val) => acc + val, 0);
			return sum / slice.length;
		});
	}

	async function loadHourly() {
		loading = true;
		loadingMessage = 'Loading hourly usage data...';
		error = null;
		try {
			const params = new URLSearchParams({
				cycleDay: cycleDay.toString(),
				cycleTime,
				cycleTimezone
			});
			const res = await fetch(`/api/hourly?${params}`);
			if (!res.ok) {
				throw new Error('Failed to load hourly usage');
			}
			const payload: HourlyUsageSummary = await res.json();
			data = payload;
			if (limit === null && payload.inferred_limit_non_sonnet) {
				limit = payload.inferred_limit_non_sonnet;
			}
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unknown error';
		} finally {
			loading = false;
		}
	}

	function handleCycleDayChange(day: number) {
		cycleDay = day;
		settingsStore.setWeeklyCycleDay(day);
		loadHourly();
	}

	function handleCycleTimeChange(e: Event) {
		const target = e.target as HTMLInputElement;
		cycleTime = target.value;
		settingsStore.setWeeklyCycleTime(target.value);
		loadHourly();
	}

	function handleCycleTimezoneChange(e: Event) {
		const target = e.target as HTMLSelectElement;
		cycleTimezone = target.value;
		settingsStore.setWeeklyCycleTimezone(target.value);
		loadHourly();
	}

	function handleLimitInput(e: Event) {
		const target = e.target as HTMLInputElement;
		const raw = target.value.trim();
		if (!raw) {
			limit = null;
			return;
		}
		const parsed = parseInt(raw, 10);
		limit = Number.isFinite(parsed) ? Math.max(0, parsed) : null;
	}

	function useInferredLimit() {
		if (data?.inferred_limit_non_sonnet) {
			limit = data.inferred_limit_non_sonnet;
		}
	}

	onMount(() => {
		loadHourly();
	});

	$effect(() => {
		if (!data) return;
		const hours = data.hours;
		labels = hours.map((h) => h.label);

		const nonSonnetRaw = hours.map((h) => h.non_sonnet_tokens);
		const allRaw = hours.map((h) => h.all_tokens);

		nonSonnetSeries = movingAverage(nonSonnetRaw, smoothingWindow);
		allSeries = movingAverage(allRaw, smoothingWindow);

		const limitValue = limit ?? 0;
		const now = Date.now();
		let currentIndex = -1;
		for (let i = 0; i < hours.length; i++) {
			if (new Date(hours[i].hour_start).getTime() <= now) {
				currentIndex = i;
			} else {
				break;
			}
		}

		const targetScope = scope === 'all' ? 'all' : 'non-sonnet';
		const used = targetScope === 'all' ? data.totals.all_tokens : data.totals.non_sonnet_tokens;
		const remaining = Math.max(0, limitValue - used);
		const startIndex = Math.max(0, currentIndex);
		const remainingHours = Math.max(1, hours.length - startIndex);
		const perHour = remaining / remainingHours;

		usedTokens = used;
		remainingTokens = remaining;
		targetPerHour = perHour;

		if (limitValue > 0) {
			targetSeries = hours.map((_, idx) => (idx >= startIndex ? perHour : null));
		} else {
			targetSeries = [];
		}
	});
</script>

<div class="flex flex-col h-full overflow-hidden">
	<Header title="Hourly Usage" showSearch={false} showProjectCount={false} />

	<div class="flex-1 overflow-y-auto p-8">
		<div class="max-w-6xl mx-auto space-y-8">
			<div class="rounded-xl border border-border/50 bg-card/80 p-6 space-y-6">
				<div class="flex flex-wrap items-center gap-4 justify-between">
					<div class="flex items-center gap-1 p-1 rounded-lg bg-muted">
						<button
							class="px-4 py-2 text-sm font-medium rounded-md transition-all {scope === 'non-sonnet' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
							onclick={() => scope = 'non-sonnet'}
						>
							Non-sonnet
						</button>
						<button
							class="px-4 py-2 text-sm font-medium rounded-md transition-all {scope === 'all' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
							onclick={() => scope = 'all'}
						>
							All models
						</button>
						<button
							class="px-4 py-2 text-sm font-medium rounded-md transition-all {scope === 'both' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
							onclick={() => scope = 'both'}
						>
							Both
						</button>
					</div>

					<div class="flex flex-wrap items-center gap-3 text-sm">
						<label class="text-xs text-muted-foreground">Weekly limit</label>
						<input
							type="number"
							min="0"
							value={limit ?? ''}
							oninput={handleLimitInput}
							class="w-36 px-3 py-1.5 text-sm rounded-md border border-border bg-background text-foreground text-right focus:outline-none focus:ring-2 focus:ring-primary"
						/>
						{#if data?.inferred_limit_non_sonnet}
							<button
								class="px-3 py-1.5 text-xs rounded-md border border-border text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors"
								onclick={useInferredLimit}
							>
								Use inferred ({formatNumber(data.inferred_limit_non_sonnet)})
							</button>
						{/if}
						{#if !limit}
							<span class="text-xs text-muted-foreground">Set to show target line</span>
						{/if}
						<span class="text-xs text-muted-foreground">6h moving avg</span>
					</div>
				</div>

				<div class="flex flex-wrap items-center gap-3 text-sm">
					<span class="text-xs text-muted-foreground">Cycle starts</span>
					<select
						class="px-2 py-1 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
						bind:value={cycleDay}
						onchange={(e) => handleCycleDayChange(parseInt((e.target as HTMLSelectElement).value, 10))}
					>
						{#each dayNames as name, i}
							<option value={i}>{name}</option>
						{/each}
					</select>
					<input
						type="time"
						class="px-2 py-1 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
						value={cycleTime}
						oninput={handleCycleTimeChange}
					/>
					<select
						class="px-2 py-1 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary max-w-[160px]"
						value={cycleTimezone}
						onchange={handleCycleTimezoneChange}
					>
						{#each timezones as tz}
							<option value={tz}>{tz.split('/')[1]?.replace('_', ' ') || tz}</option>
						{/each}
					</select>
				</div>
			</div>

			{#if error}
				<div class="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
					{error}
				</div>
			{:else if loading}
				<div class="text-sm text-muted-foreground">{loadingMessage}</div>
			{:else if data}
				<div class="grid gap-4 grid-cols-1 md:grid-cols-3">
					<div class="rounded-xl border border-border/50 bg-card/80 p-4">
						<div class="text-xs text-muted-foreground">Used so far</div>
						<div class="text-2xl font-semibold font-mono text-purple-500">{formatNumber(usedTokens)}</div>
						<div class="text-xs text-muted-foreground mt-1">
							{scope === 'all' ? 'All models' : 'Non-sonnet'} in current week
						</div>
					</div>
					<div class="rounded-xl border border-border/50 bg-card/80 p-4">
						<div class="text-xs text-muted-foreground">Remaining</div>
						<div class="text-2xl font-semibold font-mono text-emerald-500">{formatNumber(remainingTokens)}</div>
						<div class="text-xs text-muted-foreground mt-1">Based on weekly limit</div>
					</div>
					<div class="rounded-xl border border-border/50 bg-card/80 p-4">
						<div class="text-xs text-muted-foreground">Target per hour</div>
						<div class="text-2xl font-semibold font-mono text-sky-500">{formatNumber(Math.round(targetPerHour))}</div>
						<div class="text-xs text-muted-foreground mt-1">From now to week end</div>
					</div>
				</div>

				<div class="rounded-xl border border-border/50 bg-card/80 p-6">
					<HourlyUsageChart
						{labels}
						nonSonnet={nonSonnetSeries}
						allModels={allSeries}
						target={targetSeries}
						showNonSonnet={scope === 'non-sonnet' || scope === 'both'}
						showAll={scope === 'all' || scope === 'both'}
					/>
				</div>
			{:else}
				<div class="text-sm text-muted-foreground">No hourly data available.</div>
			{/if}
		</div>
	</div>
</div>
