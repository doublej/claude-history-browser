import fs from 'fs';
import path from 'path';
import os from 'os';

const argv = process.argv.slice(2);

const args = {
	range: 'current_week',
	projectId: null,
	cycleDay: 0,
	cycleTime: '00:00',
	cycleTimezone: 'UTC',
	start: null,
	end: null
};

for (let i = 0; i < argv.length; i++) {
	const arg = argv[i];
	if (arg === '--range') args.range = argv[++i] || args.range;
	if (arg === '--project') args.projectId = argv[++i] || args.projectId;
	if (arg === '--cycle-day') args.cycleDay = Number(argv[++i] || args.cycleDay);
	if (arg === '--cycle-time') args.cycleTime = argv[++i] || args.cycleTime;
	if (arg === '--cycle-timezone') args.cycleTimezone = argv[++i] || args.cycleTimezone;
	if (arg === '--start') args.start = argv[++i] || args.start;
	if (arg === '--end') args.end = argv[++i] || args.end;
	if (arg === '--help') {
		console.log(`Usage: node scripts/token-attribution.mjs [options]

Options:
  --range current_week|last_week|all_time
  --project <projectId>   (folder name under ~/.claude/projects)
  --cycle-day <0-6>
  --cycle-time <HH:MM>
  --cycle-timezone <TZ>
  --start <ISO>           (custom start)
  --end <ISO>             (custom end)
`);
		process.exit(0);
	}
}

const CLAUDE_PROJECTS_PATH = path.join(os.homedir(), '.claude', 'projects');
const COMMAND_TOOL_NAMES = new Set(['Bash', 'Shell']);

function emptyTotals() {
	return { input: 0, output: 0, total: 0, messages: 0 };
}

function addTotals(target, usage) {
	const input = usage?.input_tokens || 0;
	const output = usage?.output_tokens || 0;
	target.input += input;
	target.output += output;
	target.total += input + output;
	target.messages += 1;
}

function truncate(value, maxLength) {
	if (value.length <= maxLength) return value;
	return `${value.slice(0, maxLength - 1)}…`;
}

function getWeeklyPeriods(cycleDay, cycleTime, cycleTimezone) {
	const periods = [];
	const now = new Date();
	const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const [hours, minutes] = cycleTime.split(':').map(Number);

	for (let i = 1; i >= 0; i--) {
		const tempDate = new Date(now);
		const currentDayOfWeek = tempDate.toLocaleDateString('en-US', { weekday: 'long', timeZone: cycleTimezone });
		const currentDayIndex = dayNames.findIndex((d) => currentDayOfWeek.toLowerCase().startsWith(d.toLowerCase()));
		const daysSinceCycleStart = (currentDayIndex - cycleDay + 7) % 7;
		const daysToAdd = 7 * i + daysSinceCycleStart;
		const weekEndStr = new Date(tempDate.getTime() - daysToAdd * 24 * 60 * 60 * 1000).toLocaleString('en-US', {
			timeZone: cycleTimezone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hour12: false
		});
		const weekEnd = new Date(weekEndStr);
		weekEnd.setHours(hours, minutes, 0, 0);
		const weekStart = new Date(weekEnd);
		weekStart.setDate(weekEnd.getDate() - 6);
		periods.push({ start: weekStart, end: new Date(weekEnd.getTime() + 7 * 24 * 60 * 60 * 1000) });
	}

	return periods;
}

let startDate = new Date(0);
let endDate = new Date();

if (args.start && args.end) {
	startDate = new Date(args.start);
	endDate = new Date(args.end);
} else if (args.range === 'current_week' || args.range === 'last_week') {
	const periods = getWeeklyPeriods(args.cycleDay, args.cycleTime, args.cycleTimezone);
	const current = periods[periods.length - 1];
	const previous = periods.length > 1 ? periods[periods.length - 2] : current;
	if (args.range === 'current_week') {
		startDate = current.start;
		endDate = current.end;
	} else {
		startDate = previous.start;
		endDate = previous.end;
	}
}

const categories = {
	skills: emptyTotals(),
	agents: emptyTotals(),
	commands: emptyTotals(),
	mcps: emptyTotals(),
	other: emptyTotals()
};

const skillBreakdown = new Map();
const agentBreakdown = new Map();
const commandBreakdown = new Map();
const mcpBreakdown = new Map();

const projectPaths = [];
if (args.projectId) {
	projectPaths.push(path.join(CLAUDE_PROJECTS_PATH, args.projectId));
} else {
	for (const entry of fs.readdirSync(CLAUDE_PROJECTS_PATH)) {
		projectPaths.push(path.join(CLAUDE_PROJECTS_PATH, entry));
	}
}

for (const projectPath of projectPaths) {
	if (!fs.existsSync(projectPath) || !fs.statSync(projectPath).isDirectory()) continue;
	const files = fs.readdirSync(projectPath);
	for (const file of files) {
		if (!file.endsWith('.jsonl')) continue;
		const isAgentFile = file.startsWith('agent-');
		const filePath = path.join(projectPath, file);
		const content = fs.readFileSync(filePath, 'utf-8');
		const lines = content.trim().split('\n').filter(Boolean);

		for (const line of lines) {
			let entry;
			try {
				entry = JSON.parse(line);
			} catch {
				continue;
			}
			if (entry.type !== 'user' && entry.type !== 'assistant') continue;
			const usage = entry.message?.usage;
			const timestamp = entry.timestamp ? new Date(entry.timestamp) : null;
			if (!usage || !timestamp) continue;
			if (timestamp < startDate || timestamp >= endDate) continue;

			const contentBlocks = Array.isArray(entry.message?.content) ? entry.message.content : [];
			const toolUses = contentBlocks.filter((block) => block.type === 'tool_use' && block.name);

			const skillNames = toolUses
				.filter((tool) => tool.name === 'Skill')
				.map((tool) => String(tool.input?.skill || 'unknown'));
			const mcpNames = toolUses
				.filter((tool) => typeof tool.name === 'string' && tool.name.startsWith('mcp__'))
				.map((tool) => tool.name);
			const commandNames = toolUses
				.filter((tool) => COMMAND_TOOL_NAMES.has(tool.name))
				.map((tool) => {
					const command = typeof tool.input?.command === 'string' ? tool.input.command : tool.name;
					return truncate(command, 140);
				});

			let category = 'other';
			let key = 'other';
			if (isAgentFile || entry.agentId) {
				category = 'agents';
				key = entry.agentId || file.replace('.jsonl', '');
			} else if (skillNames.length > 0) {
				category = 'skills';
				key = skillNames.length === 1 ? skillNames[0] : 'multiple skills';
			} else if (mcpNames.length > 0) {
				category = 'mcps';
				key = mcpNames.length === 1 ? mcpNames[0] : 'multiple mcps';
			} else if (commandNames.length > 0) {
				category = 'commands';
				key = commandNames.length === 1 ? commandNames[0] : 'multiple commands';
			}

			addTotals(categories[category], usage);

			const addBreakdown = (map, breakdownKey) => {
				if (!map.has(breakdownKey)) map.set(breakdownKey, emptyTotals());
				addTotals(map.get(breakdownKey), usage);
			};

			if (category === 'skills') addBreakdown(skillBreakdown, key);
			if (category === 'agents') addBreakdown(agentBreakdown, key);
			if (category === 'commands') addBreakdown(commandBreakdown, key);
			if (category === 'mcps') addBreakdown(mcpBreakdown, key);
		}
	}
}

function topList(map, limit = 10) {
	return Array.from(map.entries())
		.map(([name, totals]) => ({ name, ...totals }))
		.sort((a, b) => b.total - a.total)
		.slice(0, limit);
}

const summary = {
	range: args.range,
	start_date: startDate.toISOString(),
	end_date: endDate.toISOString(),
	project_id: args.projectId,
	categories,
	top_skills: topList(skillBreakdown),
	top_agents: topList(agentBreakdown),
	top_commands: topList(commandBreakdown),
	top_mcps: topList(mcpBreakdown)
};

console.log(JSON.stringify(summary, null, 2));
