/**
 * Illustrative company metadata for the synthetic sample.
 * Market caps and anchor prices are not live quotes.
 */

export interface CompanySeed {
  ticker: string;
  companyName: string;
  sector: string;
  sectorSlug: string;
  industry: string;
  marketCap: number;
  targetPrice: number;
  baseVolume: number;
  beta: number;
  alpha: number;
  idioVol: number;
}

const SECTOR_NAMES: Record<string, string> = {
  technology: "Technology",
  healthcare: "Healthcare",
  financials: "Financials",
  "consumer-discretionary": "Consumer Discretionary",
  industrials: "Industrials",
  energy: "Energy",
  "communication-services": "Communication Services",
};

type Row = [
  ticker: string,
  companyName: string,
  sectorSlug: string,
  industry: string,
  marketCap: number,
  targetPrice: number,
  baseVolume: number,
  beta: number,
  alpha: number,
  idioVol: number,
];

const ROWS: Row[] = [
  ["AAPL", "Apple Inc.", "technology", "Consumer Electronics", 3_400_000_000_000, 228.4, 52_000_000, 1.12, 0.04, 0.18],
  ["MSFT", "Microsoft Corp.", "technology", "Software—Infrastructure", 3_150_000_000_000, 428.6, 22_000_000, 1.05, 0.045, 0.17],
  ["NVDA", "NVIDIA Corp.", "technology", "Semiconductors", 3_250_000_000_000, 182.5, 210_000_000, 1.55, 0.11, 0.34],
  ["AVGO", "Broadcom Inc.", "technology", "Semiconductors", 1_120_000_000_000, 178.2, 22_000_000, 1.22, 0.07, 0.26],
  ["ORCL", "Oracle Corp.", "technology", "Software—Infrastructure", 480_000_000_000, 168.4, 9_500_000, 1.02, 0.03, 0.2],
  ["CRM", "Salesforce Inc.", "technology", "Software—Application", 270_000_000_000, 292.1, 6_200_000, 1.18, 0.025, 0.24],
  ["AMD", "Advanced Micro Devices Inc.", "technology", "Semiconductors", 240_000_000_000, 158.7, 48_000_000, 1.48, 0.06, 0.36],
  ["INTC", "Intel Corp.", "technology", "Semiconductors", 100_000_000_000, 23.4, 46_000_000, 1.15, -0.02, 0.28],
  ["ADBE", "Adobe Inc.", "technology", "Software—Application", 195_000_000_000, 512.6, 3_400_000, 1.16, 0.03, 0.24],
  ["CSCO", "Cisco Systems Inc.", "technology", "Communication Equipment", 220_000_000_000, 52.8, 18_000_000, 0.92, 0.015, 0.18],
  ["IBM", "International Business Machines Corp.", "technology", "Information Technology Services", 185_000_000_000, 218.3, 4_800_000, 0.88, 0.01, 0.17],
  ["NOW", "ServiceNow Inc.", "technology", "Software—Application", 190_000_000_000, 892.4, 1_600_000, 1.2, 0.05, 0.28],
  ["INTU", "Intuit Inc.", "technology", "Software—Application", 180_000_000_000, 642.5, 1_800_000, 1.14, 0.04, 0.24],
  ["QCOM", "Qualcomm Inc.", "technology", "Semiconductors", 190_000_000_000, 168.9, 8_400_000, 1.24, 0.03, 0.27],
  ["TXN", "Texas Instruments Inc.", "technology", "Semiconductors", 175_000_000_000, 198.2, 5_200_000, 1.08, 0.02, 0.2],
  ["AMAT", "Applied Materials Inc.", "technology", "Semiconductor Equipment", 155_000_000_000, 184.6, 6_100_000, 1.32, 0.045, 0.28],
  ["UNH", "UnitedHealth Group Inc.", "healthcare", "Healthcare Plans", 450_000_000_000, 542.3, 3_600_000, 0.72, 0.03, 0.18],
  ["JNJ", "Johnson & Johnson", "healthcare", "Drug Manufacturers", 385_000_000_000, 162.8, 7_200_000, 0.58, 0.015, 0.14],
  ["LLY", "Eli Lilly and Co.", "healthcare", "Drug Manufacturers", 760_000_000_000, 842.1, 3_100_000, 0.68, 0.08, 0.24],
  ["PFE", "Pfizer Inc.", "healthcare", "Drug Manufacturers", 150_000_000_000, 28.6, 32_000_000, 0.66, -0.01, 0.2],
  ["ABBV", "AbbVie Inc.", "healthcare", "Drug Manufacturers", 320_000_000_000, 186.4, 6_400_000, 0.62, 0.025, 0.18],
  ["MRK", "Merck & Co. Inc.", "healthcare", "Drug Manufacturers", 265_000_000_000, 112.7, 9_800_000, 0.55, 0.02, 0.17],
  ["TMO", "Thermo Fisher Scientific Inc.", "healthcare", "Diagnostics & Research", 185_000_000_000, 548.2, 1_500_000, 0.92, 0.03, 0.2],
  ["ABT", "Abbott Laboratories", "healthcare", "Medical Devices", 205_000_000_000, 118.5, 5_400_000, 0.7, 0.02, 0.16],
  ["DHR", "Danaher Corp.", "healthcare", "Diagnostics & Research", 155_000_000_000, 248.9, 2_200_000, 0.9, 0.025, 0.19],
  ["AMGN", "Amgen Inc.", "healthcare", "Biotechnology", 165_000_000_000, 312.4, 2_600_000, 0.64, 0.02, 0.18],
  ["JPM", "JPMorgan Chase & Co.", "financials", "Banks—Diversified", 710_000_000_000, 228.5, 9_200_000, 1.12, 0.03, 0.2],
  ["BAC", "Bank of America Corp.", "financials", "Banks—Diversified", 325_000_000_000, 42.8, 36_000_000, 1.22, 0.02, 0.22],
  ["WFC", "Wells Fargo & Co.", "financials", "Banks—Diversified", 240_000_000_000, 64.2, 16_000_000, 1.18, 0.015, 0.22],
  ["GS", "Goldman Sachs Group Inc.", "financials", "Capital Markets", 175_000_000_000, 548.6, 2_100_000, 1.28, 0.025, 0.22],
  ["MS", "Morgan Stanley", "financials", "Capital Markets", 185_000_000_000, 118.4, 5_800_000, 1.26, 0.025, 0.22],
  ["V", "Visa Inc.", "financials", "Credit Services", 560_000_000_000, 312.8, 6_200_000, 0.96, 0.04, 0.16],
  ["MA", "Mastercard Inc.", "financials", "Credit Services", 445_000_000_000, 498.2, 2_800_000, 0.98, 0.04, 0.17],
  ["AXP", "American Express Co.", "financials", "Credit Services", 165_000_000_000, 268.4, 2_700_000, 1.2, 0.03, 0.22],
  ["BLK", "BlackRock Inc.", "financials", "Asset Management", 140_000_000_000, 968.5, 620_000, 1.18, 0.03, 0.2],
  ["C", "Citigroup Inc.", "financials", "Banks—Diversified", 145_000_000_000, 68.4, 14_000_000, 1.32, 0.01, 0.24],
  ["AMZN", "Amazon.com Inc.", "consumer-discretionary", "Internet Retail", 2_050_000_000_000, 196.4, 38_000_000, 1.18, 0.045, 0.24],
  ["TSLA", "Tesla Inc.", "consumer-discretionary", "Auto Manufacturers", 820_000_000_000, 248.6, 92_000_000, 1.62, 0.05, 0.46],
  ["HD", "Home Depot Inc.", "consumer-discretionary", "Home Improvement Retail", 385_000_000_000, 392.5, 3_400_000, 0.98, 0.03, 0.18],
  ["MCD", "McDonald's Corp.", "consumer-discretionary", "Restaurants", 215_000_000_000, 298.4, 3_100_000, 0.68, 0.025, 0.15],
  ["NKE", "Nike Inc.", "consumer-discretionary", "Footwear & Accessories", 115_000_000_000, 78.6, 7_800_000, 1.02, 0.01, 0.22],
  ["SBUX", "Starbucks Corp.", "consumer-discretionary", "Restaurants", 110_000_000_000, 96.4, 8_200_000, 0.9, 0.015, 0.2],
  ["LOW", "Lowe's Companies Inc.", "consumer-discretionary", "Home Improvement Retail", 145_000_000_000, 268.2, 2_400_000, 1.02, 0.03, 0.2],
  ["BKNG", "Booking Holdings Inc.", "consumer-discretionary", "Travel Services", 155_000_000_000, 4280, 280_000, 1.14, 0.035, 0.24],
  ["CAT", "Caterpillar Inc.", "industrials", "Farm & Heavy Construction Machinery", 185_000_000_000, 392.4, 2_800_000, 1.14, 0.03, 0.22],
  ["GE", "GE Aerospace", "industrials", "Aerospace & Defense", 220_000_000_000, 186.5, 5_200_000, 1.16, 0.035, 0.22],
  ["HON", "Honeywell International Inc.", "industrials", "Conglomerates", 145_000_000_000, 218.6, 2_600_000, 1.04, 0.02, 0.17],
  ["UPS", "United Parcel Service Inc.", "industrials", "Integrated Freight & Logistics", 105_000_000_000, 132.4, 3_200_000, 1.02, 0.01, 0.18],
  ["BA", "Boeing Co.", "industrials", "Aerospace & Defense", 135_000_000_000, 168.2, 7_400_000, 1.28, -0.005, 0.3],
  ["DE", "Deere & Company", "industrials", "Farm & Heavy Construction Machinery", 125_000_000_000, 428.5, 1_500_000, 1.1, 0.025, 0.22],
  ["RTX", "RTX Corp.", "industrials", "Aerospace & Defense", 160_000_000_000, 124.8, 5_100_000, 0.96, 0.02, 0.18],
  ["XOM", "Exxon Mobil Corp.", "energy", "Oil & Gas Integrated", 490_000_000_000, 118.6, 16_000_000, 0.9, 0.02, 0.22],
  ["CVX", "Chevron Corp.", "energy", "Oil & Gas Integrated", 285_000_000_000, 156.4, 8_400_000, 0.94, 0.018, 0.21],
  ["COP", "ConocoPhillips", "energy", "Oil & Gas E&P", 135_000_000_000, 112.8, 6_800_000, 1.12, 0.02, 0.28],
  ["SLB", "SLB Ltd.", "energy", "Oil & Gas Equipment & Services", 65_000_000_000, 44.2, 9_600_000, 1.18, 0.01, 0.28],
  ["EOG", "EOG Resources Inc.", "energy", "Oil & Gas E&P", 68_000_000_000, 128.5, 3_200_000, 1.16, 0.015, 0.28],
  ["GOOGL", "Alphabet Inc.", "communication-services", "Internet Content & Information", 2_150_000_000_000, 172.4, 24_000_000, 1.08, 0.045, 0.2],
  ["META", "Meta Platforms Inc.", "communication-services", "Internet Content & Information", 1_520_000_000_000, 582.6, 14_000_000, 1.24, 0.06, 0.3],
  ["NFLX", "Netflix Inc.", "communication-services", "Entertainment", 325_000_000_000, 728.4, 3_400_000, 1.12, 0.04, 0.3],
  ["DIS", "Walt Disney Co.", "communication-services", "Entertainment", 185_000_000_000, 98.6, 9_200_000, 1.08, 0.01, 0.22],
  ["CMCSA", "Comcast Corp.", "communication-services", "Telecom Services", 160_000_000_000, 42.8, 16_000_000, 0.9, 0.005, 0.18],
  ["T", "AT&T Inc.", "communication-services", "Telecom Services", 170_000_000_000, 22.4, 34_000_000, 0.62, -0.005, 0.16],
  ["VZ", "Verizon Communications Inc.", "communication-services", "Telecom Services", 180_000_000_000, 44.6, 18_000_000, 0.48, 0, 0.14],
];

function rowToSeed(row: Row): CompanySeed {
  const [ticker, companyName, sectorSlug, industry, marketCap, targetPrice, baseVolume, beta, alpha, idioVol] =
    row;
  const sector = SECTOR_NAMES[sectorSlug];
  if (!sector) throw new Error(`Unknown sector slug ${sectorSlug}`);
  return {
    ticker,
    companyName,
    sector,
    sectorSlug,
    industry,
    marketCap,
    targetPrice,
    baseVolume,
    beta,
    alpha,
    idioVol,
  };
}

export const COMPANIES: CompanySeed[] = ROWS.map(rowToSeed);

export const SECTOR_ORDER = Object.entries(SECTOR_NAMES).map(([slug, name]) => ({ slug, name }));
