<script lang="ts">
	import { store } from '$lib/stores.svelte';
	import type { Project } from '$lib/types';

	let collapsed = $state(false);

	function formatDate(date: Date | string): string {
		const d = new Date(date);
		const now = new Date();
		const diff = now.getTime() - d.getTime();
		const days = Math.floor(diff / (1000 * 60 * 60 * 24));

		if (days === 0) return 'today';
		if (days === 1) return 'yesterday';
		if (days < 7) return `${days}d ago`;
		return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}

	function selectProject(project: Project) {
		store.selectProject(project);
	}

	function getProjectIcon(name: string): string {
		if (name.includes('mcp')) return '&#9889;';
		if (name.includes('web') || name.includes('frontend')) return '&#127760;';
		if (name.includes('python')) return '&#128013;';
		if (name.includes('api')) return '&#128268;';
		if (name.includes('skill')) return '&#127919;';
		return '&#128193;';
	}
</script>

<aside
	class="flex flex-col shrink-0 border-r border-border transition-all duration-200 overflow-hidden"
	class:w-64={!collapsed}
	class:w-12={collapsed}
	style:background="var(--color-sidebar-bg)"
>
	<div class="flex items-center gap-2 px-4 py-3 border-b border-border">
		<button
			class="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
			onclick={() => collapsed = !collapsed}
			aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				{#if collapsed}
					<path d="m9 18 6-6-6-6"/>
				{:else}
					<path d="m15 18-6-6 6-6"/>
				{/if}
			</svg>
		</button>
		{#if !collapsed}
			<span class="text-xs font-medium text-muted-foreground uppercase tracking-wider">Projects</span>
			<span class="ml-auto text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{store.projects.length}</span>
		{/if}
	</div>

	<div class="flex-1 overflow-y-auto py-1">
		{#if store.isLoading && store.projects.length === 0}
			<div class="px-4 py-5 text-xs text-muted-foreground">Loading...</div>
		{:else}
			{#each store.projects as project}
				<button
					class="flex items-center gap-3 w-full px-4 py-2.5 text-left transition-colors hover:bg-muted/60"
					class:active-project={store.selectedProject?.id === project.id}
					onclick={() => selectProject(project)}
				>
					<span class="text-base shrink-0">{@html getProjectIcon(project.name)}</span>
					{#if !collapsed}
						<div class="flex-1 min-w-0">
							<div class="text-xs truncate" class:font-medium={store.selectedProject?.id === project.id}>
								{project.name}
							</div>
							<div class="text-[10px] text-muted-foreground mt-0.5">
								{project.conversationCount} conv &middot; {formatDate(project.lastActivity)}
							</div>
						</div>
					{/if}
				</button>
			{/each}
		{/if}
	</div>

	{#if !collapsed}
		<div class="px-4 py-2.5 border-t border-border">
			<span class="text-[10px] text-muted-foreground">~/.claude/projects/</span>
		</div>
	{/if}
</aside>

<style>
	.active-project {
		background: var(--color-sidebar-active);
		font-weight: 500;
	}
</style>
