import React, { useEffect, useState } from "react";
import axios from "axios";
import styled from "styled-components";

const TableContainer = styled.div`
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  overflow: hidden;
  margin-bottom: 2rem;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
`;

const Thead = styled.thead`
  background: rgba(102, 126, 234, 0.15);
`;

const Tbody = styled.tbody`
  tr {
    transition: background 0.2s ease;
    &:hover {
      background: rgba(255, 255, 255, 0.05);
    }
  }
`;

const Th = styled.th`
  padding: 1rem 1.5rem;
  text-align: left;
  font-size: 0.875rem;
  font-weight: 600;
  color: #b0b0b0;
  text-transform: uppercase;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
`;

const Td = styled.td`
  padding: 1rem 1.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  color: #e0e0e0;
  font-size: 0.95rem;
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 3rem;
  color: #808080;
`;

const SectionTitle = styled.h2`
  font-size: 1.75rem;
  font-weight: 600;
  color: #f0f0f0;
  margin-bottom: 1rem;
  display: flex;
  align-items: center;
`;

const Badge = styled.span<{ status?: string }>`
  background: ${({ status }) =>
    status === "fail"
      ? "rgba(239, 68, 68, 0.2)"
      : "rgba(34, 197, 94, 0.2)"};
  color: ${({ status }) => (status === "fail" ? "#f87171" : "#4ade80")};
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.875rem;
  margin-left: 0.75rem;
`;

const Summary = styled.div<{ status: string }>`
  background: ${({ status }) =>
    status === "fail" ? "rgba(239, 68, 68, 0.15)" : "rgba(34, 197, 94, 0.15)"};
  border: 1px solid
    ${({ status }) =>
      status === "fail" ? "rgba(239, 68, 68, 0.4)" : "rgba(34, 197, 94, 0.4)"};
  padding: 1.25rem;
  border-radius: 12px;
  color: ${({ status }) => (status === "fail" ? "#fca5a5" : "#86efac")};
  font-weight: 600;
  text-align: center;
  margin-bottom: 2rem;
`;

interface CheckItem {
  title: string;
  status: string;
  count?: number;
  rows?: Record<string, any>[];
  missing_dates?: string[];
}

interface ApiResponse {
  overall_status: string;
  checks: CheckItem[];
}

const IssuesReport: React.FC = () => {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get<ApiResponse>("http://127.0.0.1:5000/check_data_quality")
      .then((res) => {
        setData(res.data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return <EmptyState>Loading data quality report...</EmptyState>;
  }

  if (!data || !data.checks || data.checks.length === 0) {
    return (
      <EmptyState>
        All functional data quality checks passed — dataset is consistent.
      </EmptyState>
    );
  }

  return (
    <div>
      <Summary status={data.overall_status}>
        {data.overall_status === "fail"
          ? "Data Quality Issues Detected"
          : "All Checks Passed"}
      </Summary>

      {data.checks.map((check, i) => (
        <div key={i}>
          <SectionTitle>
            {check.title}
            <Badge status={check.status}>{check.status.toUpperCase()}</Badge>
            {check.count !== undefined && check.count > 0 && (
              <Badge status={check.status}>Count: {check.count}</Badge>
            )}
          </SectionTitle>

          {check.status === "pass" ? (
            // <EmptyState>No issues detected for this check.</EmptyState>
            <></>
          ) : check.rows && check.rows.length > 0 ? (
            <TableContainer>
              <Table>
                <Thead>
                  <tr>
                    {Object.keys(check.rows[0]).map((col, idx) => (
                      <Th key={idx}>{col}</Th>
                    ))}
                  </tr>
                </Thead>
                <Tbody>
                  {check.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {Object.values(row).map((val, vIdx) => (
                        <Td key={vIdx}>
                          {val !== null && val !== undefined
                            ? String(val)
                            : "-"}
                        </Td>
                      ))}
                    </tr>
                  ))}
                </Tbody>
              </Table>
            </TableContainer>
          ) : check.missing_dates ? (
            <EmptyState>
              Missing reporting dates: {check.missing_dates.join(", ")}
            </EmptyState>
          ) : (
            <EmptyState>No additional details available.</EmptyState>
          )}
        </div>
      ))}
    </div>
  );
};

export default IssuesReport;
