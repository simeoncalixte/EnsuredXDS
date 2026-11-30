import React from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { radii, spacing } from '../tokens.js';

// The card sizes to its container, not the viewport, so it reflows wherever it
// is placed (WCAG 2.2 SC 1.4.10). Below 640 px of container width the five
// columns collapse to two: the title on its own row, then yield and capacity,
// then risk level and the action.
const CardContainer = styled.div`
  container-type: inline-size;
  min-width: 0;
`;

const Card = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 120px 120px 120px 140px;
  gap: 12px;
  align-items: center;
  padding: 12px;
  background: ${colors.surfaceContainer};
  border-radius: ${radii.md}px;
  border: 1px solid ${colors.outlineVariant};

  @container (max-width: 639px) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: ${spacing.sm}px ${spacing.md}px;
  }
`;

const TitleGroup = styled.div`
  display: flex;
  gap: 12px;
  align-items: center;
  min-width: 0;
  overflow-wrap: anywhere;

  @container (max-width: 639px) {
    grid-column: 1 / -1;
  }
`;

const IconBox = styled.div`
  flex: none;
  width: 48px;
  height: 48px;
  border-radius: ${radii.md}px;
  background: ${colors.surfaceContainerHighest};
  display: flex;
  align-items: center;
  justify-content: center;
`;

const IconGlyph = styled.span`
  color: ${colors.secondary};
`;

const Title = styled.div`
  font-weight: 700;
  color: ${colors.text.primary};
`;

const Subtitle = styled.div`
  font-size: 12px;
  color: ${colors.onSurfaceVariant};
`;

const Yield = styled.div`
  color: ${colors.secondary};
  font-family: ui-monospace, Menlo, monospace;
`;

const Capacity = styled.div`
  color: ${colors.text.primary};

  @container (max-width: 639px) {
    text-align: right;
  }
`;

const RiskBars = styled.div`
  display: flex;
  gap: 6px;
`;

const RiskBar = styled.div<{ $active: boolean }>`
  height: 8px;
  width: 24px;
  border-radius: 6px;
  background: ${({ $active }) => ($active ? colors.primary : colors.outlineVariant)};
`;

const Actions = styled.div`
  text-align: right;
`;

const InvestButton = styled.button`
  padding: 6px 10px;
  background: ${colors.surfaceContainerHighest};
  color: ${colors.primary};
  border: none;
  border-radius: 6px;
  font-weight: 700;
  cursor: pointer;
`;

export type DealCardProps = {
  title: string;
  subtitle?: string;
  yieldText?: string;
  capacity?: string;
  riskLevel?: number;
  onInvest?: () => void;
};

export const DealCard: React.FC<DealCardProps> = ({
  title,
  subtitle,
  yieldText,
  capacity,
  riskLevel = 2,
  onInvest,
}) => {
  const bars = Array.from({ length: 3 }).map((_, i) => ({ active: i < riskLevel }));

  return (
    <CardContainer>
      <Card>
        <TitleGroup>
          <IconBox>
            <IconGlyph aria-hidden>🌩️</IconGlyph>
          </IconBox>
          <div>
            <Title>{title}</Title>
            {subtitle && <Subtitle>{subtitle}</Subtitle>}
          </div>
        </TitleGroup>

        <Yield>{yieldText}</Yield>
        <Capacity>{capacity}</Capacity>
        <div>
          <RiskBars>
            {bars.map((b, i) => (
              <RiskBar key={i} $active={b.active} />
            ))}
          </RiskBars>
        </div>

        <Actions>
          <InvestButton type="button" onClick={onInvest}>
            INVEST NOW
          </InvestButton>
        </Actions>
      </Card>
    </CardContainer>
  );
};

export default DealCard;
