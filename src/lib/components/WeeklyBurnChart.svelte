<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import Chart from 'chart.js/auto';

	interface Props {
		data?: Array<{
			period: string;
			period_label: string;
			total_tokens: number;
			input_tokens: number;
			output_tokens: number;
			cache_creation_tokens: number;
			cache_read_tokens: number;
		}>;
	}

	let { data = [] }: Props = $props();

	let canvas: HTMLCanvasElement;
	let chart: Chart | null = null;

	function formatNumber(num: number): string {
		if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
		if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
		return num.toLocaleString();
	}

	function createChart() {
		if (!canvas || !data.length) return;

		if (chart) {
			chart.destroy();
		}

		const labels = data.map(d => d.period_label);
		const totalData = data.map(d => d.total_tokens);
		const inputData = data.map(d => d.input_tokens);
		const outputData = data.map(d => d.output_tokens);

		chart = new Chart(canvas, {
			type: 'bar',
			data: {
				labels,
				datasets: [
					{
						label: 'Total Tokens',
						data: totalData,
						backgroundColor: 'rgba(147, 51, 234, 0.8)',
						borderColor: 'rgba(147, 51, 234, 1)',
						borderWidth: 1,
						borderRadius: 4,
						order: 1
					},
					{
						label: 'Input',
						data: inputData,
						backgroundColor: 'rgba(34, 197, 94, 0.8)',
						borderColor: 'rgba(34, 197, 94, 1)',
						borderWidth: 1,
						borderRadius: 4,
						order: 2
					},
					{
						label: 'Output',
						data: outputData,
						backgroundColor: 'rgba(59, 130, 246, 0.8)',
						borderColor: 'rgba(59, 130, 246, 1)',
						borderWidth: 1,
						borderRadius: 4,
						order: 3
					}
				]
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				interaction: {
					intersect: false,
					mode: 'index'
				},
				plugins: {
					legend: {
						position: 'top',
						align: 'end',
						labels: {
							boxWidth: 12,
							boxHeight: 12,
							padding: 16,
							font: {
								size: 11
							},
							color: 'rgba(148, 163, 184, 1)'
						}
					},
					tooltip: {
						backgroundColor: 'rgba(15, 23, 42, 0.95)',
						titleColor: 'rgba(248, 250, 252, 1)',
						bodyColor: 'rgba(148, 163, 184, 1)',
						borderColor: 'rgba(51, 65, 85, 0.5)',
						borderWidth: 1,
						padding: 12,
						cornerRadius: 8,
						callbacks: {
							label: function(context) {
								const value = context.parsed.y ?? 0;
								return `${context.dataset.label}: ${formatNumber(value)}`;
							}
						}
					}
				},
				scales: {
					x: {
						grid: {
							display: false
						},
						ticks: {
							color: 'rgba(148, 163, 184, 1)',
							font: {
								size: 10
							}
						}
					},
					y: {
						beginAtZero: true,
						grid: {
							color: 'rgba(51, 65, 85, 0.3)'
						},
						ticks: {
							color: 'rgba(148, 163, 184, 1)',
							font: {
								size: 10
							},
							callback: function(value) {
								return formatNumber(value as number);
							}
						}
					}
				}
			}
		});
	}

	onMount(() => {
		createChart();
	});

	onDestroy(() => {
		if (chart) {
			chart.destroy();
		}
	});

	$effect(() => {
		if (data && canvas) {
			createChart();
		}
	});
</script>

<div class="w-full h-64">
	<canvas bind:this={canvas}></canvas>
</div>
