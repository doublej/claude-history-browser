<script lang="ts">
	import { store } from '$lib/stores.svelte';
	import type { Message, ToolCall, ToolResult } from '$lib/types';

	let expandedTools = $state<Set<number>>(new Set());

	function toggleTools(index: number) {
		const next = new Set(expandedTools);
		if (next.has(index)) {
			next.delete(index);
		} else {
			next.add(index);
		}
		expandedTools = next;
	}

	function formatTimestamp(date: Date | string): string {
		return new Date(date).toLocaleTimeString('en-US', {
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		});
	}

	function formatContent(content: string): string {
		return content
			.replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
			.replace(/`([^`]+)`/g, '<code>$1</code>')
			.replace(/\n/g, '<br>');
	}

	function getModelBadge(model?: string): string {
		if (!model) return '';
		if (model.includes('opus')) return 'Opus';
		if (model.includes('sonnet')) return 'Sonnet';
		if (model.includes('haiku')) return 'Haiku';
		return model.split('-')[0];
	}

	function formatToolInput(input: Record<string, unknown>): string {
		return Object.entries(input)
			.map(([key, value]) => {
				const valStr = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
				return `${key}: ${valStr}`;
			})
			.join('\n');
	}

	function hasToolActivity(message: Message): boolean {
		return !!(message.toolCalls?.length || message.toolResults?.length);
	}

	function toolCount(message: Message): number {
		return (message.toolCalls?.length || 0) + (message.toolResults?.length || 0);
	}
</script>

<main class="flex-1 flex flex-col h-full overflow-hidden">
	{#if store.conversationLoading}
		<div class="flex-1 flex items-center justify-center">
			<div class="flex flex-col items-center gap-2">
				<div class="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
				<div class="text-sm text-muted-foreground">Loading conversation messages...</div>
			</div>
		</div>
	{:else if store.selectedConversation}
		<div class="px-8 py-6 shrink-0">
			<div class="flex items-center justify-between mb-2">
				<div class="flex items-center gap-3 text-sm">
					<span class="font-medium">{store.selectedProject?.name || 'Unknown'}</span>
					<span class="text-muted-foreground">/</span>
					<span class="text-muted-foreground font-mono text-xs">{store.selectedConversation.id.slice(0, 8)}</span>
				</div>
				<div class="flex items-center gap-4 text-xs text-muted-foreground">
					<span>{store.selectedConversation.messages.length} messages</span>
					{#if store.selectedConversation.cwd}
						<span class="max-w-60 truncate font-mono text-[10px]">{store.selectedConversation.cwd}</span>
					{/if}
				</div>
			</div>
			{#if store.selectedConversation.summaries.length > 0}
				<p class="text-sm text-muted-foreground leading-relaxed max-w-3xl">
					{store.selectedConversation.summaries[0]}
				</p>
			{/if}
		</div>

		<div class="flex-1 overflow-y-auto px-8 pb-8 space-y-4">
			{#each store.selectedConversation.messages as message, i}
				<div
					class="rounded-2xl border {message.type === 'user' ? 'bg-user-bg/50' : 'bg-card shadow-sm'}"
				>
					<div class="flex items-center justify-between px-6 py-4">
						<div class="flex items-center gap-3">
							<span class="text-xs font-semibold uppercase tracking-wider {message.type === 'user' ? 'text-primary' : 'text-muted-foreground'}">
								{message.type === 'user' ? 'You' : 'Claude'}
							</span>
							{#if message.model}
								<span class="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
									{getModelBadge(message.model)}
								</span>
							{/if}
						</div>
						<div class="flex items-center gap-4 text-xs text-muted-foreground">
							<span>{formatTimestamp(message.timestamp)}</span>
							{#if message.tokenUsage}
								<span class="font-mono text-[10px]">
									{message.tokenUsage.input} → {message.tokenUsage.output}
								</span>
							{/if}
						</div>
					</div>

					{#if message.content}
						<div class="px-6 pb-4 text-sm leading-relaxed break-words message-content">
							{@html formatContent(message.content)}
						</div>
					{/if}

					{#if hasToolActivity(message)}
						<div class="border-t border-border/50">
							<button
								class="flex items-center gap-2 w-full px-6 py-3 text-xs text-muted-foreground hover:text-foreground transition-colors"
								onclick={() => toggleTools(i)}
							>
								<svg
									xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
									class="transition-transform duration-200"
									class:rotate-90={expandedTools.has(i)}
								>
									<path d="m9 18 6-6-6-6"/>
								</svg>
								<span>{toolCount(message)} tool {toolCount(message) === 1 ? 'call' : 'calls'}</span>
							</button>

							{#if expandedTools.has(i)}
								<div class="px-6 pb-6 space-y-4">
									{#if message.toolCalls?.length}
										{#each message.toolCalls as tool}
											<div class="rounded-xl bg-muted/50 border border-border/50 overflow-hidden">
												<div class="flex items-center gap-2 px-4 py-3 bg-muted/80">
													<span class="text-xs font-semibold text-primary">{tool.name}</span>
													<span class="ml-auto text-[10px] text-muted-foreground font-mono">{tool.id.slice(-8)}</span>
												</div>
												{#if Object.keys(tool.input).length > 0}
													<pre class="m-0 px-4 py-3 text-xs text-muted-foreground bg-transparent border-none whitespace-pre-wrap break-all max-h-60 overflow-y-auto">{formatToolInput(tool.input)}</pre>
												{/if}
											</div>
										{/each}
									{/if}

									{#if message.toolResults?.length}
										{#each message.toolResults as result}
											<div
												class="rounded-xl overflow-hidden {result.isError ? 'bg-error-bg/50 border border-error-border/30' : 'bg-tool-result-bg/50 border border-tool-result-border/30'}"
											>
												<div class="flex items-center gap-2 px-4 py-3 {result.isError ? 'bg-error-bg' : 'bg-tool-result-bg'}">
													<span class="text-xs font-semibold {result.isError ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400'}">
														{result.isError ? 'Error' : 'Result'}
													</span>
													<span class="ml-auto text-[10px] text-muted-foreground font-mono">{result.toolUseId.slice(-8)}</span>
												</div>
												{#if result.content}
													<pre class="m-0 px-4 py-3 text-xs text-muted-foreground bg-transparent border-none whitespace-pre-wrap break-all max-h-60 overflow-y-auto">{result.content}</pre>
												{/if}
											</div>
										{/each}
									{/if}
								</div>
							{/if}
						</div>
					{/if}
				</div>
			{/each}

			<div class="flex items-center gap-6 pt-8 pb-4">
				<div class="flex-1 h-px bg-gradient-to-r from-transparent via-border to-transparent"></div>
				<span class="text-[10px] text-muted-foreground uppercase tracking-wider">End of session</span>
				<div class="flex-1 h-px bg-gradient-to-r from-transparent via-border to-transparent"></div>
			</div>
		</div>
	{:else}
		<div class="flex-1 flex items-center justify-center">
			<div class="text-center max-w-sm">
				<div class="w-16 h-16 mx-auto mb-6 rounded-2xl bg-muted flex items-center justify-center">
					<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground">
						<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
					</svg>
				</div>
				<h2 class="text-xl font-semibold mb-2">Claude History</h2>
				<p class="text-sm text-muted-foreground leading-relaxed mb-8">
					Select a project and conversation to view your complete message thread.
				</p>
				<div class="space-y-3 text-sm text-muted-foreground text-left mx-auto w-fit">
					<div class="flex items-center gap-3">
						<span class="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-medium">1</span>
						<span>Pick a project from the sidebar</span>
					</div>
					<div class="flex items-center gap-3">
						<span class="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-medium">2</span>
						<span>Select a conversation to view</span>
					</div>
					<div class="flex items-center gap-3">
						<span class="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-medium">3</span>
						<span>Search across all conversations</span>
					</div>
				</div>
			</div>
		</div>
	{/if}
</main>

<style>
	.message-content :global(pre) {
		margin: 0.75rem 0;
		padding: 0.75rem;
		background: var(--color-muted);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		overflow-x: auto;
	}

	.message-content :global(code) {
		background: var(--color-muted);
		padding: 0.1rem 0.3rem;
		font-size: 0.75rem;
		border-radius: var(--radius-sm);
	}

	.message-content :global(pre code) {
		background: transparent;
		padding: 0;
		border-radius: 0;
	}
</style>
