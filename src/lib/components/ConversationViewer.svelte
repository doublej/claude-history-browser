<script lang="ts">
	import { store } from '$lib/stores.svelte';
	import type { Message, ToolCall, ToolResult } from '$lib/types';
	import Badge from '$lib/components/ui/badge/badge.svelte';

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

<main class="flex-1 flex flex-col overflow-hidden bg-background">
	{#if store.selectedConversation}
		<div class="px-6 py-3 border-b border-border shrink-0">
			<div class="flex items-center justify-between mb-1">
				<div class="flex items-center gap-2 text-xs">
					<span class="font-medium">{store.selectedProject?.name || 'Unknown'}</span>
					<span class="text-muted-foreground">/</span>
					<span class="text-muted-foreground">{store.selectedConversation.id.slice(0, 8)}</span>
				</div>
				<div class="flex items-center gap-3 text-[10px] text-muted-foreground">
					<span>{store.selectedConversation.messages.length} messages</span>
					{#if store.selectedConversation.cwd}
						<span class="max-w-60 truncate">{store.selectedConversation.cwd}</span>
					{/if}
				</div>
			</div>
			{#if store.selectedConversation.summaries.length > 0}
				<p class="text-xs text-muted-foreground leading-relaxed">
					{store.selectedConversation.summaries[0]}
				</p>
			{/if}
		</div>

		<div class="flex-1 overflow-y-auto px-6 py-4 space-y-3">
			{#each store.selectedConversation.messages as message, i}
				<div
					class="rounded-lg border"
					class:border-user-border={message.type === 'user'}
					class:bg-user-bg={message.type === 'user'}
					class:border-assistant-border={message.type === 'assistant'}
					class:bg-assistant-bg={message.type === 'assistant'}
				>
					<!-- Message header -->
					<div class="flex items-center justify-between px-4 py-2">
						<div class="flex items-center gap-2">
							<span class="text-[10px] font-semibold uppercase tracking-wider"
								class:text-user-border={message.type === 'user'}
								class:text-muted-foreground={message.type === 'assistant'}
							>
								{message.type === 'user' ? 'You' : 'Claude'}
							</span>
							{#if message.model}
								<Badge variant="outline" class="text-[9px] py-0 h-4">
									{getModelBadge(message.model)}
								</Badge>
							{/if}
						</div>
						<div class="flex items-center gap-3 text-[10px] text-muted-foreground">
							<span>{formatTimestamp(message.timestamp)}</span>
							{#if message.tokenUsage}
								<span class="tabular-nums">
									{message.tokenUsage.input}in / {message.tokenUsage.output}out
								</span>
							{/if}
						</div>
					</div>

					<!-- Message content -->
					{#if message.content}
						<div class="px-4 pb-3 text-[13px] leading-relaxed break-words message-content">
							{@html formatContent(message.content)}
						</div>
					{/if}

					<!-- Collapsible tool activity -->
					{#if hasToolActivity(message)}
						<div class="border-t" class:border-user-border={message.type === 'user'} class:border-assistant-border={message.type === 'assistant'}>
							<button
								class="flex items-center gap-2 w-full px-4 py-2 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
								onclick={() => toggleTools(i)}
							>
								<svg
									xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
									class="transition-transform duration-150"
									class:rotate-90={expandedTools.has(i)}
								>
									<path d="m9 18 6-6-6-6"/>
								</svg>
								<span>{toolCount(message)} tool {toolCount(message) === 1 ? 'call' : 'calls'}</span>
							</button>

							{#if expandedTools.has(i)}
								<div class="px-4 pb-3 space-y-2">
									{#if message.toolCalls?.length}
										{#each message.toolCalls as tool}
											<div class="rounded-md border border-tool-border bg-tool-bg">
												<div class="flex items-center gap-2 px-3 py-1.5 border-b border-tool-border">
													<span class="text-[10px] font-semibold text-tool-border">{tool.name}</span>
													<span class="ml-auto text-[9px] text-muted-foreground">{tool.id.slice(-8)}</span>
												</div>
												{#if Object.keys(tool.input).length > 0}
													<pre class="m-0 px-3 py-2 text-[11px] text-muted-foreground bg-transparent border-none whitespace-pre-wrap break-all max-h-60 overflow-y-auto rounded-none">{formatToolInput(tool.input)}</pre>
												{/if}
											</div>
										{/each}
									{/if}

									{#if message.toolResults?.length}
										{#each message.toolResults as result}
											<div
												class="rounded-md border"
												class:border-tool-result-border={!result.isError}
												class:bg-tool-result-bg={!result.isError}
												class:border-error-border={result.isError}
												class:bg-error-bg={result.isError}
											>
												<div class="flex items-center gap-2 px-3 py-1.5 border-b"
													class:border-tool-result-border={!result.isError}
													class:border-error-border={result.isError}
												>
													<span class="text-[10px] font-semibold"
														class:text-tool-result-border={!result.isError}
														class:text-error-border={result.isError}
													>
														{result.isError ? 'Error' : 'Result'}
													</span>
													<span class="ml-auto text-[9px] text-muted-foreground">{result.toolUseId.slice(-8)}</span>
												</div>
												{#if result.content}
													<pre class="m-0 px-3 py-2 text-[11px] text-muted-foreground bg-transparent border-none whitespace-pre-wrap break-all max-h-60 overflow-y-auto rounded-none">{result.content}</pre>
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

			<div class="flex items-center gap-4 pt-6 pb-4">
				<div class="flex-1 h-px bg-border"></div>
				<span class="text-[10px] text-muted-foreground">End of session</span>
				<div class="flex-1 h-px bg-border"></div>
			</div>
		</div>
	{:else}
		<div class="flex-1 flex items-center justify-center">
			<div class="text-center max-w-sm">
				<h2 class="text-lg font-semibold mb-2">Claude History</h2>
				<p class="text-xs text-muted-foreground leading-relaxed mb-6">
					Select a project and conversation to view the full message thread.
				</p>
				<div class="space-y-2 text-xs text-muted-foreground text-left mx-auto w-fit">
					<div class="flex items-center gap-3">
						<span class="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium">1</span>
						<span>Pick a project from the sidebar</span>
					</div>
					<div class="flex items-center gap-3">
						<span class="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium">2</span>
						<span>Select a conversation to view</span>
					</div>
					<div class="flex items-center gap-3">
						<span class="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium">3</span>
						<span>Use search for global lookup</span>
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
