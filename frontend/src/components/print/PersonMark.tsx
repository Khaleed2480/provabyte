import Rosette from "@/components/print/Rosette";

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();

// Everyone gets their own engraved mark, drawn from their name.
export default function PersonMark({ name, large }: { name: string; large?: boolean }) {
  return (
    <span className={`mark ${large ? "mark-large" : ""}`} aria-hidden="true">
      <Rosette of={name.trim().toLowerCase()} bands={large ? 3 : 1} strands={large ? 5 : 3} inner={large ? 48 : 58} />
      <b>{initials(name)}</b>
    </span>
  );
}
