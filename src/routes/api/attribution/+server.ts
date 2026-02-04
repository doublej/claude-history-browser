import { json } from '@sveltejs/kit';
import { getTokenAttribution } from '$lib/server/history-parser';

const validRanges = new Set(['current_week', 'last_week', 'all_time', 'custom']);

export const GET = async ({ url }) => {
	const rangeParam = url.searchParams.get('range') || 'current_week';
	const range = (validRanges.has(rangeParam) ? rangeParam : 'current_week') as
		| 'current_week'
		| 'last_week'
		| 'all_time'
		| 'custom';
	const projectId = url.searchParams.get('projectId') || undefined;
	const cycleDayParam = url.searchParams.get('cycleDay');
	const cycleDay = Number.isFinite(Number(cycleDayParam)) ? Number(cycleDayParam) : 0;
	const cycleTime = url.searchParams.get('cycleTime') || '00:00';
	const cycleTimezone = url.searchParams.get('cycleTimezone') || 'UTC';
	const start = url.searchParams.get('start') || undefined;
	const end = url.searchParams.get('end') || undefined;

	const data = await getTokenAttribution({
		projectId,
		range,
		start,
		end,
		cycleDay: Math.max(0, Math.min(6, cycleDay)),
		cycleTime,
		cycleTimezone
	});

	if (!data) {
		return json({ error: 'No attribution data available' }, { status: 404 });
	}

	return json(data);
};
