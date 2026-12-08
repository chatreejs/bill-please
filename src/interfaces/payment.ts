/** Where someone gets paid. Both kinds keep their numbers as digits only */
export type IPayment =
  | { method: 'promptpay'; promptPayId: string }
  | { method: 'bank'; bankId: string; accountNumber: string };
