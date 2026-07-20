export interface NewsAlert {
  title: string;
  url: string;
  source: string;
  seendate: string;
}

export interface AlertsResponse {
  alerts: NewsAlert[];
  error?: string;
}
