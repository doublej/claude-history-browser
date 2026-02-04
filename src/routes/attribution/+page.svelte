<script lang="ts">
	import { onMount } from 'svelte';
	import type { Project, TokenAttributionSummary } from '$lib/types';
	import { settingsStore } from '$lib/settings.svelte';
	import Header from '$lib/components/Header.svelte';

	let attribution = $state<TokenAttributionSummary | null>(null);
	let projects = $state<Project[]>([]);
	let loading = $state(true);
	let loadingMessage = $state('Loading token attribution data...');
	let projectsLoading = $state(false);
	let error = $state<string | null>(null);

	let scope = $state<'global' | 'project'>('global');
	let selectedProjectId = $state<string>('');
	let range = $state<'current_week' | 'last_week' | 'all_time'>('current_week');

	let cycleDay = $state(settingsStore.weeklyCycleDay);
	let cycleTime = $state(settingsStore.weeklyCycleTime);
	let cycleTimezone = $state(settingsStore.weeklyCycleTimezone);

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

	async function loadProjects() {
		projectsLoading = true;
		try {
			const res = await fetch('/api/projects');
			if (res.ok) {
				projects = await res.json();
				if (scope === 'project' && !selectedProjectId && projects.length > 0) {
					selectedProjectId = projects[0].id;
				}
			}
		} catch {
			// ignore
		} finally {
			projectsLoading = false;
		}
	}

	async function loadAttribution() {
		loading = true;
		loadingMessage = scope === 'project'
			? 'Loading token attribution for selected project...'
			: 'Loading token attribution for all projects...';
		error = null;
		try {
			const params = new URLSearchParams({
				range,
				cycleDay: cycleDay.toString(),
				cycleTime,
				cycleTimezone
			});
			if (scope === 'project' && selectedProjectId) {
				params.set('projectId', selectedProjectId);
			}
			const res = await fetch(`/api/attribution?${params}`);
			if (!res.ok) {
				throw new Error('Failed to load attribution data');
			}
			attribution = await res.json();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unknown error';
		} finally {
			loading = false;
		}
	}

	function handleScopeChange(next: 'global' | 'project') {
		scope = next;
		if (scope === 'global') {
			selectedProjectId = '';
		} else if (!selectedProjectId && projects.length > 0) {
			selectedProjectId = projects[0].id;
		}
		loadAttribution();
	}

	function handleProjectChange(value: string) {
		selectedProjectId = value;
		loadAttribution();
	}

	function handleRangeChange(value: 'current_week' | 'last_week' | 'all_time') {
		range = value;
		loadAttribution();
	}

	function handleCycleDayChange(day: number) {
		cycleDay = day;
		settingsStore.setWeeklyCycleDay(day);
		loadAttribution();
	}

	function handleCycleTimeChange(e: Event) {
		const target = e.target as HTMLInputElement;
		cycleTime = target.value;
		settingsStore.setWeeklyCycleTime(target.value);
		loadAttribution();
	}

	function handleCycleTimezoneChange(e: Event) {
		const target = e.target as HTMLSelectElement;
		cycleTimezone = target.value;
		settingsStore.setWeeklyCycleTimezone(target.value);
		loadAttribution();
	}

	onMount(() => {
		loadProjects();
		loadAttribution();
	});
</script>

<div class="flex flex-col h-full overflow-hidden">
	<Header title="Token Attribution" showSearch={false} showProjectCount={false} />

	<div class="flex-1 overflow-y-auto p-8">
		<div class="max-w-6xl mx-auto space-y-8">
			<div class="rounded-xl border border-border/50 bg-card/80 p-6 space-y-4">
				<div class="flex flex-wrap items-center gap-4 justify-between">
					<div class="flex items-center gap-1 p-1 rounded-lg bg-muted">
						<button
							class="px-4 py-2 text-sm font-medium rounded-md transition-all {scope === 'global' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
							onclick={() => handleScopeChange('global')}
						>
							Global
						</button>
						<button
							class="px-4 py-2 text-sm font-medium rounded-md transition-all {scope === 'project' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
							onclick={() => handleScopeChange('project')}
						>
							Project
						</button>
					</div>

					<div class="flex flex-wrap items-center gap-3 text-sm">
						<select
							class="px-3 py-1.5 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
							value={range}
							onchange={(e) => handleRangeChange((e.target as HTMLSelectElement).value as typeof range)}
						>
							<option value="current_week">Current week</option>
							<option value="last_week">Last week</option>
							<option value="all_time">All time</option>
						</select>
						{#if scope === 'project'}
							<select
								class="px-3 py-1.5 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary min-w-[200px]"
								value={selectedProjectId}
								onchange={(e) => handleProjectChange((e.target as HTMLSelectElement).value)}
								disabled={projectsLoading}
							>
								{#if projectsLoading && projects.length === 0}
									<option value="" disabled>Loading projects...</option>
								{:else}
									<option value="" disabled>Select project</option>
									{#each projects as project}
										<option value={project.id}>{project.name}</option>
									{/each}
								{/if}
							</select>
						{/if}
					</div>
				</div>

				{#if scope === 'project' && projectsLoading && projects.length === 0}
					<div class="text-xs text-muted-foreground">Loading project list...</div>
				{/if}

				{#if range !== 'all_time'}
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
				{/if}
			</div>

			{#if error}
				<div class="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
					{error}
				</div>
			{:else if loading}
				<div class="text-sm text-muted-foreground">{loadingMessage}</div>
			{:else if attribution}
				<div class="grid gap-4 grid-cols-1 md:grid-cols-5">
					<div class="rounded-xl border border-border/50 bg-card/80 p-4">
						<div class="text-xs text-muted-foreground">Skills</div>
						<div class="text-xl font-semibold font-mono text-purple-500">{formatNumber(attribution.categories.skills.total_tokens)}</div>
					</div>
					<div class="rounded-xl border border-border/50 bg-card/80 p-4">
						<div class="text-xs text-muted-foreground">Agents</div>
						<div class="text-xl font-semibold font-mono text-emerald-500">{formatNumber(attribution.categories.agents.total_tokens)}</div>
					</div>
					<div class="rounded-xl border border-border/50 bg-card/80 p-4">
						<div class="text-xs text-muted-foreground">Commands</div>
						<div class="text-xl font-semibold font-mono text-blue-500">{formatNumber(attribution.categories.commands.total_tokens)}</div>
					</div>
					<div class="rounded-xl border border-border/50 bg-card/80 p-4">
						<div class="text-xs text-muted-foreground">MCPs</div>
						<div class="text-xl font-semibold font-mono text-amber-500">{formatNumber(attribution.categories.mcps.total_tokens)}</div>
					</div>
					<div class="rounded-xl border border-border/50 bg-card/80 p-4">
						<div class="text-xs text-muted-foreground">Other</div>
						<div class="text-xl font-semibold font-mono text-slate-500">{formatNumber(attribution.categories.other.total_tokens)}</div>
					</div>
				</div>

				<div class="grid gap-6 grid-cols-1 md:grid-cols-2">
					<div class="rounded-xl border border-border/50 bg-card/80 p-5">
						<h2 class="text-sm font-semibold mb-3">Top skills</h2>
						{#if attribution.top_skills.length === 0}
							<div class="text-xs text-muted-foreground">No skill usage</div>
						{:else}
							<div class="space-y-2 text-xs">
								{#each attribution.top_skills as item}
									<div class="flex items-center justify-between">
										<span class="text-muted-foreground truncate max-w-[70%]">{item.name}</span>
										<span class="font-mono text-foreground">{formatNumber(item.total_tokens)}</span>
									</div>
								{/each}
							</div>
						{/if}
					</div>

					<div class="rounded-xl border border-border/50 bg-card/80 p-5">
						<h2 class="text-sm font-semibold mb-3">Top MCP tools</h2>
						{#if attribution.top_mcps.length === 0}
							<div class="text-xs text-muted-foreground">No MCP usage</div>
						{:else}
							<div class="space-y-2 text-xs">
								{#each attribution.top_mcps as item}
									<div class="flex items-center justify-between">
										<span class="text-muted-foreground truncate max-w-[70%]">{item.name}</span>
										<span class="font-mono text-foreground">{formatNumber(item.total_tokens)}</span>
									</div>
								{/each}
							</div>
						{/if}
					</div>

					<div class="rounded-xl border border-border/50 bg-card/80 p-5">
						<h2 class="text-sm font-semibold mb-3">Top commands</h2>
						{#if attribution.top_commands.length === 0}
							<div class="text-xs text-muted-foreground">No command usage</div>
						{:else}
							<div class="space-y-2 text-xs">
								{#each attribution.top_commands as item}
									<div class="flex items-center justify-between">
										<span class="text-muted-foreground truncate max-w-[70%]">{item.name}</span>
										<span class="font-mono text-foreground">{formatNumber(item.total_tokens)}</span>
									</div>
								{/each}
							</div>
						{/if}
					</div>

					<div class="rounded-xl border border-border/50 bg-card/80 p-5">
						<h2 class="text-sm font-semibold mb-3">Top agents</h2>
						{#if attribution.top_agents.length === 0}
							<div class="text-xs text-muted-foreground">No agent usage</div>
						{:else}
							<div class="space-y-2 text-xs">
								{#each attribution.top_agents as item}
									<div class="flex items-center justify-between">
										<span class="text-muted-foreground truncate max-w-[70%]">{item.name}</span>
										<span class="font-mono text-foreground">{formatNumber(item.total_tokens)}</span>
									</div>
								{/each}
							</div>
						{/if}
					</div>
				</div>
			{:else}
				<div class="text-sm text-muted-foreground">No attribution data available.</div>
			{/if}
		</div>
	</div>
</div>
