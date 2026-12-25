export const INITIAL_BALANCES = [
  { id: 'everyday', cents: 10000 },
  { id: 'savings', cents: 2500 }
] as const;

export const TOTAL_CENTS = 12500;

export function balancesAfter(cents: number) {
  return [
    { id: 'everyday', cents: INITIAL_BALANCES[0].cents - cents },
    { id: 'savings', cents: INITIAL_BALANCES[1].cents + cents }
  ];
}
