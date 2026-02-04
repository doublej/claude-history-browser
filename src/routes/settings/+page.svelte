<script lang="ts">
	import { settingsStore } from '$lib/settings.svelte';
	import Header from '$lib/components/Header.svelte';

	let monthlyCycleDay = $state(settingsStore.monthlyCycleDay);
	let weeklyCycleDay = $state(settingsStore.weeklyCycleDay);
	let weeklyCycleTime = $state(settingsStore.weeklyCycleTime);
	let weeklyCycleTimezone = $state(settingsStore.weeklyCycleTimezone);

	const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

	const timezones = [
		'UTC',
		'America/New_York',
		'America/Chicago',
		'America/Denver',
		'America/Los_Angeles',
		'America/Toronto',
		'America/Vancouver',
		'Europe/London',
		'Europe/Paris',
		'Europe/Berlin',
		'Asia/Tokyo',
		'Asia/Shanghai',
		'Asia/Singapore',
		'Asia/Bangkok',
		'Asia/Dubai',
		'Australia/Sydney',
		'Pacific/Auckland'
	].sort();

	function handleMonthlyCycleDayChange(e: Event) {
		const target = e.target as HTMLInputElement;
		const day = Math.max(1, Math.min(28, parseInt(target.value, 10) || 1));
		monthlyCycleDay = day;
		settingsStore.setMonthlyCycleDay(day);
	}

	function handleWeeklyCycleDayChange(e: Event) {
		const target = e.target as HTMLSelectElement;
		const day = parseInt(target.value, 10);
		weeklyCycleDay = day;
		settingsStore.setWeeklyCycleDay(day);
	}

	function handleWeeklyCycleTimeChange(e: Event) {
		const target = e.target as HTMLInputElement;
		weeklyCycleTime = target.value;
		settingsStore.setWeeklyCycleTime(target.value);
	}

	function handleWeeklyCycleTimezoneChange(e: Event) {
		const target = e.target as HTMLSelectElement;
		weeklyCycleTimezone = target.value;
		settingsStore.setWeeklyCycleTimezone(target.value);
	}
</script>

<div class="flex flex-col h-full overflow-hidden">
	<Header title="Settings" showSearch={false} showProjectCount={false} />

	<div class="flex-1 overflow-y-auto p-8">
		<div class="max-w-2xl mx-auto space-y-8">
			<div class="rounded-xl border border-border/50 bg-card/80 p-6">
				<h2 class="text-base font-semibold mb-4">Weekly Stats</h2>
				<p class="text-sm text-muted-foreground mb-6">
					Configure how weekly statistics are calculated. This helps track your Claude API usage against weekly limits.
				</p>

				<div class="space-y-6">
					<div class="flex items-center justify-between">
						<div>
							<label for="weekly-cycle-day" class="text-sm font-medium">Weekly Cycle Start</label>
							<p class="text-xs text-muted-foreground mt-1">
								The day of the week when your usage cycle resets
							</p>
						</div>
						<select
							id="weekly-cycle-day"
							value={weeklyCycleDay}
							onchange={handleWeeklyCycleDayChange}
							class="px-3 py-2 text-sm font-medium rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
						>
							{#each dayNames as name, i}
								<option value={i}>{name}</option>
							{/each}
						</select>
					</div>

					<div class="flex items-center justify-between">
						<div>
							<label for="weekly-cycle-time" class="text-sm font-medium">Cycle Start Time</label>
							<p class="text-xs text-muted-foreground mt-1">
								The time of day when the cycle resets
							</p>
						</div>
						<input
							id="weekly-cycle-time"
							type="time"
							value={weeklyCycleTime}
							oninput={handleWeeklyCycleTimeChange}
							class="px-3 py-2 text-sm font-medium rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
						/>
					</div>

					<div class="flex items-center justify-between">
						<div>
							<label for="weekly-cycle-timezone" class="text-sm font-medium">Timezone</label>
							<p class="text-xs text-muted-foreground mt-1">
								The timezone for cycle calculations
							</p>
						</div>
						<select
							id="weekly-cycle-timezone"
							value={weeklyCycleTimezone}
							onchange={handleWeeklyCycleTimezoneChange}
							class="px-3 py-2 text-sm font-medium rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary max-w-[200px]"
						>
							{#each timezones as tz}
								<option value={tz}>{tz}</option>
							{/each}
						</select>
					</div>

					<div class="pt-4 border-t border-border/50">
						<p class="text-xs text-muted-foreground">
							<strong>Example:</strong> If set to Sunday at 09:00 in America/New_York, your weekly stats will cover Sun 9:00 AM - Sat 8:59 AM ET.
						</p>
					</div>
				</div>
			</div>

			<div class="rounded-xl border border-border/50 bg-card/80 p-6">
				<h2 class="text-base font-semibold mb-4">Monthly Stats</h2>
				<p class="text-sm text-muted-foreground mb-6">
					Configure how monthly statistics are calculated. Useful for longer-term capacity planning.
				</p>

				<div class="space-y-4">
					<div class="flex items-center justify-between">
						<div>
							<label for="monthly-cycle-day" class="text-sm font-medium">Monthly Cycle Day</label>
							<p class="text-xs text-muted-foreground mt-1">
								The day of the month when your monthly stats cycle resets (1-28)
							</p>
						</div>
						<input
							id="monthly-cycle-day"
							type="number"
							min="1"
							max="28"
							value={monthlyCycleDay}
							oninput={handleMonthlyCycleDayChange}
							class="w-20 px-3 py-2 text-sm font-medium rounded-md border border-border bg-background text-foreground text-center focus:outline-none focus:ring-2 focus:ring-primary"
						/>
					</div>

					<div class="pt-4 border-t border-border/50">
						<p class="text-xs text-muted-foreground">
							<strong>Example:</strong> If set to day 15, your monthly stats will cover Jan 15 - Feb 14, Feb 15 - Mar 14, etc.
						</p>
					</div>
				</div>
			</div>
		</div>
	</div>
</div>
