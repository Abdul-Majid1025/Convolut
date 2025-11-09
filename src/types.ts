export type ReturnRecord = {
  INSTRUMENT_ID: string;
  PORTFOLIO_ID: string;
  Market_Value_start: number;
  Market_Value_end: number;
  Return: number;
  REPORTING_DATE?: string;
};

export type HighValueRecord = {
  PORTFOLIO_ID: string;
  INSTRUMENT_ID: string;
  Market_Value: number;
  NAME?: string;
};
