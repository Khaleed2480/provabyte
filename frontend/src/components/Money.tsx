// Every price on the site reads the same way: the number, then the coin.
export default function Money({ amount, className = "" }: { amount: string | number; className?: string }) {
  return (
    <span className={`mono money ${className}`}>
      {amount}
      <small>{" USDC"}</small>
    </span>
  );
}
