import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { FxResponse } from '../interfaces/FxResponse';
import { environment } from '../env/environment';
import { BacktestResult } from '../interfaces/Backtest';
import { CompareResponse } from '../interfaces/CompareResponse';
import { AlertsResponse } from '../interfaces/NewsAlert';

// Le premier entraînement Prophet d'une devise peut prendre plusieurs
// dizaines de secondes ; /compare entraîne jusqu'à 4 devises. Un timeout
// généreux évite qu'une requête bloquée reste "en chargement" indéfiniment.
const REQUEST_TIMEOUT_MS = 90_000;

@Injectable({
  providedIn: 'root',
})
export class FxService {

  private apiUrl = environment.apiUrl;
  constructor(private http: HttpClient) {}

  predict(devise:string,days:number): Observable<FxResponse> {
    return this.http.get<FxResponse>(`${this.apiUrl}/predict?devise=${devise}&days=${days}`)
      .pipe(timeout(REQUEST_TIMEOUT_MS));
  }

  backtest(devise: string): Observable<BacktestResult> {
  return this.http.get<BacktestResult>(
    `${this.apiUrl}/backtest?devise=${devise}`
  ).pipe(timeout(REQUEST_TIMEOUT_MS));
}
compare(days: number): Observable<CompareResponse> {
  return this.http.get<CompareResponse>(`${this.apiUrl}/compare?days=${days}`)
    .pipe(timeout(REQUEST_TIMEOUT_MS));
}

alerts(devise: string): Observable<AlertsResponse> {
  return this.http.get<AlertsResponse>(`${this.apiUrl}/alerts?devise=${devise}`)
    .pipe(timeout(REQUEST_TIMEOUT_MS));
}

}

  
