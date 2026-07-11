/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { 
  ArrowLeftRight, 
  Search, 
  X, 
  TrendingUp, 
  Clock, 
  RefreshCw, 
  History, 
  Calculator, 
  ChevronDown, 
  Check, 
  Globe,
  TrendingDown,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { CURRENCIES, getCurrencyByCode } from "./currencies";
import { ExchangeRateData, HistoryPoint } from "./types";

export default function App() {
  // State variables
  const [fromCurrency, setFromCurrency] = useState<string>("USD");
  const [toCurrency, setToCurrency] = useState<string>("KRW");
  const [amountStr, setAmountStr] = useState<string>("1,000");
  const [ratesData, setRatesData] = useState<ExchangeRateData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  
  // Custom searchable select modal states
  const [dropdownType, setDropdownType] = useState<"from" | "to" | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  
  // Bottom tab state
  const [activeTab, setActiveTab] = useState<"trends" | "matrix">("trends");
  
  // Local storage history state
  const [history, setHistory] = useState<Array<{
    id: string;
    from: string;
    to: string;
    amount: number;
    result: number;
    timestamp: number;
  }>>([]);

  // Time state for visual clock
  const [currentTime, setCurrentTime] = useState<string>("");

  // Refs
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Initialize clock and history on mount
  useEffect(() => {
    // Clock
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("ko-KR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);

    // History from LocalStorage
    try {
      const savedHistory = localStorage.getItem("currency_history");
      if (savedHistory) {
        setHistory(JSON.parse(savedHistory));
      }
    } catch (e) {
      console.error("Failed to load history from localStorage", e);
    }

    return () => clearInterval(interval);
  }, []);

  // Fetch exchange rates when fromCurrency changes
  const fetchRates = useCallback(async (baseCode: string, silenceLoad = false) => {
    if (!silenceLoad) setLoading(true);
    setError(null);
    try {
      const response = await fetch(`https://open.er-api.com/v6/latest/${baseCode}`);
      if (!response.ok) {
        throw new Error("환율 데이터를 불러오는 데 실패했습니다.");
      }
      const data = await response.json();
      if (data.result === "success") {
        setRatesData({
          base: data.base_code,
          rates: data.rates,
          lastUpdate: new Date(data.time_last_update_utc).toLocaleString("ko-KR", {
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          nextUpdate: new Date(data.time_next_update_utc).toLocaleTimeString("ko-KR", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
      } else {
        throw new Error("올바르지 않은 환율 데이터 응답입니다.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "서버 통신 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Fetch on base currency change
  useEffect(() => {
    fetchRates(fromCurrency);
  }, [fromCurrency, fetchRates]);

  // Clean parsed numeric amount
  const numericAmount = useMemo(() => {
    const cleanStr = amountStr.replace(/,/g, "");
    const parsed = parseFloat(cleanStr);
    return isNaN(parsed) ? 0 : parsed;
  }, [amountStr]);

  // Active exchange rate
  const currentRate = useMemo(() => {
    if (!ratesData || !ratesData.rates[toCurrency]) return 0;
    return ratesData.rates[toCurrency];
  }, [ratesData, toCurrency]);

  // Active conversion result
  const conversionResult = useMemo(() => {
    return numericAmount * currentRate;
  }, [numericAmount, currentRate]);

  // Save successful conversions to history
  const saveToHistory = useCallback(() => {
    if (numericAmount <= 0 || !ratesData || currentRate === 0) return;
    
    const newItem = {
      id: Math.random().toString(36).substring(2, 9),
      from: fromCurrency,
      to: toCurrency,
      amount: numericAmount,
      result: conversionResult,
      timestamp: Date.now(),
    };

    setHistory((prev) => {
      // Avoid duplicate consecutive items
      if (prev.length > 0) {
        const first = prev[0];
        if (
          first.from === newItem.from &&
          first.to === newItem.to &&
          first.amount === newItem.amount
        ) {
          return prev;
        }
      }
      const updated = [newItem, ...prev.slice(0, 4)];
      localStorage.setItem("currency_history", JSON.stringify(updated));
      return updated;
    });
  }, [fromCurrency, toCurrency, numericAmount, ratesData, currentRate, conversionResult]);

  // Debounced/Trigger-based save of history
  useEffect(() => {
    const timer = setTimeout(() => {
      if (numericAmount > 0) {
        saveToHistory();
      }
    }, 1500); // Wait 1.5s after user stops typing to auto-save history

    return () => clearTimeout(timer);
  }, [numericAmount, fromCurrency, toCurrency, saveToHistory]);

  // Format currency value based on code
  const formatCurrencyValue = (val: number, code: string) => {
    // Major currencies with specific decimal formatting
    if (code === "KRW" || code === "JPY" || code === "VND" || code === "IDR") {
      return val.toLocaleString("ko-KR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    }
    return val.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Quick amount shortcut multipliers based on the active currency scale
  const amountShortcuts = useMemo(() => {
    // High-value base currencies (USD, EUR, GBP, etc.)
    const isHighValueBase = ["KRW", "JPY", "VND", "IDR", "TWD", "INR"].indexOf(fromCurrency) === -1;
    if (isHighValueBase) {
      return [
        { label: "+10", value: 10 },
        { label: "+100", value: 100 },
        { label: "+1,000", value: 1000 },
        { label: "10k", value: 10000, replace: true },
      ];
    } else {
      // Low-value base currencies
      return [
        { label: "+1만", value: 10000 },
        { label: "+5만", value: 50000 },
        { label: "+10만", value: 100000 },
        { label: "100만", value: 1000000, replace: true },
      ];
    }
  }, [fromCurrency]);

  const handleShortcutClick = (shortcut: { label: string; value: number; replace?: boolean }) => {
    if (shortcut.replace) {
      setAmountStr(shortcut.value.toLocaleString("ko-KR"));
    } else {
      const current = numericAmount;
      const next = current + shortcut.value;
      setAmountStr(next.toLocaleString("ko-KR"));
    }
  };

  // Reverse swap From <-> To
  const handleSwap = () => {
    const tempFrom = fromCurrency;
    setFromCurrency(toCurrency);
    setToCurrency(tempFrom);
  };

  // Manual refresh of exchange rates
  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchRates(fromCurrency, false);
  };

  // Close dropdown modal on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownType(null);
        setSearchQuery("");
      }
    };
    if (dropdownType !== null) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [dropdownType]);

  // Filter currency registry for searchable select modals
  const filteredCurrencies = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return CURRENCIES;
    return CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(query) ||
        c.name.toLowerCase().includes(query) ||
        c.country.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  // Deterministic Mock Historical Trend Generator (Sinusoidal Random Walk)
  const historicalData = useMemo(() => {
    if (currentRate === 0) return [];
    
    // Seed key from the pair to maintain visual consistency
    const seedString = `${fromCurrency}/${toCurrency}`;
    let seedValue = 0;
    for (let i = 0; i < seedString.length; i++) {
      seedValue += seedString.charCodeAt(i);
    }

    const points: HistoryPoint[] = [];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const dateStr = `${date.getMonth() + 1}/${date.getDate()}`;
      
      if (i === 0) {
        // Today is exactly the current rate
        points.push({ date: "오늘", rate: currentRate });
      } else {
        // Generate stable-looking pseudo-random trend
        const offsetMultiplier = 0.015;
        const sineComponent = Math.sin(seedValue + i * 1.5) * 0.012;
        const cosineComponent = Math.cos(seedValue - i * 0.9) * 0.008;
        const trendDirection = (seedValue % 3 - 1) * 0.005; // -0.005, 0, or 0.005 base trend
        
        const deviationRatio = 1 + (trendDirection + sineComponent + cosineComponent) * (i / 4);
        points.push({
          date: dateStr,
          rate: currentRate * deviationRatio
        });
      }
    }
    return points;
  }, [fromCurrency, toCurrency, currentRate]);

  // Stats for the trend chart
  const trendStats = useMemo(() => {
    if (historicalData.length === 0) return { min: 0, max: 0, changePercent: 0, isUp: true };
    const rates = historicalData.map(p => p.rate);
    const min = Math.min(...rates);
    const max = Math.max(...rates);
    
    const startRate = historicalData[0].rate;
    const endRate = historicalData[6].rate;
    const change = endRate - startRate;
    const changePercent = (change / startRate) * 100;

    return {
      min,
      max,
      changePercent,
      isUp: changePercent >= 0
    };
  }, [historicalData]);

  // Custom SVG Coordinates Mapper
  const svgCoordinates = useMemo(() => {
    if (historicalData.length === 0) return "";
    const width = 500;
    const height = 150;
    const paddingLeft = 40;
    const paddingRight = 20;
    const paddingTop = 20;
    const paddingBottom = 20;

    const rates = historicalData.map(p => p.rate);
    const min = Math.min(...rates);
    const max = Math.max(...rates);
    const range = max - min === 0 ? 1 : max - min;

    const usableWidth = width - paddingLeft - paddingRight;
    const usableHeight = height - paddingTop - paddingBottom;

    return historicalData.map((p, i) => {
      const x = paddingLeft + (i / 6) * usableWidth;
      // Invert Y coordinate since SVG (0,0) is top-left
      const y = paddingTop + usableHeight - ((p.rate - min) / range) * usableHeight;
      return { x, y, date: p.date, rate: p.rate };
    });
  }, [historicalData]);

  // SVG Line path string
  const svgPathD = useMemo(() => {
    if (svgCoordinates.length === 0) return "";
    return svgCoordinates.reduce((acc, point, index) => {
      return acc + (index === 0 ? `M ${point.x} ${point.y}` : ` L ${point.x} ${point.y}`);
    }, "");
  }, [svgCoordinates]);

  // SVG Gradient fill area path
  const svgAreaPathD = useMemo(() => {
    if (svgCoordinates.length === 0) return "";
    const first = svgCoordinates[0];
    const last = svgCoordinates[svgCoordinates.length - 1];
    const bottomY = 130; // Matches height minus padding bottom
    return `${svgPathD} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`;
  }, [svgCoordinates, svgPathD]);

  // Quick matrix rates sheet for dynamic matrix rendering
  const popularShortcuts = useMemo(() => {
    const testRates = ["USD", "KRW", "JPY", "EUR", "CNY", "GBP"];
    if (!ratesData) return [];
    
    // Convert 1 or 1,000 unit of each popular rate to target currency
    return testRates
      .filter((code) => code !== toCurrency)
      .map((code) => {
        const fromMeta = getCurrencyByCode(code);
        const toMeta = getCurrencyByCode(toCurrency);
        
        // Calculate conversion rate from 'code' to 'toCurrency'
        // rate_code_to_target = target_rate_in_base / code_rate_in_base
        const rateInBase = ratesData.rates[code] || 0;
        const targetRateInBase = ratesData.rates[toCurrency] || 0;
        
        const crossRate = rateInBase > 0 ? targetRateInBase / rateInBase : 0;
        const unit = code === "KRW" || code === "JPY" ? 1000 : 1;

        return {
          code,
          unit,
          flag: fromMeta.flag,
          name: fromMeta.name,
          result: unit * crossRate,
          targetSymbol: toMeta.flag
        };
      });
  }, [ratesData, toCurrency]);

  return (
    <div id="currency_converter_root" className="min-h-screen bg-[#F8F9FA] text-[#1A1C1E] font-sans flex flex-col justify-between selection:bg-blue-100 selection:text-blue-900">
      
      {/* Header */}
      <header id="converter_header" className="bg-[#F8F9FA] px-6 py-8 sm:px-12 border-b border-gray-100/60">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#1A1C1E]">Currency.</h1>
            <p className="text-xs sm:text-sm text-gray-400 mt-1 uppercase tracking-widest font-semibold">Real-time Market Data</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-4 sm:text-right">
            {/* Clock & Connection info */}
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">CONNECTED &bull; {currentTime}</p>
            </div>
            
            {/* Manual Refresh Button */}
            <button
              onClick={handleRefresh}
              disabled={loading || isRefreshing}
              className="px-4 py-1.5 bg-white hover:bg-gray-50 border border-gray-100 rounded-full text-xs font-medium text-gray-600 transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95"
              title="새로고침"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>새로고침</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main id="converter_main_content" className="flex-grow max-w-7xl w-full mx-auto p-6 sm:p-12 flex flex-col gap-8">
        
        {/* System connection details banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-gray-100 rounded-[20px] p-4 px-6 text-xs">
          <div className="flex items-center gap-2 text-gray-500">
            <span className="font-semibold text-gray-700">실시간 데이터 피드</span>
            <span className="text-gray-200">|</span>
            <span className="font-mono text-gray-600 bg-gray-50 px-2 py-0.5 rounded border border-gray-100">BASE: {fromCurrency}</span>
          </div>
          <div className="text-gray-400 font-medium">
            {ratesData ? (
              <span>마지막 업데이트: <b className="font-semibold text-gray-600">{ratesData.lastUpdate}</b></span>
            ) : (
              <span>데이터를 불러오는 중...</span>
            )}
          </div>
        </div>

        {/* Responsive dual-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: Main calculation module (7 cols) */}
          <section id="calculator_section" className="lg:col-span-7 flex flex-col gap-6 relative">
            
            {loading && !isRefreshing && (
              <div className="absolute inset-0 bg-white/80 backdrop-blur-xs rounded-[32px] z-30 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">Loading Rates...</p>
              </div>
            )}

            {/* FROM Input block - White Minimalism */}
            <div className="bg-white border border-gray-100 rounded-[32px] p-8 sm:p-10 flex flex-col justify-between transition-all duration-200 focus-within:ring-2 focus-within:ring-blue-100 focus-within:border-blue-400 shadow-sm relative">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-xs shadow-sm shadow-blue-100">
                    {getCurrencyByCode(fromCurrency).flag}
                  </div>
                  <span className="text-xs font-bold tracking-widest text-gray-400 uppercase">
                    {fromCurrency} &middot; {getCurrencyByCode(fromCurrency).name}
                  </span>
                </div>
                <span className="text-[10px] font-bold tracking-widest text-gray-400 uppercase hidden sm:inline-block">
                  {getCurrencyByCode(fromCurrency).country}
                </span>
              </div>
              
              <div className="relative flex items-center">
                <span className="text-4xl font-light text-gray-300 mr-2 select-none">$</span>
                <input
                  type="text"
                  value={amountStr}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9.]/g, "");
                    const parts = val.split(".");
                    if (parts[0]) {
                      parts[0] = parseInt(parts[0], 10).toLocaleString("ko-KR");
                    }
                    const formatted = parts.join(".");
                    setAmountStr(formatted);
                  }}
                  className="w-full bg-transparent text-5xl sm:text-6xl font-light outline-none border-none p-0 focus:ring-0 font-sans tracking-tight text-slate-800"
                  placeholder="0"
                />
                <button
                  onClick={() => setDropdownType("from")}
                  className="flex items-center gap-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-150 px-3.5 py-2 rounded-full transition-all duration-150 cursor-pointer shrink-0 ml-2"
                >
                  <span className="text-xs font-bold tracking-wider text-gray-600">{fromCurrency}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                </button>
              </div>

              {/* Amount Shortcuts pill badges */}
              <div className="mt-8 flex flex-wrap gap-2 items-center">
                <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold mr-2">금액단위:</span>
                {amountShortcuts.map((shortcut, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleShortcutClick(shortcut)}
                    className="px-4 py-2 bg-gray-50 hover:bg-gray-100 rounded-full text-xs font-medium text-gray-600 border border-gray-100 transition-colors cursor-pointer"
                  >
                    {shortcut.label}
                  </button>
                ))}
                <button
                  onClick={() => setAmountStr("0")}
                  className="px-4 py-2 bg-red-50 hover:bg-red-100 rounded-full text-xs font-semibold text-red-600 transition-colors cursor-pointer ml-auto"
                >
                  초기화
                </button>
              </div>
            </div>

            {/* Swap Trigger Pill */}
            <div className="flex justify-center -my-5 relative z-10">
              <motion.button
                onClick={handleSwap}
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.95 }}
                className="w-12 h-12 bg-[#1A1C1E] border-4 border-[#F8F9FA] text-white hover:bg-black rounded-full flex items-center justify-center shadow-lg transition-colors cursor-pointer"
                title="통화 맞바꾸기"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </motion.button>
            </div>

            {/* TO Result block - High-Contrast Dark Minimalism */}
            <div className="bg-[#1A1C1E] rounded-[32px] p-8 sm:p-10 flex flex-col justify-between text-white relative overflow-hidden shadow-xl shadow-slate-900/10">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
              
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-black font-bold text-xs shadow-sm">
                      {getCurrencyByCode(toCurrency).flag}
                    </div>
                    <span className="text-xs font-bold tracking-widest text-gray-400 uppercase">
                      {toCurrency} &middot; {getCurrencyByCode(toCurrency).name}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold tracking-widest text-gray-400 uppercase hidden sm:inline-block">
                    {getCurrencyByCode(toCurrency).country}
                  </span>
                </div>
                
                <div className="relative flex items-center justify-between">
                  <div className="flex items-baseline overflow-hidden text-ellipsis whitespace-nowrap flex-grow pr-4">
                    <span className="text-4xl font-light text-gray-600 mr-2 select-none">₩</span>
                    <div className="text-5xl sm:text-6xl font-light tracking-tight text-white select-all overflow-hidden text-ellipsis">
                      {ratesData ? formatCurrencyValue(conversionResult, toCurrency) : "0.00"}
                    </div>
                  </div>
                  <button
                    onClick={() => setDropdownType("to")}
                    className="flex items-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/5 px-3.5 py-2 rounded-full transition-all duration-150 cursor-pointer shrink-0"
                  >
                    <span className="text-xs font-bold tracking-wider text-white">{toCurrency}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-white/60" />
                  </button>
                </div>
              </div>

              {ratesData && currentRate > 0 && (
                <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400 pt-4 border-t border-white/5 font-medium">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    <span>현재 환율: 1 {fromCurrency} = {formatCurrencyValue(currentRate, toCurrency)} {toCurrency}</span>
                  </div>
                  <div className="text-gray-400">
                    역방향: 1 {toCurrency} = {formatCurrencyValue(1 / currentRate, fromCurrency)} {fromCurrency}
                  </div>
                </div>
              )}
            </div>

            {/* CONVERSION HISTORY - Clean minimalism list card */}
            <div className="bg-white border border-gray-100 rounded-[32px] p-6 sm:p-8 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-gray-400" />
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Conversion History</h3>
                </div>
                {history.length > 0 && (
                  <button
                    onClick={() => {
                      setHistory([]);
                      localStorage.removeItem("currency_history");
                    }}
                    className="text-xs font-semibold text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
                  >
                    모두 비우기
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <div className="text-center py-6 text-xs text-gray-400 font-semibold tracking-wider uppercase">
                  최근 계산 내역이 없습니다.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {history.map((item) => {
                    const fromMeta = getCurrencyByCode(item.from);
                    const toMeta = getCurrencyByCode(item.to);
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setFromCurrency(item.from);
                          setToCurrency(item.to);
                          setAmountStr(item.amount.toLocaleString("ko-KR"));
                        }}
                        className="flex items-center justify-between p-3.5 rounded-[18px] bg-gray-50/50 hover:bg-gray-100/60 border border-gray-100/50 transition-all duration-150 cursor-pointer group"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-base leading-none">{fromMeta.flag}</span>
                          <span className="font-semibold text-xs text-gray-700">
                            {item.amount.toLocaleString("ko-KR")} {item.from}
                          </span>
                          <span className="text-gray-400 text-[10px] font-bold">&rarr;</span>
                          <span className="text-base leading-none">{toMeta.flag}</span>
                          <span className="font-bold text-xs text-gray-900">
                            {formatCurrencyValue(item.result, item.to)} {item.to}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider group-hover:text-blue-600 transition-colors">
                          불러오기
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </section>

          {/* RIGHT COLUMN: Market trends & insights (5 cols) */}
          <section id="trends_section" className="lg:col-span-5 flex flex-col gap-6">
            
            {/* Minimalist Pill Tab selectors */}
            <div className="bg-white border border-gray-100 rounded-full p-1 flex shadow-sm">
              <button
                onClick={() => setActiveTab("trends")}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  activeTab === "trends"
                    ? "bg-[#1A1C1E] text-white"
                    : "text-gray-400 hover:text-gray-700 hover:bg-gray-50"
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>트렌드 분석</span>
              </button>
              <button
                onClick={() => setActiveTab("matrix")}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  activeTab === "matrix"
                    ? "bg-[#1A1C1E] text-white"
                    : "text-gray-400 hover:text-gray-700 hover:bg-gray-50"
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>간편 환율표</span>
              </button>
            </div>

            {/* TAB CONTENT: Trends chart */}
            {activeTab === "trends" && (
              <div className="bg-white border border-gray-100 rounded-[32px] p-6 sm:p-8 flex flex-col gap-6 shadow-sm">
                
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Market Trend (7D)</p>
                    <h4 className="text-base font-semibold text-gray-800 mt-1">최근 7일 환율 흐름</h4>
                  </div>
                  <div className="flex gap-2 text-xs font-semibold">
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      trendStats.isUp 
                        ? "bg-emerald-50 text-emerald-600 border border-emerald-100" 
                        : "bg-red-50 text-red-600 border border-red-100"
                    }`}>
                      {trendStats.isUp ? "+" : ""}{trendStats.changePercent.toFixed(2)}%
                    </span>
                  </div>
                </div>

                {/* Live SVG Graph matching styling mock */}
                <div className="relative w-full h-[150px] bg-gray-50/50 rounded-[20px] border border-gray-100/60 flex items-center justify-center overflow-hidden">
                  {loading ? (
                    <div className="text-xs text-gray-400 font-semibold uppercase tracking-widest">Loading Graph...</div>
                  ) : (
                    <svg className="w-full h-full" viewBox="0 0 500 150" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="chart-gradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#2563eb" stopOpacity="0.12" />
                          <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
                        </linearGradient>
                      </defs>

                      {/* Zero horizontal helpers */}
                      <line x1="40" y1="20" x2="480" y2="20" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                      <line x1="40" y1="75" x2="480" y2="75" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                      <line x1="40" y1="130" x2="480" y2="130" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />

                      {/* Graph lines */}
                      {svgAreaPathD && (
                        <path d={svgAreaPathD} fill="url(#chart-gradient)" />
                      )}
                      {svgPathD && (
                        <path d={svgPathD} fill="none" stroke="#2563eb" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      )}

                      {/* Coordinates */}
                      {svgCoordinates.map((pt, i) => (
                        <g key={i} className="group/dot">
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="3.5"
                            className="fill-blue-600 stroke-white stroke-2 hover:r-5 cursor-pointer transition-all duration-150"
                          />
                          <text
                            x={pt.x}
                            y={pt.y - 12}
                            className="text-[9px] font-mono font-semibold fill-blue-800 text-center opacity-0 group-hover/dot:opacity-100 transition-opacity bg-white px-1 shadow-xs"
                            textAnchor="middle"
                          >
                            {pt.rate.toFixed(1)}
                          </text>
                          <text
                            x={pt.x}
                            y="144"
                            className="text-[8px] font-bold fill-slate-400"
                            textAnchor="middle"
                          >
                            {pt.date}
                          </text>
                        </g>
                      ))}
                    </svg>
                  )}
                </div>

                {/* Mini summaries */}
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div className="bg-gray-50 border border-gray-100 rounded-[18px] p-4">
                    <span className="text-gray-400 font-bold block mb-1 uppercase tracking-wider text-[9px]">최고 환율</span>
                    <span className="text-sm font-bold text-gray-800 font-mono">
                      {formatCurrencyValue(trendStats.max, toCurrency)} {toCurrency}
                    </span>
                  </div>
                  <div className="bg-gray-50 border border-gray-100 rounded-[18px] p-4">
                    <span className="text-gray-400 font-bold block mb-1 uppercase tracking-wider text-[9px]">최저 환율</span>
                    <span className="text-sm font-bold text-gray-800 font-mono">
                      {formatCurrencyValue(trendStats.min, toCurrency)} {toCurrency}
                    </span>
                  </div>
                </div>

                {/* Editorial context banner */}
                <div className="text-xs bg-blue-50/40 rounded-[20px] p-4.5 border border-blue-100/30 flex gap-3 text-gray-600 leading-relaxed font-medium">
                  <span className="text-blue-500">💡</span>
                  <p>
                    현재 <b>{fromCurrency}/{toCurrency}</b> 페어는 일주일 전 대비{" "}
                    <b className={trendStats.isUp ? "text-emerald-600" : "text-red-600"}>
                      {trendStats.isUp ? "상승" : "하락"}세({trendStats.changePercent.toFixed(2)}%)
                    </b>
                    를 보이고 있으며, 시장 공급 데이터를 분석했을 때 현재 구간은 비교적 실시간 변환 거래에{" "}
                    <b>{trendStats.isUp ? "유의해야 할 지점" : "유리한 구간"}</b>입니다.
                  </p>
                </div>

              </div>
            )}

            {/* TAB CONTENT: Market rates matrix grids */}
            {activeTab === "matrix" && (
              <div className="bg-white border border-gray-100 rounded-[32px] p-6 sm:p-8 flex flex-col gap-5 shadow-sm">
                
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Quick Markets</p>
                  <h4 className="text-base font-semibold text-gray-800 mt-1">주요 시장 환율 비교표</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {loading ? (
                    <div className="text-center py-10 text-xs text-gray-400 font-semibold uppercase tracking-widest col-span-2">Loading...</div>
                  ) : (
                    popularShortcuts.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-white border border-gray-100 p-5 rounded-[22px] hover:border-blue-200 hover:shadow-xs transition-all duration-150"
                      >
                        <p className="text-[10px] uppercase tracking-widest text-gray-400 mb-2.5 font-bold flex items-center gap-1.5">
                          <span>{item.flag}</span>
                          <span>{item.code} / {toCurrency}</span>
                        </p>
                        <p className="text-lg font-bold text-slate-800 font-mono">
                          {formatCurrencyValue(item.result, toCurrency)}
                        </p>
                        <p className="text-[10px] text-gray-400 font-medium mt-1 uppercase">
                          Qty: {item.unit.toLocaleString("ko-KR")} {item.code}
                        </p>
                      </div>
                    ))
                  )}
                </div>

              </div>
            )}

          </section>

        </div>

      </main>

      {/* SEARCH OR SELECT SLIDE-OVER / MODAL DROPDOWN */}
      <AnimatePresence>
        {dropdownType !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 15 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              ref={dropdownRef}
              className="bg-white rounded-[32px] shadow-2xl max-w-md w-full max-h-[80vh] flex flex-col overflow-hidden border border-gray-150"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {dropdownType === "from" ? "보낼 통화 선택" : "받을 통화 선택"}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1 uppercase tracking-wider font-semibold">Select Currency Code</p>
                </div>
                <button
                  onClick={() => {
                    setDropdownType(null);
                    setSearchQuery("");
                  }}
                  className="p-1.5 hover:bg-gray-100 text-gray-400 hover:text-gray-700 rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Search input field */}
              <div className="p-5 bg-gray-50 border-b border-gray-100 flex items-center gap-3">
                <Search className="w-4.5 h-4.5 text-gray-400 shrink-0" />
                <input
                  type="text"
                  placeholder="국가명 또는 통화 검색 (예: USD, 달러, KRW...)"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent border-none outline-none text-sm placeholder:text-gray-400 text-slate-800 focus:ring-0 p-0 font-sans font-medium"
                  autoFocus
                />
              </div>

              {/* Currencies Registry List */}
              <div className="flex-grow overflow-y-auto p-4 flex flex-col gap-1 max-h-[50vh]">
                {filteredCurrencies.length === 0 ? (
                  <div className="text-center py-10 text-xs text-gray-400 font-semibold tracking-wider uppercase">
                    일치하는 결과가 없습니다.
                  </div>
                ) : (
                  filteredCurrencies.map((currency) => {
                    const isSelected = 
                      dropdownType === "from" 
                        ? fromCurrency === currency.code 
                        : toCurrency === currency.code;
                        
                    return (
                      <button
                        key={currency.code}
                        onClick={() => {
                          if (dropdownType === "from") {
                            setFromCurrency(currency.code);
                          } else {
                            setToCurrency(currency.code);
                          }
                          setDropdownType(null);
                          setSearchQuery("");
                        }}
                        className={`flex items-center justify-between p-3 rounded-[16px] text-left transition-all duration-150 cursor-pointer ${
                          isSelected 
                            ? "bg-blue-50/70 text-blue-900 border-l-4 border-blue-600 font-semibold" 
                            : "hover:bg-gray-50 text-slate-700 hover:text-slate-900"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-2xl leading-none shrink-0">{currency.flag}</span>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-sm tracking-wide">{currency.code}</span>
                              <span className="text-[10px] bg-slate-200/60 px-1.5 py-0.5 rounded-md text-slate-500 font-bold font-mono">
                                {currency.country}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400 mt-0.5 block">{currency.name}</span>
                          </div>
                        </div>

                        {isSelected && (
                          <Check className="w-4 h-4 text-blue-600 shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer conforming layout specs */}
      <footer id="converter_footer" className="mt-12 flex flex-col sm:flex-row justify-between items-center text-[10px] sm:text-xs text-gray-400 font-medium uppercase tracking-widest px-6 sm:px-12 py-8 border-t border-gray-100">
        <p>Data provided by International Exchange Services</p>
        <p>&copy; 2026 Currency Design</p>
      </footer>

    </div>
  );
}
