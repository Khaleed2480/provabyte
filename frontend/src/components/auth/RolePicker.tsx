export type Role = "client" | "freelancer";
const ROLES: [Role, string][] = [["client", "Hire talent"], ["freelancer", "Find work"]];

export default function RolePicker({ role, onChange }: { role: Role; onChange: (role: Role) => void }) {
  return (
    <fieldset className="m-0 mb-4 border-0 p-0">
      <legend>I want to</legend>
      <div className="choice">
        {ROLES.map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="role" value={value} checked={role === value} onChange={() => onChange(value)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
