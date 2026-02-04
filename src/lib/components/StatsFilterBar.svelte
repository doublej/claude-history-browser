<script lang="ts">
	interface Props {
		mode: 'all-time' | 'monthly' | 'weekly';
		selectedPeriod?: string;
		availablePeriods?: Array<{ value: string; label: string }>;
		cycleDay?: number;
		onModeChange?: (mode: 'all-time' | 'monthly' | 'weekly') => void;
		onPeriodChange?: (period: string) => void;
		onCycleDayChange?: (day: number) => void;
	}

	let { 
		mode = $bindable('all-time'),
		selectedPeriod = $bindable(''),
		availablePeriods = [],
		cycleDay = $bindable(1),
		onModeChange,
		onPeriodChange,
		onCycleDayChange
	}: Props = $props();

	const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
</script>

<div class="flex flex-wrap items-center gap-3">
	<div class="flex items-center gap-1 p-1 rounded-lg bg-muted">
		<button
			class="px-3 py-1.5 text-xs font-medium rounded-md transition-all {mode === 'all-time' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
			onclick={() => {
				mode = 'all-time';
				onModeChange?.('all-time');
			}}
		>
			All Time
		</button>
		<button
			class="px-3 py-1.5 text-xs font-medium rounded-md transition-all {mode === 'weekly' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
			onclick={() => {
				mode = 'weekly';
				onModeChange?.('weekly');
			}}
		>
			Weekly
		</button>
		<button
			class="px-3 py-1.5 text-xs font-medium rounded-md transition-all {mode === 'monthly' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}"
			onclick={() => {
				mode = 'monthly';
				onModeChange?.('monthly');
			}}
		>
			Monthly
		</button>
	</div>

	{#if mode === 'monthly' || mode === 'weekly'}
		<div class="flex items-center gap-2">
			{#if mode === 'monthly'}
				<select
					class="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
					bind:value={selectedPeriod}
					onchange={(e) => {
						const target = e.target as HTMLSelectElement;
						onPeriodChange?.(target.value);
					}}
				>
					{#each availablePeriods as period}
						<option value={period.value}>{period.label}</option>
					{/each}
				</select>
			{:else}
				<select
					class="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
					bind:value={selectedPeriod}
					onchange={(e) => {
						const target = e.target as HTMLSelectElement;
						onPeriodChange?.(target.value);
					}}
				>
					{#each availablePeriods as period}
						<option value={period.value}>{period.label}</option>
					{/each}
				</select>
			{/if}

			<div class="flex items-center gap-1 text-xs text-muted-foreground">
				<span>{mode === 'monthly' ? 'Cycle day:' : 'Cycle week starts:'}</span>
				{#if mode === 'monthly'}
					<input
						type="number"
						min="1"
						max="28"
						class="w-12 px-2 py-1 text-xs font-medium rounded-md border border-border bg-background text-foreground text-center focus:outline-none focus:ring-2 focus:ring-primary"
						bind:value={cycleDay}
						onchange={(e) => {
							const target = e.target as HTMLInputElement;
							const day = Math.max(1, Math.min(28, parseInt(target.value, 10) || 1));
							cycleDay = day;
							onCycleDayChange?.(day);
						}}
					/>
				{:else}
					<select
						class="px-2 py-1 text-xs font-medium rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
						bind:value={cycleDay}
						onchange={(e) => {
							const target = e.target as HTMLSelectElement;
							const day = parseInt(target.value, 10);
							cycleDay = day;
							onCycleDayChange?.(day);
						}}
					>
						{#each dayNames as name, i}
							<option value={i}>{name}</option>
						{/each}
					</select>
				{/if}
			</div>
		</div>
	{/if}
</div>
