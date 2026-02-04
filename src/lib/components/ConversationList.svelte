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

		if (minutes < 60) return `${minutes}m`;
		if (hours < 24) return `${hours}h`;
		if (days < 7) return `${days}d`;
		return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}

	function selectConversation(conv: ConversationSummary) {
		store.selectConversation(conv);
	}

	function truncateSummary(summary: string, length = 70): string {
		if (summary.length <= length) return summary;
		return summary.slice(0, length) + '...';
	}

	let displayItems = $derived(
		store.searchQuery.length >= 2 ? store.searchResults : store.conversations
	);

	let showingSearch = $derived(store.searchQuery.length >= 2);
</script>

<div class="flex flex-col shrink-0 w-80 h-full py-4 pr-4">
	<div class="px-5 mb-3">
		{#if showingSearch}
			<div class="flex items-center gap-3">
				<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-primary shrink-0">
					<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
				</svg>
				<span class="text-xs font-medium text-muted-foreground">Search Results</span>
				<span class="ml-auto text-[10px] text-muted-foreground px-2 py-0.5 rounded-full bg-muted">{store.searchResults.length}</span>
			</div>
		{:else if store.selectedProject}
			<div class="flex items-center gap-3">
				<span class="text-xs font-medium text-muted-foreground uppercase tracking-wider">Conversations</span>
				<span class="ml-auto text-[10px] text-muted-foreground px-2 py-0.5 rounded-full bg-muted">{store.conversations.length}</span>
			</div>
		{:else}
			<span class="text-xs text-muted-foreground">Select a project</span>
		{/if}
		{#if store.isSearching}
			<div class="mt-1 text-[10px] text-muted-foreground">
				Searching conversations for "{store.searchQuery}"...
			</div>
		{/if}
	</div>

	<div class="flex-1 overflow-y-auto px-3 space-y-2">
		{#if store.projectsLoading && !store.selectedProject}
			<div class="flex items-center justify-center py-16 text-xs text-muted-foreground text-center">
				Loading projects list...
			</div>
		{:else if store.conversationsLoading}
			<div class="flex flex-col items-center justify-center py-16 gap-2">
				<div class="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
				<div class="text-xs text-muted-foreground">
					Loading conversations{store.selectedProject ? ` for ${store.selectedProject.name}` : ''}...
				</div>
			</div>
		{:else if displayItems.length === 0}
			<div class="flex flex-col items-center justify-center py-16 px-5 text-center">
				{#if showingSearch}
					<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground/40 mb-3">
						<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="m8 8 6 6"/>
					</svg>
					<span class="text-xs text-muted-foreground">No matches found</span>
				{:else if store.selectedProject}
					<span class="text-xs text-muted-foreground">No conversations yet</span>
				{:else}
					<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground/40 mb-3">
						<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>
					</svg>
					<span class="text-xs text-muted-foreground">Select a project to begin</span>
				{/if}
			</div>
		{:else}
			{#each displayItems as conv}
				<button
					class="w-full text-left px-4 py-4 rounded-xl transition-all duration-200 {store.selectedConversation?.id === conv.id ? 'bg-muted shadow-sm' : 'hover:bg-muted/60'}"
					onclick={() => selectConversation(conv)}
				>
					<div class="flex items-center justify-between mb-2">
						<span class="text-xs text-muted-foreground font-medium">{formatRelativeTime(conv.timestamp)}</span>
						<span class="text-xs text-muted-foreground">{conv.messageCount} messages</span>
					</div>
					<div class="text-sm leading-relaxed {store.selectedConversation?.id === conv.id ? 'font-medium' : ''}">
						{truncateSummary(conv.summary)}
					</div>
					{#if 'matchContext' in conv && conv.matchContext}
						<div class="mt-3 px-3 py-2 text-xs bg-primary/5 border-l-2 border-primary/30 text-muted-foreground rounded-r-md">
							{conv.matchContext}
						</div>
					{/if}
				</button>
			{/each}
		{/if}
	</div>
</div>
