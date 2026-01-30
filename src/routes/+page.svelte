<script lang="ts">
	import { onMount } from 'svelte';
	import { store } from '$lib/stores.svelte';
	import ProjectSidebar from '$lib/components/ProjectSidebar.svelte';
	import ConversationList from '$lib/components/ConversationList.svelte';
	import ConversationViewer from '$lib/components/ConversationViewer.svelte';
	import Header from '$lib/components/Header.svelte';

	onMount(() => {
		store.loadProjects();
	});
</script>

<div class="flex flex-col h-full overflow-hidden">
	<Header />
	<div class="flex flex-1 overflow-hidden">
		<ProjectSidebar />
		<ConversationList />
		<ConversationViewer />
	</div>
</div>
