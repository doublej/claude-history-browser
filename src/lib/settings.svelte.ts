const SETTINGS_KEY = 'claude-history-settings';

interface UserSettings {
	monthlyCycleDay: number;
	weeklyCycleDay: number;
	weeklyCycleTime: string;
	weeklyCycleTimezone: string;
}

class SettingsStore {
	settings = $state<UserSettings>({
		monthlyCycleDay: 1,
		weeklyCycleDay: 0,
		weeklyCycleTime: '00:00',
		weeklyCycleTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone
	});

	constructor() {
		this.load();
	}

	private load() {
		if (typeof window !== 'undefined') {
			try {
				const stored = localStorage.getItem(SETTINGS_KEY);
				if (stored) {
					const parsed = JSON.parse(stored);
					this.settings = { ...this.settings, ...parsed };
				}
			} catch {
				console.warn('Failed to load settings');
			}
		}
	}

	private save() {
		if (typeof window !== 'undefined') {
			try {
				localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
			} catch {
				console.warn('Failed to save settings');
			}
		}
	}

	get monthlyCycleDay(): number {
		return this.settings.monthlyCycleDay;
	}

	setMonthlyCycleDay(day: number) {
		const validDay = Math.max(1, Math.min(28, Math.round(day) || 1));
		this.settings.monthlyCycleDay = validDay;
		this.save();
	}

	get weeklyCycleDay(): number {
		return this.settings.weeklyCycleDay;
	}

	setWeeklyCycleDay(day: number) {
		const validDay = Math.max(0, Math.min(6, Math.round(day) || 0));
		this.settings.weeklyCycleDay = validDay;
		this.save();
	}

	get weeklyCycleTime(): string {
		return this.settings.weeklyCycleTime;
	}

	setWeeklyCycleTime(time: string) {
		this.settings.weeklyCycleTime = time;
		this.save();
	}

	get weeklyCycleTimezone(): string {
		return this.settings.weeklyCycleTimezone;
	}

	setWeeklyCycleTimezone(timezone: string) {
		this.settings.weeklyCycleTimezone = timezone;
		this.save();
	}
}

export const settingsStore = new SettingsStore();
