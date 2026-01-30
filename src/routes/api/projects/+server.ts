import { json } from '@sveltejs/kit';
import { getProjects } from '$lib/server/history-parser';

export async function GET() {
	const projects = await getProjects();
	return json(projects);
}
