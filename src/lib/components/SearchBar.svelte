<script lang="ts">
	import { store } from '$lib/stores.svelte';

	let searchInput = $state('');
	let debounceTimer: ReturnType<typeof setTimeout>;

	function handleInput(e: Event) {
		const target = e.target as HTMLInputElement;
		searchInput = target.value;

		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => {
			store.search(searchInput);
		}, 300);
	}

	function clearSearch() {
		searchInput = '';
		store.clearSearch();
	}
</script>

<div class="relative flex items-center w-80">
	<svg
		class="absolute left-3 text-muted-foreground pointer-events-none"
		xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
	>
		<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
	</svg>
	<input
		type="text"
		class="w-full h-8 pl-9 pr-8 text-xs bg-muted border border-transparent rounded-md placeholder:text-muted-foreground focus:outline-none focus:border-ring focus:ring-1 focus:ring-ring transition-colors"
		placeholder="Search conversations..."
		value={searchInput}
		oninput={handleInput}
	/>
	{#if searchInput}
		<button
			class="absolute right-2 text-muted-foreground hover:text-foreground transition-colors"
			onclick={clearSearch}
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M18 6 6 18"/><path d="m6 6 12 12"/>
			</svg>
		</button>
	{/if}
	{#if store.isSearching}
		<div class="absolute right-2 w-3.5 h-3.5 border-2 border-border border-t-foreground rounded-full animate-spin"></div>
	{/if}
</div>
