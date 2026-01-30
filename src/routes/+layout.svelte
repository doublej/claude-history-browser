<script lang="ts">
	import '../app.css';

	let { children } = $props();
</script>

<svelte:head>
	<title>Claude History</title>
	<meta name="description" content="Browse your Claude conversation history" />
	<link rel="icon" href="/favicon.svg" />
</svelte:head>

<div class="flex flex-col h-screen overflow-hidden">
	{@render children()}
</div>
