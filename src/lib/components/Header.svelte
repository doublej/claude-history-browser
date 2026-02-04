<script lang="ts">
	import { store } from '$lib/stores.svelte';
	import SearchBar from './SearchBar.svelte';

	interface Props {
		title?: string;
		showSearch?: boolean;
		showProjectCount?: boolean;
		badgeText?: string;
	}

	let {
		title = 'Claude History',
		showSearch = true,
		showProjectCount = true,
		badgeText
	}: Props = $props();
</script>

<header class="glass-header sticky top-0 z-40 flex items-center justify-between px-8 h-16 shrink-0 border-b border-border/50">
	<div class="flex items-center gap-4 min-w-0">
		<h1 class="text-lg font-semibold tracking-tight truncate">{title}</h1>
		{#if badgeText}
			<span class="text-xs text-muted-foreground px-2 py-1 rounded-full bg-muted">{badgeText}</span>
		{:else if showProjectCount}
			<span class="text-xs text-muted-foreground px-2 py-1 rounded-full bg-muted">{store.projects.length} projects</span>
		{/if}
	</div>

	{#if showSearch}
		<SearchBar />
	{/if}

	<div class="flex items-center gap-2">
		<slot name="actions" />
		<a
			href="/"
			class="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
			aria-label="Projects home"
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="m3 9 9-7 9 7"/><path d="M9 22V12h6v10"/>
			</svg>
		</a>
		<a
			href="/settings"
			class="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
			aria-label="Settings"
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>
				<circle cx="12" cy="12" r="3"/>
			</svg>
		</a>
		<a
			href="/stats"
			class="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
			aria-label="Statistics"
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
			</svg>
		</a>
		<a
			href="/hourly"
			class="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
			aria-label="Hourly usage"
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>
			</svg>
		</a>
		<a
			href="/attribution"
			class="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
			aria-label="Token attribution"
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M3 3h7v7H3z"/><path d="M14 3h7v7h-7z"/><path d="M14 14h7v7h-7z"/><path d="M3 14h7v7H3z"/>
			</svg>
		</a>
		<button
			onclick={() => document.documentElement.classList.toggle('dark')}
			class="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
			aria-label="Toggle dark mode"
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
			</svg>
		</button>
	</div>
</header>
