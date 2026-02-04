<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import type { Project, ConversationSummary, Conversation, ProjectTokenStats, MonthlyStats, WeeklyStats } from '$lib/types';
	import Header from '$lib/components/Header.svelte';
	import TokenStatsViewer from '$lib/components/TokenStatsViewer.svelte';
	import StatsFilterBar from '$lib/components/StatsFilterBar.svelte';

	let project = $state<Project | null>(null);
	let conversations = $state<ConversationSummary[]>([]);
	let selectedConversation = $state<Conversation | null>(null);
	let projectStats = $state<ProjectTokenStats | null>(null);
	let periodStats = $state<(MonthlyStats | WeeklyStats) & { available_periods?: Array<{ value: string; label: string }> } | null>(null);
	let isLoading = $state(true);
	let loadingMessage = $state('Loading project...');
	let isLoadingConversation = $state(false);
	let statsLoading = $state(false);
	let statsLoadingMessage = $state('Loading project stats...');
	let viewMode = $state<'all-time' | 'monthly' | 'weekly'>('all-time');
	let selectedPeriod = $state('');
	let cycleDay = $state(1);
	let availablePeriods = $state<Array<{ value: string; label: string }>>([]);
	let showStats = $state(true);

	const projectId = $derived($page.params.projectId);

	function getStatsLoadingMessage(): string {
		switch (viewMode) {
			case 'weekly': return 'Loading weekly stats...';
			case 'monthly': return 'Loading monthly stats...';
			default: return 'Loading all-time stats...';
		}
	}

	async function loadProject() {
		try {
			const res = await fetch(`/api/projects/${projectId}`);
			if (res.ok) {
				project = await res.json();
			}
		} catch (error) {
			console.error('Error loading project:', error);
		}
	}

	async function loadConversations() {
		try {
			const res = await fetch(`/api/projects/${projectId}/conversations`);
			if (res.ok) {
				conversations = await res.json();
			}
		} catch (error) {
			console.error('Error loading conversations:', error);
		}
	}

	async function loadStats() {
		statsLoading = true;
		statsLoadingMessage = getStatsLoadingMessage();
		try {
			if (viewMode === 'weekly' || viewMode === 'monthly') {
				const params = new URLSearchParams({
					[viewMode]: 'true',
					cycleDay: cycleDay.toString()
				});
				if (selectedPeriod) {
					params.set('period', selectedPeriod);
				}
				const res = await fetch(`/api/projects/${projectId}/stats?${params}`);
				if (res.ok) {
					periodStats = await res.json();
					availablePeriods = periodStats?.available_periods || [];
					if (!selectedPeriod && periodStats?.period) {
						selectedPeriod = periodStats.period;
					}
				}
			} else {
				const res = await fetch(`/api/projects/${projectId}/stats`);
				if (res.ok) {
					projectStats = await res.json();
				}
			}
		} catch (error) {
			console.error('Error loading stats:', error);
		} finally {
			statsLoading = false;
		}
	}

	async function selectConversation(conv: ConversationSummary) {
		isLoadingConversation = true;
		selectedConversation = null;
		try {
			const res = await fetch(`/api/projects/${projectId}/conversations/${conv.id}`);
			if (res.ok) {
				selectedConversation = await res.json();
			}
		} catch (error) {
			console.error('Error loading conversation:', error);
		} finally {
			isLoadingConversation = false;
		}
	}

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

	function formatNumber(num: number): string {
		if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
		if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
		return num.toLocaleString();
	}

	onMount(async () => {
		isLoading = true;
		loadingMessage = 'Loading project details...';
		await loadProject();
		loadingMessage = 'Loading conversation list...';
		await loadConversations();
		loadingMessage = 'Loading project stats...';
		await loadStats();
		isLoading = false;
	});
</script>

<div class="flex flex-col h-full overflow-hidden">
	<Header
		title={project?.name || 'Project'}
		showSearch={false}
		showProjectCount={false}
		badgeText={project ? `${conversations.length} conversations` : undefined}
	>
		<button
			slot="actions"
			onclick={() => showStats = !showStats}
			class="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
			aria-label="Toggle stats panel"
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
			</svg>
		</button>
	</Header>

	<div class="flex flex-1 overflow-hidden">
		<div class="flex-1 flex flex-col overflow-hidden">
			{#if isLoading}
				<div class="flex items-center justify-center h-full">
					<div class="flex flex-col items-center gap-2">
						<div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
						<div class="text-sm text-muted-foreground">{loadingMessage}</div>
					</div>
				</div>
			{:else if !project}
				<div class="flex items-center justify-center h-full">
					<p class="text-muted-foreground">Project not found</p>
				</div>
			{:else}
				<div class="flex-1 overflow-y-auto p-6">
					{#if isLoadingConversation}
						<div class="flex items-center justify-center py-16">
							<div class="flex flex-col items-center gap-2">
								<div class="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
								<div class="text-sm text-muted-foreground">Loading conversation messages...</div>
							</div>
						</div>
					{:else if selectedConversation}
						<div class="max-w-4xl mx-auto">
							<button
								onclick={() => selectedConversation = null}
								class="mb-4 text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
							>
								<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="m15 18-6-6 6-6"/>
								</svg>
								Back to conversations
							</button>
							<div class="space-y-4">
								{#each selectedConversation.summaries as summary}
									<p class="text-lg text-muted-foreground">{summary}</p>
								{/each}
								<div class="prose prose-sm dark:prose-invert max-w-none">
									{#each selectedConversation.messages as message}
										<div class="mb-4 p-4 rounded-lg {message.type === 'user' ? 'bg-muted/30' : 'bg-muted/10'}">
											<div class="flex items-center gap-2 mb-2">
												<span class="text-xs font-medium {message.type === 'user' ? 'text-blue-500' : 'text-green-500'}">
													{message.type}
												</span>
												<span class="text-xs text-muted-foreground">
													{new Date(message.timestamp).toLocaleString()}
												</span>
												{#if message.model}
													<span class="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
														{message.model}
													</span>
												{/if}
											</div>
											<p class="whitespace-pre-wrap">{message.content}</p>
										</div>
									{/each}
								</div>
							</div>
						</div>
					{:else}
						<div class="grid gap-3 max-w-2xl mx-auto">
							{#each conversations as conv}
								<button
									onclick={() => selectConversation(conv)}
									class="text-left p-4 rounded-xl border border-border/50 bg-card/50 hover:bg-card hover:border-border transition-all"
								>
									<div class="flex items-start justify-between gap-4">
										<div class="flex-1 min-w-0">
											<h3 class="font-medium truncate">{conv.summary}</h3>
											<div class="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
												<span>{conv.messageCount} messages</span>
												<span>{new Date(conv.timestamp).toLocaleDateString()}</span>
											</div>
										</div>
										<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground shrink-0">
											<path d="m9 18 6-6-6-6"/>
										</svg>
									</div>
								</button>
							{/each}
							{#if conversations.length === 0}
								<div class="text-center py-12 text-muted-foreground">
									No conversations found in this project
								</div>
							{/if}
						</div>
					{/if}
				</div>
			{/if}
		</div>

		{#if showStats && project}
			<div class="w-80 border-l border-border/50 bg-card/30 overflow-y-auto p-4">
				<div class="space-y-6">
					<div>
						<div class="flex items-center justify-between mb-3">
							<h3 class="text-sm font-medium">Stats</h3>
							<button
								onclick={() => showStats = false}
								aria-label="Close stats panel"
								class="p-1 rounded text-muted-foreground hover:text-foreground"
							>
								<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M18 6 6 18"/><path d="m6 6 12 12"/>
								</svg>
							</button>
						</div>
						<StatsFilterBar
							bind:mode={viewMode}
							bind:selectedPeriod
							bind:cycleDay
							availablePeriods={availablePeriods}
							onModeChange={handleModeChange}
							onPeriodChange={handlePeriodChange}
							onCycleDayChange={handleCycleDayChange}
						/>
						{#if statsLoading}
							<div class="flex items-center gap-2 text-xs text-muted-foreground mt-2">
								<div class="w-3 h-3 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
								<span>{statsLoadingMessage}</span>
							</div>
						{/if}
					</div>

					{#if (viewMode === 'monthly' || viewMode === 'weekly') && periodStats}
						<div class="rounded-xl border border-border/50 bg-card/80 p-4">
							<h4 class="text-xs font-medium text-muted-foreground mb-3">
								{periodStats.period_label || periodStats.period}
							</h4>
							<div class="grid grid-cols-2 gap-3">
								<div class="text-center p-3 rounded-lg bg-muted/30">
									<div class="font-mono text-lg font-bold text-purple-500">{formatNumber(periodStats.total_tokens)}</div>
									<div class="text-[10px] text-muted-foreground uppercase">Total</div>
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
									<div class="text-[10px] text-muted-foreground uppercase">Input</div>
								</div>
							</div>
						</div>
					{:else if projectStats}
						<TokenStatsViewer {projectStats} />
					{/if}
				</div>
			</div>
		{/if}
	</div>
</div>
