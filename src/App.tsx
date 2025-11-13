import React, { useEffect, useState } from "react";
import axios from "axios";
import styled from "styled-components";
import { Toaster } from "react-hot-toast";
import toast from "react-hot-toast";
import IssuesReport from "./IssuesReport";

interface Position {
  REPORTING_DATE: string;
  INSTRUMENT_ID: string;
  PORTFOLIO_ID: string;
  NOMINAL: number;
  MARKET_VALUE_EUR: number;
}

interface PositionReturn {
  REPORTING_DATE_START: string;
  REPORTING_DATE_END: string;
  INSTRUMENT_ID: string;
  PORTFOLIO_ID: string;
  NOMINAL: number;
  MARKET_VALUE_START_EUR: number;
  MARKET_VALUE_END_EUR: number;
  RETURN_EUR: number;
}

interface PortfolioReturn {
  PORTFOLIO_ID: string;
  RETURN_EUR: number;
}

const AppContainer = styled.div`
  min-height: 100vh;
  background: linear-gradient(135deg, #0f0f1e 0%, #1a1a2e 50%, #16213e 100%);
  padding: 2rem;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: #e0e0e0;
`;

const Header = styled.header`
  margin-bottom: 3rem;
  text-align: center;
`;

const MainTitle = styled.h1`
  font-size: 3rem;
  font-weight: 800;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin: 0 0 0.5rem 0;
  letter-spacing: -1px;
`;

const HeaderSubtitle = styled.p`
  color: #a0a0a0;
  font-size: 1.125rem;
  margin: 0;
`;

const NavTabs = styled.div`
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  padding: 0.5rem;
  max-width: fit-content;
`;

const Tab = styled.button<{ active: boolean }>`
  background: ${props => props.active 
    ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' 
    : 'transparent'};
  border: none;
  border-radius: 8px;
  padding: 0.75rem 1.5rem;
  color: ${props => props.active ? 'white' : '#a0a0a0'};
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: ${props => props.active ? '0 4px 15px rgba(102, 126, 234, 0.4)' : 'none'};

  &:hover {
    color: ${props => props.active ? 'white' : '#e0e0e0'};
    background: ${props => props.active 
      ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' 
      : 'rgba(255, 255, 255, 0.05)'};
  }
`;

const Section = styled.div`
  margin-bottom: 2rem;
`;

const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.5rem;
`;

const SectionTitle = styled.h2`
  font-size: 1.75rem;
  font-weight: 600;
  color: #f0f0f0;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 1rem;
`;

const Badge = styled.span`
  background: rgba(102, 126, 234, 0.2);
  color: #667eea;
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.875rem;
  font-weight: 600;
`;

const StatsCard = styled.div`
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
`;

const StatValue = styled.div`
  font-size: 2rem;
  font-weight: 700;
  background: linear-gradient(135deg, #10b981 0%, #34d399 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
`;

const StatLabel = styled.div`
  font-size: 0.875rem;
  color: #a0a0a0;
  margin-top: 0.25rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
`;

const TableContainer = styled.div`
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
`;

const Thead = styled.thead`
  background: rgba(102, 126, 234, 0.15);
`;

const Th = styled.th`
  padding: 1rem 1.5rem;
  text-align: left;
  font-size: 0.875rem;
  font-weight: 600;
  color: #b0b0b0;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
`;

const Tbody = styled.tbody`
  tr {
    transition: background 0.2s ease;
    
    &:hover {
      background: rgba(255, 255, 255, 0.05);
    }
  }
`;

const Td = styled.td`
  padding: 1rem 1.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  font-size: 0.95rem;
  color: #e0e0e0;
`;

const HighlightValue = styled.span`
  color: #10b981;
  font-weight: 700;
  font-size: 1.05rem;
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 3rem;
  color: #808080;
  font-size: 1rem;
`;

const ControlPanel = styled.div`
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  padding: 2rem;
  margin-bottom: 2rem;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
`;

const ControlRow = styled.div`
  display: flex;
  gap: 1.5rem;
  align-items: flex-end;
  flex-wrap: wrap;
`;

const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1;
  min-width: 200px;
`;

const Label = styled.label`
  font-size: 0.875rem;
  font-weight: 600;
  color: #b0b0b0;
  text-transform: uppercase;
  letter-spacing: 0.5px;
`;

const Select = styled.select`
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  padding: 0.75rem 1rem;
  color: #e0e0e0;
  font-size: 1rem;
  cursor: pointer;
  transition: all 0.3s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(102, 126, 234, 0.5);
  }

  &:focus {
    outline: none;
    border-color: #667eea;
    box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.2);
  }

  option {
    background: #1a1a2e;
  }
`;

const Button = styled.button`
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border: none;
  border-radius: 8px;
  padding: 0.75rem 2rem;
  color: white;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(102, 126, 234, 0.6);
  }

  &:active {
    transform: translateY(0);
  }
`;

const ReturnValue = styled.span<{ value: number }>`
  color: ${props => props.value >= 0 ? '#10b981' : '#ef4444'};
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;

  &::before {
    content: '${props => props.value >= 0 ? '▲' : '▼'}';
    font-size: 0.75rem;
  }
`;

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'positions' | 'returns' | 'issues'>('positions');
  const [positions, setPositions] = useState<Position[]>([]);
  
  const [startDate, setStartDate] = useState("2020-09-22");
  const [endDate, setEndDate] = useState("2020-09-23");
  const [positionReturns, setPositionReturns] = useState<PositionReturn[]>([]);
  const [portfolioReturns, setPortfolioReturns] = useState<PortfolioReturn[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [calculatingReturns, setCalculatingReturns] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error("Please select a file first.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);

    setUploading(true);
    try {
      await axios.post("http://127.0.0.1:5000/upload_excel", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("File uploaded and processed successfully!");
      const [positionsRes, datesRes] = await Promise.all([
        axios.get("http://127.0.0.1:5000/positions_over_million"),
        axios.get("http://127.0.0.1:5000/available_dates"),
      ]);

      setPositions(positionsRes.data);
      setAvailableDates(datesRes.data);
    } catch (err) {
      toast.error("Error uploading file");
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    axios.get("http://127.0.0.1:5000/positions_over_million")
      .then((res: any) => setPositions(res.data))
      .catch((err: any) => console.error(err));
  }, []);

  useEffect(() => {
    axios.get("http://127.0.0.1:5000/available_dates")
        .then(res => setAvailableDates(res.data))
        .catch(err => console.error(err));
  }, []);

  const fetchReturns = () => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (start > end) {
      toast.error("Start date cannot be later than end date.");
      return;
    }
    setCalculatingReturns(true);
    axios.get("http://127.0.0.1:5000/portfolio_returns", { params: { start_date: startDate, end_date: endDate } })
      .then(res => {
        setPositionReturns(res.data.position_returns);
        setPortfolioReturns(res.data.portfolio_returns);
        setCalculatingReturns(false);
      })
      .catch(err => {
        console.error(err)
        setCalculatingReturns(false);});
  }

  const totalMarketValue = positions.reduce((sum, p) => sum + p.MARKET_VALUE_EUR, 0);

  return (
    <AppContainer>
      <Header>
        <MainTitle>Financial Dashboard</MainTitle>
      </Header>

      <ControlPanel style={{ marginBottom: '2.5rem' }}>
        <ControlRow>
          <FormGroup style={{ flex: 2 }}>
            <Label>Upload Excel File</Label>
            <input
              type="file"
              accept=".xlsx"
              onChange={handleFileChange}
              style={{
                background: "rgba(255, 255, 255, 0.08)",
                border: "1px solid rgba(255, 255, 255, 0.15)",
                borderRadius: "8px",
                padding: "0.75rem 1rem",
                color: "#e0e0e0",
                fontSize: "1rem",
                width: "97%",
                cursor: "pointer"
              }}
            />
          </FormGroup>

          <Button
            style={{
              height: "50px",
              minWidth: "200px",
              opacity: uploading ? 0.6 : 1,
              cursor: uploading ? "not-allowed" : "pointer",
            }}
            onClick={handleUpload}
            disabled={uploading}
          >
            {uploading ? "Uploading..." : "Upload & Process"}
          </Button>
        </ControlRow>
      </ControlPanel>

      <NavTabs>
        <Tab active={activeTab === 'positions'} onClick={() => setActiveTab('positions')}>
          High-Value Positions
        </Tab>
        <Tab active={activeTab === 'returns'} onClick={() => setActiveTab('returns')}>
          Portfolio Returns
        </Tab>
        <Tab active={activeTab === 'issues'} onClick={() => setActiveTab('issues')}>
          Data Quality Report
        </Tab>
      </NavTabs>

      {activeTab === 'positions' && (
        <>
          <SectionHeader>
            <SectionTitle>
              Positions Above €1M
              <Badge>{positions.length} positions</Badge>
            </SectionTitle>
          </SectionHeader>

          <Section>
            <TableContainer>
              <Table>
                <Thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Instrument</Th>
                    <Th>Portfolio</Th>
                    <Th>Nominal</Th>
                    <Th>Market Value (EUR)</Th>
                  </tr>
                </Thead>
                <Tbody>
                  {positions.map((p, i) => (
                    <tr key={i}>
                      <Td>{p.REPORTING_DATE}</Td>
                      <Td>{p.INSTRUMENT_ID}</Td>
                      <Td>{p.PORTFOLIO_ID}</Td>
                      <Td>{p.NOMINAL.toLocaleString()}</Td>
                      <Td>
                        <HighlightValue>
                          {p.MARKET_VALUE_EUR.toLocaleString()}
                        </HighlightValue>
                      </Td>
                    </tr>
                  ))}
                </Tbody>
              </Table>
            </TableContainer>
          </Section>
        </>
      )}
      {activeTab === 'returns' && (
        <>
          <ControlPanel>
            <ControlRow>
              <FormGroup>
                <Label>Start Date</Label>
                <Select value={startDate} onChange={e => setStartDate(e.target.value)}>
                  {availableDates.map(d => <option key={d} value={d}>{d}</option>)}
                </Select>
              </FormGroup>
              
              <FormGroup>
                <Label>End Date</Label>
                <Select value={endDate} onChange={e => setEndDate(e.target.value)}>
                  {availableDates.map(d => <option key={d} value={d}>{d}</option>)}
                </Select>
              </FormGroup>
              
              <Button 
                style={{minWidth: '200px', opacity: calculatingReturns ? 0.6 : 1, cursor: calculatingReturns ? 'not-allowed' : 'pointer'}}
                onClick={fetchReturns}
                disabled={calculatingReturns}
              >
                {calculatingReturns ? 'Calculating' : 'Calculate Returns'}
              </Button>
            </ControlRow>
          </ControlPanel>

          <Section>
            <SectionHeader>
              <SectionTitle>
                Portfolio-Level Returns
                <Badge>{portfolioReturns.length} portfolios</Badge>
              </SectionTitle>
            </SectionHeader>
            <TableContainer>
              <Table>
                <Thead>
                  <tr>
                    <Th>Portfolio</Th>
                    <Th>Return (EUR)</Th>
                  </tr>
                </Thead>
                <Tbody>
                  {portfolioReturns.length > 0 ? (
                    portfolioReturns.map((p, i) => (
                      <tr key={i}>
                        <Td>{p.PORTFOLIO_ID}</Td>
                        <Td>
                          <ReturnValue value={p.RETURN_EUR}>
                            {p.RETURN_EUR.toLocaleString()}
                          </ReturnValue>
                        </Td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <Td colSpan={2}>
                        <EmptyState>Select dates and click Calculate Returns to view data</EmptyState>
                      </Td>
                    </tr>
                  )}
                </Tbody>
              </Table>
            </TableContainer>
          </Section>

          <Section>
            <SectionHeader>
              <SectionTitle>
                Position-Level Returns
                <Badge>{positionReturns.length} positions</Badge>
              </SectionTitle>
            </SectionHeader>
            <TableContainer>
              <Table>
                <Thead>
                  <tr>
                    <Th>Instrument</Th>
                    <Th>Portfolio</Th>
                    <Th>Nominal</Th>
                    <Th>Start MV (EUR)</Th>
                    <Th>End MV (EUR)</Th>
                    <Th>Return (EUR)</Th>
                  </tr>
                </Thead>
                <Tbody>
                  {positionReturns.length > 0 ? (
                    positionReturns.map((p, i) => (
                      <tr key={i}>
                        <Td>{p.INSTRUMENT_ID}</Td>
                        <Td>{p.PORTFOLIO_ID}</Td>
                        <Td>{p.NOMINAL.toLocaleString()}</Td>
                        <Td>{p.MARKET_VALUE_START_EUR.toLocaleString()}</Td>
                        <Td>{p.MARKET_VALUE_END_EUR.toLocaleString()}</Td>
                        <Td>
                          <ReturnValue value={p.RETURN_EUR}>
                            {p.RETURN_EUR.toLocaleString()}
                          </ReturnValue>
                        </Td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <Td colSpan={6}>
                        <EmptyState>Select dates and click Calculate Returns to view data</EmptyState>
                      </Td>
                    </tr>
                  )}
                </Tbody>
              </Table>
            </TableContainer>
          </Section>
        </>
      )}
      {activeTab === 'issues' && (<IssuesReport />)}
      <Toaster position="top-center" />
    </AppContainer>
  );
};

export default App;