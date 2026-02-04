import { json, type RequestEvent } from '@sveltejs/kit';
import { getGlobalStats, getMonthlyStats, getMonthlyPeriods, getWeeklyStats, getWeeklyPeriods, getWeeklyStatsHistory } from '$lib/server/history-parser';

export async function GET({ url }: RequestEvent) {
	try {
		const monthly = url.searchParams.get('monthly') === 'true';
		const weekly = url.searchParams.get('weekly') === 'true';
		const weeklyHistory = url.searchParams.get('weeklyHistory') === 'true';
		const period = url.searchParams.get('period') || undefined;
		const cycleDay = parseInt(url.searchParams.get('cycleDay') || '1', 10);
		const cycleTime = url.searchParams.get('cycleTime') || '00:00';
		const cycleTimezone = url.searchParams.get('cycleTimezone') || 'UTC';

		if (weeklyHistory) {
			const history = await getWeeklyStatsHistory(undefined, 12, cycleDay, cycleTime, cycleTimezone);
			return json(history);
		}

		if (weekly) {
			const weeklyStats = await getWeeklyStats(undefined, period, cycleDay, cycleTime, cycleTimezone);
			const periods = getWeeklyPeriods(cycleDay, 12, cycleTime, cycleTimezone);
			
			if (!weeklyStats) {
				return json({ error: 'No weekly stats available' }, { status: 404 });
			}
			
			return json({
				...weeklyStats,
				available_periods: periods.map(p => ({ value: p.period, label: p.label }))
			});
		}

		if (monthly) {
			const monthlyStats = await getMonthlyStats(undefined, period, cycleDay);
			const periods = getMonthlyPeriods(cycleDay, 12);
			
			if (!monthlyStats) {
				return json({ error: 'No monthly stats available' }, { status: 404 });
			}
			
			return json({
				...monthlyStats,
				available_periods: periods.map(p => ({ value: p.period, label: p.label }))
			});
		}

		const stats = await getGlobalStats();
		if (!stats) {
			return json({ error: 'No stats available' }, { status: 404 });
		}
		return json(stats);
	} catch (error) {
		console.error('Error fetching global stats:', error);
		return json({ error: 'Failed to fetch global stats' }, { status: 500 });
	}
}
