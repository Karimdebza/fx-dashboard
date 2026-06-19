import { Component, OnInit, ViewChild, ElementRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FxService } from '../../services/fx.service';
import { BacktestResult } from '../../interfaces/Backtest';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

@Component({
  selector: 'app-backtest-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './backtest-page.html',
  styleUrl: './backtest-page.scss',
})
export class BacktestPage implements OnInit, OnDestroy {
  @ViewChild('backtestChart') chartRef!: ElementRef;

  devises = ['MAD', 'USD', 'GBP', 'JPY'];
  selectedDevise = 'MAD';
  backtest: BacktestResult | null = null;
  loading = false;
  error: string | null = null;
  private chart: Chart | null = null;

  constructor(private fxService: FxService) {}

  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void { this.chart?.destroy(); }

  selectDevise(devise: string) {
    this.selectedDevise = devise;
    this.load();
  }

  load() {
    this.loading = true;
    this.error = null;
    this.backtest = null;
    this.chart?.destroy();

    this.fxService.backtest(this.selectedDevise).subscribe({
      next: (data) => {
        this.backtest = data;
        this.loading = false;
        setTimeout(() => this.buildChart(data), 200);
      },
      error: (err: HttpErrorResponse) => {
        this.error = err.error?.error ?? 'Erreur lors du backtest.';
        this.loading = false;
      },
    });
  }

  buildChart(data: BacktestResult) {
    if (!this.chartRef?.nativeElement) return;
    this.chart?.destroy();

    const labels = data.details.map(d => d.date);
    const actual = data.details.map(d => d.actual);
    const predicted = data.details.map(d => d.predicted);

    this.chart = new Chart(this.chartRef.nativeElement, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Réel',
            data: actual,
            borderColor: '#b9b8b3',
            borderWidth: 2.5,
            pointRadius: 5,
            pointBackgroundColor: '#b9b8b3',
            tension: 0.2,
          },
          {
            label: 'Prédit',
            data: predicted,
            borderColor: '#c9974f',
            borderDash: [6, 4],
            borderWidth: 2.5,
            pointRadius: 5,
            pointBackgroundColor: '#c9974f',
            tension: 0.2,
          },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { color: '#8b8a8d' } },
          tooltip: {
            backgroundColor: 'rgba(18,18,20,0.96)',
            borderColor: 'rgba(255,255,255,0.08)',
            borderWidth: 1,
            titleColor: '#f1efe8',
            bodyColor: '#8b8a8d',
            padding: 10,
          },
        },
        scales: {
          x: { ticks: { color: '#8b8a8d' }, grid: { color: '#1c1c1f' } },
          y: { ticks: { color: '#8b8a8d' }, grid: { color: '#1c1c1f' } },
        },
      },
    });
  }

  get mapeClass(): 'good' | 'medium' | 'bad' {
    if (!this.backtest) return 'good';
    if (this.backtest.mape < 1.5) return 'good';
    if (this.backtest.mape < 3) return 'medium';
    return 'bad';
  }

  get mapeLabel(): string {
    const c = this.mapeClass;
    return c === 'good' ? 'Excellent' : c === 'medium' ? 'Acceptable' : 'Faible précision';
  }

  get mapeBarWidth(): string {
    if (!this.backtest) return '0%';
    return Math.min((this.backtest.mape / 5) * 100, 100).toFixed(1) + '%';
  }

  errorPct(detail: { actual: number; error: number }): string {
    return ((detail.error / detail.actual) * 100).toFixed(2) + '%';
  }
}
