import { json, type RequestEvent } from '@sveltejs/kit';
import { getProjectTokenStats, getMonthlyStats, getMonthlyPeriods, getWeeklyStats, getWeeklyPeriods } from '$lib/server/history-parser';

export async function GET({ params, url }: RequestEvent) {
	const { projectId } = params;

	if (!projectId) {
		return json({ error: 'Project ID required' }, { status: 400 });
	}

	try {
		const monthly = url.searchParams.get('monthly') === 'true';
		const weekly = url.searchParams.get('weekly') === 'true';
		const period = url.searchParams.get('period') || undefined;
		const cycleDay = parseInt(url.searchParams.get('cycleDay') || '1', 10);

		if (weekly) {
			const weeklyStats = await getWeeklyStats(projectId, period, cycleDay);
			const periods = getWeeklyPeriods(cycleDay, 12);
			
			if (!weeklyStats) {
				return json({ error: 'Project not found' }, { status: 404 });
			}
			
			return json({
				...weeklyStats,
				available_periods: periods.map(p => ({ value: p.period, label: p.label }))
			});
		}

		if (monthly) {
			const monthlyStats = await getMonthlyStats(projectId, period, cycleDay);
			const periods = getMonthlyPeriods(cycleDay, 12);
			
			if (!monthlyStats) {
				return json({ error: 'Project not found' }, { status: 404 });
			}
			
			return json({
				...monthlyStats,
				available_periods: periods.map(p => ({ value: p.period, label: p.label }))
			});
		}

		const stats = await getProjectTokenStats(projectId);
		if (!stats) {
			return json({ error: 'Project not found' }, { status: 404 });
		}
		return json(stats);
	} catch (error) {
		console.error('Error fetching project stats:', error);
		return json({ error: 'Failed to fetch project stats' }, { status: 500 });
	}
}
