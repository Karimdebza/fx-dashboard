import {
  Component, OnInit, OnDestroy, AfterViewChecked,
  ViewChild, ElementRef, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, switchMap, takeUntil } from 'rxjs';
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
export class BacktestPage implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('backtestChart') chartRef!: ElementRef;

  devises = ['MAD', 'USD', 'GBP', 'JPY'];
  selectedDevise = 'MAD';
  backtest: BacktestResult | null = null;
  loading = false;
  error: string | null = null;

  private chart: Chart | null = null;
  private pendingDraw: BacktestResult | null = null;
  private load$ = new Subject<string>();
  private destroy$ = new Subject<void>();
  private fxService = inject(FxService);

  ngOnInit(): void {
    // switchMap annule automatiquement la requête en cours si une nouvelle arrive
    this.load$
      .pipe(
        switchMap(devise => {
          this.loading = true;
          this.error = null;
          this.backtest = null;
          this.pendingDraw = null;
          this.chart?.destroy();
          this.chart = null;
          return this.fxService.backtest(devise);
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (data) => {
          this.loading = false;
          this.backtest = data;
          this.pendingDraw = data; // sera dessiné dans ngAfterViewChecked
        },
        error: (err: HttpErrorResponse) => {
          this.loading = false;
          this.error = err.error?.error ?? 'Erreur lors du backtest.';
        },
      });

    this.load$.next(this.selectedDevise);
  }

  ngAfterViewChecked(): void {
    // Dès que le canvas est dans le DOM (après que @if(backtest) ait rendu),
    // on dessine le chart et on vide pendingDraw pour ne pas reboucler
    if (this.pendingDraw && this.chartRef?.nativeElement) {
      const data = this.pendingDraw;
      this.pendingDraw = null;
      this.buildChart(data);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.chart?.destroy();
  }

  selectDevise(devise: string): void {
    this.selectedDevise = devise;
    this.load$.next(devise);
  }

  private buildChart(data: BacktestResult): void {
    if (!this.chartRef?.nativeElement) return;
    this.chart?.destroy();

    this.chart = new Chart(this.chartRef.nativeElement, {
      type: 'line',
      data: {
        labels: data.details.map(d => d.date),
        datasets: [
          {
            label: 'Réel',
            data: data.details.map(d => d.actual),
            borderColor: '#b9b8b3',
            borderWidth: 2.5,
            pointRadius: 5,
            pointBackgroundColor: '#b9b8b3',
            tension: 0.2,
          },
          {
            label: 'Prédit',
            data: data.details.map(d => d.predicted),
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
    return { good: 'Excellent', medium: 'Acceptable', bad: 'Faible précision' }[this.mapeClass];
  }

  get mapeBarWidth(): string {
    if (!this.backtest) return '0%';
    return Math.min((this.backtest.mape / 5) * 100, 100).toFixed(1) + '%';
  }

  errorPct(detail: { actual: number; error: number }): string {
    return ((detail.error / detail.actual) * 100).toFixed(2) + '%';
  }
}
