import {
  Component, OnInit, OnDestroy, AfterViewChecked,
  ViewChild, ElementRef, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, switchMap, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';
import { FxService } from '../../services/fx.service';
import { CompareResponse } from '../../interfaces/CompareResponse';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

interface SummaryRow {
  devise: string;
  current: string;
  predicted: string;
  change: number;
  color: string;
}

@Component({
  selector: 'app-compare-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './compare-page.html',
  styleUrl: './compare-page.scss',
})
export class ComparePage implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('compareChart') chartRef!: ElementRef;

  days = 7;
  loading = false;
  error: string | null = null;
  failedDevises: string[] = [];
  summary: SummaryRow[] = [];

  private chart: Chart | null = null;
  private pendingDraw: CompareResponse | null = null;
  private days$ = new Subject<number>();
  private destroy$ = new Subject<void>();
  private fxService = inject(FxService);

  private readonly COLORS: Record<string, string> = {
    MAD: '#d9a441', USD: '#8fa8bd', GBP: '#8fb389', JPY: '#c17c66',
  };

  ngOnInit(): void {
    this.days$
      .pipe(
        debounceTime(400),            // attend 400ms après le dernier tick du slider
        distinctUntilChanged(),        // ignore si la valeur n'a pas changé
        switchMap(days => {
          this.loading = true;
          this.error = null;
          this.summary = [];
          this.pendingDraw = null;
          this.chart?.destroy();
          this.chart = null;
          return this.fxService.compare(days);
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (data) => {
          this.loading = false;
          this.failedDevises = Object.keys(data).filter(d => !!data[d].error);
          this.summary = this.buildSummary(data);
          this.pendingDraw = data;
        },
        error: (err) => {
          this.loading = false;
          this.error = err.error?.error ?? 'Erreur lors de la comparaison.';
        },
      });

    this.days$.next(this.days);
  }

  ngAfterViewChecked(): void {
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

  onDaysChange(): void {
    this.days$.next(this.days);
  }

  private buildSummary(data: CompareResponse): SummaryRow[] {
    return Object.entries(data)
      .filter(([, v]) => !v.error)
      .map(([devise, v]) => {
        const current = v.historic.at(-1) ?? 0;
        const predicted = v.predictions.at(-1) ?? 0;
        const change = ((predicted - current) / current) * 100;
        return { devise, current: current.toFixed(4), predicted: predicted.toFixed(4), change, color: this.COLORS[devise] ?? '#8b8a8d' };
      });
  }

  private buildChart(data: CompareResponse): void {
    if (!this.chartRef?.nativeElement) return;
    this.chart?.destroy();

    const devises = Object.keys(data).filter(d => !data[d].error);
    if (!devises.length) return;

    const PERIOD = 90;
    const ref = data[devises[0]];
    const labels = [...ref.dates.slice(-PERIOD), ...ref.pred_dates];
    const datasets: any[] = [];

    devises.forEach(devise => {
      const d = data[devise];
      const color = this.COLORS[devise] ?? '#8b8a8d';
      const slice = d.historic.slice(-PERIOD);
      const base = slice[0];
      const norm = (v: number | null) => v === null ? null : +((v - base) / base * 100).toFixed(3);

      datasets.push({
        label: devise,
        data: [...slice.map(norm), ...new Array(d.pred_dates.length).fill(null)],
        borderColor: color, borderWidth: 2.5, pointRadius: 0, tension: 0.3,
      });
      datasets.push({
        label: `${devise} préd.`,
        data: [...new Array(slice.length).fill(null), ...d.predictions.map(norm)],
        borderColor: color, borderDash: [5, 5], borderWidth: 2,
        pointRadius: 4, pointBackgroundColor: color, tension: 0.3,
      });
    });

    this.chart = new Chart(this.chartRef.nativeElement, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { color: '#8b8a8d', filter: (i) => !i.text.includes('préd.') } },
          tooltip: {
            backgroundColor: 'rgba(18,18,20,0.96)',
            borderColor: 'rgba(255,255,255,0.08)',
            borderWidth: 1,
            titleColor: '#f1efe8',
            bodyColor: '#8b8a8d',
            padding: 10,
            callbacks: {
              label: (ctx) => {
                if (ctx.parsed.y === null) return '';
                const sign = ctx.parsed.y >= 0 ? '+' : '';
                return `  ${ctx.dataset.label}: ${sign}${ctx.parsed.y.toFixed(3)}%`;
              },
            },
          },
        },
        scales: {
          x: { ticks: { color: '#8b8a8d', maxTicksLimit: 8 }, grid: { color: '#1c1c1f' } },
          y: { ticks: { color: '#8b8a8d', callback: (v) => `${v}%` }, grid: { color: '#1c1c1f' } },
        },
      },
    });
  }

  deviseColor(devise: string): string {
    return this.COLORS[devise] ?? '#8b8a8d';
  }
}
