<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import Chart from 'chart.js/auto';

	interface Props {
		labels: string[];
		nonSonnet: number[];
		allModels: number[];
		target: Array<number | null>;
		showNonSonnet?: boolean;
		showAll?: boolean;
	}

	let {
		labels = [],
		nonSonnet = [],
		allModels = [],
		target = [],
		showNonSonnet = true,
		showAll = false
	}: Props = $props();

	let canvas: HTMLCanvasElement;
	let chart: Chart | null = null;

	function formatNumber(num: number): string {
		if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
		if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
		return num.toLocaleString();
	}

	function createChart() {
		if (!canvas || labels.length === 0) return;

		if (chart) {
			chart.destroy();
		}

		const datasets = [];
		if (showNonSonnet) {
			datasets.push({
				label: 'Non-sonnet (avg)',
				data: nonSonnet,
				borderColor: 'rgba(147, 51, 234, 1)',
				backgroundColor: 'rgba(147, 51, 234, 0.15)',
				borderWidth: 2,
				pointRadius: 0,
				tension: 0.3
			});
		}
		if (showAll) {
			datasets.push({
				label: 'All models (avg)',
				data: allModels,
				borderColor: 'rgba(59, 130, 246, 1)',
				backgroundColor: 'rgba(59, 130, 246, 0.12)',
				borderWidth: 2,
				pointRadius: 0,
				tension: 0.3
			});
		}
		if (target.length > 0) {
			datasets.push({
				label: 'Target per hour',
				data: target,
				borderColor: 'rgba(148, 163, 184, 0.9)',
				borderWidth: 2,
				borderDash: [6, 6],
				pointRadius: 0,
				tension: 0,
				spanGaps: true
			});
		}

		chart = new Chart(canvas, {
			type: 'line',
			data: {
				labels,
				datasets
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
							},
							maxRotation: 0,
							autoSkip: true,
							maxTicksLimit: 12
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
		if (labels.length && canvas) {
			createChart();
		}
	});
</script>

<div class="w-full h-72">
	<canvas bind:this={canvas}></canvas>
</div>
