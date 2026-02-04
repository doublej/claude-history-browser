<script lang="ts">
	import { onMount } from 'svelte';
	import type { SessionTokenStats, ProjectTokenStats } from '$lib/types';

	interface Props {
		sessionStats?: SessionTokenStats | null;
		projectStats?: ProjectTokenStats | null;
		globalStats?: boolean;
	}

	let { sessionStats, projectStats, globalStats = false }: Props = $props();

	let loading = $state(false);

	onMount(async () => {
		if (!globalStats && !projectStats) {
			loading = false;
		}
	});

	function formatNumber(num: number): string {
		if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
		if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
		return num.toLocaleString();
	}

	let totalStats = $derived(
		projectStats
			? {
					total_tokens: projectStats.total_tokens,
					total_input_tokens: projectStats.total_input_tokens,
					total_output_tokens: projectStats.total_output_tokens,
					total_cache_creation_tokens: projectStats.total_cache_creation_tokens,
					total_cache_read_tokens: projectStats.total_cache_read_tokens,
					message_count: projectStats.message_count,
					session_count: projectStats.session_count
			  }
			: null
	);
</script>

{#if loading}
	<div class="flex flex-col items-center justify-center gap-2 p-8">
		<div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
		<div class="text-sm text-muted-foreground">Loading token stats...</div>
	</div>
{:else if !sessionStats && !projectStats}
	<div class="flex flex-col items-center justify-center p-8 rounded-xl border border-border/50 bg-card/30">
		<p class="text-sm font-medium text-foreground mb-1">No token data</p>
		<p class="text-xs text-muted-foreground">Select a conversation or project to view stats</p>
	</div>
{:else}
	<div class="space-y-6">
		{#if sessionStats}
			<div class="rounded-xl border border-border/50 bg-card/80 p-4">
				<h3 class="text-sm font-medium text-foreground/80 mb-3">Current Session</h3>
				<div class="grid grid-cols-3 gap-3">
					<div class="text-center p-3 rounded-lg bg-muted/30">
						<div class="font-mono text-lg font-bold text-purple-500">{formatNumber(sessionStats.total_tokens)}</div>
						<div class="text-[10px] text-muted-foreground uppercase">Total Tokens</div>
					</div>
					<div class="text-center p-3 rounded-lg bg-muted/30">
						<div class="font-mono text-lg font-bold text-green-500">{formatNumber(sessionStats.total_input_tokens)}</div>
						<div class="text-[10px] text-muted-foreground uppercase">Input</div>
					</div>
					<div class="text-center p-3 rounded-lg bg-muted/30">
						<div class="font-mono text-lg font-bold text-blue-500">{formatNumber(sessionStats.total_output_tokens)}</div>
						<div class="text-[10px] text-muted-foreground uppercase">Output</div>
					</div>
				</div>
			</div>
		{/if}

		{#if totalStats}
			<div class="rounded-xl border border-border/50 bg-card/80 p-4">
				<h3 class="text-sm font-medium text-foreground/80 mb-3">
					{projectStats ? 'Project Stats' : 'Total Stats'}
					{#if projectStats}
						<span class="text-muted-foreground">({totalStats.session_count} sessions)</span>
					{/if}
				</h3>
				<div class="grid grid-cols-2 md:grid-cols-5 gap-3">
					<div class="text-center p-3 rounded-lg bg-muted/30">
						<div class="font-mono text-lg font-bold text-purple-500">{formatNumber(totalStats.total_tokens)}</div>
						<div class="text-[10px] text-muted-foreground uppercase">Total Tokens</div>
					</div>
					<div class="text-center p-3 rounded-lg bg-muted/30">
						<div class="font-mono text-lg font-bold text-green-500">{formatNumber(totalStats.total_input_tokens)}</div>
						<div class="text-[10px] text-muted-foreground uppercase">Input</div>
					</div>
					<div class="text-center p-3 rounded-lg bg-muted/30">
						<div class="font-mono text-lg font-bold text-blue-500">{formatNumber(totalStats.total_output_tokens)}</div>
						<div class="text-[10px] text-muted-foreground uppercase">Output</div>
					</div>
					<div class="text-center p-3 rounded-lg bg-muted/30">
						<div class="font-mono text-lg font-bold text-amber-500">
							{formatNumber(totalStats.total_cache_creation_tokens)}
						</div>
						<div class="text-[10px] text-muted-foreground uppercase">Cache Write</div>
					</div>
					<div class="text-center p-3 rounded-lg bg-muted/30">
						<div class="font-mono text-lg font-bold text-orange-500">
							{formatNumber(totalStats.total_cache_read_tokens)}
						</div>
						<div class="text-[10px] text-muted-foreground uppercase">Cache Read</div>
					</div>
				</div>
				{#if totalStats.message_count > 0}
					<div class="mt-3 pt-3 border-t border-border/50 text-center">
						<span class="text-sm text-muted-foreground">
							<span class="font-mono font-semibold text-foreground">{totalStats.message_count}</span> messages
						</span>
					</div>
				{/if}
			</div>
		{/if}

		{#if projectStats && projectStats.sessions.length > 0}
			<div class="rounded-xl border border-border/50 bg-card/80 p-4">
				<h3 class="text-sm font-medium text-foreground/80 mb-3">Recent Sessions</h3>
				<div class="space-y-2 max-h-64 overflow-y-auto">
					{#each projectStats.sessions.slice(0, 20) as session}
						<div class="flex items-center justify-between p-2 rounded-lg bg-muted/20 hover:bg-muted/30 transition-colors">
							<div class="flex-1 min-w-0">
								<div class="text-xs font-medium text-foreground truncate">{session.summary || session.session_id}</div>
								<div class="text-[10px] text-muted-foreground">
									{new Date(session.timestamp).toLocaleDateString()}
								</div>
							</div>
							<div class="flex items-center gap-2 ml-2">
								<span class="text-[10px] font-mono text-purple-500">{formatNumber(session.total_tokens)}</span>
								<span class="text-[10px] text-muted-foreground">{session.message_count} msgs</span>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</div>
{/if}
