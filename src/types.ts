/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Currency {
  code: string;
  name: string;
  flag: string;
  country: string;
}

export interface ExchangeRateData {
  base: string;
  rates: Record<string, number>;
  lastUpdate: string;
  nextUpdate: string;
}

export interface HistoryPoint {
  date: string;
  rate: number;
}
