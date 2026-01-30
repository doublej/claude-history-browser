<script lang="ts">
	import { store } from '$lib/stores.svelte';
	import type { ConversationSummary } from '$lib/types';

	function formatRelativeTime(date: Date | string): string {
		const d = new Date(date);
		const now = new Date();
		const diff = now.getTime() - d.getTime();
		const minutes = Math.floor(diff / (1000 * 60));
		const hours = Math.floor(diff / (1000 * 60 * 60));
		const days = Math.floor(diff / (1000 * 60 * 60 * 24));

		if (minutes < 60) return `${minutes}m ago`;
		if (hours < 24) return `${hours}h ago`;
		if (days < 7) return `${days}d ago`;
		return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}

	function selectConversation(conv: ConversationSummary) {
		store.selectConversation(conv);
	}

	function truncateSummary(summary: string, length = 80): string {
		if (summary.length <= length) return summary;
		return summary.slice(0, length) + '...';
	}

	let displayItems = $derived(
		store.searchQuery.length >= 2 ? store.searchResults : store.conversations
	);

	let showingSearch = $derived(store.searchQuery.length >= 2);
</script>

<div class="flex flex-col shrink-0 w-80 border-r border-border bg-background overflow-hidden">
	<div class="flex items-center gap-2 px-4 py-3 border-b border-border">
		{#if showingSearch}
			<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground shrink-0">
				<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
			</svg>
			<span class="text-xs font-medium text-muted-foreground">Search Results</span>
			<span class="ml-auto text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{store.searchResults.length}</span>
		{:else if store.selectedProject}
			<span class="text-xs font-medium truncate">{store.selectedProject.name}</span>
			<span class="ml-auto text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{store.conversations.length}</span>
		{:else}
			<span class="text-xs text-muted-foreground">Select a project</span>
		{/if}
	</div>

	<div class="flex-1 overflow-y-auto">
		{#if store.isLoading}
			<div class="flex items-center justify-center py-12">
				<div class="w-4 h-4 border-2 border-border border-t-foreground rounded-full animate-spin"></div>
			</div>
		{:else if displayItems.length === 0}
			<div class="flex flex-col items-center justify-center py-12 px-4 text-center">
				{#if showingSearch}
					<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground/50 mb-3">
						<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="m8 8 6 6"/>
					</svg>
					<span class="text-xs text-muted-foreground">No matches found</span>
				{:else if store.selectedProject}
					<span class="text-xs text-muted-foreground">No conversations</span>
				{:else}
					<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground/50 mb-3">
						<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>
					</svg>
					<span class="text-xs text-muted-foreground">Select a project from the sidebar</span>
				{/if}
			</div>
		{:else}
			{#each displayItems as conv}
				<button
					class="block w-full px-4 py-3 text-left border-b border-border/50 transition-colors hover:bg-muted/50"
					class:bg-muted={store.selectedConversation?.id === conv.id}
					onclick={() => selectConversation(conv)}
				>
					<div class="flex items-center justify-between mb-1">
						<span class="text-[10px] text-muted-foreground">{formatRelativeTime(conv.timestamp)}</span>
						<span class="text-[10px] text-muted-foreground">{conv.messageCount} msg</span>
					</div>
					<div class="text-xs leading-relaxed" class:font-medium={store.selectedConversation?.id === conv.id}>
						{truncateSummary(conv.summary)}
					</div>
					{#if 'matchContext' in conv && conv.matchContext}
						<div class="mt-1.5 px-2 py-1 text-[10px] bg-amber-50 dark:bg-amber-950/30 border-l-2 border-amber-400 text-muted-foreground rounded-r-sm">
							{conv.matchContext}
						</div>
					{/if}
				</button>
			{/each}
		{/if}
	</div>
</div>
