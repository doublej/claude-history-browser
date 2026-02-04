<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import type { GlobalStatsSummary, MonthlyStats, WeeklyStats } from '$lib/types';
	import StatsFilterBar from './StatsFilterBar.svelte';

	interface Props {
		global?: boolean;
	}

	let { global = false }: Props = $props();

	let stats = $state<GlobalStatsSummary | null>(null);
	let periodStats = $state<(MonthlyStats | WeeklyStats) & { available_periods?: Array<{ value: string; label: string }> } | null>(null);
	let loading = $state(true);
	let viewMode = $state<'all-time' | 'monthly' | 'weekly'>('all-time');
	let selectedPeriod = $state('');
	let cycleDay = $state(1);
	let availablePeriods = $state<Array<{ value: string; label: string }>>([]);

	async function loadStats() {
		loading = true;
		try {
			if (viewMode === 'weekly' || viewMode === 'monthly') {
				const params = new URLSearchParams({
					[viewMode]: 'true',
					cycleDay: cycleDay.toString()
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
		loadStats();
	}

	function handlePeriodChange(period: string) {
		selectedPeriod = period;
		loadStats();
	}

	function handleCycleDayChange(day: number) {
		cycleDay = day;
		selectedPeriod = '';
		loadStats();
	}

	function navigateToProject(projectId: string) {
		goto(`/projects/${encodeURIComponent(projectId)}`);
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
</script>

<div class="space-y-6">
	<div class="flex items-center justify-between">
		<h3 class="text-sm font-medium text-foreground/80">
			{getViewLabel()}
		</h3>
		<StatsFilterBar
			bind:mode={viewMode}
			bind:selectedPeriod
			bind:cycleDay
			availablePeriods={availablePeriods}
			onModeChange={handleModeChange}
			onPeriodChange={handlePeriodChange}
			onCycleDayChange={handleCycleDayChange}
		/>
	</div>

	{#if loading}
		<div class="flex flex-col items-center justify-center gap-2 p-8">
			<div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
			<div class="text-sm text-muted-foreground">Loading statistics...</div>
		</div>
	{:else if (viewMode === 'monthly' || viewMode === 'weekly') && periodStats}
		<div class="rounded-xl border border-border/50 bg-card/80 p-4">
			<h4 class="text-xs font-medium text-muted-foreground mb-3">
				{periodStats.period_label || periodStats.period}
			</h4>
			<div class="grid grid-cols-2 md:grid-cols-4 gap-3">
				<div class="text-center p-3 rounded-lg bg-muted/30">
					<div class="font-mono text-lg font-bold text-purple-500">{formatNumber(periodStats.total_tokens)}</div>
					<div class="text-[10px] text-muted-foreground uppercase">Total Tokens</div>
				</div>
				<div class="text-center p-3 rounded-lg bg-muted/30">
					<div class="font-mono text-lg font-bold text-blue-500">{formatNumber(periodStats.sessions)}</div>
					<div class="text-[10px] text-muted-foreground uppercase">Sessions</div>
				</div>
				<div class="text-center p-3 rounded-lg bg-muted/30">
					<div class="font-mono text-lg font-bold text-green-500">{formatNumber(periodStats.messages)}</div>
					<div class="text-[10px] text-muted-foreground uppercase">Messages</div>
				</div>
				<div class="text-center p-3 rounded-lg bg-muted/30">
					<div class="font-mono text-lg font-bold text-amber-500">
						{formatNumber(periodStats.input_tokens)}
					</div>
					<div class="text-[10px] text-muted-foreground uppercase">Input Tokens</div>
				</div>
			</div>
		</div>
	{:else if !stats}
		<div class="flex flex-col items-center justify-center p-8 rounded-xl border border-border/50 bg-card/30">
			<p class="text-sm font-medium text-foreground mb-1">No stats available</p>
			<p class="text-xs text-muted-foreground">Load a project first</p>
		</div>
	{:else}
		<div class="rounded-xl border border-border/50 bg-card/80 p-4">
			<h4 class="text-xs font-medium text-muted-foreground mb-3">All Time</h4>
			<div class="grid grid-cols-2 md:grid-cols-4 gap-3">
				<div class="text-center p-3 rounded-lg bg-muted/30">
					<div class="font-mono text-lg font-bold text-purple-500">{stats.total_projects}</div>
					<div class="text-[10px] text-muted-foreground uppercase">Projects</div>
				</div>
				<div class="text-center p-3 rounded-lg bg-muted/30">
					<div class="font-mono text-lg font-bold text-blue-500">{formatNumber(stats.total_sessions)}</div>
					<div class="text-[10px] text-muted-foreground uppercase">Sessions</div>
				</div>
				<div class="text-center p-3 rounded-lg bg-muted/30">
					<div class="font-mono text-lg font-bold text-green-500">{formatNumber(stats.total_messages)}</div>
					<div class="text-[10px] text-muted-foreground uppercase">Messages</div>
				</div>
				<div class="text-center p-3 rounded-lg bg-muted/30">
					<div class="font-mono text-lg font-bold text-orange-500">
						{formatNumber(stats.total_tokens)}
					</div>
					<div class="text-[10px] text-muted-foreground uppercase">Total Tokens</div>
				</div>
			</div>
		</div>

		{#if stats.top_projects.length > 0}
			<div class="rounded-xl border border-border/50 bg-card/80 p-4">
				<h4 class="text-xs font-medium text-muted-foreground mb-3">Top Projects</h4>
				<div class="space-y-2">
					{#each stats.top_projects as project, index}
						<button
							class="w-full flex items-center justify-between p-2 rounded-lg bg-muted/20 hover:bg-muted/40 transition-colors text-left cursor-pointer"
							onclick={() => navigateToProject(project.project_id)}
						>
							<div class="flex items-center gap-2">
								<span class="text-[10px] font-mono text-muted-foreground w-4">#{index + 1}</span>
								<div class="flex-1 min-w-0">
									<div class="text-xs font-medium text-foreground truncate">{project.project_name}</div>
									<div class="text-[10px] text-muted-foreground">
										{project.session_count} sessions · {project.message_count} messages
									</div>
								</div>
							</div>
							<div class="flex items-center gap-2 ml-2">
								<span class="text-[10px] font-mono text-purple-500">
									{formatNumber(project.total_tokens)}
								</span>
								<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground">
									<path d="M5 12h14M12 5l7 7-7 7"/>
								</svg>
							</div>
						</button>
					{/each}
				</div>
			</div>
		{/if}
	{/if}
</div>
