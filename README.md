# Claude History Browser

A modern web interface for browsing and analyzing your Claude Code conversation history. View your conversations, search through them, and track token usage across projects.

## Features

- **Project Overview** - Browse all your Claude Code projects with conversation counts and last activity
- **Conversation Browser** - View and search through conversation history
- **Full-Text Search** - Fast search across all conversations using ripgrep
- **Token Statistics** - Track token usage by project and session
  - Monthly and weekly token burn tracking
  - Hourly usage charts
  - Token attribution by skills, agents, commands, and MCPs
- **Project Integration** - Optional integration with project-index API for enhanced metadata
- **Responsive UI** - Built with SvelteKit and Tailwind CSS

## Requirements

- **Node.js** 18+ or **Bun**
- **ripgrep** (`rg`) - for fast full-text search
  - macOS: `brew install ripgrep`
  - Linux: `apt install ripgrep` or `dnf install ripgrep`
  - Windows: `choco install ripgrep` or `scoop install ripgrep`
- **Claude Code** - Your conversation history in `~/.claude/projects`

## Installation

1. Clone the repository:
```sh
git clone https://github.com/yourusername/claude-history-browser.git
cd claude-history-browser
```

2. Install dependencies:
```sh
npm install
# or
bun install
```

3. (Optional) Configure environment variables:
```sh
cp .env.example .env
# Edit .env to customize PROJECT_INDEX_URL if needed
```

## Usage

### Development Server

Start the development server:
```sh
npm run dev
# or
bun run dev
```

The app will be available at `http://localhost:5181`

### Production Build

Build and run in production mode:
```sh
npm run build
npm run preview
# or
bun run build
bun run preview
```

## Configuration

### Environment Variables

- `PROJECT_INDEX_URL` - URL for optional project-index API (default: `http://localhost:5180`)
  - If running [project-index](https://github.com/yourusername/project-index), this enriches project metadata with git status, framework detection, and scripts

### Settings

The app includes a Settings page (`/settings`) where you can configure:
- **Monthly Cycle Day** - Day of month when your billing cycle starts (1-28)
- **Weekly Cycle Day** - Day of week for weekly token tracking (0=Sunday, 6=Saturday)
- **Weekly Cycle Time** - Time when weekly cycle starts (HH:MM format)
- **Weekly Cycle Timezone** - Timezone for weekly cycle calculations

Settings are persisted in browser localStorage.

## Features in Detail

### Projects View
- Lists all projects from `~/.claude/projects`
- Shows conversation count and last activity
- Optional metadata from project-index (git status, framework, scripts)

### Conversation Viewer
- View full conversation history with timestamps
- See token usage per message
- Inspect tool calls and results
- View git branch and working directory context

### Search
- Full-text search across all conversations
- Context snippets for each match
- Direct links to matching conversations

### Token Statistics
- **Project Stats** - Total token usage per project with session breakdown
- **Global Stats** - Aggregate statistics across all projects
- **Monthly/Weekly Burn** - Track usage over time with customizable billing cycles
- **Hourly Usage** - Detailed hourly breakdown for the current week
- **Token Attribution** - See which skills, agents, commands, and MCPs consume tokens

## Project Structure

```
claude-history-browser/
├── src/
│   ├── lib/
│   │   ├── components/       # Svelte components
│   │   ├── server/           # Server-side utilities
│   │   │   ├── history-parser.ts  # Core parsing logic
│   │   │   └── cache.ts           # Response caching
│   │   ├── types.ts          # TypeScript types
│   │   ├── stores.svelte.ts  # Client state management
│   │   └── settings.svelte.ts # Settings persistence
│   └── routes/               # SvelteKit routes
│       ├── +page.svelte           # Home/Projects
│       ├── projects/[id]/         # Project detail
│       ├── stats/                 # Global statistics
│       ├── settings/              # Settings page
│       └── api/                   # API endpoints
└── package.json
```

## API Endpoints

- `GET /api/projects` - List all projects
- `GET /api/projects/[id]/conversations` - List conversations for project
- `GET /api/projects/[id]/conversations/[id]` - Get conversation detail
- `GET /api/search?q=query` - Search conversations
- `GET /api/projects/[id]/stats` - Project token statistics
- `GET /api/stats?period=YYYY-MM&cycleDay=1` - Monthly statistics
- `GET /api/hourly?cycleDay=0&cycleTime=00:00&cycleTimezone=UTC` - Hourly usage
- `GET /api/attribution?range=current_week` - Token attribution

## Performance

- **Caching** - Server-side caching with size-based LRU eviction
- **Batch Processing** - Large directory scans use concurrent batching
- **Smart Parsing** - Conversation summaries use head/tail sampling for speed
- **Lazy Loading** - Full conversation content loaded on-demand

## Contributing

Contributions welcome! Please feel free to submit issues or pull requests.

## License

MIT License - see LICENSE file for details

## Author

JJ
