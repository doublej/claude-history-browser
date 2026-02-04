import { json } from '@sveltejs/kit';
import { getHourlyUsage } from '$lib/server/history-parser';

export const GET = async ({ url }) => {
	const cycleDayParam = url.searchParams.get('cycleDay');
	const cycleDay = Number.isFinite(Number(cycleDayParam)) ? Number(cycleDayParam) : 0;
	const cycleTime = url.searchParams.get('cycleTime') || '00:00';
	const cycleTimezone = url.searchParams.get('cycleTimezone') || 'UTC';

	const data = await getHourlyUsage(
		Math.max(0, Math.min(6, cycleDay)),
		cycleTime,
		cycleTimezone
	);

	if (!data) {
		return json({ error: 'No hourly stats available' }, { status: 404 });
	}

	return json(data);
};
