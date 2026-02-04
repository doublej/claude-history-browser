<script lang="ts">
	import { onMount } from 'svelte';
	import type { GlobalStatsSummary, MonthlyStats, WeeklyStats } from '$lib/types';
	import { settingsStore } from '$lib/settings.svelte';
	import WeeklyBurnChart from '$lib/components/WeeklyBurnChart.svelte';
	import Header from '$lib/components/Header.svelte';

	let stats = $state<GlobalStatsSummary | null>(null);
	let periodStats = $state<(MonthlyStats | WeeklyStats) & { available_periods?: Array<{ value: string; label: string }> } | null>(null);
	let weeklyHistory = $state<Array<WeeklyStats>>([]);
	let loading = $state(true);
	let loadingMessage = $state('Loading statistics...');
	let viewMode = $state<'all-time' | 'monthly' | 'weekly'>('weekly');
	let selectedPeriod = $state('');
	let cycleDay = $state(settingsStore.weeklyCycleDay);
	let cycleTime = $state(settingsStore.weeklyCycleTime);
	let cycleTimezone = $state(settingsStore.weeklyCycleTimezone);
	let availablePeriods = $state<Array<{ value: string; label: string }>>([]);

	function getLoadingMessage(): string {
		switch (viewMode) {
			case 'weekly': return 'Loading weekly statistics...';
			case 'monthly': return 'Loading monthly statistics...';
			default: return 'Loading global statistics...';
		}
	}

	async function loadStats() {
		loading = true;
		loadingMessage = getLoadingMessage();
		try {
			if (viewMode === 'weekly' || viewMode === 'monthly') {
				const params = new URLSearchParams({
					[viewMode]: 'true',
					cycleDay: cycleDay.toString(),
					cycleTime,
					cycleTimezone
				});
				if (selectedPeriod) {
					params.set('period', selectedPeriod);
				}
				const res = await fetch(`/api/stats?${params}`);
				if (res.ok) {
					periodStats = await res.json();
					availablePeriods = periodStats?.available_periods || [];
					if (!selectedPeriod && periodStats?.period) {
						selectedPeriod = periodStats.period;
					}
				}

				const historyRes = await fetch(`/api/stats?weeklyHistory=true&cycleDay=${cycleDay}&cycleTime=${cycleTime}&cycleTimezone=${cycleTimezone}`);
				if (historyRes.ok) {
					weeklyHistory = await historyRes.json();
				}
			} else {
				const res = await fetch('/api/stats');
				if (res.ok) {
					stats = await res.json();
				}
			}
		} catch (error) {
			console.error('Error fetching stats:', error);
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		loadStats();
	});

	function handleModeChange(mode: 'all-time' | 'monthly' | 'weekly') {
		viewMode = mode;
		selectedPeriod = '';
		loadStats();
	}

	function handlePeriodChange(period: string) {
		selectedPeriod = period;
		loadStats();
	}

	function handleCycleDayChange(day: number) {
		cycleDay = day;
		settingsStore.setWeeklyCycleDay(day);
		selectedPeriod = '';
		loadStats();
	}

	function handleCycleTimeChange(e: Event) {
		const target = e.target as HTMLInputElement;
		cycleTime = target.value;
		settingsStore.setWeeklyCycleTime(target.value);
		loadStats();
	}

	function handleCycleTimezoneChange(e: Event) {
		const target = e.target as HTMLSelectElement;
		cycleTimezone = target.value;
		settingsStore.setWeeklyCycleTimezone(target.value);
		loadStats();
	}

	function formatNumber(num: number): string {
		if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
		if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
		return num.toLocaleString();
	}

	function getViewLabel(): string {
		switch (viewMode) {
			case 'weekly': return 'Weekly Overview';
			case 'monthly': return 'Monthly Overview';
			default: return 'Global Overview';
		}
	}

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
</script>

<div class="flex flex-col h-full overflow-hidden">
	<Header title="Statistics" showSearch={false} showProjectCount={false} />

	<div class="flex-1 overflow-y-auto p-8">
		<div class="max-w-5xl mx-auto space-y-8">
			<div class="flex flex-wrap items-center gap-4 justify-between">
				<div class="flex items-center gap-1 p-1 rounded-lg bg-muted">
					<button
						class="px-4 py-2 text-sm font-medium rounded-md transition-all {viewMode === 'all-time' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
						onclick={() => handleModeChange('all-time')}
					>
						All Time
					</button>
					<button
						class="px-4 py-2 text-sm font-medium rounded-md transition-all {viewMode === 'weekly' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
						onclick={() => handleModeChange('weekly')}
					>
						Weekly
					</button>
					<button
						class="px-4 py-2 text-sm font-medium rounded-md transition-all {viewMode === 'monthly' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
						onclick={() => handleModeChange('monthly')}
					>
						Monthly
					</button>
				</div>

				{#if viewMode === 'weekly' || viewMode === 'monthly'}
					<div class="flex flex-wrap items-center gap-3 text-sm">
						{#if viewMode === 'monthly'}
							<select
								class="px-3 py-1.5 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
								bind:value={selectedPeriod}
								onchange={(e) => handlePeriodChange((e.target as HTMLSelectElement).value)}
							>
								{#each availablePeriods as period}
									<option value={period.value}>{period.label}</option>
								{/each}
							</select>
						{:else}
							<select
								class="px-3 py-1.5 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
								bind:value={selectedPeriod}
								onchange={(e) => handlePeriodChange((e.target as HTMLSelectElement).value)}
							>
								{#each availablePeriods as period}
									<option value={period.value}>{period.label}</option>
								{/each}
							</select>
						{/if}

						<div class="flex items-center gap-2 text-muted-foreground">
							<span class="text-xs">Starts:</span>
							{#if viewMode === 'monthly'}
								<input
									type="number"
									min="1"
									max="28"
									class="w-14 px-2 py-1 text-sm rounded-md border border-border bg-background text-foreground text-center focus:outline-none focus:ring-2 focus:ring-primary"
									bind:value={cycleDay}
									onchange={(e) => handleCycleDayChange(Math.max(1, Math.min(28, parseInt((e.target as HTMLInputElement).value, 10) || 1)))}
								/>
								<span class="text-xs">day</span>
							{:else}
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
									class="px-2 py-1 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary max-w-[150px]"
									value={cycleTimezone}
									onchange={handleCycleTimezoneChange}
								>
									{#each timezones as tz}
										<option value={tz}>{tz.split('/')[1]?.replace('_', ' ') || tz}</option>
									{/each}
								</select>
							{/if}
						</div>
					</div>
				{/if}
			</div>

			{#if loading}
				<div class="flex flex-col items-center justify-center gap-2 p-12">
					<div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
					<div class="text-sm text-muted-foreground">{loadingMessage}</div>
				</div>
			{:else if (viewMode === 'monthly' || viewMode === 'weekly') && periodStats}
				<div class="rounded-xl border border-border/50 bg-card/80 p-6">
					<h3 class="text-base font-semibold mb-4">{periodStats.period_label || periodStats.period}</h3>
					<div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-purple-500">{formatNumber(periodStats.total_tokens)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Total Tokens</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-green-500">{formatNumber(periodStats.input_tokens)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Input</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-blue-500">{formatNumber(periodStats.output_tokens)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Output</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-amber-500">{formatNumber(periodStats.cache_creation_tokens)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Cache Write</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-orange-500">{formatNumber(periodStats.cache_read_tokens)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Cache Read</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-cyan-500">{formatNumber(periodStats.sessions)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Sessions</div>
						</div>
					</div>
				</div>

				{#if viewMode === 'weekly' && weeklyHistory.length > 0}
					<div class="rounded-xl border border-border/50 bg-card/80 p-6">
						<h3 class="text-base font-semibold mb-4">Weekly Burn Comparison</h3>
						<WeeklyBurnChart data={weeklyHistory} />
					</div>
				{/if}
			{:else if !stats}
				<div class="flex flex-col items-center justify-center p-12 rounded-xl border border-border/50 bg-card/30">
					<p class="text-sm font-medium text-foreground mb-1">No stats available</p>
					<p class="text-xs text-muted-foreground">Load a project first</p>
				</div>
			{:else}
				<div class="rounded-xl border border-border/50 bg-card/80 p-6">
					<h3 class="text-base font-semibold mb-4">All Time</h3>
					<div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-purple-500">{stats.total_projects}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Projects</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-blue-500">{formatNumber(stats.total_sessions)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Sessions</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-green-500">{formatNumber(stats.total_messages)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Messages</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-orange-500">{formatNumber(stats.total_tokens)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Total Tokens</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-amber-500">{formatNumber(stats.total_input_tokens)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Input</div>
						</div>
						<div class="text-center p-4 rounded-lg bg-muted/30">
							<div class="font-mono text-2xl font-bold text-cyan-500">{formatNumber(stats.total_output_tokens)}</div>
							<div class="text-xs text-muted-foreground uppercase mt-1">Output</div>
						</div>
					</div>
				</div>

				{#if stats.top_projects.length > 0}
					<div class="rounded-xl border border-border/50 bg-card/80 p-6">
						<h3 class="text-base font-semibold mb-4">Top Projects</h3>
						<div class="space-y-2">
							{#each stats.top_projects as project, index}
								<div class="flex items-center justify-between p-3 rounded-lg bg-muted/20 hover:bg-muted/40 transition-colors">
									<div class="flex items-center gap-3">
										<span class="text-xs font-mono text-muted-foreground w-5">#{index + 1}</span>
										<div class="flex-1 min-w-0">
											<div class="text-sm font-medium text-foreground truncate">{project.project_name}</div>
											<div class="text-xs text-muted-foreground">
												{project.session_count} sessions · {project.message_count} messages
											</div>
										</div>
									</div>
									<span class="text-sm font-mono text-purple-500">{formatNumber(project.total_tokens)}</span>
								</div>
							{/each}
						</div>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</div>
