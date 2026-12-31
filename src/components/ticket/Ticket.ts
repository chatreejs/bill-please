import styled from 'styled-components';

/* The Result page's ticket. A dashed line with a notch at each end splits it in two halves */

export const TicketWrapper = styled.div`
  display: flex;
  flex-direction: column;
  width: inherit;
  margin: 0 auto;
  filter: var(--card-shadow-filter);
`;

export const TicketTop = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  background: #fafafa;
  border-radius: 24px;
  padding: 20px;
  border-radius: 24px 24px 0 0;
`;

export const TicketBottom = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  background: #fafafa;
  border-radius: 24px;
  padding: 20px;
  justify-content: center;
  align-items: center;
  border-radius: 0 0 24px 24px;
`;

export const TicketSummary = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  padding: 0.75rem 0.5rem;
  width: 100%;
`;

export const TicketSummaryTitle = styled.div`
  .title {
    font-size: 16px;
    color: #979ca2;
    margin-bottom: 4px;
  }

  .value {
    font-size: 26px;
  }

  .sub-value {
    font-size: 12px;
  }

  &.text-right {
    text-align: right;
  }
`;

export const TicketTextSeparator = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 0.5rem 0;
  border-top: 1.5px solid #838689;
`;

export const TicketRemark = styled.div`
  display: flex;
  justify-content: right;
  font-size: 12px;
  margin-top: 0.5rem;
`;

export const TicketSeparator = styled.div`
  height: 24px;
  width: 100%;
  margin: 0 auto;
  background-image:
    radial-gradient(circle, transparent 72%, #fafafa 72%),
    repeating-linear-gradient(
      90deg,
      #fafafa 0,
      #fafafa 2%,
      #b6bdc6 1%,
      #b6bdc6 18px
    ),
    linear-gradient(#fafafa, #fafafa),
    radial-gradient(circle, transparent 72%, #fafafa 72%);
  background-size:
    24px 24px,
    calc(100% - 24px) 1px,
    calc(100% - 24px) 100%,
    24px 24px;
  background-position:
    -12px 0,
    12px 50%,
    12px 0,
    calc(100% + 12px) 0;
  /* Set no-repeat on each of the 4 layers. Safari applies a single value to the
     first layer only in the shared image, so the dashed line fills the full height */
  background-repeat: no-repeat, no-repeat, no-repeat, no-repeat;
`;
