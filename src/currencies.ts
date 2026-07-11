/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Currency } from "./types";

export const CURRENCIES: Currency[] = [
  { code: "KRW", name: "대한민국 원", flag: "🇰🇷", country: "대한민국" },
  { code: "USD", name: "미국 달러", flag: "🇺🇸", country: "미국" },
  { code: "JPY", name: "일본 엔", flag: "🇯🇵", country: "일본" },
  { code: "EUR", name: "유로", flag: "🇪🇺", country: "유럽연합" },
  { code: "CNY", name: "중국 위안", flag: "🇨🇳", country: "중국" },
  { code: "GBP", name: "영국 파운드", flag: "🇬🇧", country: "영국" },
  { code: "AUD", name: "호주 달러", flag: "🇦🇺", country: "호주" },
  { code: "CAD", name: "캐나다 달러", flag: "🇨🇦", country: "캐나다" },
  { code: "CHF", name: "스위스 프랑", flag: "🇨🇭", country: "스위스" },
  { code: "SGD", name: "싱가포르 달러", flag: "🇸🇬", country: "싱가포르" },
  { code: "HKD", name: "홍콩 달러", flag: "🇭🇰", country: "홍콩" },
  { code: "NZD", name: "뉴질랜드 달러", flag: "🇳🇿", country: "뉴질랜드" },
  { code: "THB", name: "태국 바트", flag: "🇹🇭", country: "태국" },
  { code: "VND", name: "베트남 동", flag: "🇻🇳", country: "베트남" },
  { code: "PHP", name: "필리핀 페소", flag: "🇵🇭", country: "필리핀" },
  { code: "TWD", name: "신대만 달러", flag: "🇹🇼", country: "대만" },
  { code: "MYR", name: "말레이시아 링깃", flag: "🇲🇾", country: "말레이시아" },
  { code: "IDR", name: "인도네시아 루피아", flag: "🇮🇩", country: "인도네시아" },
  { code: "INR", name: "인도 루피", flag: "🇮🇳", country: "인도" },
  { code: "BRL", name: "브라질 헤알", flag: "🇧🇷", country: "브라질" },
  { code: "MXN", name: "멕시코 페소", flag: "🇲🇽", country: "멕시코" },
  { code: "RUB", name: "러시아 루블", flag: "🇷🇺", country: "러시아" },
  { code: "ZAR", name: "남아프리카 공화국 랜드", flag: "🇿🇦", country: "남아프리카" },
  { code: "AED", name: "아랍에미리트 디르함", flag: "🇦🇪", country: "아랍에미리트" },
  { code: "SAR", name: "사우디아라비아 리얄", flag: "🇸🇦", country: "사우디아라비아" },
  { code: "TRY", name: "터키 리라", flag: "🇹🇷", country: "터키" },
];

export const getCurrencyByCode = (code: string): Currency => {
  const found = CURRENCIES.find((c) => c.code === code);
  if (found) return found;
  // Fallback for any other currencies that might be in the API but not in the popular list
  return {
    code,
    name: `${code} 국외 통화`,
    flag: "🌐",
    country: code,
  };
};
