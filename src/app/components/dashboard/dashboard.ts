import {
  Component, OnInit, OnDestroy,
  ViewChild, ElementRef, ChangeDetectorRef, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, switchMap, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { FxService } from '../../services/fx.service';
import { FxResponse } from '../../interfaces/FxResponse';
import { NewsAlert } from '../../interfaces/NewsAlert';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

export type ErrorKind = 'validation' | 'rate-limit' | 'server' | 'network';

function extractErrorMessage(err: any): { message: string; kind: ErrorKind } {
  if (err?.name === 'TimeoutError') return { message: 'Serveur trop long à répondre.', kind: 'network' };
  if (err.status === 429) return { message: 'Trop de requêtes, réessaie dans une minute.', kind: 'rate-limit' };
  if (err.status === 0) return { message: 'Impossible de contacter le serveur.', kind: 'network' };
  if (err.status === 400) return { message: err.error?.error ?? 'Requête invalide.', kind: 'validation' };
  return { message: err.error?.error ?? 'Erreur interne.', kind: 'server' };
}

interface PredictRequest { devise: string; days: number; }

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit, OnDestroy {
  @ViewChild('chart') fxChartRef!: ElementRef;

  selectedPeriod = 60;
  periods = [{ label: '1M', value: 30 }, { label: '3M', value: 90 }, { label: '6M', value: 180 }, { label: '1AN', value: 365 }];
  devises = ['MAD', 'USD', 'GBP', 'JPY', 'VND'];
  selectedDevise = 'MAD';
  days = 5;
  loading = false;
  error: string | null = null;
  errorKind: ErrorKind | null = null;
  currentRate: number | null = null;
  trend: string | null = null;
  trendUp = false;
  lastPrediction: number | null = null;
  predictions: { date: string; prediction: number; lower: number; upper: number }[] = [];
  alertMessage: string | null = null;
  alertUp = true;
  amount = 1000;
  newsAlerts: NewsAlert[] = [];

  private chart: Chart | null = null;
  private lastData: FxResponse | null = null;
  private request$ = new Subject<PredictRequest>();
  private devise$ = new Subject<string>();
  private destroy$ = new Subject<void>();
  private fxService = inject(FxService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.request$
      .pipe(
        debounceTime(350),
        distinctUntilChanged((a, b) => a.devise === b.devise && a.days === b.days),
        switchMap(({ devise, days }) => {
          this.loading = true;
          this.error = null;
          this.errorKind = null;
          return this.fxService.predict(devise, days);
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (data) => {
          this.loading = false;
          this.processData(data);
          this.cdr.detectChanges();
          this.buildChart(data);
        },
        error: (err: HttpErrorResponse) => {
          const { message, kind } = extractErrorMessage(err);
          this.error = message;
          this.errorKind = kind;
          this.loading = false;
        },
      });

    this.request$.next({ devise: this.selectedDevise, days: this.days });

    this.devise$
      .pipe(distinctUntilChanged(), switchMap(devise => this.fxService.alerts(devise)), takeUntil(this.destroy$))
      .subscribe({
        next: (data) => { this.newsAlerts = data.alerts ?? []; this.cdr.detectChanges(); },
        // Les alertes sont un bonus d'information : une erreur ici ne doit jamais gêner le dashboard principal.
        error: () => { this.newsAlerts = []; },
      });
    this.devise$.next(this.selectedDevise);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.chart?.destroy();
  }

  selectDevise(devise: string): void {
    this.selectedDevise = devise;
    this.request$.next({ devise, days: this.days });
    this.devise$.next(devise);
  }

  selectPeriod(value: number): void {
    this.selectedPeriod = value;
    if (this.lastData) this.buildChart(this.lastData);
  }

  onDaysChange(): void {
    this.request$.next({ devise: this.selectedDevise, days: this.days });
  }

  private processData(data: FxResponse): void {
    this.lastData = data;
    this.currentRate = data.historic.at(-1) ?? null;
    this.lastPrediction = data.predictions.at(-1) ?? null;
    this.trendUp = (data.predictions[0] ?? 0) > (this.currentRate ?? 0);
    this.trend = this.trendUp ? '↑' : '↓';
    this.predictions = data.pred_dates.map((date, i) => ({
      date,
      prediction: parseFloat(data.predictions[i].toFixed(4)),
      lower: parseFloat(data.lower[i].toFixed(4)),
      upper: parseFloat(data.upper[i].toFixed(4)),
    }));
    if (this.lastPrediction && this.currentRate) {
      const v = ((this.lastPrediction - this.currentRate) / this.currentRate) * 100;
      this.alertMessage = Math.abs(v) >= 0.5
        ? `Tendance forte : ${v > 0 ? '+' : ''}${v.toFixed(2)}% sur ${this.days} jours`
        : null;
      this.alertUp = v > 0;
    }
  }

  get variationPct(): number {
    if (!this.currentRate || !this.lastPrediction) return 0;
    return ((this.lastPrediction - this.currentRate) / this.currentRate) * 100;
  }

  private buildChart(data: FxResponse): void {
    if (!this.fxChartRef?.nativeElement) return;

    const slicedDates = data.dates.slice(-this.selectedPeriod);
    const slicedVals = data.historic.slice(-this.selectedPeriod);
    const pad = new Array(slicedDates.length).fill(null);
    const padPred = new Array(data.pred_dates.length).fill(null);

    this.chart?.destroy();
    this.chart = new Chart(this.fxChartRef.nativeElement, {
      type: 'line',
      data: {
        labels: [...slicedDates, ...data.pred_dates],
        datasets: [
          {
            label: 'Historique',
            data: [...slicedVals.map(v => +v.toFixed(4)), ...padPred],
            borderColor: '#b9b8b3', borderWidth: 2, pointRadius: 0, tension: 0.3,
          },
          {
            label: 'Prédiction',
            data: [...pad, ...data.predictions.map(v => +v.toFixed(4))],
            borderColor: '#c9974f', borderDash: [5, 5], borderWidth: 2,
            pointRadius: 4, pointBackgroundColor: '#c9974f', tension: 0.3,
          },
          {
            label: 'Max',
            data: [...pad, ...data.upper.map(v => +v.toFixed(4))],
            borderColor: 'transparent', backgroundColor: 'rgba(201,151,79,0.13)',
            fill: '+1', pointRadius: 0,
          },
          {
            label: 'Min',
            data: [...pad, ...data.lower.map(v => +v.toFixed(4))],
            borderColor: 'transparent', fill: false, pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { color: '#8b8a8d', filter: (i) => !['Max', 'Min'].includes(i.text) } },
          tooltip: {
            backgroundColor: 'rgba(18,18,20,0.96)',
            borderColor: 'rgba(255,255,255,0.08)',
            borderWidth: 1, titleColor: '#f1efe8', bodyColor: '#8b8a8d', padding: 10,
          },
        },
        scales: {
          x: { ticks: { color: '#8b8a8d', maxTicksLimit: 8 }, grid: { color: '#1c1c1f' } },
          y: { ticks: { color: '#8b8a8d' }, grid: { color: '#1c1c1f' } },
        },
      },
    });
  }

  exportCSV(): void {
    if (!this.predictions.length) return;
    const rows = this.predictions.map(p => `${p.date},${p.prediction},${p.lower},${p.upper}`);
    const csv = ['Date,Prédiction,Min (95%),Max (95%)', ...rows].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `fx_${this.selectedDevise}_${this.days}j.csv`;
    a.click();
  }

  convert(): string {
    if (!this.currentRate || !this.amount) return '—';
    return (this.amount * this.currentRate).toFixed(2);
  }
}
