<script lang="ts">
	import type { Project } from '$lib/types';
	import { cn } from '$lib/utils';

	let { project }: { project: Project } = $props();

	let codeMenuOpen = $state(false);
	let copied = $state(false);

	async function copyPath() {
		await navigator.clipboard.writeText(`cd ${project.path}`);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}

	function openInFinder() {
		window.open(`file://${project.path}`);
	}

	function launchDevServer() {
		if (project.devCommand) {
			const termScript = `
				tell application "Terminal"
					do script "cd ${project.path.replace(/"/g, '\\"')} && ${project.devCommand}"
					activate
				end tell
			`;
			const appleScript = encodeURIComponent(termScript);
			window.open(` applescript://${appleScript}`);
		}
	}

	function openInClaude() {
		const vscodeUrl = `vscode://claude.claude/workfolder.open?windowId=_blank&target=${encodeURIComponent(project.path)}`;
		window.location.href = vscodeUrl;
	}

	function openInCodex() {
		const vscodeUrl = `vscode://opencode-team.opencode/workspace?path=${encodeURIComponent(project.path)}`;
		window.location.href = vscodeUrl;
	}

	function openInOpencode() {
		const vscodeUrl = `vscode://opencode/workspace?path=${encodeURIComponent(project.path)}`;
		window.location.href = vscodeUrl;
	}
</script>

<div class={cn(
	"flex items-center gap-1.5 px-2 py-2",
	"animate-in fade-in slide-in-from-top-2 duration-200"
)}>
	<button
		class="inline-flex items-center justify-center gap-1 h-7 px-2.5 rounded-md text-xs font-medium bg-muted hover:bg-muted/80 text-muted-foreground transition-colors"
		onclick={copyPath}
		title="Copy cd command"
	>
		<span class="opacity-70">cd</span>
	</button>

	<div class="relative">
		<button
			class="inline-flex items-center justify-center gap-1 h-7 px-2.5 rounded-md text-xs font-medium bg-muted hover:bg-muted/80 text-muted-foreground transition-colors"
			onclick={() => codeMenuOpen = !codeMenuOpen}
			title="Open in editor"
		>
			<span class="opacity-70">code</span>
			<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="transition-transform {codeMenuOpen ? 'rotate-180' : ''}">
				<path d="m6 9 6 6 6-6"/>
			</svg>
		</button>

		{#if codeMenuOpen}
			<div class="absolute right-0 top-full mt-1.5 min-w-[120px] rounded-md border bg-popover shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
				<button
					class="w-full text-left px-3 py-1.5 text-xs hover:bg-accent transition-colors"
					onclick={() => { openInClaude(); codeMenuOpen = false; }}
				>
					Claude
				</button>
				<button
					class="w-full text-left px-3 py-1.5 text-xs hover:bg-accent transition-colors"
					onclick={() => { openInCodex(); codeMenuOpen = false; }}
				>
					Codex
				</button>
				<button
					class="w-full text-left px-3 py-1.5 text-xs hover:bg-accent transition-colors"
					onclick={() => { openInOpencode(); codeMenuOpen = false; }}
				>
					OpenCode
				</button>
			</div>
		{/if}
	</div>

	<button
		class="inline-flex items-center justify-center gap-1 h-7 px-2.5 rounded-md text-xs font-medium bg-muted hover:bg-muted/80 text-muted-foreground transition-colors"
		onclick={openInFinder}
		title="Open in Finder"
	>
		<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
			<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-5.586a2 2 0 0 1-1.414-.586L6.586 3.414A2 2 0 0 0 5.172 2H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2z"/>
		</svg>
	</button>

	{#if project.devCommand}
		<button
			class="inline-flex items-center justify-center gap-1 h-7 px-2.5 rounded-md text-xs font-medium bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 transition-colors"
			onclick={launchDevServer}
			title="Launch dev server"
		>
			<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<polygon points="5 3 19 12 5 21 5 3"/>
			</svg>
			<span class="opacity-80">launch</span>
		</button>
	{/if}
</div>

<svelte:window onclick={(e) => { if (codeMenuOpen && !(e.target as HTMLElement).closest('.relative')) codeMenuOpen = false; }} />
