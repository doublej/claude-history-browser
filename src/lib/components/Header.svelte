<script lang="ts">
	import { store } from '$lib/stores.svelte';
	import SearchBar from './SearchBar.svelte';
	import Badge from '$lib/components/ui/badge/badge.svelte';
</script>

<header class="flex items-center justify-between px-6 h-14 border-b border-border shrink-0 bg-background">
	<div class="flex items-center gap-4">
		<h1 class="text-sm font-semibold tracking-tight">Claude History</h1>
		<Badge variant="secondary" class="text-xs font-normal">
			{store.projects.length} projects
		</Badge>
	</div>

	<SearchBar />

	<div class="flex items-center gap-3">
		<button
			onclick={() => document.documentElement.classList.toggle('dark')}
			class="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
			aria-label="Toggle dark mode"
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<circle cx="12" cy="12" r="4"/>
				<path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>
			</svg>
		</button>
	</div>
</header>
