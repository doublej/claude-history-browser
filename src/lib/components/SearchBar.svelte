<script lang="ts">
	import { store } from '$lib/stores.svelte';

	let searchInput = $state('');
	let debounceTimer: ReturnType<typeof setTimeout>;
	let inputRef: HTMLInputElement;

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
		inputRef?.focus();
	}
</script>

<div class="relative flex items-center w-96">
	<div class="absolute left-4 text-muted-foreground pointer-events-none">
		<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
		</svg>
	</div>
	<input
		bind:this={inputRef}
		type="text"
		class="w-full h-11 pl-11 pr-11 text-sm bg-muted/50 border border-transparent rounded-2xl placeholder:text-muted-foreground/70 focus:outline-none focus:bg-muted focus:border-primary/20 focus:ring-2 focus:ring-primary/10 transition-all"
		placeholder="Search conversations..."
		value={searchInput}
		oninput={handleInput}
	/>
	{#if searchInput}
		<button
			class="absolute right-4 text-muted-foreground hover:text-foreground transition-colors"
			aria-label="Clear search"
			onclick={clearSearch}
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M18 6 6 18"/><path d="m6 6 12 12"/>
			</svg>
		</button>
	{:else if store.isSearching}
		<div class="absolute right-4 w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
	{/if}
</div>
