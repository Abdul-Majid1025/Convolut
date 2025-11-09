import React, { useEffect, useState } from "react";
import axios from "axios";
import styled from "styled-components";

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

const DashboardContainer = styled.div`
  min-height: 100vh;
  background: linear-gradient(135deg, #0f0f1e 0%, #1a1a2e 50%, #16213e 100%);
  padding: 2rem;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: #e0e0e0;
`;

const Header = styled.div`
  margin-bottom: 3rem;
`;

const Title = styled.h1`
  font-size: 2.5rem;
  font-weight: 700;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin: 0 0 0.5rem 0;
  letter-spacing: -0.5px;
`;

const Subtitle = styled.p`
  color: #a0a0a0;
  font-size: 1rem;
  margin: 0;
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

const Section = styled.div`
  margin-bottom: 2rem;
`;

const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
`;

const SectionTitle = styled.h2`
  font-size: 1.5rem;
  font-weight: 600;
  color: #f0f0f0;
  margin: 0;
`;

const Badge = styled.span`
  background: rgba(102, 126, 234, 0.2);
  color: #667eea;
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.875rem;
  font-weight: 600;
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

const EmptyState = styled.div`
  text-align: center;
  padding: 3rem;
  color: #808080;
  font-size: 1rem;
`;

const PortfolioReturns: React.FC = () => {
  const [startDate, setStartDate] = useState("2020-09-22");
  const [endDate, setEndDate] = useState("2020-09-23");
  const [positionReturns, setPositionReturns] = useState<PositionReturn[]>([]);
  const [portfolioReturns, setPortfolioReturns] = useState<PortfolioReturn[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);

  useEffect(() => {
    axios.get("http://127.0.0.1:5000/available_dates")
        .then(res => setAvailableDates(res.data))
        .catch(err => console.error(err));
  }, []);

  const fetchReturns = () => {
    axios.get("http://127.0.0.1:5000/portfolio_returns", { params: { start_date: startDate, end_date: endDate } })
      .then(res => {
        setPositionReturns(res.data.position_returns);
        setPortfolioReturns(res.data.portfolio_returns);
      })
      .catch(err => console.error(err));
  }

  return (
    <DashboardContainer>
      <Header>
        <Title>Portfolio Analytics</Title>
        <Subtitle>Track and analyze portfolio returns across reporting periods</Subtitle>
      </Header>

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
          
          <Button onClick={fetchReturns}>Calculate Returns</Button>
        </ControlRow>
      </ControlPanel>

      <Section>
        <SectionHeader>
          <SectionTitle>Portfolio-Level Returns</SectionTitle>
          <Badge>{portfolioReturns.length} portfolios</Badge>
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
          <SectionTitle>Portfolio-Level Returns</SectionTitle>
          <Badge>{portfolioReturns.length} portfolios</Badge>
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

    </DashboardContainer>
  );
};

export default PortfolioReturns;