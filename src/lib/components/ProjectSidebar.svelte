<script lang="ts">
	import { store } from '$lib/stores.svelte';
	import type { Project } from '$lib/types';
	import ProjectActions from './ProjectActions.svelte';

	let collapsed = $state(false);

	function formatDate(date: Date | string): string {
		const d = new Date(date);
		const now = new Date();
		const diff = now.getTime() - d.getTime();
		const days = Math.floor(diff / (1000 * 60 * 60 * 24));

		if (days === 0) return 'Today';
		if (days === 1) return 'Yesterday';
		if (days < 7) return `${days} days ago`;
		return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}

	function selectProject(project: Project) {
		store.selectProject(project);
	}

	function getProjectIcon(name: string): string {
		if (name.includes('mcp')) return '⚡';
		if (name.includes('web') || name.includes('frontend')) return '🌐';
		if (name.includes('python')) return '🐍';
		if (name.includes('api')) return '🔍';
		if (name.includes('skill')) return '⭐';
		return '📁';
	}
</script>

<aside
	class="flex flex-col shrink-0 transition-all duration-300 ease-out overflow-hidden h-full py-4 {collapsed ? 'w-16' : 'w-72'}"
>
	<div class="px-4 {collapsed ? 'px-2' : 'px-5'} mb-3">
		<button
			class="w-full p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all"
			onclick={() => collapsed = !collapsed}
			aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="mx-auto transition-transform duration-300 {collapsed ? 'rotate-180' : ''}">
				<path d="m9 18 6-6-6-6"/>
			</svg>
		</button>
	</div>

	{#if !collapsed}
		<div class="px-5 mb-2">
			<span class="text-xs font-medium text-muted-foreground uppercase tracking-wider">Projects</span>
		</div>
	{/if}

	<div class="flex-1 overflow-y-auto px-3 space-y-1">
		{#if store.projectsLoading && store.projects.length === 0}
			<div class="px-4 py-8 text-xs text-muted-foreground text-center">Loading projects list...</div>
		{:else}
			{#each store.projects as project}
				<button
					class="w-full text-left px-4 py-3 rounded-xl transition-all duration-200 relative {store.selectedProject?.id === project.id ? 'bg-muted shadow-sm' : 'hover:bg-muted/60'}"
					onclick={() => selectProject(project)}
				>
					<div class="flex items-center gap-3">
						<span class="text-base shrink-0 opacity-80">{@html getProjectIcon(project.name)}</span>
						{#if !collapsed}
							<div class="flex-1 min-w-0">
								<div class="text-sm truncate {store.selectedProject?.id === project.id ? 'font-medium' : ''}">
									{project.name}
								</div>
								<div class="text-xs text-muted-foreground mt-0.5">
									{project.conversationCount} · {formatDate(project.lastActivity)}
								</div>
							</div>
							{#if store.selectedProject?.id === project.id}
								<ProjectActions {project} />
							{/if}
						{/if}
					</div>
				</button>
			{/each}
		{/if}
	</div>

	{#if !collapsed}
		<div class="px-5 pt-4 mt-2 border-t border-border/50">
			<span class="text-xs text-muted-foreground/70 font-mono">~/.claude/projects/</span>
		</div>
	{/if}
</aside>
