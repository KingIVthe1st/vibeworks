export interface Entry {
  name: string
  info: string
  value: string
  stage: number
  note: string
}
interface View {
  name: string
  metrics: string[]
  title: string
  labels: string[]
  records: Entry[]
}
export const views: View[] = [
  {
    name: 'Executive Dashboard',
    metrics: ['Active portfolios', '128', 'Recovered MTD', '+18.4%', 'Right-party contacts', '2,914'],
    title: 'Portfolio review',
    labels: ['Active', 'Review'],
    records: [
      {
        name: 'Northline Dental',
        info: '128 accounts',
        value: '$38,240',
        stage: 0,
        note: '12 payment plans started this month. Check the next installment dates on Friday.',
      },
      {
        name: 'Aspen Health',
        info: '86 accounts',
        value: '$24,180',
        stage: 1,
        note: 'Two accounts have an open dispute. Outreach is paused until a manager reviews them.',
      },
      {
        name: 'Harbor Utilities',
        info: '65 accounts',
        value: '$19,640',
        stage: 0,
        note: 'All promised payments have posted. The next statement batch is due Monday.',
      },
      {
        name: 'Elm Financial',
        info: '42 accounts',
        value: '$14,920',
        stage: 1,
        note: 'One file is missing a signed agreement. The assigned agent requested a copy.',
      },
    ],
  },
  {
    name: 'Agent Desk & Dialer',
    metrics: ['Calls queued', '18', 'Connected', '9', 'Follow-ups', '4'],
    title: 'Callback queue',
    labels: ['Ready', 'Scheduled'],
    records: [
      {
        name: 'Alex Rivera',
        info: '••• 0142',
        value: '9:30 AM',
        stage: 0,
        note: 'Requested a morning call to confirm a payment date.',
      },
      {
        name: 'Jordan Lee',
        info: '••• 0176',
        value: '10:15 AM',
        stage: 0,
        note: 'Asked for a copy of the latest statement before discussing a plan.',
      },
      {
        name: 'Taylor Wells',
        info: '••• 0198',
        value: '2:00 PM',
        stage: 1,
        note: 'Afternoon callback requested. The dialer stays paused until the agreed window.',
      },
      {
        name: 'Sam Reed',
        info: '••• 0151',
        value: '4:30 PM',
        stage: 1,
        note: 'Prefers a call after work. Verify contact details before discussing the account.',
      },
    ],
  },
  {
    name: 'Payments & Compliance',
    metrics: ['Settled today', '$12,840', 'Pending checks', '2', 'Receipts issued', '38'],
    title: 'Recent payments',
    labels: ['Settled', 'Review'],
    records: [
      {
        name: 'P-1048 · Northline',
        info: 'ACH •• 49',
        value: '$420.00',
        stage: 0,
        note: 'Receipt issued. The ledger and account balance match.',
      },
      {
        name: 'P-1047 · Aspen',
        info: 'Card •• 82',
        value: '$315.00',
        stage: 1,
        note: 'The amount differs from the installment schedule. Manager approval is pending.',
      },
      {
        name: 'P-1046 · Harbor',
        info: 'ACH •• 35',
        value: '$690.00',
        stage: 0,
        note: 'Payment matched to the correct account. A receipt is on file.',
      },
      {
        name: 'P-1045 · Elm',
        info: 'Card •• 18',
        value: '$185.00',
        stage: 1,
        note: 'Duplicate payment flagged. The second entry is on hold.',
      },
    ],
  },
  {
    name: 'Money Board',
    metrics: ['Promised', '$8,500', 'Processing', '$2,750', 'Recovered', '$4,600'],
    title: 'Commitments',
    labels: ['Promised', 'Processing', 'Recovered'],
    records: [
      {
        name: 'Northline Dental',
        info: 'Due Fri',
        value: '$5,000',
        stage: 0,
        note: 'Three scheduled installments. Confirm the first payment on Friday.',
      },
      {
        name: 'Aspen Health',
        info: 'ACH batch',
        value: '$2,750',
        stage: 1,
        note: 'Transfer submitted. Waiting for settlement before posting a receipt.',
      },
      {
        name: 'Harbor Utilities',
        info: 'Paid Mon',
        value: '$4,600',
        stage: 2,
        note: 'Bank transfer settled and reconciled. No further action required.',
      },
      {
        name: 'Elm Financial',
        info: 'Due Mon',
        value: '$3,500',
        stage: 0,
        note: 'Payment expected Monday. A reminder is ready for manager review.',
      },
    ],
  },
]
